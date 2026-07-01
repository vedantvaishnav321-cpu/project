const assert = require('assert');

process.env.DB_HOST = process.env.DB_HOST || '127.0.0.1';
process.env.DB_USER = process.env.DB_USER || 'unit_test';
process.env.DB_NAME = process.env.DB_NAME || 'unit_test';

const { getJwtSecret, hashPassword, verifyAuthToken, verifyPassword } = require('../server/services/auth-service');
const { validateAuthInput } = require('../server/utils/input-validation');
const { createRateLimiter, getAllowedOrigins } = require('../server/middleware/security-middleware');

function mockResponse() {
    return {
        headers: {},
        statusCode: 200,
        body: null,
        setHeader(name, value) {
            this.headers[name] = value;
        },
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
}

function runLimiter(limiter, ip = '127.0.0.1') {
    let nextCalled = false;
    const req = { ip, socket: { remoteAddress: ip } };
    const res = mockResponse();

    limiter(req, res, () => {
        nextCalled = true;
    });

    return { nextCalled, res };
}

const originalJwtSecret = process.env.JWT_SECRET;
const originalCorsOrigins = process.env.CORS_ORIGINS;

try {
    delete process.env.JWT_SECRET;
    assert.throws(() => getJwtSecret(), /JWT_SECRET/);

    process.env.JWT_SECRET = 'unit-test-secret-with-more-than-32-characters';
    assert.strictEqual(getJwtSecret(), process.env.JWT_SECRET);

    const passwordHash = hashPassword('correct-password');
    assert.strictEqual(verifyPassword('correct-password', passwordHash), true);
    assert.strictEqual(verifyPassword('wrong-password', passwordHash), false);

    assert.strictEqual(verifyAuthToken('not-a-token'), null);

    const invalidAuth = validateAuthInput({
        name: 'A',
        email: 'bad-email',
        password: 'short'
    }, { requireName: true });
    assert.ok(invalidAuth.errors.length >= 3);

    const validAuth = validateAuthInput({
        name: ' Test User ',
        email: ' USER@Example.COM ',
        password: 'strong-password'
    }, { requireName: true });
    assert.deepStrictEqual(validAuth.errors, []);
    assert.strictEqual(validAuth.value.name, 'Test User');
    assert.strictEqual(validAuth.value.email, 'user@example.com');

    process.env.CORS_ORIGINS = 'https://app.example.com, https://admin.example.com';
    assert.deepStrictEqual(getAllowedOrigins(), ['https://app.example.com', 'https://admin.example.com']);

    const limiter = createRateLimiter({ windowMs: 60000, max: 2, message: 'Limited.' });
    assert.strictEqual(runLimiter(limiter).nextCalled, true);
    assert.strictEqual(runLimiter(limiter).nextCalled, true);
    const limited = runLimiter(limiter);
    assert.strictEqual(limited.nextCalled, false);
    assert.strictEqual(limited.res.statusCode, 429);
    assert.strictEqual(limited.res.body.error, 'Limited.');

    console.log('All unit tests passed.');
} finally {
    if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
    } else {
        process.env.JWT_SECRET = originalJwtSecret;
    }

    if (originalCorsOrigins === undefined) {
        delete process.env.CORS_ORIGINS;
    } else {
        process.env.CORS_ORIGINS = originalCorsOrigins;
    }
}
