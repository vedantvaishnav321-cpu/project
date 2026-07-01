const appState = {
    assessment: {},
    workoutPlan: null,
    dietPlan: null,
    assessmentDraft: null
};
const ASSESSMENT_SESSION_KEY = 'gymAssessmentResult';
const PROGRAM_FLOW_SESSION_KEY = 'gymProgramFlowState';

function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
    }

    return `profile-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getProfiles() {
    return window.apiState?.profiles || [];
}

async function setProfiles(profiles) {
    if (typeof requireSignedIn === 'function') {
        const message = requireSignedIn();
        if (message) throw new Error(message);
    }

    if (typeof saveProfilesToApi === 'function') {
        await saveProfilesToApi(profiles);
        return;
    }

    if (window.apiState) {
        window.apiState.profiles = profiles;
    }
}

function getActiveProfile() {
    const activeId = window.apiState?.activeProfileId;
    return getProfiles().find(profile => profile.id === activeId) || null;
}

function setFormError(id, message) {
    const errorBox = document.getElementById(id);
    if (!errorBox) return;

    errorBox.textContent = message;
    errorBox.style.display = message ? 'block' : 'none';
}

function setAssessmentLoading(isLoading, message = 'Processing your assessment...') {
    const form = document.getElementById('assessmentForm');
    const status = document.getElementById('assessmentStatus');
    const submitButton = form?.querySelector('button[type="submit"]');

    if (submitButton) {
        submitButton.disabled = isLoading;
        submitButton.textContent = isLoading ? 'Processing...' : 'Get My Recommendations';
    }

    if (status) {
        status.textContent = isLoading ? message : '';
        status.style.display = isLoading ? 'block' : 'none';
    }
}

function getAssessmentInputs() {
    return {
        age: parseInt(document.getElementById('age').value, 10),
        height: parseInt(document.getElementById('height').value, 10),
        weight: parseFloat(document.getElementById('weight').value),
        goal: document.getElementById('goal').value,
        activity: document.getElementById('activity').value
    };
}

function validateAssessmentData(data) {
    if (typeof isAppDataReady === 'function' && !isAppDataReady()) {
        return appData.loadError || 'Fitness data is still loading. Please try again in a moment.';
    }

    if (!Number.isInteger(data.age) || data.age < 10 || data.age > 100) {
        return 'Enter an age between 10 and 100 years.';
    }

    if (!Number.isInteger(data.height) || data.height < 100 || data.height > 250) {
        return 'Enter a height between 100 and 250 cm.';
    }

    if (!Number.isFinite(data.weight) || data.weight < 30 || data.weight > 300) {
        return 'Enter a weight between 30 and 300 kg.';
    }

    if (!data.goal) {
        return 'Select a fitness goal.';
    }

    if (!data.activity) {
        return 'Select your current activity level.';
    }

    return '';
}

function calculateAssessment(data) {
    if (typeof isAppDataReady === 'function' && !isAppDataReady()) {
        throw new Error(appData.loadError || 'Fitness data is unavailable.');
    }

    const heightInMeters = data.height / 100;
    const bmi = Number((data.weight / (heightInMeters * heightInMeters)).toFixed(1));

    const bmr = 10 * data.weight + 6.25 * data.height - 5 * data.age + 5;
    const activityMultiplier = appData.config.activityMultipliers?.[data.activity] || getActivityMultiplier(data.activity);
    const tdee = Math.round(bmr * activityMultiplier);
    let targetCalories = tdee;

    if (data.goal === 'weight-loss') {
        targetCalories = Math.round(tdee * 0.85);
    } else if (data.goal === 'muscle-gain') {
        targetCalories = Math.round(tdee * 1.1);
    }

    return {
        ...data,
        bmi,
        bmiStatus: getBmiStatus(bmi),
        bmr,
        tdee,
        targetCalories,
        recommendations: getRecommendations(data.age, bmi, data.goal, data.activity),
        updatedAt: new Date().toISOString()
    };
}

function normalizeAssessmentResult(data) {
    if (!data) return null;
    if (data.recommendations && data.bmiStatus && data.targetCalories) {
        return data;
    }

    const baseData = {
        age: data.age,
        height: data.height,
        weight: data.weight,
        goal: data.goal,
        activity: data.activity
    };

    return validateAssessmentData(baseData) ? null : calculateAssessment(baseData);
}

function saveAssessmentSession(assessment) {
    if (!assessment || !assessment.targetCalories) return;

    try {
        sessionStorage.setItem(ASSESSMENT_SESSION_KEY, JSON.stringify(assessment));
        console.log('[diet frontend] saved assessment calorie target for diet page', {
            targetCalories: assessment.targetCalories,
            goal: assessment.goal
        });
    } catch (error) {
        console.warn('[diet frontend] assessment session save failed', error);
    }
}

function getSessionAssessment() {
    try {
        const savedAssessment = sessionStorage.getItem(ASSESSMENT_SESSION_KEY);
        return savedAssessment ? normalizeAssessmentResult(JSON.parse(savedAssessment)) : null;
    } catch (error) {
        console.warn('[diet frontend] assessment session restore failed', error);
        return null;
    }
}

function getStoredAssessment() {
    const activeProfile = getActiveProfile();
    if (activeProfile) {
        return normalizeAssessmentResult(activeProfile.assessment);
    }

    return getSessionAssessment();
}

function getProgramFlowState() {
    try {
        return JSON.parse(sessionStorage.getItem(PROGRAM_FLOW_SESSION_KEY) || '{}');
    } catch (error) {
        return {};
    }
}

function setProgramFlowState(updates) {
    const nextState = {
        ...getProgramFlowState(),
        ...updates,
        updatedAt: new Date().toISOString()
    };

    try {
        sessionStorage.setItem(PROGRAM_FLOW_SESSION_KEY, JSON.stringify(nextState));
    } catch (error) {
        console.warn('[diet frontend] program flow state save failed', error);
    }

    return nextState;
}

function clearProgramFlowState() {
    try {
        sessionStorage.removeItem(PROGRAM_FLOW_SESSION_KEY);
    } catch (error) {
        console.warn('[diet frontend] program flow state reset failed', error);
    }
}

function hasCompletedWorkoutStep() {
    return Boolean(getProgramFlowState().workoutCompletedAt);
}

function hasCompletedDietStep() {
    return Boolean(getProgramFlowState().dietCompletedAt && appState.dietPlan);
}

function canCompleteProgram() {
    return Boolean(
        appState.assessment?.targetCalories &&
        hasCompletedWorkoutStep() &&
        hasCompletedDietStep()
    );
}

function restoreAssessmentState() {
    const assessment = getStoredAssessment();
    if (!assessment) return null;

    appState.assessment = assessment;
    if (assessment) {
        console.log('[diet frontend] restored assessment for diet plan', {
            targetCalories: assessment.targetCalories,
            goal: assessment.goal
        });
    }
    return assessment;
}

function getBmiStatus(bmi) {
    const range = getBmiRange(bmi);
    return range ? range.label : 'Obese';
}

function initAssessmentForm() {
    const assessmentForm = document.getElementById('assessmentForm');
    if (!assessmentForm) {
        if (window.appData) {
            restoreAssessmentState();
        }
        return;
    }

    initProfileControls();
    restoreActiveProfile();
    initAssessmentDraft(assessmentForm);

    assessmentForm.addEventListener('submit', function (e) {
        e.preventDefault();

        const inputData = getAssessmentInputs();
        const validationMessage = validateAssessmentData(inputData);
        if (validationMessage) {
            setFormError('assessmentError', validationMessage);
            return;
        }

        setFormError('assessmentError', '');
        setAssessmentLoading(true);
        const result = calculateAssessment(inputData);
        appState.assessment = result;
        saveAssessmentSession(result);
        appState.workoutPlan = null;
        appState.dietPlan = null;
        clearProgramFlowState();
        const workoutPlan = document.getElementById('workout-plan');
        const dietPlan = document.getElementById('diet-plan');
        const completeProgram = document.getElementById('complete-program');
        if (workoutPlan) workoutPlan.style.display = 'none';
        if (dietPlan) dietPlan.style.display = 'none';
        if (completeProgram) completeProgram.style.display = 'none';
        saveCurrentAssessment(result).catch(error => setFormError('assessmentError', error.message));
        appState.assessmentDraft = null;
        displayResults(result);
        setAssessmentLoading(false);
    });

    document.querySelectorAll('input[name="workoutDifficulty"]').forEach(input => {
        input.addEventListener('change', function () {
            if (appState.assessment && appState.assessment.targetCalories) {
                renderWorkoutPlan(appState.assessment);
            }
        });
    });
}

function initAssessmentDraft(form) {
    if (!form) return;

    const hasSavedAssessment = Boolean(getActiveProfile());
    if (!hasSavedAssessment) {
        restoreAssessmentDraft();
    }

    form.querySelectorAll('input, select').forEach(control => {
        control.addEventListener('input', saveAssessmentDraft);
        control.addEventListener('change', saveAssessmentDraft);
    });

    const draftButton = document.getElementById('loadDraftBtn');
    if (draftButton) {
        draftButton.addEventListener('click', restoreAssessmentDraft);
        draftButton.style.display = appState.assessmentDraft ? 'inline-block' : 'none';
    }
}

function saveAssessmentDraft() {
    if (window.apiState?.user) return;

    const draft = getAssessmentInputs();
    appState.assessmentDraft = {
        ...draft,
        savedAt: new Date().toISOString()
    };

    const draftButton = document.getElementById('loadDraftBtn');
    if (draftButton) {
        draftButton.style.display = 'inline-block';
    }
}

function restoreAssessmentDraft() {
    const draft = appState.assessmentDraft;
    if (!draft) return;

    fillAssessmentForm(draft);
    setFormError('assessmentError', 'Draft restored. Complete any missing fields, then get your recommendations.');
}

function initWorkoutPlanPage() {
    const weeklyPlan = document.getElementById('weeklyWorkoutPlan');
    if (!weeklyPlan) return;

    if (typeof isAppDataReady === 'function' && !isAppDataReady()) {
        weeklyPlan.innerHTML = '<div class="form-error">Workout data could not be loaded. Refresh the page or check your connection.</div>';
        return;
    }

    document.querySelectorAll('input[name="workoutDifficulty"]').forEach(input => {
        input.addEventListener('change', function () {
            if (appState.assessment && appState.assessment.targetCalories) {
                renderWorkoutPlan(appState.assessment);
            }
        });
    });

    const assessment = restoreAssessmentState();
    if (assessment) {
        renderWorkoutPlan(assessment);
        return;
    }

    const defaultAssessment = calculateAssessment({
        age: 30,
        height: 170,
        weight: 75,
        goal: 'general-fitness',
        activity: 'light'
    });
    appState.assessment = defaultAssessment;
    renderWorkoutPlan(defaultAssessment);
}

function initProfileControls() {
    renderProfileOptions();

    const saveButton = document.getElementById('saveProfileBtn');
    const loadButton = document.getElementById('loadProfileBtn');
    const deleteButton = document.getElementById('deleteProfileBtn');

    if (saveButton) saveButton.addEventListener('click', saveNamedProfile);
    if (loadButton) loadButton.addEventListener('click', loadSelectedProfile);
    if (deleteButton) deleteButton.addEventListener('click', deleteSelectedProfile);
}

async function saveCurrentAssessment(result) {
    const activeProfile = getActiveProfile();
    if (!activeProfile) {
        const profileName = document.getElementById('profileName')?.value.trim() || 'My Fitness Profile';
        const profile = {
            id: createId(),
            name: profileName,
            assessment: result,
            dietPreference: null
        };
        if (window.apiState) window.apiState.activeProfileId = profile.id;
        await setProfiles([...getProfiles(), profile]);
        renderProfileOptions(profile.id);
        return;
    }

    const profiles = getProfiles().map(profile => {
        if (profile.id !== activeProfile.id) return profile;
        return { ...profile, assessment: result };
    });

    if (window.apiState) window.apiState.activeProfileId = activeProfile.id;
    await setProfiles(profiles);
}

async function saveNamedProfile() {
    if (!window.apiState?.user) {
        setFormError('assessmentError', requireSignedIn());
        return;
    }

    const nameInput = document.getElementById('profileName');
    const name = nameInput.value.trim();
    if (!name) {
        setFormError('assessmentError', 'Enter a profile name before saving.');
        return;
    }

    const inputData = getAssessmentInputs();
    const validationMessage = validateAssessmentData(inputData);
    if (validationMessage) {
        setFormError('assessmentError', validationMessage);
        return;
    }

    const result = calculateAssessment(inputData);
    const profiles = getProfiles();
    const selectedId = document.getElementById('profileSelect').value;
    const existingIndex = profiles.findIndex(profile => profile.id === selectedId);
    const profile = {
        id: existingIndex >= 0 ? selectedId : createId(),
        name,
        assessment: result,
        dietPreference: existingIndex >= 0 ? profiles[existingIndex].dietPreference : null
    };

    if (existingIndex >= 0) {
        profiles[existingIndex] = profile;
    } else {
        profiles.push(profile);
    }

    try {
        if (window.apiState) window.apiState.activeProfileId = profile.id;
        await setProfiles(profiles);
    } catch (error) {
        setFormError('assessmentError', error.message);
        return;
    }

    appState.assessment = result;
    saveAssessmentSession(result);
    renderProfileOptions(profile.id);
    displayResults(result);
    setFormError('assessmentError', '');
}

function loadSelectedProfile() {
    const selectedId = document.getElementById('profileSelect').value;
    const profile = getProfiles().find(item => item.id === selectedId);
    if (!profile) {
        setFormError('assessmentError', 'Select a saved profile to load.');
        return;
    }

    if (window.apiState) window.apiState.activeProfileId = profile.id;
    document.getElementById('profileName').value = profile.name;
    const assessment = normalizeAssessmentResult(profile.assessment);
    if (!assessment) {
        setFormError('assessmentError', 'This saved profile is missing valid assessment data.');
        return;
    }

    fillAssessmentForm(assessment);
    appState.assessment = assessment;
    saveAssessmentSession(assessment);
    displayResults(assessment);

    if (profile.dietPreference && typeof restoreDietPreference === 'function') {
        restoreDietPreference(profile.dietPreference);
    }

    setFormError('assessmentError', '');
}

async function deleteSelectedProfile() {
    const selectedId = document.getElementById('profileSelect').value;
    if (!selectedId) {
        setFormError('assessmentError', 'Select a saved profile to delete.');
        return;
    }

    const profiles = getProfiles().filter(profile => profile.id !== selectedId);
    try {
        await setProfiles(profiles);
    } catch (error) {
        setFormError('assessmentError', error.message);
        return;
    }

    if (window.apiState) window.apiState.activeProfileId = '';
    renderProfileOptions();
    setFormError('assessmentError', '');
}

function renderProfileOptions(selectedId = window.apiState?.activeProfileId) {
    const profileSelect = document.getElementById('profileSelect');
    if (!profileSelect) return;

    profileSelect.innerHTML = '<option value="">Select a saved profile</option>';
    getProfiles().forEach(profile => {
        const option = document.createElement('option');
        option.value = profile.id;
        option.textContent = profile.name;
        option.selected = profile.id === selectedId;
        profileSelect.appendChild(option);
    });
}

function restoreActiveProfile() {
    if (typeof isAppDataReady === 'function' && !isAppDataReady()) {
        return;
    }

    const activeProfile = getActiveProfile();
    if (activeProfile) {
        const assessment = normalizeAssessmentResult(activeProfile.assessment);
        if (!assessment) return;

        const profileName = document.getElementById('profileName');
        if (profileName) {
            profileName.value = activeProfile.name;
        }
        fillAssessmentForm(assessment);
        appState.assessment = assessment;
        displayResults(assessment, false);
        return;
    }

    return;
}

function fillAssessmentForm(data) {
    document.getElementById('age').value = data.age || '';
    document.getElementById('height').value = data.height || '';
    document.getElementById('weight').value = data.weight || '';
    document.getElementById('goal').value = data.goal || '';
    document.getElementById('activity').value = data.activity || '';
}

function getRecommendations(age, bmi, goal, activity) {
    const baseRecommendation = getGoalRecommendation(goal) || getGoalRecommendation('maintenance');
    if (!baseRecommendation) {
        return {
            program: 'Balanced Fitness Program',
            schedule: '3-4 days per week with a balanced mix of strength, cardio, and recovery.',
            tips: ['Start conservatively and increase training gradually.']
        };
    }

    const recommendations = {
        program: baseRecommendation.program,
        schedule: baseRecommendation.schedule,
        tips: [...baseRecommendation.tips]
    };

    if (bmi >= 30) {
        recommendations.tips.push('Prioritize low-impact cardio while building consistency.');
    }

    if (activity === 'sedentary') {
        recommendations.tips.push('Start with manageable sessions and increase volume slowly.');
    }

    if (age >= 40) {
        recommendations.tips.push('Include strength training to maintain muscle and bone density.');
    }

    return recommendations;
}



function getSelectedWorkoutDifficulty() {
    const selected = document.querySelector('input[name="workoutDifficulty"]:checked');
    return selected ? selected.value : 'beginner';
}

function getActivityLabel(activity) {
    const labels = {
        sedentary: 'Sedentary',
        light: 'Light activity',
        moderate: 'Moderate activity',
        'very-active': 'Very active'
    };

    return labels[activity] || 'Current activity';
}

function getGoalLabel(goal) {
    const labels = {
        'weight-loss': 'Weight Loss',
        'muscle-gain': 'Muscle Gain',
        endurance: 'Endurance',
        flexibility: 'Flexibility',
        'general-fitness': 'General Fitness'
    };

    return labels[goal] || 'General Fitness';
}

function getWeeklyLoad(activity, difficulty) {
    const base = {
        sedentary: '4 training days, 2 recovery days, 1 full rest day',
        light: '5 training days, 1 recovery day, 1 full rest day',
        moderate: '5 training days, 1 active recovery day, 1 full rest day',
        'very-active': '6 training days with planned recovery blocks'
    };

    return `${base[activity] || base.light} (${difficulty})`;
}

function renderWorkoutPlan(result) {
    const plan = getWorkoutPlan(result.goal);
    const difficulty = getSelectedWorkoutDifficulty();
    if (!plan) return;
    appState.workoutPlan = { ...plan, difficulty };
    setProgramFlowState({ workoutCompletedAt: new Date().toISOString() });

    document.getElementById('workoutGoalFocus').textContent = `${getGoalLabel(result.goal)}: ${plan.focus}`;
    document.getElementById('workoutActivityMatch').textContent = `Adjusted for ${getActivityLabel(result.activity).toLowerCase()} from your assessment.`;
    document.getElementById('workoutWeeklyLoad').textContent = getWeeklyLoad(result.activity, difficulty);

    const weeklyPlan = document.getElementById('weeklyWorkoutPlan');
    weeklyPlan.innerHTML = '';

    plan.days.forEach(day => {
        const dayCard = document.createElement('div');
        dayCard.className = `workout-day${day.rest ? ' rest-day' : ''}`;

        const exerciseItems = day.exercises.map(exercise => (
            `<li><strong>${exercise.name}</strong><span>${exercise[difficulty]}</span></li>`
        )).join('');

        dayCard.innerHTML = `
            <div class="workout-day-header">
                <div>
                    <h4>${day.day}</h4>
                    <p>${day.title}</p>
                </div>
                <span>${day.rest ? 'Rest Day' : day.difficulty}</span>
            </div>
            <ul class="exercise-list">${exerciseItems}</ul>
        `;

        weeklyPlan.appendChild(dayCard);
    });

    const tipsList = document.getElementById('workoutTips');
    tipsList.innerHTML = '';
    plan.notes.forEach(note => {
        const li = document.createElement('li');
        li.textContent = note;
        tipsList.appendChild(li);
    });
}

function showWorkoutPlan() {
    if (!appState.assessment || !appState.assessment.targetCalories) {
        setFormError('assessmentError', 'Complete a valid assessment before viewing your workout plan.');
        return;
    }

    if (!document.getElementById('workout-plan')) {
        window.location.href = 'workout-plans.html';
        return;
    }

    if (typeof setGlobalLoadingState === 'function') {
        setGlobalLoadingState(true, 'Preparing your workout plan...');
    }
    renderWorkoutPlan(appState.assessment);
    document.getElementById('workout-plan').style.display = 'block';
    if (typeof updateProgramFlowProgress === 'function') updateProgramFlowProgress(1);
    document.getElementById('workout-plan').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (typeof setGlobalLoadingState === 'function') {
        setGlobalLoadingState(false);
    }
}

function showAssessmentSection() {
    const assessmentSection = document.getElementById('assessment');
    if (assessmentSection) {
        assessmentSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
    }

    window.location.href = 'assessment.html';
}

function showCompleteProgram(plan) {
    if (!appState.assessment || !appState.assessment.targetCalories || !plan) return;

    const workoutPlan = appState.workoutPlan || getWorkoutPlan(appState.assessment.goal);
    document.getElementById('completeWorkoutSummary').innerHTML =
        `<strong>${getGoalLabel(appState.assessment.goal)}</strong><br>${workoutPlan.focus}<br>${getWeeklyLoad(appState.assessment.activity, workoutPlan.difficulty || getSelectedWorkoutDifficulty())}`;
    document.getElementById('completeDietSummary').innerHTML =
        `<strong>${plan.type.replace('-', ' ')}</strong><br>${plan.dailyCalories} calories/day, ${plan.protein}g protein/day<br>Budget: ${Math.round(plan.dailyBudget)} per day`;

    const completeProgram = document.getElementById('complete-program');
    completeProgram.style.display = 'block';
    if (typeof updateProgramFlowProgress === 'function') updateProgramFlowProgress(3);
    completeProgram.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setCompleteProgramStatus(message) {
    const status = document.getElementById('completeProgramStatus');
    if (!status) return;

    status.textContent = message || '';
    status.style.display = message ? 'block' : 'none';
}

async function saveProgramCompletion() {
    const completedAt = new Date().toISOString();
    const completion = {
        completed: true,
        completedAt,
        assessment: appState.assessment,
        workoutPlan: appState.workoutPlan || getWorkoutPlan(appState.assessment.goal),
        dietPlan: appState.dietPlan
    };

    setProgramFlowState({ programCompletedAt: completedAt });

    if (typeof getActiveProfile !== 'function' || typeof getProfiles !== 'function' || typeof setProfiles !== 'function') {
        return completion;
    }

    const activeProfile = getActiveProfile();
    if (!activeProfile) return completion;

    const profiles = getProfiles().map(profile => {
        if (profile.id !== activeProfile.id) return profile;
        return { ...profile, programCompletion: completion };
    });

    await setProfiles(profiles);
    return completion;
}

async function completeProgram() {
    if (!canCompleteProgram()) {
        setDietError?.('Complete the workout recommendation and generate your diet plan before completing the program.');
        return;
    }

    const button = document.getElementById('completeProgramCta');
    if (button) {
        button.disabled = true;
        button.textContent = 'Completing...';
    }

    try {
        await saveProgramCompletion();
        showCompleteProgram(appState.dietPlan);
        setCompleteProgramStatus('');
    } catch (error) {
        console.error('[diet frontend] program completion save failed', error);
        showCompleteProgram(appState.dietPlan);
        setCompleteProgramStatus(`Program completed locally. Saving failed: ${error.message}`);
    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = 'Complete Program';
        }
    }
}

function displayResults(result, shouldScroll = true) {
    const resultDiv = document.getElementById('assessmentResult');
    if (!resultDiv) return;

    document.getElementById('bmiInfo').innerHTML =
        `Your BMI: <strong>${result.bmi}</strong><br>Status: <strong>${result.bmiStatus}</strong><br>Height: ${result.height}cm | Weight: ${result.weight}kg`;
    document.getElementById('programInfo').textContent = result.recommendations.program;
    document.getElementById('calorieInfo').innerHTML =
        `Daily Calorie Target: <strong>${result.targetCalories}</strong> calories<br>` +
        `BMR: <strong>${Math.round(result.bmr)}</strong> calories/day<br>` +
        `TDEE: <strong>${result.tdee}</strong> calories/day<br>` +
        `This is based on your profile and ${result.goal.replace('-', ' ')} goal`;
    document.getElementById('scheduleInfo').textContent = result.recommendations.schedule;

    const tipsList = document.getElementById('tipsInfo');
    tipsList.innerHTML = '';
    result.recommendations.tips.forEach(tip => {
        const li = document.createElement('li');
        li.textContent = tip;
        tipsList.appendChild(li);
    });

    resultDiv.style.display = 'block';
    if (typeof updateProgramFlowProgress === 'function') updateProgramFlowProgress(0);
    if (shouldScroll) {
        resultDiv.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

function resetAssessment() {
    document.getElementById('assessmentForm').reset();
    document.getElementById('assessmentResult').style.display = 'none';
    const workoutPlan = document.getElementById('workout-plan');
    const dietPlan = document.getElementById('diet-plan');
    const completeProgram = document.getElementById('complete-program');
    if (workoutPlan) workoutPlan.style.display = 'none';
    if (dietPlan) dietPlan.style.display = 'none';
    if (completeProgram) completeProgram.style.display = 'none';
    setFormError('assessmentError', '');
    appState.assessment = {};
    appState.workoutPlan = null;
    appState.dietPlan = null;
    appState.assessmentDraft = null;
    sessionStorage.removeItem(ASSESSMENT_SESSION_KEY);
    clearProgramFlowState();
    if (typeof updateProgramFlowProgress === 'function') updateProgramFlowProgress(0);
}

async function shareCurrentProgram(planType = 'program') {
    if (!window.apiState?.user) {
        alert(requireSignedIn());
        return;
    }

    const plan = {
        assessment: appState.assessment,
        workoutPlan: appState.workoutPlan,
        dietPlan: appState.dietPlan || null,
        createdAt: new Date().toISOString()
    };

    try {
        const result = await sharePlanViaApi(planType, plan);
        alert(`Share link created: ${window.location.origin}${result.url}`);
    } catch (error) {
        alert(error.message);
    }
}

function showDietPlanForm() {
    if (!appState.assessment || !appState.assessment.targetCalories) {
        setFormError('assessmentError', 'Complete a valid assessment before creating a diet plan.');
        return;
    }

    if (!document.getElementById('diet-plan')) {
        window.location.href = 'diet-plans.html';
        return;
    }

    document.getElementById('diet-plan').style.display = 'block';
    if (typeof updateProgramFlowProgress === 'function') updateProgramFlowProgress(2);
    document.getElementById('diet-plan').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

window.resetAssessment = resetAssessment;
window.showWorkoutPlan = showWorkoutPlan;
window.showAssessmentSection = showAssessmentSection;
window.showCompleteProgram = showCompleteProgram;
window.completeProgram = completeProgram;
window.canCompleteProgram = canCompleteProgram;
window.hasCompletedWorkoutStep = hasCompletedWorkoutStep;
window.setProgramFlowState = setProgramFlowState;
window.showDietPlanForm = showDietPlanForm;
window.initWorkoutPlanPage = initWorkoutPlanPage;
window.restoreAssessmentState = restoreAssessmentState;
window.getProfiles = getProfiles;
window.setProfiles = setProfiles;
window.getActiveProfile = getActiveProfile;
window.renderProfileOptions = renderProfileOptions;
window.shareCurrentProgram = shareCurrentProgram;
