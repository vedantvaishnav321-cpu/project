const crypto = require('crypto');
const pool = require('../database/db');

function toIsoString(value) {
    if (!value) return null;
    if (value instanceof Date) return value.toISOString();
    return new Date(value).toISOString();
}

function toDateString(value) {
    if (!value) return '';
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    return String(value).slice(0, 10);
}

function parseJson(value, fallback = {}) {
    if (!value) return fallback;
    if (typeof value === 'object') return value;

    try {
        return JSON.parse(value);
    } catch (error) {
        return fallback;
    }
}

function rowToProgress(row) {
    const entryData = parseJson(row.entryData, {});

    return {
        ...entryData,
        id: row.id,
        userId: row.userId,
        date: toDateString(row.date),
        type: row.type,
        duration: row.duration,
        calories: row.calories,
        consumedCalories: row.consumedCalories,
        notes: row.notes || entryData.notes || '',
        createdAt: toIsoString(row.createdAt),
        updatedAt: toIsoString(row.updatedAt)
    };
}

async function addProgressEntry(userId, entry) {
    const id = crypto.randomUUID();
    await pool.query(
        `INSERT INTO progress_entries (
            id, user_id, workout_date, workout_type, duration_minutes,
            calories_burned, consumed_calories, notes, entry_data
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            id,
            userId,
            entry.date,
            entry.type,
            Number(entry.duration),
            Number.isFinite(Number(entry.calories)) ? Number(entry.calories) : null,
            Number.isFinite(Number(entry.consumedCalories)) ? Number(entry.consumedCalories) : null,
            entry.notes || null,
            JSON.stringify(entry)
        ]
    );

    return getProgressEntryById(userId, id);
}

async function getProgressEntryById(userId, id) {
    const [rows] = await pool.query(
        `SELECT
            id,
            user_id AS userId,
            workout_date AS date,
            workout_type AS type,
            duration_minutes AS duration,
            calories_burned AS calories,
            consumed_calories AS consumedCalories,
            notes,
            entry_data AS entryData,
            created_at AS createdAt,
            updated_at AS updatedAt
         FROM progress_entries
         WHERE user_id = ? AND id = ?
         LIMIT 1`,
        [userId, id]
    );

    return rowToProgress(rows[0]);
}

async function getUserProgress(userId) {
    const [rows] = await pool.query(
        `SELECT
            id,
            user_id AS userId,
            workout_date AS date,
            workout_type AS type,
            duration_minutes AS duration,
            calories_burned AS calories,
            consumed_calories AS consumedCalories,
            notes,
            entry_data AS entryData,
            created_at AS createdAt,
            updated_at AS updatedAt
         FROM progress_entries
         WHERE user_id = ?
         ORDER BY workout_date DESC, created_at DESC`,
        [userId]
    );

    return rows.map(rowToProgress);
}

module.exports = { addProgressEntry, getUserProgress };
