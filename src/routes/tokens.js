const express = require('express');
const router = express.Router({ mergeParams: true });
const requireAuth = require('../middleware/auth');
const sessionService = require('../services/sessionService');
const tokenService = require('../services/tokenService');

// All routes protected by auth middleware
router.use(requireAuth);

/**
 * POST /api/sessions/:id/token/generate
 * Generate a new access token for a session.
 */
router.post('/generate', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const session = await sessionService.getById(id);

    if (!session) {
      return res.status(404).json({ success: false, error: 'Sesi tidak ditemukan' });
    }

    const token = await tokenService.generate(id);
    return res.json({ token });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/sessions/:id/token
 * Get the currently active token for a session.
 */
router.get('/', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const session = await sessionService.getById(id);

    if (!session) {
      return res.status(404).json({ success: false, error: 'Sesi tidak ditemukan' });
    }

    const token = await tokenService.getActiveToken(id);
    return res.json({ token });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/sessions/:id/token/auto-rotate
 * Enable or disable auto-rotation for a session's token.
 */
router.put('/auto-rotate', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const session = await sessionService.getById(id);

    if (!session) {
      return res.status(404).json({ success: false, error: 'Sesi tidak ditemukan' });
    }

    const { autoRotate, interval } = req.body;

    if (autoRotate) {
      await tokenService.startAutoRotation(id, interval);
      await sessionService.update(id, { autoRotate: true, rotationInterval: interval });
    } else {
      tokenService.stopAutoRotation(id);
      await sessionService.update(id, { autoRotate: false });
    }

    return res.json({ autoRotate: !!autoRotate, interval: interval || session.rotationInterval });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
