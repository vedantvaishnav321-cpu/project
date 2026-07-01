const { cancelUserSubscription } = require('../services/subscription-service');

async function cancelSubscription({ user, body }) {
    const subscription = await cancelUserSubscription(user.id, body.subscriptionId);
    if (!subscription) {
        return { status: 404, body: { error: 'Subscription not found.' } };
    }

    return { status: 200, body: { subscription } };
}

module.exports = { cancelSubscription };
