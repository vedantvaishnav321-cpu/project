let savedDietPlanLoadPromise = null;
let hasLoadedSavedDietPlan = false;

function initDietPreferences() {
    if (!document.getElementById('diet-plan')) return;

    const activeProfile = typeof getActiveProfile === 'function' ? getActiveProfile() : null;
    if (activeProfile?.dietPreference) {
        restoreDietPreference(activeProfile.dietPreference);
    }

    loadSavedDietPlan().catch(error => {
        console.warn('[diet frontend] saved diet plan could not be loaded', error);
    });
}

function setDietError(message) {
    const errorBox = document.getElementById('dietError');
    if (!errorBox) return;

    errorBox.textContent = message;
    errorBox.style.display = message ? 'block' : 'none';
}

function setDietLoading(isLoading, message = 'Building your diet plan...') {
    const button = document.querySelector('.diet-submit-btn');
    const status = document.getElementById('dietStatus');

    if (button) {
        button.disabled = isLoading;
        button.textContent = isLoading ? 'Generating...' : 'Generate My Diet Plan';
    }

    if (status) {
        status.textContent = isLoading ? message : '';
        status.style.display = isLoading ? 'block' : 'none';
    }
}

function updateCompleteProgramCta() {
    const button = document.getElementById('completeProgramCta');
    if (!button) return;

    const canComplete = typeof canCompleteProgram === 'function' && canCompleteProgram();
    button.style.display = canComplete ? 'inline-block' : 'none';
    button.disabled = !canComplete;
}

function getSelectedDietPreference() {
    const dietType = document.querySelector('input[name="dietType"]:checked');
    const dailyBudget = parseFloat(document.getElementById('dailyBudget').value);

    return {
        dietType: dietType ? dietType.value : '',
        dailyBudget
    };
}

function validateDietPreference(preference) {
    if (typeof isAppDataReady === 'function' && !isAppDataReady()) {
        return appData.loadError || 'Diet data is still loading. Please try again in a moment.';
    }

    if (!appState.assessment || !appState.assessment.targetCalories) {
        return 'Complete and save a valid fitness assessment before generating a diet plan.';
    }

    if (!preference.dietType) {
        return 'Choose vegetarian, non-vegetarian, or vegan before generating a plan.';
    }

    if (!Number.isFinite(preference.dailyBudget) || preference.dailyBudget < 100 || preference.dailyBudget > 10000) {
        return 'Enter a daily diet budget between 100 and 10000.';
    }

    return '';
}

function saveDietPreference(preference) {
    if (typeof getActiveProfile !== 'function' || typeof getProfiles !== 'function' || typeof setProfiles !== 'function') {
        return;
    }

    const activeProfile = getActiveProfile();
    if (!activeProfile) return;

    const profiles = getProfiles().map(profile => {
        if (profile.id !== activeProfile.id) return profile;
        return { ...profile, dietPreference: preference };
    });

    return setProfiles(profiles).catch(error => {
        console.error('[diet frontend] profile preference save failed', error);
        setDietError(error.message);
        throw error;
    });
}

function restoreDietPreference(preference) {
    if (!preference) return;

    const budgetInput = document.getElementById('dailyBudget');
    const dietRadio = document.querySelector(`input[name="dietType"][value="${preference.dietType}"]`);

    if (budgetInput && Number.isFinite(Number(preference.dailyBudget))) {
        budgetInput.value = preference.dailyBudget;
    }

    if (dietRadio) {
        dietRadio.checked = true;
    }
}

async function loadSavedDietPlan({ force = false } = {}) {
    if (!window.apiState?.user || typeof loadLatestDietPlanFromApi !== 'function') return;
    if (!document.getElementById('dietResult')) return;
    if (savedDietPlanLoadPromise) return savedDietPlanLoadPromise;
    if (hasLoadedSavedDietPlan && !force) return appState.dietPlan;

    savedDietPlanLoadPromise = (async () => {
        const savedPlan = normalizeDietPlan(await loadLatestDietPlanFromApi());
        hasLoadedSavedDietPlan = true;
        if (!savedPlan) return;

        appState.dietPlan = savedPlan;
        if (savedPlan.type && Number.isFinite(Number(savedPlan.dailyBudget))) {
            restoreDietPreference({
                dietType: savedPlan.type,
                dailyBudget: Number(savedPlan.dailyBudget)
            });
        }

        displayDietPlan(savedPlan);
        updateCompleteProgramCta();
        return savedPlan;
    })();

    try {
        return await savedDietPlanLoadPromise;
    } catch (error) {
        hasLoadedSavedDietPlan = false;
        throw error;
    } finally {
        savedDietPlanLoadPromise = null;
    }
}

