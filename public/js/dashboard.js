function formatGoal(goal) {
    if (!goal) return 'No goal yet';
    return goal.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

function getLatestProfile() {
    return apiState.profiles[0] || null;
}

function getLatestSubscription() {
    return apiState.subscriptions[0] || null;
}

function getLastSevenDays() {
    const days = [];
    const today = new Date();

    for (let index = 6; index >= 0; index -= 1) {
        const date = new Date(today);
        date.setDate(today.getDate() - index);
        days.push({
            key: date.toISOString().slice(0, 10),
            label: date.toLocaleDateString(undefined, { weekday: 'short' }),
            minutes: 0
        });
    }

    return days;
}

function getWeeklyProgress(entries) {
    const days = getLastSevenDays();
    const dayMap = new Map(days.map(day => [day.key, day]));

    entries.forEach(entry => {
        const day = dayMap.get(entry.date);
        if (day) {
            day.minutes += Number(entry.duration) || 0;
        }
    });

    return days;
}

function renderWeeklyChart(entries) {
    const chart = document.getElementById('weeklyProgressChart');
    const total = document.getElementById('weeklyTotal');
    const days = getWeeklyProgress(entries);
    const maxMinutes = Math.max(...days.map(day => day.minutes), 60);

    chart.innerHTML = '';
    days.forEach(day => {
        const bar = document.createElement('div');
        const height = Math.max((day.minutes / maxMinutes) * 100, day.minutes ? 12 : 4);

        bar.className = 'chart-bar';
        bar.innerHTML = `
            <div class="bar-track">
                <span style="height: ${height}%"></span>
            </div>
            <strong>${day.minutes}</strong>
            <small>${day.label}</small>
        `;
        chart.appendChild(bar);
    });

    total.textContent = `${days.reduce((sum, day) => sum + day.minutes, 0)} min`;
}

function renderHistory(entries) {
    const history = document.getElementById('recentHistory');
    const recent = entries.slice(0, 5);

    history.innerHTML = '';
    if (!recent.length) {
        history.innerHTML = '<div class="dashboard-note">No workout history yet. Log your first workout to start tracking progress.</div>';
        return;
    }

    recent.forEach(entry => {
        const item = document.createElement('div');
        item.className = 'history-item';
        item.innerHTML = `
            <div>
                <strong>${entry.type}</strong>
                <span>${entry.date}</span>
            </div>
            <p>${entry.duration} min | ${entry.calories || 0} calories</p>
        `;
        history.appendChild(item);
    });
}

function renderDashboard() {
    const empty = document.getElementById('dashboardEmpty');
    const content = document.getElementById('dashboardContent');

    if (!apiState.user) {
        empty.style.display = 'block';
        content.style.display = 'none';
        return;
    }

    const profile = getLatestProfile();
    const assessment = profile?.assessment || {};
    const subscription = getLatestSubscription();
    const progress = apiState.progress || [];
    const completedWorkouts = progress.length;
    const workoutMinutes = progress.reduce((sum, entry) => sum + (Number(entry.duration) || 0), 0);
    const caloriesConsumed = progress.reduce((sum, entry) => sum + (Number(entry.consumedCalories) || 0), 0);

    empty.style.display = 'none';
    content.style.display = 'block';

    document.getElementById('dashboardTitle').textContent = `${apiState.user.name}'s Fitness Snapshot`;
    document.getElementById('profileAvatar').textContent = apiState.user.name.charAt(0).toUpperCase();
    document.getElementById('profileNameDisplay').textContent = apiState.user.name;
    document.getElementById('profileEmailDisplay').textContent = apiState.user.email;
    document.getElementById('currentGoal').textContent = formatGoal(assessment.goal);

    document.getElementById('bmiProgress').textContent = assessment.bmi || '--';
    document.getElementById('bmiStatusDisplay').textContent = assessment.bmiStatus
        ? `${assessment.bmiStatus} | ${assessment.weight}kg at ${assessment.height}cm`
        : 'Complete an assessment to calculate BMI.';

    document.getElementById('caloriesConsumed').textContent = caloriesConsumed || assessment.targetCalories || 0;
    document.getElementById('calorieTargetDisplay').textContent = assessment.targetCalories
        ? `${caloriesConsumed ? 'Logged intake' : 'Daily target'}: ${assessment.targetCalories} calories`
        : 'No calorie target yet.';

    document.getElementById('completedWorkouts').textContent = completedWorkouts;
    document.getElementById('workoutMinutesDisplay').textContent = `${workoutMinutes} total minutes logged.`;

    document.getElementById('subscriptionStatusDisplay').textContent = subscription
        ? `${subscription.planName} | ${subscription.status}`
        : 'No active plan';

    renderWeeklyChart(progress);
    renderHistory(progress);
}

function setDashboardLogError(message) {
    const error = document.getElementById('dashboardLogError');
    if (!error) return;

    error.textContent = message;
    error.style.display = message ? 'block' : 'none';
}

function initDashboardLogForm() {
    const form = document.getElementById('dashboardLogForm');
    const dateInput = document.getElementById('dashboardLogDate');
    if (!form) return;

    dateInput.value = new Date().toISOString().slice(0, 10);

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!apiState.user) {
            setDashboardLogError('Sign in before saving progress.');
            return;
        }

        const entry = {
            date: dateInput.value,
            type: document.getElementById('dashboardWorkoutType').value,
            duration: parseInt(document.getElementById('dashboardDuration').value, 10),
            calories: parseInt(document.getElementById('dashboardCaloriesBurned').value || '0', 10),
            consumedCalories: parseInt(document.getElementById('dashboardCaloriesConsumed').value || '0', 10)
        };

        if (!entry.date || !entry.type || !Number.isInteger(entry.duration) || entry.duration < 5 || entry.duration > 300) {
            setDashboardLogError('Choose a date, workout type, and duration between 5 and 300 minutes.');
            return;
        }

        if (entry.calories < 0 || entry.calories > 3000 || entry.consumedCalories < 0 || entry.consumedCalories > 10000) {
            setDashboardLogError('Calories burned must be 0-3000 and calories consumed must be 0-10000.');
            return;
        }

        try {
            form.setAttribute('aria-busy', 'true');
            await saveProgressToApi(entry);
            setDashboardLogError('');
            form.reset();
            dateInput.value = new Date().toISOString().slice(0, 10);
            renderDashboard();
        } catch (error) {
            setDashboardLogError(error.message);
        } finally {
            form.setAttribute('aria-busy', 'false');
        }
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    const status = document.getElementById('appDataStatus');
    if (status) {
        status.textContent = 'Loading dashboard...';
        status.style.display = 'block';
    }

    try {
        await initApiSession();
        initDashboardLogForm();
        renderDashboard();
    } catch (error) {
        const errorBox = document.getElementById('appDataError');
        if (errorBox) {
            errorBox.textContent = error.message || 'Dashboard data could not be loaded.';
            errorBox.style.display = 'block';
        }
    } finally {
        if (status) status.style.display = 'none';
    }
});
