const { publicUser } = require('../services/auth-service');
const { getUserProfiles } = require('../services/profile-service');
const { getUserProgress } = require('../services/progress-service');
const { getUserSubscriptions } = require('../services/subscription-service');

async function getCurrentUser({ user }) {
    const [profiles, progress, subscriptions] = await Promise.all([
        getUserProfiles(user.id),
        getUserProgress(user.id),
        getUserSubscriptions(user.id)
    ]);

    return {
        status: 200,
        body: {
            user: publicUser(user),
            profiles,
            progress,
            subscriptions
        }
    };
}

module.exports = { getCurrentUser };
