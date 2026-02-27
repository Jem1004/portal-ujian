const bcrypt = require('bcryptjs');
const prisma = require('../lib/prisma');

const SALT_ROUNDS = 10;

/**
 * Hash a plaintext password.
 */
async function hashPassword(password) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Verify a plaintext password against a bcrypt hash.
 */
async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

/**
 * Login admin. Verifies credentials and sets session.
 * @param {string} username
 * @param {string} password
 * @param {object} session - express-session object
 */
async function login(username, password, session) {
  const admin = await prisma.admin.findUnique({ where: { username } });

  if (!admin) {
    return { success: false, error: 'Username atau password salah' };
  }

  const valid = await verifyPassword(password, admin.passwordHash);
  if (!valid) {
    return { success: false, error: 'Username atau password salah' };
  }

  session.adminId = admin.id;
  session.username = admin.username;

  return { success: true };
}

/**
 * Logout admin. Destroys the session.
 * @param {object} session - express-session object
 */
function logout(session) {
  return new Promise((resolve, reject) => {
    session.destroy((err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

module.exports = { login, logout, hashPassword, verifyPassword };
