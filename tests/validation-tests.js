const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const publicRoot = path.join(root, 'public');
const pagesRoot = path.join(publicRoot, 'pages');
const dataRoot = path.join(publicRoot, 'data');
const config = JSON.parse(fs.readFileSync(path.join(dataRoot, 'config.json'), 'utf8'));
const meals = JSON.parse(fs.readFileSync(path.join(dataRoot, 'meals.json'), 'utf8'));
const recommendations = JSON.parse(fs.readFileSync(path.join(dataRoot, 'recommendations.json'), 'utf8'));

function calculateAssessment(data) {
    const heightInMeters = data.height / 100;
    const bmi = Number((data.weight / (heightInMeters * heightInMeters)).toFixed(1));
    const bmr = 10 * data.weight + 6.25 * data.height - 5 * data.age + 5;
    const tdee = Math.round(bmr * config.activityMultipliers[data.activity]);
    const targetCalories = data.goal === 'weight-loss'
        ? Math.round(tdee * 0.85)
        : data.goal === 'muscle-gain'
            ? Math.round(tdee * 1.1)
            : tdee;

    return { bmi, bmr, tdee, targetCalories };
}

function validateAssessmentData(data) {
    if (!Number.isInteger(data.age) || data.age < 10 || data.age > 100) return false;
    if (!Number.isInteger(data.height) || data.height < 100 || data.height > 250) return false;
    if (!Number.isFinite(data.weight) || data.weight < 30 || data.weight > 300) return false;
    if (!data.goal) return false;
    if (!data.activity) return false;
    return true;
}

function validateDietPreference(preference, hasAssessment = true) {
    if (!hasAssessment) return false;
    if (!preference.dietType) return false;
    if (!Number.isFinite(preference.dailyBudget) || preference.dailyBudget < 100 || preference.dailyBudget > 10000) return false;
    return true;
}

const knownMale = calculateAssessment({
    age: 30,
    height: 180,
    weight: 80,
    goal: 'weight-loss',
    activity: 'moderate'
});

assert.deepStrictEqual(knownMale, {
    bmi: 24.7,
    bmr: 1780,
    tdee: 2759,
    targetCalories: 2345
});

assert.strictEqual(validateAssessmentData({ age: 10, height: 100, weight: 30, goal: 'general-fitness', activity: 'light' }), true);
assert.strictEqual(validateAssessmentData({ age: 9, height: 170, weight: 75, goal: 'general-fitness', activity: 'light' }), false);
assert.strictEqual(validateAssessmentData({ age: 30, height: 99, weight: 75, goal: 'general-fitness', activity: 'light' }), false);
assert.strictEqual(validateAssessmentData({ age: 30, height: 170, weight: 29.9, goal: 'general-fitness', activity: 'light' }), false);
assert.strictEqual(validateAssessmentData({ age: 30, height: 170, weight: 75, goal: '', activity: 'light' }), false);
assert.strictEqual(validateDietPreference({ dietType: 'vegan', dailyBudget: 100 }), true);
assert.strictEqual(validateDietPreference({ dietType: 'vegan', dailyBudget: 99 }), false);
assert.strictEqual(validateDietPreference({ dietType: '', dailyBudget: 500 }), false);

const expectedDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const mealTypes = ['breakfast', 'lunch', 'dinner', 'snacks'];

Object.entries(meals).forEach(([dietType, tiers]) => {
    Object.entries(tiers).forEach(([tier, weeklyPlan]) => {
        expectedDays.forEach(day => {
            assert.ok(weeklyPlan[day], `${dietType}/${tier} is missing ${day}`);
            mealTypes.forEach(mealType => {
                assert.ok(Array.isArray(weeklyPlan[day][mealType]), `${dietType}/${tier}/${day} missing ${mealType}`);
                assert.ok(weeklyPlan[day][mealType].length > 0, `${dietType}/${tier}/${day}/${mealType} has no items`);
            });
        });
    });
});

Object.entries(recommendations.workoutPlansByGoal).forEach(([goal, plan]) => {
    assert.strictEqual(plan.days.length, 7, `${goal} workout plan should have 7 days`);
    expectedDays.forEach(day => {
        assert.ok(plan.days.some(item => item.day === day), `${goal} workout plan missing ${day}`);
    });
});

assert.notStrictEqual(
    recommendations.workoutPlansByGoal['weight-loss'].focus,
    recommendations.workoutPlansByGoal['muscle-gain'].focus,
    'Workout focus should change between weight-loss and muscle-gain goals'
);
assert.notDeepStrictEqual(
    recommendations.workoutPlansByGoal.endurance.days[0].exercises,
    recommendations.workoutPlansByGoal.flexibility.days[0].exercises,
    'Workout exercises should change between endurance and flexibility goals'
);

assert.notDeepStrictEqual(
    meals.vegetarian.low.Monday,
    meals.vegetarian.medium.Monday,
    'Diet meals should change between low and medium budgets'
);
assert.notDeepStrictEqual(
    meals.vegan.medium.Monday,
    meals.vegan.high.Monday,
    'Diet meals should change between medium and high budgets'
);

function resolvePublicHref(href) {
    const target = href.split('#')[0];
    if (!target) return '';
    if (target.startsWith('../')) return path.resolve(pagesRoot, target);
    if (target.startsWith('css/') || target.startsWith('js/')) return path.join(publicRoot, target);
    if (target.startsWith('data/')) return path.join(dataRoot, target.replace(/^data\//, ''));
    if (target.endsWith('.html')) return path.join(pagesRoot, target);
    return path.join(publicRoot, target);
}

function isExternalAsset(value) {
    return value.startsWith('http') || value.startsWith('mailto:') || value.startsWith('tel:');
}

fs.readdirSync(pagesRoot)
    .filter(file => file.endsWith('.html'))
    .forEach(file => {
        const html = fs.readFileSync(path.join(pagesRoot, file), 'utf8');
        const hrefs = [...html.matchAll(/href="([^"#][^"]*)"/g)].map(match => match[1]);
        const sources = [...html.matchAll(/src="([^"]*)"/g)].map(match => match[1]);

        hrefs
            .filter(href => !isExternalAsset(href))
            .forEach(href => {
                const target = resolvePublicHref(href);
                if (target) {
                    assert.ok(fs.existsSync(target), `${file} links to missing file ${href}`);
                }
            });

        sources
            .filter(src => !isExternalAsset(src))
            .forEach(src => {
                const target = resolvePublicHref(src);
                if (target) {
                    assert.ok(fs.existsSync(target), `${file} references missing source ${src}`);
                }
            });
    });

console.log('All validation tests passed.');
