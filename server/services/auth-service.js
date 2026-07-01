const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { findUserById } = require('./user-service');

const JWT_EXPIRES_IN = '14d';

function getJwtSecret() {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        throw new Error('JWT_SECRET must be set to a secret value with at least 32 characters.');
    }

    return process.env.JWT_SECRET;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
    const hash = crypto.pbkdf2Sync(password, salt, 120000, 32, 'sha256').toString('hex');
    return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
    const [salt, hash] = storedHash.split(':');
    return hashPassword(password, salt).split(':')[1] === hash;
}

function createAuthToken(user) {
    return jwt.sign(
        { sub: user.id },
        getJwtSecret(),
        { expiresIn: JWT_EXPIRES_IN }
    );
}

function publicUser(user) {
    return { id: user.id, name: user.name, email: user.email };
}

function getBearerToken(req) {
    const auth = req.headers.authorization || '';
    return auth.startsWith('Bearer ') ? auth.slice(7) : '';
}

function verifyAuthToken(token) {
    if (!token) return null;

    try {
        return jwt.verify(token, getJwtSecret());
    } catch (error) {
        return null;
    }
}

async function getSessionUser(req) {
    const token = getBearerToken(req);
    const payload = verifyAuthToken(token);
    if (!payload?.sub) return null;

    return findUserById(payload.sub);
}

module.exports = {
    createAuthToken,
    getJwtSecret,
    getSessionUser,
    hashPassword,
    publicUser,
    verifyAuthToken,
    verifyPassword
};
