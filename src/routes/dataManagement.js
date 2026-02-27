const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const prisma = require('../lib/prisma');
const auditService = require('../services/auditService');

// All routes protected by auth middleware
router.use(requireAuth);

/**
 * POST /api/data/preview-delete-by-session
 * Preview count of audit logs that would be deleted for a given session.
 * Body: { sessionId: number }
 */
router.post('/preview-delete-by-session', async (req, res, next) => {
  try {
    const { sessionId } = req.body;

    if (sessionId == null) {
      return res.status(400).json({ success: false, error: 'sessionId harus disertakan' });
    }

    const count = await prisma.auditLog.count({
      where: { sessionId: parseInt(sessionId, 10) },
    });

    return res.json({ count });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/data/preview-delete-by-date
 * Preview count of audit logs that would be deleted for a given date range.
 * Body: { startDate: string, endDate: string }
 */
router.post('/preview-delete-by-date', async (req, res, next) => {
  try {
    const { startDate, endDate } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({ success: false, error: 'startDate dan endDate harus disertakan' });
    }

    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const count = await prisma.auditLog.count({
      where: { timestamp: { gte: start, lte: end } },
    });

    return res.json({ count });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/data/delete-by-session
 * Delete all audit logs for a given session.
 * Body: { sessionId: number }
 */
router.post('/delete-by-session', async (req, res, next) => {
  try {
    const { sessionId } = req.body;

    if (sessionId == null) {
      return res.status(400).json({ success: false, error: 'sessionId harus disertakan' });
    }

    const deleted = await auditService.deleteBySession(parseInt(sessionId, 10));

    return res.json({ deleted });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/data/delete-by-date-range
 * Delete all audit logs within a date range.
 * Body: { startDate: string, endDate: string }
 */
router.post('/delete-by-date-range', async (req, res, next) => {
  try {
    const { startDate, endDate } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({ success: false, error: 'startDate dan endDate harus disertakan' });
    }

    const deleted = await auditService.deleteByDateRange(startDate, endDate);

    return res.json({ deleted });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
