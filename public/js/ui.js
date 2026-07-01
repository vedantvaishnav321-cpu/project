function scrollToSection(section) {
    if (section) {
        section.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    }
}

function initNavigation() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            scrollToSection(document.querySelector(this.getAttribute('href')));
        });
    });
}

function initContactForm() {
    const contactForm = document.getElementById('contactForm');
    if (!contactForm) return;

    contactForm.addEventListener('submit', function (e) {
        e.preventDefault();

        const name = document.getElementById('name').value;
        const email = document.getElementById('email').value;
        const message = document.getElementById('message').value;

        if (!name || !email || !message) {
            alert('Please fill in all required fields');
            return;
        }

        alert(`Thank you ${name}! We received your message and will contact you soon at ${email}.`);
        contactForm.reset();
    });
}

function initHeroButton() {
    const heroButton = document.querySelector('.hero button');
    if (!heroButton) return;

    heroButton.addEventListener('click', function () {
        const target = document.getElementById('pricing');
        if (target) {
            scrollToSection(target);
        }
    });
}

function initPricingButtons() {
    document.querySelectorAll('.pricing-btn').forEach(button => {
        button.addEventListener('click', async function () {
            const planName = this.dataset.planName || this.closest('.pricing-card').querySelector('h3').textContent;
            const status = document.getElementById('pricingStatus');

            if (!window.apiState?.user) {
                if (status) {
                    status.textContent = 'Please sign in before starting checkout.';
                    status.style.display = 'block';
                }
                window.location.href = 'assessment.html';
                return;
            }

            try {
                this.disabled = true;
                if (status) {
                    status.textContent = `Activating ${planName} plan...`;
                    status.style.display = 'block';
                }

                const result = await startCheckout(planName);
                if (result.checkoutUrl) {
                    window.location.href = result.checkoutUrl;
                    return;
                }

                if (status) {
                    status.textContent = result.message || 'Plan activated successfully.';
                    status.style.display = 'block';
                }
                renderSubscriptionPanel();
            } catch (error) {
                if (status) {
                    status.textContent = error.message;
                    status.style.display = 'block';
                } else {
                    alert(error.message);
                }
            } finally {
                this.disabled = false;
            }
        });
    });

    renderSubscriptionPanel();
}

function renderSubscriptionPanel() {
    const status = document.getElementById('subscriptionStatus');
    const actions = document.getElementById('subscriptionActions');
    if (!status || !actions) return;

    actions.innerHTML = '';
    if (!window.apiState?.user) {
        status.textContent = 'Sign in from the assessment page, then choose a plan to start checkout.';
        return;
    }

    const latest = window.apiState.subscriptions?.[0];
    if (!latest) {
        status.textContent = 'No subscription history yet. Start a 7-day trial from a plan above.';
        return;
    }

    status.textContent = `${latest.planName} subscription status: ${latest.status}. Trial ends ${new Date(latest.trialEndsAt).toLocaleDateString()}.`;

    if (latest.status !== 'cancelled') {
        const cancelButton = document.createElement('button');
        cancelButton.type = 'button';
        cancelButton.className = 'reset-btn';
        cancelButton.textContent = 'Cancel Subscription';
        cancelButton.addEventListener('click', async () => {
            try {
                await cancelSubscription(latest.id);
                renderSubscriptionPanel();
            } catch (error) {
                status.textContent = error.message;
            }
        });
        actions.appendChild(cancelButton);
    }
}

