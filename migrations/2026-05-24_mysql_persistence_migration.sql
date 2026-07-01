-- Safe persistence migration for the existing fitness_app database.
-- Intended for MySQL Workbench.
--
-- This migration is idempotent: it creates missing tables, adds missing columns,
-- adds missing indexes, and adds foreign keys only when existing data permits it.
-- It does not drop databases, drop tables, or delete existing data.

CREATE DATABASE IF NOT EXISTS fitness_app
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE fitness_app;

DELIMITER $$

DROP PROCEDURE IF EXISTS add_column_if_missing $$
CREATE PROCEDURE add_column_if_missing(
    IN table_name_in VARCHAR(64),
    IN column_name_in VARCHAR(64),
    IN column_definition_in TEXT
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = table_name_in
          AND COLUMN_NAME = column_name_in
    ) THEN
        SET @ddl = CONCAT(
            'ALTER TABLE `', table_name_in,
            '` ADD COLUMN `', column_name_in, '` ',
            column_definition_in
        );
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DROP PROCEDURE IF EXISTS add_index_if_missing $$
CREATE PROCEDURE add_index_if_missing(
    IN table_name_in VARCHAR(64),
    IN index_name_in VARCHAR(64),
    IN index_definition_in TEXT
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = table_name_in
          AND INDEX_NAME = index_name_in
    ) THEN
        SET @ddl = CONCAT(
            'ALTER TABLE `', table_name_in,
            '` ADD INDEX `', index_name_in, '` ',
            index_definition_in
        );
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DROP PROCEDURE IF EXISTS add_fk_if_safe $$
CREATE PROCEDURE add_fk_if_safe(
    IN table_name_in VARCHAR(64),
    IN constraint_name_in VARCHAR(64),
    IN column_name_in VARCHAR(64),
    IN parent_table_name_in VARCHAR(64),
    IN parent_column_name_in VARCHAR(64),
    IN on_delete_action_in VARCHAR(30)
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = table_name_in
          AND CONSTRAINT_NAME = constraint_name_in
          AND CONSTRAINT_TYPE = 'FOREIGN KEY'
    ) THEN
        SET @orphan_sql = CONCAT(
            'SELECT COUNT(*) INTO @orphan_count ',
            'FROM `', table_name_in, '` child ',
            'LEFT JOIN `', parent_table_name_in, '` parent ',
            'ON child.`', column_name_in, '` = parent.`', parent_column_name_in, '` ',
            'WHERE child.`', column_name_in, '` IS NOT NULL ',
            'AND parent.`', parent_column_name_in, '` IS NULL'
        );
        PREPARE stmt FROM @orphan_sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;

        IF @orphan_count = 0 THEN
            SET @ddl = CONCAT(
                'ALTER TABLE `', table_name_in,
                '` ADD CONSTRAINT `', constraint_name_in,
                '` FOREIGN KEY (`', column_name_in,
                '`) REFERENCES `', parent_table_name_in,
                '` (`', parent_column_name_in,
                '`) ON DELETE ', on_delete_action_in,
                ' ON UPDATE CASCADE'
            );
            PREPARE stmt FROM @ddl;
            EXECUTE stmt;
            DEALLOCATE PREPARE stmt;
        ELSE
            SELECT CONCAT(
                'Skipped foreign key ', constraint_name_in,
                ' because ', @orphan_count,
                ' existing rows would violate it.'
            ) AS migration_notice;
        END IF;
    END IF;
END $$

DELIMITER ;