async function generateDietPlan() {
    const preference = getSelectedDietPreference();
    const validationMessage = validateDietPreference(preference);

    if (validationMessage) {
        setDietError(validationMessage);
        return;
    }

    setDietError('');
    setDietLoading(true);

    try {
        await saveDietPreference(preference);

        const plan = createDietPlan(
            preference.dietType,
            appState.assessment.targetCalories,
            appState.assessment.goal,
            preference.dailyBudget
        );

        appState.dietPlan = plan;
        if (typeof setProgramFlowState === 'function') {
            setProgramFlowState({ dietCompletedAt: new Date().toISOString() });
        }
        displayDietPlan(plan);

        if (typeof saveDietPlanToApi === 'function') {
            try {
                const savedPlan = normalizeDietPlan(await saveDietPlanToApi(plan));
                appState.dietPlan = savedPlan || plan;
                if (typeof setProgramFlowState === 'function') {
                    setProgramFlowState({ dietCompletedAt: new Date().toISOString() });
                }
                try {
                    await loadSavedDietPlan({ force: true });
                } catch (error) {
                    console.warn('[diet frontend] saved diet plan refresh could not be loaded', error);
                    displayDietPlan(appState.dietPlan);
                }
            } catch (error) {
                console.error('[diet frontend] diet plan save failed', error);
                setDietError(`Plan generated, but saving failed: ${error.message}`);
            }
        }

        const completeProgram = document.getElementById('complete-program');
        if (completeProgram) {
            completeProgram.style.display = 'none';
        }
        updateCompleteProgramCta();
    } catch (error) {
        console.error('[diet frontend] diet generation failed', error);
        setDietError(error.message || 'Diet plan could not be generated.');
    } finally {
        setDietLoading(false);
    }
}

function createDietPlan(dietType, dailyCalories, goal, dailyBudget) {
    const macros = getMacroDistribution(goal);
    const proteinPercent = macros.protein;
    const carbsPercent = macros.carbs;
    const fatPercent = macros.fat;

    const proteinCals = dailyCalories * (proteinPercent / 100);
    const carbsCals = dailyCalories * (carbsPercent / 100);
    const fatCals = dailyCalories * (fatPercent / 100);

    const protein = Math.round(proteinCals / 4);
    const carbs = Math.round(carbsCals / 4);
    const fats = Math.round(fatCals / 9);

    const budgetTier = getBudgetTier(dailyBudget);
    const mealPlansByType = appData.meals?.[dietType];
    const budgetPerMeal = dailyBudget / 4;
    const weeklyPlan = mealPlansByType?.[budgetTier] || getMealPlan(dietType, budgetTier) || {};

    return {
        type: dietType,
        dailyCalories,
        protein,
        carbs,
        fats,
        proteinPercent,
        carbsPercent,
        fatPercent,
        dailyBudget,
        budgetPerMeal: budgetPerMeal.toFixed(0),
        budgetTier,
        weeklyPlan,
        tips: getDietTips(dietType, budgetTier)
    };
}

function normalizeDietPlan(plan) {
    if (!plan || typeof plan !== 'object') return null;

    const dailyBudget = Number(plan.dailyBudget);
    const dailyCalories = Number(plan.dailyCalories || plan.calories);
    const macros = plan.macros && typeof plan.macros === 'object' ? plan.macros : {};
    const protein = Number(plan.protein || macros.protein);
    const carbs = Number(plan.carbs || macros.carbs);
    const fats = Number(plan.fats || plan.fat || macros.fats || macros.fat);
    const budgetPerMeal = plan.budgetPerMeal || (Number.isFinite(dailyBudget) ? Math.round(dailyBudget / 4) : '');

    return {
        ...plan,
        type: plan.type || plan.dietType || '',
        dailyCalories,
        protein,
        carbs,
        fats,
        proteinPercent: plan.proteinPercent || macros.proteinPercent || '',
        carbsPercent: plan.carbsPercent || macros.carbsPercent || '',
        fatPercent: plan.fatPercent || macros.fatPercent || '',
        dailyBudget,
        budgetPerMeal,
        budgetTier: plan.budgetTier || (Number.isFinite(dailyBudget) ? getBudgetTier(dailyBudget) : 'medium'),
        weeklyPlan: plan.weeklyPlan || {},
        tips: Array.isArray(plan.tips) ? plan.tips : []
    };
}

function formatDietNumber(value, fallback = 'N/A') {
    return Number.isFinite(Number(value)) ? Math.round(Number(value)) : fallback;
}

function getDietTips(dietType, budgetTier) {
    const tips = [
        'Drink at least 2-3 liters of water daily',
        'Eat meals at consistent times every day',
        'Do not skip breakfast - it supports a consistent routine',
        'Include seasonal vegetables and fruits',
        'Minimize processed foods and added sugars',
        'Practice portion control using your palm as guide'
    ];

    if (budgetTier === 'low') {
        tips.push('Buy grains, lentils, and beans in bulk');
        tips.push('Use local seasonal vegetables for better prices');
        tips.push('Prepare meals at home instead of eating out');
        tips.push('Use cooking oils sparingly to manage cost');
    } else if (budgetTier === 'medium') {
        tips.push('Balance nutritious staples with occasional premium items');
        tips.push('Buy proteins on sale and freeze for later use');
        tips.push('Rotate grains, legumes, and produce for variety');
    } else {
        tips.push('Invest in fresh ingredients and high-quality proteins');
        tips.push('Experiment with diverse cuisines and flavors');
        tips.push('Use premium oils and supplements when they fit your goals');
    }

    if (dietType === 'vegetarian') {
        tips.push('Combine legumes with grains for complete proteins');
        tips.push('Include fortified plant-based milk for calcium and B12');
    } else if (dietType === 'non-vegetarian') {
        tips.push('Choose lean meats and fish more often than red meat');
        tips.push('Vary your protein sources throughout the week');
    } else {
        tips.push('Use B12 supplements or fortified products');
        tips.push('Include a variety of plant proteins daily');
    }

    return tips;
}

