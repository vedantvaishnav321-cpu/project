function setAuthMessage(message, isError = false) {
    const box = document.getElementById('authMessage');
    if (!box) return;

    box.textContent = message;
    box.className = isError ? 'form-error' : 'inline-status';
    box.style.display = message ? 'block' : 'none';
}

function setFormLoading(form, isLoading, loadingText) {
    if (!form) return;

    const button = form.querySelector('button[type="submit"]');
    form.setAttribute('aria-busy', String(isLoading));

    if (button) {
        if (!button.dataset.label) button.dataset.label = button.textContent;
        button.disabled = isLoading;
        button.textContent = isLoading ? loadingText : button.dataset.label;
    }
}

function renderAuthState() {
    const status = document.getElementById('authStatus');
    const signedOut = document.getElementById('signedOutPanel');
    const signedIn = document.getElementById('signedInPanel');

    if (status) {
        status.textContent = apiState.user ? `Signed in as ${apiState.user.name}` : 'Sign in to sync plans and subscriptions';
    }

    if (signedOut) signedOut.style.display = apiState.user ? 'none' : 'grid';
    if (signedIn) signedIn.style.display = apiState.user ? 'flex' : 'none';
}

function getAuthInputs(prefix) {
    return {
        name: document.getElementById(`${prefix}Name`)?.value.trim() || '',
        email: document.getElementById(`${prefix}Email`)?.value.trim() || '',
        password: document.getElementById(`${prefix}Password`)?.value || ''
    };
}

function initAuthUI() {
    renderAuthState();

    const signupForm = document.getElementById('signupForm');
    const loginForm = document.getElementById('loginForm');
    const logoutButton = document.getElementById('logoutBtn');

    if (signupForm) {
        signupForm.addEventListener('submit', async event => {
            event.preventDefault();
            setFormLoading(signupForm, true, 'Creating...');
            try {
                await signupUser(getAuthInputs('signup'));
                setAuthMessage('Account created. Your plans will now sync to the server.');
                renderAuthState();
                if (typeof renderProfileOptions === 'function') renderProfileOptions();
            } catch (error) {
                setAuthMessage(error.message, true);
            } finally {
                setFormLoading(signupForm, false);
            }
        });
    }

    if (loginForm) {
        loginForm.addEventListener('submit', async event => {
            event.preventDefault();
            setFormLoading(loginForm, true, 'Signing in...');
            try {
                await loginUser(getAuthInputs('login'));
                setAuthMessage('Signed in. Your saved plans are available.');
                renderAuthState();
                if (typeof renderProfileOptions === 'function') renderProfileOptions();
            } catch (error) {
                setAuthMessage(error.message, true);
            } finally {
                setFormLoading(loginForm, false);
            }
        });
    }

    if (logoutButton) {
        logoutButton.addEventListener('click', async () => {
            logoutButton.disabled = true;
            try {
                await logoutUser();
                setAuthMessage('Signed out.');
                renderAuthState();
                if (typeof renderProfileOptions === 'function') renderProfileOptions();
            } finally {
                logoutButton.disabled = false;
            }
        });
    }
}

window.initAuthUI = initAuthUI;
window.renderAuthState = renderAuthState;