CREATE TABLE IF NOT EXISTS users (
    id CHAR(36) NOT NULL,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CALL add_column_if_missing('users', 'name', 'VARCHAR(120) NULL');
CALL add_column_if_missing('users', 'email', 'VARCHAR(255) NULL');
CALL add_column_if_missing('users', 'password_hash', 'VARCHAR(255) NULL');
CALL add_column_if_missing('users', 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('users', 'updated_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CREATE TABLE IF NOT EXISTS assessments (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    profile_name VARCHAR(120) NOT NULL DEFAULT 'Primary',
    age INT NOT NULL,
    height_cm INT NOT NULL,
    weight_kg DECIMAL(5,2) NOT NULL,
    goal ENUM('weight-loss', 'muscle-gain', 'endurance', 'flexibility', 'general-fitness', 'maintenance') NOT NULL,
    activity_level ENUM('sedentary', 'light', 'moderate', 'active', 'very-active') NOT NULL,
    bmi DECIMAL(4,1) NOT NULL,
    bmi_status VARCHAR(60) NOT NULL,
    bmr INT NULL,
    tdee INT NULL,
    target_calories INT NOT NULL,
    diet_type VARCHAR(60) NULL,
    daily_budget DECIMAL(10,2) NULL,
    assessment_data JSON NULL,
    recommendations JSON NULL,
    diet_preference JSON NULL,
    program_completion JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_assessments_user_id (user_id)
) ENGINE=InnoDB;

CALL add_column_if_missing('assessments', 'user_id', 'CHAR(36) NULL');
CALL add_column_if_missing('assessments', 'profile_name', 'VARCHAR(120) NOT NULL DEFAULT ''Primary''');
CALL add_column_if_missing('assessments', 'age', 'INT NULL');
CALL add_column_if_missing('assessments', 'height_cm', 'INT NULL');
CALL add_column_if_missing('assessments', 'weight_kg', 'DECIMAL(5,2) NULL');
CALL add_column_if_missing('assessments', 'goal', 'VARCHAR(60) NULL');
CALL add_column_if_missing('assessments', 'activity_level', 'VARCHAR(60) NULL');
CALL add_column_if_missing('assessments', 'bmi', 'DECIMAL(4,1) NULL');
CALL add_column_if_missing('assessments', 'bmi_status', 'VARCHAR(60) NULL');
CALL add_column_if_missing('assessments', 'bmr', 'INT NULL');
CALL add_column_if_missing('assessments', 'tdee', 'INT NULL');
CALL add_column_if_missing('assessments', 'target_calories', 'INT NULL');
CALL add_column_if_missing('assessments', 'diet_type', 'VARCHAR(60) NULL');
CALL add_column_if_missing('assessments', 'daily_budget', 'DECIMAL(10,2) NULL');
CALL add_column_if_missing('assessments', 'assessment_data', 'JSON NULL');
CALL add_column_if_missing('assessments', 'recommendations', 'JSON NULL');
CALL add_column_if_missing('assessments', 'diet_preference', 'JSON NULL');
CALL add_column_if_missing('assessments', 'program_completion', 'JSON NULL');
CALL add_column_if_missing('assessments', 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('assessments', 'updated_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
CALL add_index_if_missing('assessments', 'idx_assessments_user_id', '(user_id)');
CALL add_fk_if_safe('assessments', 'fk_assessments_user', 'user_id', 'users', 'id', 'CASCADE');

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
    KEY idx_progress_entries_workout_date (workout_date)
) ENGINE=InnoDB;

CALL add_column_if_missing('progress_entries', 'user_id', 'CHAR(36) NULL');
CALL add_column_if_missing('progress_entries', 'workout_date', 'DATE NULL');
CALL add_column_if_missing('progress_entries', 'workout_type', 'VARCHAR(120) NULL');
CALL add_column_if_missing('progress_entries', 'duration_minutes', 'INT NULL');
CALL add_column_if_missing('progress_entries', 'calories_burned', 'INT NULL');
CALL add_column_if_missing('progress_entries', 'consumed_calories', 'INT NULL');
CALL add_column_if_missing('progress_entries', 'notes', 'TEXT NULL');
CALL add_column_if_missing('progress_entries', 'entry_data', 'JSON NULL');
CALL add_column_if_missing('progress_entries', 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('progress_entries', 'updated_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
CALL add_index_if_missing('progress_entries', 'idx_progress_entries_user_id', '(user_id)');
CALL add_index_if_missing('progress_entries', 'idx_progress_entries_workout_date', '(workout_date)');
CALL add_fk_if_safe('progress_entries', 'fk_progress_entries_user', 'user_id', 'users', 'id', 'CASCADE');

CREATE TABLE IF NOT EXISTS shares (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    plan_type VARCHAR(60) NOT NULL DEFAULT 'program',
    plan_data JSON NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_shares_user_id (user_id)
) ENGINE=InnoDB;

CALL add_column_if_missing('shares', 'user_id', 'CHAR(36) NULL');
CALL add_column_if_missing('shares', 'plan_type', 'VARCHAR(60) NOT NULL DEFAULT ''program''');
CALL add_column_if_missing('shares', 'plan_data', 'JSON NULL');
CALL add_column_if_missing('shares', 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_index_if_missing('shares', 'idx_shares_user_id', '(user_id)');
CALL add_fk_if_safe('shares', 'fk_shares_user', 'user_id', 'users', 'id', 'CASCADE');

CREATE TABLE IF NOT EXISTS workout_plans (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    assessment_id CHAR(36) NULL,
    plan_name VARCHAR(160) NOT NULL,
    goal VARCHAR(60) NOT NULL,
    difficulty ENUM('beginner', 'intermediate', 'advanced') NULL,
    focus VARCHAR(255) NULL,
    weekly_load VARCHAR(255) NULL,
    plan_data JSON NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_workout_plans_user_id (user_id),
    KEY idx_workout_plans_assessment_id (assessment_id)
) ENGINE=InnoDB;

CALL add_column_if_missing('workout_plans', 'user_id', 'CHAR(36) NULL');
CALL add_column_if_missing('workout_plans', 'assessment_id', 'CHAR(36) NULL');
CALL add_column_if_missing('workout_plans', 'plan_name', 'VARCHAR(160) NULL');
CALL add_column_if_missing('workout_plans', 'goal', 'VARCHAR(60) NULL');
CALL add_column_if_missing('workout_plans', 'difficulty', 'VARCHAR(30) NULL');
CALL add_column_if_missing('workout_plans', 'focus', 'VARCHAR(255) NULL');
CALL add_column_if_missing('workout_plans', 'weekly_load', 'VARCHAR(255) NULL');
CALL add_column_if_missing('workout_plans', 'plan_data', 'JSON NULL');
CALL add_column_if_missing('workout_plans', 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('workout_plans', 'updated_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
CALL add_index_if_missing('workout_plans', 'idx_workout_plans_user_id', '(user_id)');
CALL add_index_if_missing('workout_plans', 'idx_workout_plans_assessment_id', '(assessment_id)');
CALL add_fk_if_safe('workout_plans', 'fk_workout_plans_user', 'user_id', 'users', 'id', 'CASCADE');
CALL add_fk_if_safe('workout_plans', 'fk_workout_plans_assessment', 'assessment_id', 'assessments', 'id', 'SET NULL');

CREATE TABLE IF NOT EXISTS diet_plans (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    assessment_id CHAR(36) NULL,
    plan_name VARCHAR(160) NOT NULL,
    diet_type VARCHAR(60) NOT NULL,
    budget_tier ENUM('low', 'medium', 'high') NULL,
    daily_budget DECIMAL(10,2) NULL,
    daily_calories INT NOT NULL,
    protein_grams INT NULL,
    carbs_grams INT NULL,
    fat_grams INT NULL,
    plan_data JSON NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_diet_plans_user_id (user_id),
    KEY idx_diet_plans_assessment_id (assessment_id)
) ENGINE=InnoDB;

CALL add_column_if_missing('diet_plans', 'user_id', 'CHAR(36) NULL');
CALL add_column_if_missing('diet_plans', 'assessment_id', 'CHAR(36) NULL');
CALL add_column_if_missing('diet_plans', 'plan_name', 'VARCHAR(160) NULL');
CALL add_column_if_missing('diet_plans', 'diet_type', 'VARCHAR(60) NULL');
CALL add_column_if_missing('diet_plans', 'budget_tier', 'VARCHAR(30) NULL');
CALL add_column_if_missing('diet_plans', 'daily_budget', 'DECIMAL(10,2) NULL');
CALL add_column_if_missing('diet_plans', 'daily_calories', 'INT NULL');
CALL add_column_if_missing('diet_plans', 'protein_grams', 'INT NULL');
CALL add_column_if_missing('diet_plans', 'carbs_grams', 'INT NULL');
CALL add_column_if_missing('diet_plans', 'fat_grams', 'INT NULL');
CALL add_column_if_missing('diet_plans', 'plan_data', 'JSON NULL');
CALL add_column_if_missing('diet_plans', 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('diet_plans', 'updated_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
CALL add_index_if_missing('diet_plans', 'idx_diet_plans_user_id', '(user_id)');
CALL add_index_if_missing('diet_plans', 'idx_diet_plans_assessment_id', '(assessment_id)');
CALL add_fk_if_safe('diet_plans', 'fk_diet_plans_user', 'user_id', 'users', 'id', 'CASCADE');
CALL add_fk_if_safe('diet_plans', 'fk_diet_plans_assessment', 'assessment_id', 'assessments', 'id', 'SET NULL');

CREATE TABLE IF NOT EXISTS subscriptions (
    id VARCHAR(255) NOT NULL,
    user_id CHAR(36) NOT NULL,
    plan_name ENUM('Basic', 'Premium', 'Elite') NOT NULL,
    provider VARCHAR(60) NOT NULL DEFAULT 'stripe',
    provider_customer_id VARCHAR(255) NULL,
    provider_subscription_id VARCHAR(255) NULL,
    status ENUM('checkout_started', 'trialing', 'active', 'past_due', 'cancelled', 'expired') NOT NULL,
    trial_ends_at DATETIME NULL,
    current_period_ends_at DATETIME NULL,
    cancelled_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_subscriptions_user_id (user_id),
    KEY idx_subscriptions_status (status)
) ENGINE=InnoDB;

CALL add_column_if_missing('subscriptions', 'user_id', 'CHAR(36) NULL');
CALL add_column_if_missing('subscriptions', 'plan_name', 'VARCHAR(60) NULL');
CALL add_column_if_missing('subscriptions', 'provider', 'VARCHAR(60) NOT NULL DEFAULT ''stripe''');
CALL add_column_if_missing('subscriptions', 'provider_customer_id', 'VARCHAR(255) NULL');
CALL add_column_if_missing('subscriptions', 'provider_subscription_id', 'VARCHAR(255) NULL');
CALL add_column_if_missing('subscriptions', 'status', 'VARCHAR(60) NULL');
CALL add_column_if_missing('subscriptions', 'trial_ends_at', 'DATETIME NULL');
CALL add_column_if_missing('subscriptions', 'current_period_ends_at', 'DATETIME NULL');
CALL add_column_if_missing('subscriptions', 'cancelled_at', 'DATETIME NULL');
CALL add_column_if_missing('subscriptions', 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('subscriptions', 'updated_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
CALL add_index_if_missing('subscriptions', 'idx_subscriptions_user_id', '(user_id)');
CALL add_index_if_missing('subscriptions', 'idx_subscriptions_status', '(status)');
CALL add_fk_if_safe('subscriptions', 'fk_subscriptions_user', 'user_id', 'users', 'id', 'CASCADE');

CREATE TABLE IF NOT EXISTS login_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    login_time DATETIME NOT NULL,
    logout_time DATETIME NULL,
    status VARCHAR(30) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_login_history_user_id (user_id),
    KEY idx_login_history_logout_time (logout_time)
) ENGINE=InnoDB;

CALL add_column_if_missing('login_history', 'user_id', 'CHAR(36) NULL');
CALL add_column_if_missing('login_history', 'login_time', 'DATETIME NULL');
CALL add_column_if_missing('login_history', 'logout_time', 'DATETIME NULL');
CALL add_column_if_missing('login_history', 'status', 'VARCHAR(30) NULL');
CALL add_index_if_missing('login_history', 'idx_login_history_user_id', '(user_id)');
CALL add_index_if_missing('login_history', 'idx_login_history_logout_time', '(logout_time)');
CALL add_fk_if_safe('login_history', 'fk_login_history_user', 'user_id', 'users', 'id', 'CASCADE');

DROP PROCEDURE IF EXISTS add_fk_if_safe;
DROP PROCEDURE IF EXISTS add_index_if_missing;
DROP PROCEDURE IF EXISTS add_column_if_missing;
