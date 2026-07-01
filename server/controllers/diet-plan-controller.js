const { getLatestDietPlan, saveDietPlan } = require('../services/diet-plan-service');

function validateDietPlan(plan) {
    if (!plan || typeof plan !== 'object') {
        return 'Diet plan payload is missing.';
    }

    if (!String(plan.type || '').trim() ||
        !Number.isFinite(Number(plan.dailyCalories)) ||
        Number(plan.dailyCalories) < 800 ||
        Number(plan.dailyCalories) > 8000 ||
        !plan.weeklyPlan ||
        typeof plan.weeklyPlan !== 'object') {
        return 'Diet plan is missing type, calories, or weekly meal data.';
    }

    if (plan.dailyBudget !== undefined &&
        (!Number.isFinite(Number(plan.dailyBudget)) || Number(plan.dailyBudget) < 0 || Number(plan.dailyBudget) > 100000)) {
        return 'Diet plan budget is outside the allowed range.';
    }

    return '';
}

async function createDietPlan({ user, body }) {
    const plan = body.plan || {};
    const validationMessage = validateDietPlan(plan);
    if (validationMessage) {
        return { status: 400, body: { error: validationMessage } };
    }

    const savedPlan = await saveDietPlan(user.id, plan);

    return { status: 201, body: { dietPlan: savedPlan } };
}

async function getLatest({ user }) {
    const dietPlan = await getLatestDietPlan(user.id);

    return { status: 200, body: { dietPlan } };
}

module.exports = { createDietPlan, getLatest };