function initBackToTopButton() {
    const backToTopButton = document.querySelector('.back-to-top');
    if (!backToTopButton) return;

    function toggleBackToTopButton() {
        backToTopButton.classList.toggle('show', window.scrollY > 300);
    }

    window.addEventListener('scroll', toggleBackToTopButton);
    toggleBackToTopButton();

    backToTopButton.addEventListener('click', function () {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
}

const PROGRAM_FLOW_STEPS = [
    {
        label: 'assessment',
        path: 'assessment.html',
        match: text => text.includes('assessment')
    },
    {
        label: 'workout',
        path: 'workout-plans.html',
        match: text => text.includes('workout')
    },
    {
        label: 'diet',
        path: 'diet-plans.html',
        match: text => text.includes('diet')
    },
    {
        label: 'complete',
        path: 'diet-plans.html#complete-program',
        match: text => text.includes('complete')
    }
];

function getProgramFlowStepIndex() {
    const path = window.location.pathname.split('/').pop() || 'index.html';
    const completeProgram = document.getElementById('complete-program');
    const isCompleteVisible = completeProgram && completeProgram.style.display !== 'none';
    const dietResult = document.getElementById('dietResult');
    const isDietVisible = dietResult && dietResult.style.display !== 'none';

    if (isCompleteVisible) return 3;
    if (path === 'diet-plans.html' || isDietVisible) return 2;
    if (path === 'workout-plans.html') return 1;
    return 0;
}

function updateProgramFlowProgress(activeIndex = getProgramFlowStepIndex()) {
    document.querySelectorAll('.program-flow').forEach(flow => {
        const steps = Array.from(flow.querySelectorAll('.flow-step'));

        steps.forEach((step, index) => {
            step.classList.toggle('active', index === activeIndex);
            step.classList.toggle('complete', index < activeIndex);
            step.setAttribute('aria-current', index === activeIndex ? 'step' : 'false');
        });
    });
}

function navigateProgramFlowStep(index) {
    const target = PROGRAM_FLOW_STEPS[index];
    if (!target) return;

    if (index === 1 && typeof showWorkoutPlan === 'function' && document.getElementById('assessment')) {
        showWorkoutPlan();
        return;
    }

    if (index === 2 && typeof showDietPlanForm === 'function' && document.getElementById('workout-plan')) {
        showDietPlanForm();
        return;
    }

    if (index === 3) {
        if (typeof canCompleteProgram === 'function' && canCompleteProgram()) {
            completeProgramFlow();
        }
        return;
    }

    window.location.href = target.path;
}

function initProgramFlow() {
    document.querySelectorAll('.program-flow .flow-step').forEach(step => {
        const stepText = step.textContent.trim().toLowerCase();
        const targetIndex = PROGRAM_FLOW_STEPS.findIndex(flowStep => flowStep.match(stepText));
        if (targetIndex === -1) return;

        step.setAttribute('role', 'button');
        step.setAttribute('tabindex', '0');

        step.addEventListener('click', function () {
            navigateProgramFlowStep(targetIndex);
        });

        step.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                navigateProgramFlowStep(targetIndex);
            }
        });
    });

    updateProgramFlowProgress();
}

function completeProgramFlow() {
    const activeIndex = getProgramFlowStepIndex();

    if (typeof completeProgram === 'function' && typeof canCompleteProgram === 'function' && canCompleteProgram()) {
        completeProgram();
        return;
    }

    if (activeIndex === 0 && typeof showWorkoutPlan === 'function' && document.getElementById('assessment')) {
        showWorkoutPlan();
        return;
    }

    if (activeIndex === 1 && typeof showDietPlanForm === 'function') {
        showDietPlanForm();
        return;
    }

    const completeProgram = document.getElementById('complete-program');
    if (activeIndex >= 2 && completeProgram && completeProgram.style.display !== 'none') {
        completeProgram.scrollIntoView({ behavior: 'smooth', block: 'start' });
        updateProgramFlowProgress(3);
        return;
    }

    window.location.href = 'assessment.html';
}

