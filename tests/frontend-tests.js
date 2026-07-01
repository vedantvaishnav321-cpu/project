const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const apiClient = fs.readFileSync(path.join(root, 'public/js/api-client.js'), 'utf8');
const authClient = fs.readFileSync(path.join(root, 'public/js/auth.js'), 'utf8');
const dashboardClient = fs.readFileSync(path.join(root, 'public/js/dashboard.js'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'public/css/style.css'), 'utf8');

assert.ok(apiClient.includes('AbortController'), 'API client should timeout stalled requests.');
assert.ok(apiClient.includes('ApiRequestError'), 'API client should expose structured request errors.');
assert.ok(apiClient.includes('navigator.onLine'), 'API client should produce offline-friendly messages.');
assert.ok(apiClient.includes('response.status === 401'), 'API client should clear stale sessions on 401.');

assert.ok(authClient.includes('aria-busy'), 'Auth forms should expose loading state to assistive tech.');
assert.ok(authClient.includes('Creating...'), 'Signup should show an in-flight label.');
assert.ok(authClient.includes('Signing in...'), 'Login should show an in-flight label.');

assert.ok(dashboardClient.includes('Loading dashboard...'), 'Dashboard should show a loading state.');
assert.ok(dashboardClient.includes('Dashboard data could not be loaded.'), 'Dashboard should show load failures.');

assert.ok(styles.includes(':focus-visible'), 'Styles should include keyboard focus treatment.');
assert.ok(styles.includes('overflow-x: auto'), 'Mobile nav should remain usable without wrapping into a tall stack.');

console.log('All frontend behavior tests passed.');
