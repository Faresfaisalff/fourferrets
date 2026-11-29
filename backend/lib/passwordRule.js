// The one password rule for every account (sign-up, password change, first login, employees, reset).
// At least 8 characters, with a lowercase letter, an uppercase letter, a number and a special character.

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const PASSWORD_RULE_MESSAGE = 'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character.';

function isStrongPassword(pw) {
  return typeof pw === 'string' && STRONG_PASSWORD_REGEX.test(pw);
}

module.exports = { isStrongPassword, PASSWORD_RULE_MESSAGE };
