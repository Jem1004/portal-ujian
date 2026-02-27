const prisma = require('../lib/prisma');

/**
 * Log an audit entry. Failure does not throw — logs error to console instead (Req 6.6).
 */
async function log(entry) {
  try {
    return await prisma.auditLog.create({
      data: {
        studentName: entry.studentName,
        token: entry.token,
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent,
        validationResult: entry.validationResult,
        uaStatus: entry.uaStatus,
        eventType: entry.eventType,
        sessionId: entry.sessionId ?? null,
      },
    });
  } catch (err) {
    console.error('Audit log failure:', err);
    return null;
  }
}

/**
 * Get all audit entries for a given session.
 */
async function getBySession(sessionId) {
  return prisma.auditLog.findMany({
    where: { sessionId },
    orderBy: { timestamp: 'desc' },
  });
}

/**
 * Get all audit entries for a specific date (YYYY-MM-DD).
 */
async function getByDate(date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return prisma.auditLog.findMany({
    where: { timestamp: { gte: start, lte: end } },
    orderBy: { timestamp: 'desc' },
  });
}

/**
 * Get all audit entries within a date range.
 */
async function getByDateRange(startDate, endDate) {
  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);
  return prisma.auditLog.findMany({
    where: { timestamp: { gte: start, lte: end } },
    orderBy: { timestamp: 'desc' },
  });
}

/**
 * Search audit entries by student name (case-insensitive substring match).
 */
async function searchByName(name) {
  return prisma.auditLog.findMany({
    where: {
      studentName: { contains: name, mode: 'insensitive' },
    },
    orderBy: { timestamp: 'desc' },
  });
}

/**
 * Delete all audit entries for a given session. Returns count of deleted rows.
 */
async function deleteBySession(sessionId) {
  const result = await prisma.auditLog.deleteMany({
    where: { sessionId },
  });
  return result.count;
}

/**
 * Delete all audit entries within a date range. Returns count of deleted rows.
 */
async function deleteByDateRange(startDate, endDate) {
  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);
  const result = await prisma.auditLog.deleteMany({
    where: { timestamp: { gte: start, lte: end } },
  });
  return result.count;
}

/**
 * Count audit entries for a session: total and flagged (non_exam_browser).
 */
async function countBySession(sessionId) {
  const [total, flagged] = await Promise.all([
    prisma.auditLog.count({ where: { sessionId } }),
    prisma.auditLog.count({ where: { sessionId, uaStatus: 'non_exam_browser' } }),
  ]);
  return { total, flagged };
}

module.exports = {
  log,
  getBySession,
  getByDate,
  getByDateRange,
  searchByName,
  deleteBySession,
  deleteByDateRange,
  countBySession,
};
