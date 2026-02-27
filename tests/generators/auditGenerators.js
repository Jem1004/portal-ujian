/**
 * fast-check generators for AuditLog data.
 */
const fc = require('fast-check');

/** Generate a student name. */
const studentName = () => fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0);

/** Generate an IP address string. */
const ipAddress = () =>
  fc.tuple(fc.integer({ min: 1, max: 255 }), fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }))
    .map(([a, b, c, d]) => `${a}.${b}.${c}.${d}`);

/** Generate a User-Agent string. */
const userAgent = () => fc.constantFrom('ExamBrowser/1.0', 'Mozilla/5.0', 'Chrome/120', 'Safari/17');

/** Generate a validation result. */
const validationResult = () => fc.constantFrom('success', 'invalid_token', 'expired_token', 'no_active_session');

/** Generate a UA status. */
const uaStatus = () => fc.constantFrom('exam_browser', 'non_exam_browser');

/** Generate an event type. */
const eventType = () => fc.constantFrom('gate_access', 'redirect');

/** Generate a complete audit log entry input (without id/timestamp). */
const auditEntryInput = (sessionId = null) =>
  fc.record({
    studentName: studentName(),
    token: fc.string({ minLength: 6, maxLength: 8 }),
    ipAddress: ipAddress(),
    userAgent: userAgent(),
    validationResult: validationResult(),
    uaStatus: uaStatus(),
    eventType: eventType(),
    sessionId: fc.constant(sessionId),
  });

module.exports = { studentName, ipAddress, userAgent, validationResult, uaStatus, eventType, auditEntryInput };
