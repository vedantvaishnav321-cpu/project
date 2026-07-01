const pool = require('../database/db');

async function findUserByEmail(email) {
    const [rows] = await pool.query(
        `SELECT id, name, email, password_hash AS passwordHash
         FROM users
         WHERE email = ?
         LIMIT 1`,
        [email]
    );

    return rows[0] || null;
}

async function findUserById(id) {
    const [rows] = await pool.query(
        `SELECT id, name, email, password_hash AS passwordHash
         FROM users
         WHERE id = ?
         LIMIT 1`,
        [id]
    );

    return rows[0] || null;
}

async function createUser(user) {
    await pool.query(
        `INSERT INTO users (id, name, email, password_hash)
         VALUES (?, ?, ?, ?)`,
        [user.id, user.name, user.email, user.passwordHash]
    );

    return user;
}

module.exports = { createUser, findUserByEmail, findUserById };
