const pool = require('../database/db');

async function recordLogin(userId) {
    await pool.query(
        `INSERT INTO login_history (user_id, login_time, logout_time, status)
         VALUES (?, NOW(), NULL, ?)`,
        [userId, 'logged_in']
    );
}

async function recordLogout(userId) {
    await pool.query(
        `UPDATE login_history
         SET logout_time = NOW(), status = ?
         WHERE user_id = ? AND logout_time IS NULL
         ORDER BY login_time DESC
         LIMIT 1`,
        ['logged_out', userId]
    );
}

module.exports = { recordLogin, recordLogout };
