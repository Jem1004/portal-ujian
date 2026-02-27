const prisma = require('../lib/prisma');

/**
 * Determine session status based on current time.
 */
function getStatus(session, now = new Date()) {
  const start = new Date(session.startTime);
  const end = new Date(session.endTime);

  if (now < start) return 'upcoming';
  if (now > end) return 'ended';
  return 'active';
}

/**
 * Create a new exam session.
 */
async function create(data) {
  return prisma.examSession.create({ data });
}

/**
 * Update an existing exam session.
 */
async function update(id, data) {
  return prisma.examSession.update({ where: { id }, data });
}

/**
 * Delete an exam session. Cascade deletes access_tokens (via Prisma onDelete: Cascade).
 * AuditLogs have onDelete: SetNull so sessionId becomes null.
 */
async function remove(id) {
  return prisma.examSession.delete({ where: { id } });
}

/**
 * Get a session by ID.
 */
async function getById(id) {
  return prisma.examSession.findUnique({ where: { id } });
}

/**
 * Get all sessions.
 */
async function getAll() {
  return prisma.examSession.findMany({ orderBy: { startTime: 'desc' } });
}

/**
 * Get currently active sessions (startTime <= now <= endTime).
 */
async function getActive() {
  const now = new Date();
  return prisma.examSession.findMany({
    where: {
      startTime: { lte: now },
      endTime: { gte: now },
    },
  });
}

module.exports = { create, update, delete: remove, getById, getAll, getActive, getStatus };
