async function loadSharedPlan() {
    const container = document.getElementById('sharedPlan');
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');

    if (!id) {
        container.innerHTML = '<div class="form-error">This share link is missing a plan ID.</div>';
        return;
    }

    try {
        const apiUrl = window.buildApiUrl
            ? window.buildApiUrl(`share?id=${encodeURIComponent(id)}`)
            : `${API_BASE_URL}/api/share?id=${encodeURIComponent(id)}`;
        const response = await fetch(apiUrl);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Unable to load this shared plan.');
        }

        const assessment = data.plan.assessment || {};
        const workout = data.plan.workoutPlan || {};
        const diet = data.plan.dietPlan || {};

        container.innerHTML = `
            <h3>${data.planType.charAt(0).toUpperCase() + data.planType.slice(1)} Plan</h3>
            <div class="result-content">
                <div class="result-card">
                    <h4>Assessment</h4>
                    <p>BMI: <strong>${assessment.bmi || 'N/A'}</strong><br>
                    Target calories: <strong>${assessment.targetCalories || 'N/A'}</strong><br>
                    Goal: ${assessment.goal || 'N/A'}</p>
                </div>
                <div class="result-card">
                    <h4>Workout</h4>
                    <p>${workout.focus || 'No workout plan included.'}</p>
                </div>
                <div class="result-card">
                    <h4>Diet</h4>
                    <p>${diet.dailyCalories ? `${diet.dailyCalories} calories/day<br>${diet.protein}g protein/day<br>Budget tier: ${diet.budgetTier}` : 'No diet plan included.'}</p>
                </div>
                <div class="result-card">
                    <h4>Shared</h4>
                    <p>${new Date(data.createdAt).toLocaleString()}</p>
                </div>
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="form-error">${error.message}</div>`;
    }
}

loadSharedPlan();
