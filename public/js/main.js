document.addEventListener('DOMContentLoaded', async function () {
    setPageStatus('Loading your fitness workspace...');

    if (typeof initApiSession === 'function') {
        await initApiSession();
    }

    if (window.appDataReady) {
        try {
            await window.appDataReady;
        } catch (error) {
            console.error('Failed to load app data:', error);
        }
    }

    if (typeof isAppDataReady === 'function' && !isAppDataReady()) {
        disableDataDependentControls();
    }

    initUI();
    if (typeof initAuthUI === 'function') initAuthUI();
    initAssessmentForm();
    initWorkoutPlanPage();
    initDietPreferences();
    setPageStatus('');
});

window.addEventListener('load', logPagePerformance);

function disableDataDependentControls() {
    document.querySelectorAll(
        '#assessmentForm button, .diet-submit-btn, .proceed-btn, input[name="workoutDifficulty"]'
    ).forEach(control => {
        control.disabled = true;
    });
}

function setPageStatus(message, isError = false) {
    const status = document.getElementById('appDataStatus');
    const error = document.getElementById('appDataError');
    const active = isError ? error : status;
    const inactive = isError ? status : error;

    if (inactive) inactive.style.display = 'none';
    if (!active) return;

    active.textContent = message;
    active.style.display = message ? 'block' : 'none';
}
