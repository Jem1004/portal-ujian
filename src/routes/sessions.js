const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const sessionService = require('../services/sessionService');

// All routes protected by auth middleware
router.use(requireAuth);

/**
 * GET /api/sessions
 * List all sessions with computed status.
 */
router.get('/', async (req, res, next) => {
  try {
    const sessions = await sessionService.getAll();
    const result = sessions.map((s) => ({
      ...s,
      status: sessionService.getStatus(s),
    }));
    return res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/sessions
 * Create a new exam session.
 */
router.post('/', async (req, res, next) => {
  try {
    const { name, moodleQuizUrl, startTime, endTime, autoRotate, rotationInterval } = req.body;

    if (!name || !moodleQuizUrl || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        error: 'Field name, moodleQuizUrl, startTime, dan endTime harus diisi',
      });
    }

    const session = await sessionService.create({
      name,
      moodleQuizUrl,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      ...(autoRotate !== undefined && { autoRotate }),
      ...(rotationInterval !== undefined && { rotationInterval }),
    });

    return res.status(201).json(session);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/sessions/:id
 * Get a single session with computed status.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const session = await sessionService.getById(id);

    if (!session) {
      return res.status(404).json({ success: false, error: 'Sesi tidak ditemukan' });
    }

    return res.json({ ...session, status: sessionService.getStatus(session) });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/sessions/:id
 * Update an existing session.
 */
router.put('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { name, moodleQuizUrl, startTime, endTime, autoRotate, rotationInterval } = req.body;

    if (!name || !moodleQuizUrl || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        error: 'Field name, moodleQuizUrl, startTime, dan endTime harus diisi',
      });
    }

    const session = await sessionService.update(id, {
      name,
      moodleQuizUrl,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      ...(autoRotate !== undefined && { autoRotate }),
      ...(rotationInterval !== undefined && { rotationInterval }),
    });

    return res.json(session);
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/sessions/:id
 * Delete a session. Prisma handles cascade delete for access_tokens.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    await sessionService.delete(id);
    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/sessions/:id/status
 * Get computed status for a session.
 */
router.get('/:id/status', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const session = await sessionService.getById(id);

    if (!session) {
      return res.status(404).json({ success: false, error: 'Sesi tidak ditemukan' });
    }

    return res.json({ status: sessionService.getStatus(session) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
