# Fitness Planner

A full-stack fitness planning application built with **Node.js, Express, MySQL, and vanilla JavaScript**. Users can create personalized fitness assessments, generate diet plans, track progress, and share plans with others. Includes subscription management via Stripe integration.

## Features

- **User Authentication**: Secure signup/login with JWT tokens and PBKDF2 password hashing
- **Fitness Assessments**: BMI calculation, TDEE estimation, and personalized recommendations
- **Dynamic Diet Plans**: Generated based on dietary preferences and budget tiers
- **Workout Programs**: Tailored workout plans by fitness goal (weight-loss, muscle-gain, endurance, flexibility)
- **Progress Tracking**: Log workouts and monitor fitness achievements over time
- **Plan Sharing**: Generate shareable links for diet and workout plans
- **Subscription Management**: Stripe integration for tiered pricing (Basic, Premium, Elite)
- **Session Persistence**: Automatic profile sync across sessions

## What I Built & Improved

✅ **Security Hardening**
- Enforced JWT secret validation (minimum 32 characters)
- Implemented rate limiting (20 requests/15min on auth endpoints)
- Added security headers: CSP, X-Frame-Options, CORS-Resource-Policy, Referrer-Policy
- Input validation for all auth endpoints (email pattern, password length 8-128 chars)

✅ **Production Readiness**
- Environment variable validation on startup (fails fast if DB config missing)
- Configurable CORS origins via environment variables
- Request logging for failed responses (status, duration, IP)
- JSON body enforcement and strict content-type checking

✅ **Frontend Resilience**
- Request timeout handling with AbortController (12-second default)
- Structured API error class with status codes and error details
- Offline detection with user-friendly messages
- Automatic session cleanup on 401 responses
- Loading states and accessibility improvements (aria-busy, focus-visible)

✅ **Comprehensive Testing**
- Unit tests for auth, validation, rate limiting, and CORS
- Frontend behavior tests validating error handling and accessibility
- API flow tests covering signup → assessment → diet plan → sharing → subscription flow
- All tests pass: validation tests, unit tests, frontend tests, API flow tests

## Tech Stack

- **Backend**: Node.js, Express, MySQL 8
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Authentication**: JWT, PBKDF2 password hashing
- **Database**: MySQL 8 with connection pooling
- **Payments**: Stripe API (optional)

## Requirements

- Node.js 18+
- MySQL 8+
- A `.env` file in the project root

## Environment

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Then edit `.env` with your actual configuration:

```env
PORT=8000
JWT_SECRET=<generate-with-32-random-characters>
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=fitness_user
DB_PASSWORD=your_password
DB_NAME=fitness_project
```

**Note**: `JWT_SECRET` must be at least 32 characters. Generate one with:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Optional Stripe variables (for payment processing):
```env
STRIPE_SECRET_KEY=<your-stripe-key>
STRIPE_BASIC_PRICE_ID=<stripe-price-id>
STRIPE_PREMIUM_PRICE_ID=<stripe-price-id>
STRIPE_ELITE_PRICE_ID=<stripe-price-id>
```

## Database

Apply the schema before starting the app:

```bash
mysql -u fitness_user -p fitness_project < server/data/schema.sql
mysql -u fitness_user -p fitness_project < migrations/2026-05-24_mysql_persistence_migration.sql
```

## Run

```bash
npm install
npm start
```

Open `http://127.0.0.1:8000`.

The app fails fast if required database variables are missing, and JWT signing requires a real `JWT_SECRET`.

## Test

```bash
npm test
```

API flow tests use the configured database and remove their test user after completion.
