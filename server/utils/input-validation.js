const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanString(value, maxLength = 255) {
    return String(value || '').trim().slice(0, maxLength);
}

function normalizeEmail(value) {
    return cleanString(value, 254).toLowerCase();
}

function validateAuthInput({ name, email, password }, { requireName = false } = {}) {
    const errors = [];
    const cleanName = cleanString(name, 80);
    const cleanEmail = normalizeEmail(email);
    const cleanPassword = String(password || '');

    if (requireName && (cleanName.length < 2 || cleanName.length > 80)) {
        errors.push('Name must be between 2 and 80 characters.');
    }

    if (!EMAIL_PATTERN.test(cleanEmail)) {
        errors.push('Enter a valid email address.');
    }

    if (cleanPassword.length < 8 || cleanPassword.length > 128) {
        errors.push('Password must be between 8 and 128 characters.');
    }

    return {
        errors,
        value: {
            name: cleanName,
            email: cleanEmail,
            password: cleanPassword
        }
    };
}

module.exports = {
    cleanString,
    normalizeEmail,
    validateAuthInput
};