function createTrackerId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
    }

    return `workout-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getTrackerEntries() {
    return window.apiState?.progress || [];
}

async function setTrackerEntries(entry) {
    if (typeof requireSignedIn === 'function') {
        const message = requireSignedIn();
        if (message) throw new Error(message);
    }

    await saveProgressToApi(entry);
}

function setTrackerError(message) {
    const errorBox = document.getElementById('trackerError');
    if (!errorBox) return;

    errorBox.textContent = message;
    errorBox.style.display = message ? 'block' : 'none';
}

function initTracker() {
    const trackerForm = document.getElementById('trackerForm');
    if (!trackerForm) return;

    const dateInput = document.getElementById('trackerDate');
    if (dateInput && !dateInput.value) {
        dateInput.value = new Date().toISOString().slice(0, 10);
    }

    trackerForm.addEventListener('submit', function (e) {
        e.preventDefault();

        const entry = {
            id: createTrackerId(),
            date: document.getElementById('trackerDate').value,
            type: document.getElementById('workoutType').value,
            duration: parseInt(document.getElementById('duration').value, 10),
            calories: parseInt(document.getElementById('caloriesBurned').value || '0', 10),
            notes: document.getElementById('trackerNotes').value.trim()
        };

        const validationMessage = validateTrackerEntry(entry);
        if (validationMessage) {
            setTrackerError(validationMessage);
            return;
        }

        setTrackerEntries(entry)
            .then(() => {
                setTrackerError('');
                trackerForm.reset();
                dateInput.value = new Date().toISOString().slice(0, 10);
                renderTrackerEntries();
            })
            .catch(error => setTrackerError(error.message));
    });

    renderTrackerEntries();
}

function validateTrackerEntry(entry) {
    if (!entry.date) {
        return 'Choose a workout date.';
    }

    if (!entry.type) {
        return 'Select a workout type.';
    }

    if (!Number.isInteger(entry.duration) || entry.duration < 5 || entry.duration > 300) {
        return 'Enter a workout duration between 5 and 300 minutes.';
    }

    if (!Number.isInteger(entry.calories) || entry.calories < 0 || entry.calories > 3000) {
        return 'Calories burned must be between 0 and 3000.';
    }

    return '';
}

function renderTrackerEntries() {
    const entries = getTrackerEntries();
    const trackerList = document.getElementById('trackerList');
    if (!trackerList) return;

    const totalMinutes = entries.reduce((sum, entry) => sum + entry.duration, 0);
    const totalCalories = entries.reduce((sum, entry) => sum + entry.calories, 0);

    document.getElementById('trackedWorkouts').textContent = entries.length;
    document.getElementById('trackedMinutes').textContent = totalMinutes;
    document.getElementById('trackedCalories').textContent = totalCalories;

    trackerList.innerHTML = '';
    if (!entries.length) {
        const emptyState = document.createElement('div');
        emptyState.className = 'tracker-entry';
        emptyState.textContent = 'No workouts logged yet.';
        trackerList.appendChild(emptyState);
        return;
    }

    entries.forEach(entry => {
        const item = document.createElement('div');
        item.className = 'tracker-entry';

        const title = document.createElement('h4');
        title.textContent = `${entry.type} - ${entry.date}`;

        const metrics = document.createElement('p');
        metrics.textContent = `${entry.duration} minutes | ${entry.calories} calories`;

        item.appendChild(title);
        item.appendChild(metrics);

        if (entry.notes) {
            const notes = document.createElement('p');
            notes.textContent = entry.notes;
            item.appendChild(notes);
        }

        trackerList.appendChild(item);
    });
}

function initCardAnimations() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -100px 0px'
    };

    const observer = new IntersectionObserver(function (entries) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.animation = 'fadeInUp 0.6s ease-out forwards';
            }
        });
    }, observerOptions);

    document.querySelectorAll('.program-card, .diet-card, .pricing-card, .testimonial').forEach(card => {
        observer.observe(card);
    });
}

function addAnimationStyles() {
    const style = document.createElement('style');
    style.textContent = `
        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(20px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
    `;
    document.head.appendChild(style);
}

function initDarkMode() {
    document.body.classList.add('dark-mode');
}

function logPagePerformance() {
    const perfData = window.performance.timing;
    const pageLoadTime = perfData.loadEventEnd - perfData.navigationStart;
    console.log(`Page load time: ${pageLoadTime}ms`);
}

function initUI() {
    initNavigation();
    initContactForm();
    initHeroButton();
    initPricingButtons();
    initBackToTopButton();
    initProgramFlow();
    initTracker();
    initCardAnimations();
    addAnimationStyles();
    initDarkMode();
}

window.completeProgramFlow = completeProgramFlow;
window.updateProgramFlowProgress = updateProgramFlowProgress;
