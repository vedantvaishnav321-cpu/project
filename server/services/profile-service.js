const pool = require('../database/db');

function toIsoString(value) {
    if (!value) return null;
    if (value instanceof Date) return value.toISOString();
    return new Date(value).toISOString();
}

function parseJson(value, fallback = null) {
    if (!value) return fallback;
    if (typeof value === 'object') return value;

    try {
        return JSON.parse(value);
    } catch (error) {
        return fallback;
    }
}

function rowToProfile(row) {
    const assessmentData = parseJson(row.assessmentData, {}) || {};
    const recommendations = parseJson(row.recommendations, assessmentData.recommendations || null);
    const dietPreference = parseJson(row.dietPreference, null);
    const programCompletion = parseJson(row.programCompletion, null);

    const assessment = {
        ...assessmentData,
        age: row.age,
        height: row.height,
        weight: Number(row.weight),
        goal: row.goal,
        activity: row.activity,
        bmi: Number(row.bmi),
        bmiStatus: row.bmiStatus,
        bmr: row.bmr,
        tdee: row.tdee,
        targetCalories: row.targetCalories,
        recommendations,
        updatedAt: toIsoString(row.updatedAt)
    };

    return {
        id: row.id,
        name: row.name,
        assessment,
        dietPreference,
        programCompletion,
        userId: row.userId,
        createdAt: toIsoString(row.createdAt),
        updatedAt: toIsoString(row.updatedAt)
    };
}

function normalizeProfile(profile) {
    const assessment = profile.assessment || {};
    const dietPreference = profile.dietPreference || null;

    return {
        id: profile.id,
        name: profile.name || 'My Fitness Profile',
        age: Number(assessment.age),
        height: Number(assessment.height),
        weight: Number(assessment.weight),
        goal: assessment.goal || 'general-fitness',
        activity: assessment.activity || 'light',
        bmi: Number(assessment.bmi),
        bmiStatus: assessment.bmiStatus || '',
        bmr: Number.isFinite(Number(assessment.bmr)) ? Math.round(Number(assessment.bmr)) : null,
        tdee: Number.isFinite(Number(assessment.tdee)) ? Math.round(Number(assessment.tdee)) : null,
        targetCalories: Number(assessment.targetCalories),
        dietType: dietPreference?.dietType || null,
        dailyBudget: Number.isFinite(Number(dietPreference?.dailyBudget)) ? Number(dietPreference.dailyBudget) : null,
        assessmentData: assessment,
        recommendations: assessment.recommendations || null,
        dietPreference,
        programCompletion: profile.programCompletion || null
    };
}

function validateProfile(profile) {
    const normalized = normalizeProfile(profile);

    if (!normalized.id || !normalized.name) {
        return 'Profile is missing an id or name.';
    }

    if (!Number.isFinite(normalized.age) || !Number.isFinite(normalized.height) ||
        !Number.isFinite(normalized.weight) || !Number.isFinite(normalized.bmi) ||
        !Number.isFinite(normalized.targetCalories)) {
        return 'Profile assessment is missing required numeric fields.';
    }

    return '';
}

async function replaceUserProfiles(userId, incomingProfiles) {
    const profiles = Array.isArray(incomingProfiles) ? incomingProfiles : [];
    const validationMessage = profiles.map(validateProfile).find(Boolean);
    if (validationMessage) {
        const error = new Error(validationMessage);
        error.status = 400;
        throw error;
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const incomingIds = profiles.map(profile => profile.id);
        if (incomingIds.length) {
            const [existingRows] = await connection.query(
                `SELECT id, user_id AS userId
                 FROM assessments
                 WHERE id IN (${incomingIds.map(() => '?').join(',')})`,
                incomingIds
            );
            const conflictingRow = existingRows.find(row => row.userId !== userId);
            if (conflictingRow) {
                const error = new Error('Profile id belongs to another user.');
                error.status = 403;
                throw error;
            }
        }

        if (incomingIds.length) {
            await connection.query(
                `DELETE FROM assessments
                 WHERE user_id = ?
                   AND id NOT IN (${incomingIds.map(() => '?').join(',')})`,
                [userId, ...incomingIds]
            );
        } else {
            await connection.query('DELETE FROM assessments WHERE user_id = ?', [userId]);
        }

        for (const profile of profiles) {
            const normalized = normalizeProfile(profile);
            await connection.query(
                `INSERT INTO assessments (
                    id, user_id, profile_name, age, height_cm, weight_kg, goal, activity_level,
                    bmi, bmi_status, bmr, tdee, target_calories, diet_type, daily_budget,
                    assessment_data, recommendations, diet_preference, program_completion
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    profile_name = VALUES(profile_name),
                    age = VALUES(age),
                    height_cm = VALUES(height_cm),
                    weight_kg = VALUES(weight_kg),
                    goal = VALUES(goal),
                    activity_level = VALUES(activity_level),
                    bmi = VALUES(bmi),
                    bmi_status = VALUES(bmi_status),
                    bmr = VALUES(bmr),
                    tdee = VALUES(tdee),
                    target_calories = VALUES(target_calories),
                    diet_type = VALUES(diet_type),
                    daily_budget = VALUES(daily_budget),
                    assessment_data = VALUES(assessment_data),
                    recommendations = VALUES(recommendations),
                    diet_preference = VALUES(diet_preference),
                    program_completion = VALUES(program_completion)`,
                [
                    normalized.id,
                    userId,
                    normalized.name,
                    normalized.age,
                    normalized.height,
                    normalized.weight,
                    normalized.goal,
                    normalized.activity,
                    normalized.bmi,
                    normalized.bmiStatus,
                    normalized.bmr,
                    normalized.tdee,
                    normalized.targetCalories,
                    normalized.dietType,
                    normalized.dailyBudget,
                    JSON.stringify(normalized.assessmentData),
                    JSON.stringify(normalized.recommendations),
                    JSON.stringify(normalized.dietPreference),
                    JSON.stringify(normalized.programCompletion)
                ]
            );
        }

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }

    return getUserProfiles(userId);
}

async function getUserProfiles(userId) {
    const [rows] = await pool.query(
        `SELECT
            id,
            user_id AS userId,
            profile_name AS name,
            age,
            height_cm AS height,
            weight_kg AS weight,
            goal,
            activity_level AS activity,
            bmi,
            bmi_status AS bmiStatus,
            bmr,
            tdee,
            target_calories AS targetCalories,
            assessment_data AS assessmentData,
            recommendations,
            diet_preference AS dietPreference,
            program_completion AS programCompletion,
            created_at AS createdAt,
            updated_at AS updatedAt
         FROM assessments
         WHERE user_id = ?
         ORDER BY updated_at DESC, created_at DESC`,
        [userId]
    );

    return rows.map(rowToProfile);
}

module.exports = { getUserProfiles, replaceUserProfiles };
