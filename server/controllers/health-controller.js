const pool = require('../database/db');

async function checkDatabase() {
    await pool.query('SELECT 1');

    return {
        status: 200,
        body: { status: 'Database connected' }
    };
}

module.exports = { checkDatabase };
