const { getSessionUser } = require('../services/auth-service');

function createAuthMiddleware({ origin, getRequestUrl }) {
    return async function authMiddleware(req, res, next) {
        try {
            const user = await getSessionUser(req);

            if (!user) {
                res.status(401).json({ error: 'Sign in to continue.' });
                return;
            }

            req.apiContext = {
                user,
                body: req.body || {},
                url: getRequestUrl(req, origin),
                origin
            };

            next();
        } catch (error) {
            next(error);
        }
    };
}

module.exports = { createAuthMiddleware };
