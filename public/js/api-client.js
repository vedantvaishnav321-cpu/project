const API_TOKEN_KEY = 'gymApiToken';
const ACTIVE_PROFILE_SESSION_KEY = 'gymActiveProfileId';
const API_BASE_URL = window.location.protocol.startsWith('http') && window.location.port !== '5500'
    ? window.location.origin
    : 'http://127.0.0.1:8000';

const apiState = {
    token: sessionStorage.getItem(API_TOKEN_KEY) || '',
    user: null,
    profiles: [],
    progress: [],
    subscriptions: [],
    activeProfileId: ''
};

class ApiRequestError extends Error {
    constructor(message, { status = 0, code = 'REQUEST_FAILED', details = null } = {}) {
        super(message);
        this.name = 'ApiRequestError';
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

function buildApiUrl(path) {
    const cleanPath = path.replace(/^\/+/, '').replace(/^api\/?/, '');
    return `${API_BASE_URL}/api/${cleanPath}`;
}

function getFriendlyApiMessage(error, fallback = 'The server request failed.') {
    if (error.name === 'AbortError') {
        return 'The server took too long to respond. Please try again.';
    }

    if (!navigator.onLine) {
        return 'You appear to be offline. Check your connection and try again.';
    }

    return error.message || fallback;
}

async function apiRequest(path, options = {}) {
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs || 12000;
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
    const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {})
    };

    if (apiState.token) {
        headers.Authorization = `Bearer ${apiState.token}`;
    }

    try {
        const response = await fetch(buildApiUrl(path), {
            ...options,
            headers,
            signal: options.signal || controller.signal
        });
        const body = await response.json().catch(() => ({}));

        if (!response.ok) {
            if (response.status === 401) {
                setApiToken('');
                apiState.user = null;
            }

            throw new ApiRequestError(body.error || 'The server request failed.', {
                status: response.status,
                code: body.code || 'HTTP_ERROR',
                details: body
            });
        }

        return body;
    } catch (error) {
        if (error instanceof ApiRequestError) throw error;
        throw new ApiRequestError(getFriendlyApiMessage(error), {
            code: error.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR'
        });
    } finally {
        window.clearTimeout(timeoutId);
    }
}

async function dietApiRequest(path, options = {}) {
    try {
        return await apiRequest(path, options);
    } catch (error) {
        console.error('[diet frontend] fetch error', error);
        throw error;
    }
}

function setApiToken(token) {
    apiState.token = token || '';
    if (apiState.token) {
        sessionStorage.setItem(API_TOKEN_KEY, apiState.token);
    } else {
        sessionStorage.removeItem(API_TOKEN_KEY);
    }
}

async function initApiSession() {
    if (!apiState.token) return apiState;

    try {
        const data = await apiRequest('/api/me');
        apiState.user = data.user;
        apiState.profiles = data.profiles || [];
        apiState.progress = data.progress || [];
        apiState.subscriptions = data.subscriptions || [];
        const savedActiveId = sessionStorage.getItem(ACTIVE_PROFILE_SESSION_KEY);
        const savedProfile = apiState.profiles.find(profile => profile.id === savedActiveId);
        const newestProfile = [...apiState.profiles].sort((a, b) => (
            new Date(b.updatedAt || b.assessment?.updatedAt || 0) - new Date(a.updatedAt || a.assessment?.updatedAt || 0)
        ))[0];
        apiState.activeProfileId = savedProfile?.id || newestProfile?.id || '';
        if (apiState.activeProfileId) {
            sessionStorage.setItem(ACTIVE_PROFILE_SESSION_KEY, apiState.activeProfileId);
        }
    } catch (error) {
        setApiToken('');
        apiState.user = null;
        apiState.profiles = [];
        apiState.progress = [];
        apiState.subscriptions = [];
        apiState.activeProfileId = '';
        sessionStorage.removeItem(ACTIVE_PROFILE_SESSION_KEY);
        console.warn('Session restore failed.', error);
    }

    return apiState;
}

