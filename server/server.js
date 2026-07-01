const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { createApiRouter } = require('./routes/api-routes');
const { getJwtSecret } = require('./services/auth-service');
const {
    createCorsOptions,
    createRateLimiter,
    requestLogger,
    requireJsonBody,
    securityHeaders
} = require('./middleware/security-middleware');

const root = path.resolve(__dirname, '..');
const publicRoot = path.join(root, 'public');
const pagesRoot = path.join(publicRoot, 'pages');
const serverDataRoot = path.join(__dirname, 'data');

function isInside(filePath, parentPath) {
    const relativePath = path.relative(parentPath, filePath);
    return relativePath === '' || (!relativePath.startsWith('..') && !path.isAbsolute(relativePath));
}

function resolveStaticPath(urlPathname) {
    const requestedPath = decodeURIComponent(urlPathname === '/' ? '/index.html' : urlPathname);

    if (requestedPath.startsWith('/css/') || requestedPath.startsWith('/js/')) {
        return path.resolve(publicRoot, requestedPath.slice(1));
    }

    if (requestedPath.startsWith('/data/')) {
        return path.resolve(publicRoot, requestedPath.slice(1));
    }

    if (requestedPath.endsWith('.html')) {
        return path.resolve(pagesRoot, requestedPath.slice(1));
    }

    return path.resolve(publicRoot, requestedPath.slice(1));
}

function sendStatic(req, res) {
    const filePath = resolveStaticPath(req.path);
    const allowedRoots = [publicRoot, pagesRoot, serverDataRoot];

    if (!allowedRoots.some(allowedRoot => isInside(filePath, allowedRoot))) {
        res.status(403).send('Forbidden');
        return;
    }

    fs.access(filePath, fs.constants.R_OK, error => {
        if (error) {
            res.status(404).send('Not found');
            return;
        }

        res.sendFile(filePath);
    });
}

function createAppServer() {
    const app = express();
    const port = Number(process.env.PORT || 8000);
    const origin = `http://127.0.0.1:${port}`;
    const corsOptions = createCorsOptions();

    getJwtSecret();

    app.disable('x-powered-by');
    app.set('trust proxy', 1);
    app.use(securityHeaders);
    app.use(requestLogger);
    app.use(cors(corsOptions));
    app.options(/.*/, cors(corsOptions));
    app.use(express.json({ limit: '100kb' }));
    app.use(requireJsonBody);
    app.use('/api/auth', createRateLimiter({
        windowMs: 15 * 60 * 1000,
        max: 20,
        message: 'Too many sign-in attempts. Please wait a few minutes and try again.'
    }));
    app.use('/api', createRateLimiter({
        windowMs: 60 * 1000,
        max: 120,
        message: 'Too many API requests. Please slow down and try again.'
    }));
    app.use('/api', createApiRouter(origin));
    app.use(sendStatic);

    app.use((error, req, res, next) => {
        console.error('[server error]', {
            method: req.method,
            path: req.originalUrl,
            message: error.message,
            code: error.code
        });

        if (error.type === 'entity.too.large') {
            res.status(413).json({ error: 'Request body is too large.' });
            return;
        }

        if (error.message && error.message.includes('CORS')) {
            res.status(403).json({ error: 'Origin is not allowed.' });
            return;
        }

        res.status(500).json({ error: 'An unexpected server error occurred.' });
    });

    return app;
}

module.exports = { createAppServer, resolveStaticPath };
