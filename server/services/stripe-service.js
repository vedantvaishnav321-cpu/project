const https = require('https');

const planPrices = {
    Basic: process.env.STRIPE_BASIC_PRICE_ID,
    Premium: process.env.STRIPE_PREMIUM_PRICE_ID,
    Elite: process.env.STRIPE_ELITE_PRICE_ID
};

function createStripeCheckoutSession(planName, origin) {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    const priceId = planPrices[planName];

    if (!secretKey || !priceId) {
        return Promise.resolve(null);
    }

    const payload = new URLSearchParams({
        mode: 'subscription',
        success_url: `${origin}/pricing.html?checkout=success&plan=${encodeURIComponent(planName)}`,
        cancel_url: `${origin}/pricing.html?checkout=cancelled`,
        'line_items[0][price]': priceId,
        'line_items[0][quantity]': '1',
        'subscription_data[trial_period_days]': '7'
    }).toString();

    return new Promise((resolve, reject) => {
        const request = https.request({
            method: 'POST',
            hostname: 'api.stripe.com',
            path: '/v1/checkout/sessions',
            headers: {
                Authorization: `Bearer ${secretKey}`,
                'Content-Type': 'application/x-www-form-urlencoded',
                'Content-Length': Buffer.byteLength(payload)
            }
        }, response => {
            let body = '';
            response.on('data', chunk => body += chunk);
            response.on('end', () => {
                const parsed = JSON.parse(body);
                if (response.statusCode >= 400) {
                    reject(new Error(parsed.error?.message || 'Stripe checkout failed'));
                    return;
                }

                resolve(parsed);
            });
        });

        request.on('error', reject);
        request.write(payload);
        request.end();
    });
}

module.exports = { createStripeCheckoutSession };
