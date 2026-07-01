const DEFAULT_ALLOWED_ORIGINS = [
    'http://127.0.0.1:8000',
    'http://localhost:8000',
    'http://127.0.0.1:5500',
    'http://localhost:5500'
];

function parseAllowedOrigins(value) {
    return String(value || '')
        .split(',')
        .map(origin => origin.trim())
        .filter(Boolean);
}

function getAllowedOrigins() {
    const configuredOrigins = parseAllowedOrigins(process.env.CORS_ORIGINS);
    return configuredOrigins.length ? configuredOrigins : DEFAULT_ALLOWED_ORIGINS;
}

function createCorsOptions() {
    const allowedOrigins = getAllowedOrigins();

    return {
        origin(origin, callback) {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
                return;
            }

            callback(new Error('Origin is not allowed by CORS policy.'));
        },
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        maxAge: 600
    };
}

function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', [
        "default-src 'self'",
        "base-uri 'self'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        "img-src 'self' data: https:",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline'",
        "connect-src 'self' http://127.0.0.1:8000 http://localhost:8000"
    ].join('; '));
    next();
}

function getClientKey(req) {
    return req.ip || req.socket?.remoteAddress || 'unknown';
}

function createRateLimiter({ windowMs, max, message }) {
    const hits = new Map();

    return function rateLimiter(req, res, next) {
        const now = Date.now();
        const key = getClientKey(req);
        const record = hits.get(key) || { count: 0, resetAt: now + windowMs };

        if (record.resetAt <= now) {
            record.count = 0;
            record.resetAt = now + windowMs;
        }

        record.count += 1;
        hits.set(key, record);

        res.setHeader('RateLimit-Limit', String(max));
        res.setHeader('RateLimit-Remaining', String(Math.max(max - record.count, 0)));
        res.setHeader('RateLimit-Reset', String(Math.ceil(record.resetAt / 1000)));

        if (record.count > max) {
            res.setHeader('Retry-After', String(Math.ceil((record.resetAt - now) / 1000)));
            res.status(429).json({ error: message || 'Too many requests. Please try again soon.' });
            return;
        }

        next();
    };
}

function requestLogger(req, res, next) {
    const startedAt = Date.now();

    res.on('finish', () => {
        if (res.statusCode >= 400) {
            console.warn('[request failed]', {
                method: req.method,
                path: req.originalUrl,
                status: res.statusCode,
                durationMs: Date.now() - startedAt,
                ip: getClientKey(req)
            });
        }
    });

    next();
}

function requireJsonBody(req, res, next) {
    if (['POST', 'PUT', 'PATCH'].includes(req.method) && !req.is('application/json')) {
        res.status(415).json({ error: 'Requests with a body must use application/json.' });
        return;
    }

    if (req.body && (Array.isArray(req.body) || typeof req.body !== 'object')) {
        res.status(400).json({ error: 'Request body must be a JSON object.' });
        return;
    }

    next();
}

module.exports = {
    createCorsOptions,
    createRateLimiter,
    getAllowedOrigins,
    requestLogger,
    requireJsonBody,
    securityHeaders
};
