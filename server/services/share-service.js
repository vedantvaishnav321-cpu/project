const crypto = require('crypto');
const pool = require('../database/db');

function parseJson(value, fallback = {}) {
    if (!value) return fallback;
    if (typeof value === 'object') return value;

    try {
        return JSON.parse(value);
    } catch (error) {
        return fallback;
    }
}

function toIsoString(value) {
    if (!value) return null;
    if (value instanceof Date) return value.toISOString();
    return new Date(value).toISOString();
}

function rowToShare(row) {
    if (!row) return null;

    return {
        id: row.id,
        userId: row.userId,
        planType: row.planType,
        plan: parseJson(row.planData, {}),
        createdAt: toIsoString(row.createdAt)
    };
}

async function createShare(userId, { planType = 'program', plan = {} }) {
    const id = crypto.randomUUID();

    await pool.query(
        `INSERT INTO shares (id, user_id, plan_type, plan_data)
         VALUES (?, ?, ?, ?)`,
        [id, userId, planType, JSON.stringify(plan)]
    );

    return getShareById(id);
}

async function getShareById(id) {
    const [rows] = await pool.query(
        `SELECT
            id,
            user_id AS userId,
            plan_type AS planType,
            plan_data AS planData,
            created_at AS createdAt
         FROM shares
         WHERE id = ?
         LIMIT 1`,
        [id]
    );

    return rowToShare(rows[0]);
}

module.exports = { createShare, getShareById };
