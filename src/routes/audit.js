const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const prisma = require('../lib/prisma');
const auditService = require('../services/auditService');

// All routes protected by auth middleware
router.use(requireAuth);

/**
 * GET /api/audit
 * Return audit log entries with filtering and pagination.
 * Query params: sessionId, date, startDate, endDate, name, page, limit
 * Default: data hari ini (today's data)
 */
router.get('/', async (req, res, next) => {
  try {
    const { sessionId, date, startDate, endDate, name } = req.query;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 50;

    const where = {};

    // Filter by sessionId
    if (sessionId) {
      where.sessionId = parseInt(sessionId, 10);
    }

    // Filter by name (case-insensitive substring match)
    if (name) {
      where.studentName = { contains: name, mode: 'insensitive' };
    }

    // Filter by date range or single date
    if (startDate && endDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      where.timestamp = { gte: start, lte: end };
    } else if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      where.timestamp = { gte: start, lte: end };
    } else {
      // Default: today's data
      const today = new Date();
      const start = new Date(today);
      start.setHours(0, 0, 0, 0);
      const end = new Date(today);
      end.setHours(23, 59, 59, 999);
      where.timestamp = { gte: start, lte: end };
    }

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return res.json({ data, total, page, limit });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/audit/count
 * Return total and flagged count for a session.
 * Query param: sessionId (required)
 */
router.get('/count', async (req, res, next) => {
  try {
    const { sessionId } = req.query;

    if (!sessionId) {
      return res.status(400).json({ success: false, error: 'sessionId harus disertakan' });
    }

    const result = await auditService.countBySession(parseInt(sessionId, 10));
    return res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
