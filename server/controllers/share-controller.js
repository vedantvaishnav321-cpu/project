const shareService = require('../services/share-service');

async function getShare({ url }) {
    const id = String(url.searchParams.get('id') || '').trim();
    if (!/^[a-f0-9-]{36}$/i.test(id)) {
        return { status: 400, body: { error: 'Shared plan id is invalid.' } };
    }

    const share = await shareService.getShareById(id);
    if (!share) {
        return { status: 404, body: { error: 'Shared plan not found.' } };
    }

    return {
        status: 200,
        body: {
            planType: share.planType,
            plan: share.plan,
            createdAt: share.createdAt
        }
    };
}

async function createShare({ user, body }) {
    const planType = String(body.planType || 'program').trim().slice(0, 40);
    const plan = body.plan || {};

    if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
        return { status: 400, body: { error: 'Share payload must include a plan object.' } };
    }

    const share = await shareService.createShare(user.id, {
        planType,
        plan
    });

    return { status: 201, body: { url: `/shared.html?id=${share.id}` } };
}

module.exports = { createShare, getShare };
