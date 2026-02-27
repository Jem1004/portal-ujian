/**
 * fast-check generators for token-related data.
 */
const fc = require('fast-check');

const SAFE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

/** Generate a valid token string (mimics tokenService output). */
const validToken = (length = 8) =>
  fc.stringOf(fc.constantFrom(...SAFE_CHARS.split('')), { minLength: length, maxLength: length });

/** Generate an arbitrary string that may or may not be a valid token. */
const arbitraryToken = () => fc.string({ minLength: 1, maxLength: 20 });

/** Generate a password string. */
const password = () => fc.string({ minLength: 1, maxLength: 72 }).filter(s => s.trim().length > 0);

module.exports = { validToken, arbitraryToken, password };
