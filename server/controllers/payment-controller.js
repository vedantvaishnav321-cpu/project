const { createStripeCheckoutSession } = require('../services/stripe-service');
const { saveSubscription, validatePlanName } = require('../services/subscription-service');

async function startCheckout({ user, body, origin }) {
    const planName = String(body.planName || '');
    const validationMessage = validatePlanName(planName);
    if (validationMessage) {
        return { status: 400, body: { error: validationMessage } };
    }

    const trialEndsAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);

    try {
        const session = await createStripeCheckoutSession(planName, origin);
        if (!session) {
            const subscription = await saveSubscription(user.id, {
                planName,
                provider: 'demo',
                status: 'active',
                trialEndsAt
            });

            return {
                status: 200,
                body: {
                    message: 'Plan activated successfully.',
                    mode: 'demo',
                    subscription
                }
            };
        }

        const subscription = await saveSubscription(user.id, {
            id: session.id,
            planName,
            provider: 'stripe',
            providerSubscriptionId: session.subscription || null,
            status: 'checkout_started',
            trialEndsAt
        });

        return { status: 200, body: { checkoutUrl: session.url, mode: 'stripe', subscription } };
    } catch (error) {
        return { status: 502, body: { error: error.message } };
    }
}

module.exports = { startCheckout };
