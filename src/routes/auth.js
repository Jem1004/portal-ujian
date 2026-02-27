const express = require('express');
const router = express.Router();
const authService = require('../services/authService');

/**
 * POST /api/auth/login
 * Verify admin credentials, set session, return JSON success.
 */
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username dan password harus diisi' });
    }

    const result = await authService.login(username, password, req.session);
    if (!result.success) {
      return res.status(401).json(result);
    }

    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/logout
 * Destroy session, return JSON success.
 */
router.post('/logout', async (req, res, next) => {
  try {
    await authService.logout(req.session);
    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/me
 * Return authentication status JSON.
 */
router.get('/me', (req, res) => {
  if (req.session && req.session.adminId) {
    return res.json({ authenticated: true, username: req.session.username });
  }
  return res.json({ authenticated: false });
});

module.exports = router;
