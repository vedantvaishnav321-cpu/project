const mysql = require('mysql2/promise');

function requireEnv(name) {
    const value = process.env[name];
    if (value === undefined || value === '') {
        throw new Error(`Missing required environment variable: ${name}`);
    }

    return value;
}

function optionalNumber(name, fallback) {
    const value = process.env[name];
    if (value === undefined || value === '') return fallback;

    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`${name} must be a positive integer.`);
    }

    return parsed;
}

const pool = mysql.createPool({
    host: requireEnv('DB_HOST'),
    port: optionalNumber('DB_PORT', 3306),
    user: requireEnv('DB_USER'),
    password: process.env.DB_PASSWORD || '',
    database: requireEnv('DB_NAME'),
    waitForConnections: true,
    connectionLimit: optionalNumber('DB_CONNECTION_LIMIT', 10),
    queueLimit: 0
});

module.exports = pool;
