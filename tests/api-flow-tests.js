const assert = require('assert');
const http = require('http');

const port = 8123;
process.env.PORT = String(port);
process.env.JWT_SECRET = process.env.JWT_SECRET || 'api-flow-test-secret-with-more-than-32-characters';

const { createAppServer } = require('../dev-server');
const pool = require('../server/database/db');
let server;
let token = '';
let email = '';
let poolClosed = false;

async function cleanupTestUser() {
    if (!email) return;

    const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    const userId = rows[0]?.id;
    if (!userId) return;

    await pool.query('DELETE FROM login_history WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM subscriptions WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM shares WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM progress_entries WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM diet_plans WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM workout_plans WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM assessments WHERE user_id = ?', [userId]);
    await pool.query('DELETE FROM users WHERE id = ?', [userId]);
}

function request(method, route, body, authToken = token) {
    return new Promise((resolve, reject) => {
        const payload = body ? JSON.stringify(body) : '';
        const req = http.request({
            method,
            host: '127.0.0.1',
            port,
            path: route,
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
                ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
            }
        }, res => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                resolve({ status: res.statusCode, body: data ? JSON.parse(data) : {} });
            });
        });

        req.on('error', reject);
        req.write(payload);
        req.end();
    });
}

function listen() {
    return new Promise(resolve => {
        server = createAppServer().listen(port, '127.0.0.1', resolve);
    });
}

function close() {
    return new Promise(resolve => {
        if (!server) {
            resolve();
            return;
        }
        server.close(resolve);
    });
}

(async () => {
    try {
        await listen();

        email = `flow-${Date.now()}@example.com`;
        const signup = await request('POST', '/api/auth/signup', {
            name: 'Flow Tester',
            email,
            password: 'password123'
        }, '');
        assert.strictEqual(signup.status, 201, 'signup should succeed');
        assert.ok(signup.body.token, 'signup should return token');
        token = signup.body.token;

        const assessment = {
            age: 30,
            height: 180,
            weight: 80,
            goal: 'muscle-gain',
            activity: 'moderate',
            bmi: 24.7,
            bmiStatus: 'Normal Weight',
            targetCalories: 3035,
            updatedAt: new Date().toISOString()
        };
        const profiles = [{
            id: `profile-${Date.now()}`,
            name: 'Primary',
            assessment,
            dietPreference: { dietType: 'vegetarian', dailyBudget: 750 }
        }];
        const saveProfiles = await request('POST', '/api/profiles', { profiles });
        assert.strictEqual(saveProfiles.status, 200, 'profile save should succeed');
        assert.strictEqual(saveProfiles.body.profiles[0].assessment.goal, 'muscle-gain');

        const dietPlan = {
            type: 'vegetarian',
            dailyCalories: 3035,
            protein: 265,
            carbs: 303,
            fats: 84,
            dailyBudget: 750,
            budgetPerMeal: '188',
            budgetTier: 'medium',
            weeklyPlan: {
                Monday: {
                    breakfast: ['Oatmeal'],
                    lunch: ['Rice and dal'],
                    dinner: ['Paneer wrap'],
                    snacks: ['Fruit']
                }
            },
            tips: ['Drink water']
        };
        const saveDietPlan = await request('POST', '/api/diet-plans', { plan: dietPlan });
        assert.strictEqual(saveDietPlan.status, 201, 'diet plan save should succeed');
        assert.strictEqual(saveDietPlan.body.dietPlan.budgetTier, 'medium');

        const latestDietPlan = await request('GET', '/api/diet-plans/latest');
        assert.strictEqual(latestDietPlan.status, 200, 'latest diet plan should load');
        assert.strictEqual(latestDietPlan.body.dietPlan.dailyCalories, 3035);

        const progress = await request('POST', '/api/progress', {
            date: new Date().toISOString().slice(0, 10),
            type: 'Strength',
            duration: 45,
            calories: 300,
            consumedCalories: 2200
        });
        assert.strictEqual(progress.status, 201, 'progress save should succeed');

        const me = await request('GET', '/api/me');
        assert.strictEqual(me.status, 200, 'session restore should succeed');
        assert.strictEqual(me.body.profiles.length, 1, 'saved profile should sync after refresh');
        assert.strictEqual(me.body.progress.length, 1, 'progress should sync after refresh');

        const share = await request('POST', '/api/share', {
            planType: 'program',
            plan: {
                assessment,
                workoutPlan: { focus: 'Heavy lifting' },
                dietPlan: { dailyCalories: 3035, protein: 265, budgetTier: 'medium' }
            }
        });
        assert.strictEqual(share.status, 201, 'share creation should succeed');
        assert.ok(share.body.url.includes('/shared.html?id='));

        const sharedId = new URL(`http://127.0.0.1:${port}${share.body.url}`).searchParams.get('id');
        const shared = await request('GET', `/api/share?id=${sharedId}`, null, '');
        assert.strictEqual(shared.status, 200, 'shared plan should open without auth');
        assert.strictEqual(shared.body.plan.dietPlan.budgetTier, 'medium');

        const login = await request('POST', '/api/auth/login', {
            email,
            password: 'password123'
        }, '');
        assert.strictEqual(login.status, 200, 'login should succeed after signup');

        const blocked = await request('GET', '/api/me', null, '');
        assert.strictEqual(blocked.status, 401, 'logout/no token state should be rejected');

        console.log('All API flow tests passed.');
    } finally {
        await close();
        await cleanupTestUser();
        await pool.end();
        poolClosed = true;
    }
})().catch(async error => {
    await close();
    await cleanupTestUser().catch(() => {});
    if (!poolClosed) {
        await pool.end().catch(() => {});
    }
    console.error(error);
    process.exit(1);
});
