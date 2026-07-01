# Persistence Notes

MySQL is the source of truth for important user data:

- `users` and `login_history` store authentication/account activity.
- `assessments` stores frontend profiles, assessment data, diet preference, and program completion metadata.
- `diet_plans` stores generated diet plans.
- `subscriptions` stores checkout/subscription state.
- `progress_entries` stores workout/progress logs.
- `shares` stores shared program payloads.

The old `app-db.json` datastore has been removed to avoid duplicate user records beside MySQL. The JSON files under `public/data/` remain static recommendation/demo content, not user persistence.
