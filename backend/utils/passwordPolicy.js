const PASSWORD_REQUIREMENTS = 'Password must be at least 8 characters and contain at least one letter and one number';
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

const isPasswordValid = (password) => typeof password === 'string' && PASSWORD_PATTERN.test(password);

module.exports = { PASSWORD_REQUIREMENTS, PASSWORD_PATTERN, isPasswordValid };
