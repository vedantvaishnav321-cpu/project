CREATE DATABASE IF NOT EXISTS fitness_app
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE fitness_app;

CREATE TABLE users (
    id CHAR(36) NOT NULL,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE assessments (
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
    KEY idx_assessments_user_id (user_id),
    CONSTRAINT fk_assessments_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE progress_entries (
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
) ENGINE=InnoDB;

CREATE TABLE shares (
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
) ENGINE=InnoDB;

CREATE TABLE workout_plans (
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
    KEY idx_workout_plans_assessment_id (assessment_id),
    CONSTRAINT fk_workout_plans_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_workout_plans_assessment
        FOREIGN KEY (assessment_id) REFERENCES assessments (id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE diet_plans (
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
    KEY idx_diet_plans_assessment_id (assessment_id),
    CONSTRAINT fk_diet_plans_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_diet_plans_assessment
        FOREIGN KEY (assessment_id) REFERENCES assessments (id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE subscriptions (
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
    KEY idx_subscriptions_status (status),
    CONSTRAINT fk_subscriptions_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE login_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    login_time DATETIME NOT NULL,
    logout_time DATETIME NULL,
    status VARCHAR(30) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_login_history_user_id (user_id),
    KEY idx_login_history_logout_time (logout_time),
    CONSTRAINT fk_login_history_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;
