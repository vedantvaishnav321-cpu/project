const crypto = require('crypto');
const pool = require('../database/db');

const VALID_PLAN_NAMES = new Set(['Basic', 'Premium', 'Elite']);

function toIsoString(value) {
    if (!value) return null;
    if (value instanceof Date) return value.toISOString();
    return new Date(value).toISOString();
}

function rowToSubscription(row) {
    if (!row) return null;

    return {
        id: row.id,
        userId: row.userId,
        planName: row.planName,
        provider: row.provider,
        providerCustomerId: row.providerCustomerId,
        providerSubscriptionId: row.providerSubscriptionId,
        status: row.status,
        trialEndsAt: toIsoString(row.trialEndsAt),
        currentPeriodEndsAt: toIsoString(row.currentPeriodEndsAt),
        cancelledAt: toIsoString(row.cancelledAt),
        createdAt: toIsoString(row.createdAt),
        updatedAt: toIsoString(row.updatedAt)
    };
}

function validatePlanName(planName) {
    return VALID_PLAN_NAMES.has(planName) ? '' : 'Choose Basic, Premium, or Elite.';
}

async function saveSubscription(userId, subscription) {
    const id = subscription.id || crypto.randomUUID();

    await pool.query(
        `INSERT INTO subscriptions (
            id, user_id, plan_name, provider, provider_customer_id,
            provider_subscription_id, status, trial_ends_at, current_period_ends_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            id,
            userId,
            subscription.planName,
            subscription.provider,
            subscription.providerCustomerId || null,
            subscription.providerSubscriptionId || null,
            subscription.status,
            subscription.trialEndsAt || null,
            subscription.currentPeriodEndsAt || null
        ]
    );

    return getSubscriptionById(userId, id);
}

async function getSubscriptionById(userId, id) {
    const [rows] = await pool.query(
        `SELECT
            id,
            user_id AS userId,
            plan_name AS planName,
            provider,
            provider_customer_id AS providerCustomerId,
            provider_subscription_id AS providerSubscriptionId,
            status,
            trial_ends_at AS trialEndsAt,
            current_period_ends_at AS currentPeriodEndsAt,
            cancelled_at AS cancelledAt,
            created_at AS createdAt,
            updated_at AS updatedAt
         FROM subscriptions
         WHERE user_id = ? AND id = ?
         LIMIT 1`,
        [userId, id]
    );

    return rowToSubscription(rows[0]);
}

async function getUserSubscriptions(userId) {
    const [rows] = await pool.query(
        `SELECT
            id,
            user_id AS userId,
            plan_name AS planName,
            provider,
            provider_customer_id AS providerCustomerId,
            provider_subscription_id AS providerSubscriptionId,
            status,
            trial_ends_at AS trialEndsAt,
            current_period_ends_at AS currentPeriodEndsAt,
            cancelled_at AS cancelledAt,
            created_at AS createdAt,
            updated_at AS updatedAt
         FROM subscriptions
         WHERE user_id = ?
         ORDER BY created_at DESC, updated_at DESC`,
        [userId]
    );

    return rows.map(rowToSubscription);
}

async function cancelUserSubscription(userId, subscriptionId) {
    await pool.query(
        `UPDATE subscriptions
         SET status = 'cancelled', cancelled_at = NOW()
         WHERE user_id = ? AND id = ?`,
        [userId, subscriptionId]
    );

    return getSubscriptionById(userId, subscriptionId);
}

module.exports = {
    cancelUserSubscription,
    getUserSubscriptions,
    saveSubscription,
    validatePlanName
};