async function signupUser({ name, email, password }) {
    const data = await apiRequest('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ name, email, password })
    });
    setApiToken(data.token);
    apiState.user = data.user;
    await initApiSession();
    return data.user;
}

async function loginUser({ email, password }) {
    const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
    });
    setApiToken(data.token);
    apiState.user = data.user;
    await initApiSession();
    return data.user;
}

async function logoutUser() {
    try {
        if (apiState.token) {
            await apiRequest('/api/auth/logout', { method: 'POST' });
        }
    } catch (error) {
        console.warn('Logout history could not be updated.', error);
    } finally {
        setApiToken('');
        apiState.user = null;
        apiState.profiles = [];
        apiState.progress = [];
        apiState.subscriptions = [];
        apiState.activeProfileId = '';
        sessionStorage.removeItem(ACTIVE_PROFILE_SESSION_KEY);
    }
}

async function saveProfilesToApi(profiles) {
    const data = await apiRequest('/api/profiles', {
        method: 'POST',
        body: JSON.stringify({ profiles })
    });
    apiState.profiles = data.profiles || [];
    if (apiState.activeProfileId) {
        sessionStorage.setItem(ACTIVE_PROFILE_SESSION_KEY, apiState.activeProfileId);
    }
    return apiState.profiles;
}

async function saveDietPlanToApi(plan) {
    const data = await dietApiRequest('/api/diet-plans', {
        method: 'POST',
        body: JSON.stringify({ plan })
    });
    return unwrapDietPlanResponse(data);
}

async function loadLatestDietPlanFromApi() {
    const data = await dietApiRequest('/api/diet-plans/latest');
    return unwrapDietPlanResponse(data);
}

function unwrapDietPlanResponse(data) {
    if (!data || typeof data !== 'object') return null;
    const plan = Object.prototype.hasOwnProperty.call(data, 'dietPlan') ? data.dietPlan : data;
    if (!plan || typeof plan !== 'object') return null;
    return Object.keys(plan).length ? plan : null;
}

async function saveProgressToApi(entry) {
    const data = await apiRequest('/api/progress', {
        method: 'POST',
        body: JSON.stringify(entry)
    });
    apiState.progress = [data.progress, ...apiState.progress];
    return data.progress;
}

async function sharePlanViaApi(planType, plan) {
    return apiRequest('/api/share', {
        method: 'POST',
        body: JSON.stringify({ planType, plan })
    });
}

async function startCheckout(planName) {
    const data = await apiRequest('/api/payments/checkout', {
        method: 'POST',
        body: JSON.stringify({ planName })
    });

    if (data.subscription) {
        apiState.subscriptions = [
            data.subscription,
            ...apiState.subscriptions.filter(subscription => subscription.id !== data.subscription.id)
        ];
    }

    return data;
}

async function cancelSubscription(subscriptionId) {
    const data = await apiRequest('/api/subscriptions/cancel', {
        method: 'POST',
        body: JSON.stringify({ subscriptionId })
    });
    apiState.subscriptions = apiState.subscriptions.map(subscription => (
        subscription.id === subscriptionId ? data.subscription : subscription
    ));
    return data.subscription;
}

function requireSignedIn() {
    if (apiState.user) return '';
    return 'Sign in or create an account to save data, share plans, or manage subscriptions.';
}

window.apiState = apiState;
window.ApiRequestError = ApiRequestError;
window.API_BASE_URL = API_BASE_URL;
window.buildApiUrl = buildApiUrl;
window.initApiSession = initApiSession;
window.signupUser = signupUser;
window.loginUser = loginUser;
window.logoutUser = logoutUser;
window.saveProfilesToApi = saveProfilesToApi;
window.saveDietPlanToApi = saveDietPlanToApi;
window.loadLatestDietPlanFromApi = loadLatestDietPlanFromApi;
window.saveProgressToApi = saveProgressToApi;
window.sharePlanViaApi = sharePlanViaApi;
window.startCheckout = startCheckout;
window.cancelSubscription = cancelSubscription;
window.requireSignedIn = requireSignedIn;
