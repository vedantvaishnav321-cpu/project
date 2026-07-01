const crypto = require('crypto');
const pool = require('../database/db');

function parsePlanData(value) {
    if (!value) return null;
    if (typeof value === 'object') return value;

    try {
        return JSON.parse(value);
    } catch (error) {
        console.error('[diet backend] saved plan_data JSON parse error', error);
        return null;
    }
}

function rowToDietPlan(row) {
    if (!row) return null;

    const planData = parsePlanData(row.planData) || {};

    return {
        ...planData,
        id: row.id,
        userId: row.userId,
        assessmentId: row.assessmentId,
        type: row.dietType,
        budgetTier: row.budgetTier,
        dailyBudget: row.dailyBudget === null ? planData.dailyBudget : Number(row.dailyBudget),
        dailyCalories: row.dailyCalories,
        protein: row.protein,
        carbs: row.carbs,
        fats: row.fats,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt
    };
}

async function saveDietPlan(userId, plan) {
    const id = crypto.randomUUID();
    const query = `
        INSERT INTO diet_plans (
            id, user_id, assessment_id, plan_name, diet_type, budget_tier,
            daily_budget, daily_calories, protein_grams, carbs_grams, fat_grams, plan_data
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const params = [
        id,
        userId,
        plan.assessmentId || null,
        plan.planName || 'Personalized Diet Plan',
        plan.type,
        plan.budgetTier || null,
        plan.dailyBudget || null,
        plan.dailyCalories,
        plan.protein || null,
        plan.carbs || null,
        plan.fats || null,
        JSON.stringify(plan)
    ];

    try {
        await pool.query(query, params);
        return getDietPlanById(userId, id);
    } catch (error) {
        console.error('[diet backend] SQL error while saving diet plan', {
            code: error.code,
            message: error.message
        });
        throw error;
    }
}

async function getDietPlanById(userId, id) {
    try {
        const [rows] = await pool.query(
            `SELECT
                id,
                user_id AS userId,
                assessment_id AS assessmentId,
                diet_type AS dietType,
                budget_tier AS budgetTier,
                daily_budget AS dailyBudget,
                daily_calories AS dailyCalories,
                protein_grams AS protein,
                carbs_grams AS carbs,
                fat_grams AS fats,
                plan_data AS planData,
                created_at AS createdAt,
                updated_at AS updatedAt
             FROM diet_plans
             WHERE user_id = ? AND id = ?
             LIMIT 1`,
            [userId, id]
        );

        return rowToDietPlan(rows[0]);
    } catch (error) {
        console.error('[diet backend] SQL error while reading saved diet plan', {
            code: error.code,
            message: error.message
        });
        throw error;
    }
}

async function getLatestDietPlan(userId) {
    try {
        const [rows] = await pool.query(
            `SELECT
                id,
                user_id AS userId,
                assessment_id AS assessmentId,
                diet_type AS dietType,
                budget_tier AS budgetTier,
                daily_budget AS dailyBudget,
                daily_calories AS dailyCalories,
                protein_grams AS protein,
                carbs_grams AS carbs,
                fat_grams AS fats,
                plan_data AS planData,
                created_at AS createdAt,
                updated_at AS updatedAt
             FROM diet_plans
             WHERE user_id = ?
             ORDER BY updated_at DESC, created_at DESC
             LIMIT 1`,
            [userId]
        );

        return rowToDietPlan(rows[0]);
    } catch (error) {
        console.error('[diet backend] SQL error while loading latest diet plan', {
            code: error.code,
            message: error.message
        });
        throw error;
    }
}

module.exports = { getLatestDietPlan, saveDietPlan };
