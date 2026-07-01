const DATA_FILES = {
    config: '../data/config.json',
    recommendations: '../data/recommendations.json',
    meals: '../data/meals.json'
};

const appData = {
    config: {},
    recommendations: {},
    meals: {},
    loadError: null
};

async function loadJsonFile(path) {
    try {
        console.log('[diet frontend] loading JSON data file', path);
        const response = await fetch(path, { cache: 'no-store' });
        if (!response.ok) {
            throw new Error(`${response.status} ${response.statusText}`);
        }

        return response.json();
    } catch (error) {
        throw new Error(`Unable to load ${path}. ${error.message}`);
    }
}

async function loadAppData() {
    setGlobalLoadingState(true, 'Loading fitness data...');

    const results = await Promise.allSettled([
        loadJsonFile(DATA_FILES.config),
        loadJsonFile(DATA_FILES.recommendations),
        loadJsonFile(DATA_FILES.meals)
    ]);

    const failedFiles = [];
    const keys = Object.keys(DATA_FILES);

    results.forEach((result, index) => {
        const key = keys[index];
        if (result.status === 'fulfilled') {
            appData[key] = result.value;
        } else {
            failedFiles.push(DATA_FILES[key]);
            console.error(result.reason);
        }
    });

    if (failedFiles.length) {
        appData.loadError = `We could not load ${failedFiles.join(', ')}. Check your connection or run this site from a local web server.`;
        showAppDataError(appData.loadError);
    } else {
        appData.loadError = null;
        showAppDataError('');
    }

    setGlobalLoadingState(false);

    return appData;
}

function setGlobalLoadingState(isLoading, message = '') {
    document.body.classList.toggle('is-loading-data', isLoading);

    const status = document.getElementById('appDataStatus');
    if (!status) return;

    status.textContent = message;
    status.style.display = isLoading && message ? 'block' : 'none';
}

function showAppDataError(message) {
    const errorBox = document.getElementById('appDataError');
    if (!errorBox) return;

    errorBox.textContent = message;
    errorBox.style.display = message ? 'block' : 'none';
}

function isAppDataReady() {
    return Boolean(
        appData.config.activityMultipliers &&
        appData.recommendations.goals &&
        appData.recommendations.workoutPlansByGoal &&
        appData.meals.vegetarian
    );
}

function getActivityMultiplier(activity) {
    return appData.config.activityMultipliers?.[activity] || appData.config.activityMultipliers?.light || 1.375;
}

function getBmiRange(bmi) {
    return appData.config.bmiRanges?.find(range => (
        bmi >= range.min && (range.max === null || bmi < range.max)
    ));
}

function getMacroDistribution(goal) {
    return appData.config.macroDistribution?.[goal] || appData.config.macroDistribution?.default;
}

function getBudgetTier(dailyBudget) {
    const tiers = appData.config.budgetTiers || {};

    if (dailyBudget >= (tiers.high?.min || 1000)) return 'high';
    if (dailyBudget >= (tiers.medium?.min || 500)) return 'medium';
    return 'low';
}

function getGoalRecommendation(goal) {
    return appData.recommendations.goals?.[goal] || appData.recommendations.goals?.maintenance || appData.recommendations.goals?.['general-fitness'];
}

function getWorkoutPlan(goal) {
    return appData.recommendations.workoutPlansByGoal?.[goal] ||
        appData.recommendations.workoutPlansByGoal?.maintenance ||
        appData.recommendations.workoutPlansByGoal?.['general-fitness'];
}

function getMealPlan(dietType, budgetTier) {
    return appData.meals?.[dietType]?.[budgetTier] || appData.meals?.[dietType]?.medium;
}

window.appData = appData;
window.appDataReady = loadAppData();
window.getActivityMultiplier = getActivityMultiplier;
window.getBmiRange = getBmiRange;
window.getMacroDistribution = getMacroDistribution;
window.getBudgetTier = getBudgetTier;
window.getGoalRecommendation = getGoalRecommendation;
window.getWorkoutPlan = getWorkoutPlan;
window.getMealPlan = getMealPlan;
window.isAppDataReady = isAppDataReady;
window.setGlobalLoadingState = setGlobalLoadingState;
window.showAppDataError = showAppDataError;