function displayDietPlan(plan) {
    plan = normalizeDietPlan(plan);
    if (!plan) {
        setDietError('Diet plan data could not be displayed. Please generate the plan again.');
        return;
    }

    const dietResult = document.getElementById('dietResult');
    const weeklyPlanDiv = document.getElementById('weeklyPlan');
    if (!dietResult || !weeklyPlanDiv) return;

    const dailyCalories = Number.isFinite(plan.dailyCalories)
        ? plan.dailyCalories
        : appState.assessment?.targetCalories;
    const dailyBudget = Number.isFinite(plan.dailyBudget)
        ? plan.dailyBudget
        : getSelectedDietPreference().dailyBudget;
    const budgetTier = plan.budgetTier || (Number.isFinite(dailyBudget) ? getBudgetTier(dailyBudget) : 'medium');

    document.getElementById('budgetDisplay').innerHTML =
        `Rs. <strong>${formatDietNumber(dailyBudget)}</strong> per day<br>` +
        `<span style="font-size: 0.85rem; color: #cccccc;">Budget Tier: ${budgetTier.toUpperCase()}</span>`;

    document.getElementById('dietCalories').innerHTML =
        `<strong>${formatDietNumber(dailyCalories)}</strong> calories/day<br>` +
        'Adjust based on progress';

    document.getElementById('proteinTarget').innerHTML =
        `<strong>${formatDietNumber(plan.protein)}g</strong> per day<br>` +
        `${plan.proteinPercent ? `(${plan.proteinPercent}% of calories)` : 'Protein goal'}`;

    document.getElementById('costPerMeal').innerHTML =
        `Rs. <strong>${formatDietNumber(plan.budgetPerMeal)}</strong> per meal<br>` +
        `${budgetTier === 'low' ? 'Budget-Friendly' : budgetTier === 'medium' ? 'Moderate' : 'Premium'}`;

    weeklyPlanDiv.innerHTML = '';

    const expectedDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const missingDays = expectedDays.filter(day => !plan.weeklyPlan?.[day]);
    if (missingDays.length) {
        setDietError(`Meal data is missing for ${missingDays.join(', ')}. Try another diet type or budget tier.`);
        setDietLoading(false);
        return;
    }

    expectedDays.forEach(day => {
        const dayPlan = document.createElement('div');
        const meals = plan.weeklyPlan[day];

        dayPlan.className = 'day-plan';
        dayPlan.innerHTML = `<h4>${day}</h4>`;

        ['breakfast', 'lunch', 'dinner', 'snacks'].forEach(mealType => {
            const meal = document.createElement('div');
            const itemsList = document.createElement('ul');

            meal.className = 'meal';
            meal.innerHTML = `<div class="meal-time">${mealType.charAt(0).toUpperCase() + mealType.slice(1)}</div>`;
            itemsList.className = 'meal-items';

            (meals[mealType] || []).forEach(item => {
                const li = document.createElement('li');
                li.textContent = item;
                itemsList.appendChild(li);
            });

            meal.appendChild(itemsList);
            dayPlan.appendChild(meal);
        });

        weeklyPlanDiv.appendChild(dayPlan);
    });

    const tipsList = document.getElementById('dietTips');
    tipsList.innerHTML = '';
    plan.tips.forEach(tip => {
        const li = document.createElement('li');
        li.textContent = tip;
        tipsList.appendChild(li);
    });

    dietResult.style.display = 'block';
    if (typeof updateProgramFlowProgress === 'function') updateProgramFlowProgress(2);
    updateCompleteProgramCta();
    dietResult.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetDietPlan() {
    document.querySelectorAll('input[name="dietType"]').forEach(radio => radio.checked = false);
    document.getElementById('dailyBudget').value = '';
    document.getElementById('dietResult').style.display = 'none';
    const completeProgram = document.getElementById('complete-program');
    if (completeProgram) {
        completeProgram.style.display = 'none';
    }
    updateCompleteProgramCta();
    appState.dietPlan = null;
    if (typeof updateProgramFlowProgress === 'function') updateProgramFlowProgress(2);
    setDietError('');
}

window.generateDietPlan = generateDietPlan;
window.resetDietPlan = resetDietPlan;
window.restoreDietPreference = restoreDietPreference;
