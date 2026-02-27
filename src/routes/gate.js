const express = require('express');
const router = express.Router();
const detectUserAgent = require('../middleware/userAgent');
const tokenService = require('../services/tokenService');
const sessionService = require('../services/sessionService');
const auditService = require('../services/auditService');

/**
 * POST /api/gate/validate
 * Student Gate — validate token + name, check UA, log audit, redirect if valid.
 */
router.post('/validate', detectUserAgent, async (req, res, next) => {
  try {
    const { token, nama } = req.body;
    const ipAddress = req.ip || req.connection?.remoteAddress || '';
    const { isExamBrowser, userAgent, mode } = req.uaCheck;
    const uaStatus = isExamBrowser ? 'exam_browser' : 'non_exam_browser';

    // 1. Check if there are any active sessions
    const activeSessions = await sessionService.getActive();
    if (activeSessions.length === 0) {
      await auditService.log({
        studentName: nama || '',
        token: token || '',
        ipAddress,
        userAgent,
        validationResult: 'no_active_session',
        uaStatus,
        eventType: 'gate_access',
        sessionId: null,
      });
      return res.json({ success: false, error: 'Tidak ada ujian yang sedang berlangsung' });
    }

    // 2. Validate token
    const result = await tokenService.validate(token);
    if (!result.valid) {
      await auditService.log({
        studentName: nama || '',
        token: token || '',
        ipAddress,
        userAgent,
        validationResult: 'invalid_token',
        uaStatus,
        eventType: 'gate_access',
        sessionId: null,
      });
      return res.json({ success: false, error: 'Token tidak valid atau sudah kedaluwarsa' });
    }

    const session = result.session;

    // 3. Check User-Agent — block mode
    if (!isExamBrowser && mode === 'block') {
      await auditService.log({
        studentName: nama || '',
        token,
        ipAddress,
        userAgent,
        validationResult: 'success',
        uaStatus,
        eventType: 'gate_access',
        sessionId: session.id,
      });
      return res.json({
        success: false,
        error: 'Akses harus melalui Exam Browser',
        uaBlocked: true,
      });
    }

    // 4. Log gate_access audit entry
    await auditService.log({
      studentName: nama || '',
      token,
      ipAddress,
      userAgent,
      validationResult: 'success',
      uaStatus,
      eventType: 'gate_access',
      sessionId: session.id,
    });

    // 5. Log redirect event
    await auditService.log({
      studentName: nama || '',
      token,
      ipAddress,
      userAgent,
      validationResult: 'success',
      uaStatus,
      eventType: 'redirect',
      sessionId: session.id,
    });

    // 6. Return redirect URL (with warning if UA doesn't match in warn mode)
    const response = { success: true, redirectUrl: session.moodleQuizUrl };
    if (!isExamBrowser && mode === 'warn') {
      response.warning = 'Disarankan menggunakan Exam Browser';
    }
    return res.json(response);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
