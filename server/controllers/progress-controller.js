const { addProgressEntry } = require('../services/progress-service');

async function addProgress({ user, body }) {
    const duration = Number(body.duration);
    const calories = Number(body.calories || 0);
    const consumedCalories = Number(body.consumedCalories || 0);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '')) ||
        !String(body.type || '').trim() ||
        !Number.isInteger(duration) || duration < 1 || duration > 600) {
        return { status: 400, body: { error: 'Choose a valid date, workout type, and duration between 1 and 600 minutes.' } };
    }

    if (!Number.isFinite(calories) || calories < 0 || calories > 5000 ||
        !Number.isFinite(consumedCalories) || consumedCalories < 0 || consumedCalories > 15000) {
        return { status: 400, body: { error: 'Calories burned must be 0-5000 and consumed calories must be 0-15000.' } };
    }

    const entry = await addProgressEntry(user.id, {
        ...body,
        type: String(body.type).trim().slice(0, 80),
        duration,
        calories,
        consumedCalories
    });

    return { status: 201, body: { progress: entry } };
}

module.exports = { addProgress };
