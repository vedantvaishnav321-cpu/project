const crypto = require('crypto');
const { createAuthToken, hashPassword, publicUser, verifyPassword } = require('../services/auth-service');
const { recordLogin, recordLogout } = require('../services/login-history-service');
const { createUser, findUserByEmail } = require('../services/user-service');
const { validateAuthInput } = require('../utils/input-validation');

async function signup({ body }) {
    const validation = validateAuthInput(body, { requireName: true });

    if (validation.errors.length) {
        return { status: 400, body: { error: validation.errors.join(' ') } };
    }

    const { email, name, password } = validation.value;
    const existingUser = await findUserByEmail(email);
    if (existingUser) {
        return { status: 409, body: { error: 'An account already exists for this email.' } };
    }

    const user = {
        id: crypto.randomUUID(),
        name,
        email,
        passwordHash: hashPassword(password)
    };

    try {
        await createUser(user);
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return { status: 409, body: { error: 'An account already exists for this email.' } };
        }

        throw error;
    }

    await recordLogin(user.id);
    const token = createAuthToken(user);

    return { status: 201, body: { token, user: publicUser(user) } };
}

async function login({ body }) {
    const validation = validateAuthInput(body);

    if (validation.errors.length) {
        return { status: 400, body: { error: validation.errors.join(' ') } };
    }

    const { email, password } = validation.value;
    const user = await findUserByEmail(email);

    if (!user || !verifyPassword(password, user.passwordHash)) {
        return { status: 401, body: { error: 'Invalid email or password.' } };
    }

    await recordLogin(user.id);
    const token = createAuthToken(user);

    return { status: 200, body: { token, user: publicUser(user) } };
}

async function logout({ user }) {
    await recordLogout(user.id);

    return { status: 200, body: { message: 'Logged out successfully.' } };
}

module.exports = { login, logout, signup };
