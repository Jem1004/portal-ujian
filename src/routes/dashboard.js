const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const prisma = require('../lib/prisma');

// All routes protected by auth middleware
router.use(requireAuth);

/**
 * GET /api/dashboard/:sessionId
 * Return dashboard monitoring data for a given exam session.
 * Queries audit_logs for successful redirects and returns student list,
 * total count, and flagged count.
 */
router.get('/:sessionId', async (req, res, next) => {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);

    if (isNaN(sessionId)) {
      return res.status(400).json({ success: false, error: 'sessionId harus berupa angka' });
    }

    const logs = await prisma.auditLog.findMany({
      where: {
        sessionId,
        validationResult: 'success',
        eventType: 'redirect',
      },
      orderBy: { timestamp: 'desc' },
    });

    const students = logs.map((log) => ({
      studentName: log.studentName,
      timestamp: log.timestamp,
      userAgent: log.userAgent,
      ipAddress: log.ipAddress,
      uaStatus: log.uaStatus,
    }));

    const total = students.length;
    const flagged = students.filter((s) => s.uaStatus === 'non_exam_browser').length;

    return res.json({ students, total, flagged });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
