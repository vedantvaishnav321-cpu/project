const pool = require('../database/db');

async function columnExists(tableName, columnName) {
    const [rows] = await pool.query(
        `SELECT COLUMN_NAME
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = ?
           AND COLUMN_NAME = ?
         LIMIT 1`,
        [tableName, columnName]
    );

    return rows.length > 0;
}

async function addColumnIfMissing(tableName, columnName, definition) {
    if (await columnExists(tableName, columnName)) return;
    await pool.query(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
}

async function ensurePersistenceSchema() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS progress_entries (
            id CHAR(36) NOT NULL,
            user_id CHAR(36) NOT NULL,
            workout_date DATE NOT NULL,
            workout_type VARCHAR(120) NOT NULL,
            duration_minutes INT NOT NULL,
            calories_burned INT NULL,
            consumed_calories INT NULL,
            notes TEXT NULL,
            entry_data JSON NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY idx_progress_entries_user_id (user_id),
            KEY idx_progress_entries_workout_date (workout_date),
            CONSTRAINT fk_progress_entries_user
                FOREIGN KEY (user_id) REFERENCES users (id)
                ON DELETE CASCADE
                ON UPDATE CASCADE
        ) ENGINE=InnoDB
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS shares (
            id CHAR(36) NOT NULL,
            user_id CHAR(36) NOT NULL,
            plan_type VARCHAR(60) NOT NULL DEFAULT 'program',
            plan_data JSON NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY idx_shares_user_id (user_id),
            CONSTRAINT fk_shares_user
                FOREIGN KEY (user_id) REFERENCES users (id)
                ON DELETE CASCADE
                ON UPDATE CASCADE
        ) ENGINE=InnoDB
    `);

    await addColumnIfMissing('assessments', 'assessment_data', 'JSON NULL');
    await addColumnIfMissing('assessments', 'recommendations', 'JSON NULL');
    await addColumnIfMissing('assessments', 'diet_preference', 'JSON NULL');
    await addColumnIfMissing('assessments', 'program_completion', 'JSON NULL');
}

module.exports = { ensurePersistenceSchema };
