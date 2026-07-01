const express = require('express');
const { createAuthMiddleware } = require('../middleware/auth-middleware');
const authController = require('../controllers/auth-controller');
const paymentController = require('../controllers/payment-controller');
const profileController = require('../controllers/profile-controller');
const dietPlanController = require('../controllers/diet-plan-controller');
const progressController = require('../controllers/progress-controller');
const shareController = require('../controllers/share-controller');
const subscriptionController = require('../controllers/subscription-controller');
const userController = require('../controllers/user-controller');
const { ensurePersistenceSchema } = require('../services/schema-service');

let schemaReadyPromise = null;

function ensureSchemaReady() {
    if (!schemaReadyPromise) {
        schemaReadyPromise = ensurePersistenceSchema().catch(error => {
            schemaReadyPromise = null;
            throw error;
        });
    }

    return schemaReadyPromise;
}

function sendResult(res, result) {
    res.status(result.status).json(result.body);
}

function getRequestUrl(req, origin) {
    return new URL(req.originalUrl, origin);
}

function createApiRouter(origin) {
    const router = express.Router();

    router.use(async (req, res, next) => {
        try {
            await ensureSchemaReady();
            next();
        } catch (error) {
            next(error);
        }
    });

    router.get('/health/db', async (req, res, next) => {
        try {
            const healthController = require('../controllers/health-controller');
            const result = await healthController.checkDatabase();
            sendResult(res, result);
        } catch (error) {
            next(error);
        }
    });

    router.get('/share', (req, res, next) => {
        try {
            const url = getRequestUrl(req, origin);
            Promise.resolve(shareController.getShare({ url }))
                .then(result => sendResult(res, result))
                .catch(next);
        } catch (error) {
            next(error);
        }
    });

    router.post('/auth/signup', async (req, res, next) => {
        try {
            const result = await authController.signup({ body: req.body || {} });
            sendResult(res, result);
        } catch (error) {
            next(error);
        }
    });

    router.post('/auth/login', async (req, res, next) => {
        try {
            const result = await authController.login({ body: req.body || {} });
            sendResult(res, result);
        } catch (error) {
            next(error);
        }
    });

    router.use(createAuthMiddleware({ origin, getRequestUrl }));

    router.post('/auth/logout', async (req, res, next) => {
        try {
            const result = await authController.logout(req.apiContext);
            sendResult(res, result);
        } catch (error) {
            next(error);
        }
    });

    router.get('/me', (req, res, next) => {
        try {
            Promise.resolve(userController.getCurrentUser(req.apiContext))
                .then(result => sendResult(res, result))
                .catch(next);
        } catch (error) {
            next(error);
        }
    });

    router.post('/profiles', async (req, res, next) => {
        try {
            const result = await profileController.saveProfiles(req.apiContext);
            sendResult(res, result);
        } catch (error) {
            next(error);
        }
    });

    router.get('/diet-plans/latest', async (req, res, next) => {
        try {
            const result = await dietPlanController.getLatest(req.apiContext);
            sendResult(res, result);
        } catch (error) {
            next(error);
        }
    });

    router.post('/diet-plans', async (req, res, next) => {
        try {
            const result = await dietPlanController.createDietPlan(req.apiContext);
            sendResult(res, result);
        } catch (error) {
            next(error);
        }
    });

    router.post('/progress', async (req, res, next) => {
        try {
            const result = await progressController.addProgress(req.apiContext);
            sendResult(res, result);
        } catch (error) {
            next(error);
        }
    });

    router.post('/share', async (req, res, next) => {
        try {
            const result = await shareController.createShare(req.apiContext);
            sendResult(res, result);
        } catch (error) {
            next(error);
        }
    });

    router.post('/payments/checkout', async (req, res, next) => {
        try {
            const result = await paymentController.startCheckout(req.apiContext);
            sendResult(res, result);
        } catch (error) {
            next(error);
        }
    });

    router.post('/subscriptions/cancel', async (req, res, next) => {
        try {
            const result = await subscriptionController.cancelSubscription(req.apiContext);
            sendResult(res, result);
        } catch (error) {
            next(error);
        }
    });

    router.use((req, res) => {
        res.status(404).json({ error: 'API route not found.' });
    });

    router.use((error, req, res, next) => {
        console.error('[api error]', {
            method: req.method,
            path: req.path,
            message: error.message,
            code: error.code,
            status: error.status
        });

        const status = Number.isInteger(error.status) ? error.status : 500;
        res.status(status).json({
            error: status >= 500 ? 'The server could not complete the request.' : error.message
        });
    });

    return router;
}

module.exports = { createApiRouter };
