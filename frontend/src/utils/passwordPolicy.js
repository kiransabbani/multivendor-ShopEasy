export const PASSWORD_REQUIREMENTS = 'At least 8 characters, including at least one letter and one number.';
export const PASSWORD_PATTERN = '^(?=.*[A-Za-z])(?=.*\\d).{8,}$';

export const isPasswordValid = (password) => (
  typeof password === 'string' && new RegExp(PASSWORD_PATTERN).test(password)
);
