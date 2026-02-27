const crypto = require('crypto');
const prisma = require('../lib/prisma');
const sessionService = require('./sessionService');

// Uppercase letters only, excluding ambiguous O and I
const SAFE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const MIN_TOKEN_LENGTH = 5;

// In-memory map of active auto-rotation intervals: sessionId -> intervalId
const rotationIntervals = new Map();

/**
 * Generate a token string using crypto.randomBytes, filtering ambiguous characters.
 * Ensures minimum 6 characters.
 */
function generateTokenString(length = 5) {
  const targetLength = Math.max(length, MIN_TOKEN_LENGTH);
  let token = '';
  while (token.length < targetLength) {
    const bytes = crypto.randomBytes(targetLength * 2);
    for (const byte of bytes) {
      if (token.length >= targetLength) break;
      const idx = byte % SAFE_CHARS.length;
      token += SAFE_CHARS[idx];
    }
  }
  return token;
}

/**
 * Generate a new access token for a session.
 * Invalidates all previous tokens for the session first (only 1 active token per session).
 */
async function generate(sessionId) {
  // Invalidate all existing active tokens for this session
  await invalidate(sessionId);

  const tokenStr = generateTokenString();

  await prisma.accessToken.create({
    data: {
      sessionId,
      token: tokenStr,
      isActive: true,
    },
  });

  return tokenStr;
}

/**
 * Validate a token against active tokens for currently active sessions.
 * Case-insensitive comparison — input is uppercased before matching.
 * Returns { valid: true, session } if token matches, { valid: false } otherwise.
 */
async function validate(token) {
  const normalizedToken = token.toUpperCase();
  const record = await prisma.accessToken.findFirst({
    where: {
      token: normalizedToken,
      isActive: true,
    },
    include: { session: true },
  });

  if (!record) return { valid: false };

  const status = sessionService.getStatus(record.session);
  if (status !== 'active') return { valid: false };

  return { valid: true, session: record.session };
}

/**
 * Invalidate all active tokens for a session (set isActive = false).
 */
async function invalidate(sessionId) {
  await prisma.accessToken.updateMany({
    where: { sessionId, isActive: true },
    data: { isActive: false },
  });
}

/**
 * Get the currently active token string for a session, or null if none.
 */
async function getActiveToken(sessionId) {
  const record = await prisma.accessToken.findFirst({
    where: { sessionId, isActive: true },
    orderBy: { createdAt: 'desc' },
  });
  return record ? record.token : null;
}

/**
 * Start auto-rotation for a session. Generates a new token immediately,
 * then continues generating at the given interval.
 * Stops any existing rotation for the session first.
 */
async function startAutoRotation(sessionId, intervalMinutes) {
  stopAutoRotation(sessionId);

  // Generate a token immediately so there's always an active token
  try {
    const existingToken = await getActiveToken(sessionId);
    if (!existingToken) {
      await generate(sessionId);
    }
  } catch (err) {
    console.error(`Auto-rotation initial generate error for session ${sessionId}:`, err);
  }

  const intervalMs = intervalMinutes * 60 * 1000;
  const id = setInterval(async () => {
    try {
      // Check if session is still active before rotating
      const session = await prisma.examSession.findUnique({ where: { id: sessionId } });
      if (!session || sessionService.getStatus(session) !== 'active') {
        stopAutoRotation(sessionId);
        // Invalidate all tokens when session ends
        await invalidate(sessionId);
        return;
      }
      await generate(sessionId);
    } catch (err) {
      console.error(`Auto-rotation error for session ${sessionId}:`, err);
    }
  }, intervalMs);

  rotationIntervals.set(sessionId, id);
}

/**
 * Stop auto-rotation for a session.
 */
function stopAutoRotation(sessionId) {
  const id = rotationIntervals.get(sessionId);
  if (id) {
    clearInterval(id);
    rotationIntervals.delete(sessionId);
  }
}

module.exports = {
  generate,
  validate,
  invalidate,
  getActiveToken,
  startAutoRotation,
  stopAutoRotation,
  // Exported for testing
  generateTokenString,
};
