const { replaceUserProfiles } = require('../services/profile-service');

async function saveProfiles({ user, body }) {
    try {
        const profiles = await replaceUserProfiles(user.id, body.profiles);
        return { status: 200, body: { profiles } };
    } catch (error) {
        if (error.status) {
            return { status: error.status, body: { error: error.message } };
        }

        throw error;
    }
}

module.exports = { saveProfiles };
