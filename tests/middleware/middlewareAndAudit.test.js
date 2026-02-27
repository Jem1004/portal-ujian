/**
 * Checkpoint 6 Tests — Middleware Layer & Audit Service
 *
 * Verifies the pure logic of:
 * - Auth middleware (requireAuth) — session gate
 * - User-Agent middleware (detectUserAgent) — UA detection logic
 * - Error handler middleware — consistent JSON error responses
 * - Audit service — module exports
 */

const requireAuth = require('../../src/middleware/auth');
const errorHandler = require('../../src/middleware/errorHandler');

// ─── Auth Middleware ───

describe('Auth Middleware — requireAuth', () => {
  function makeMocks(session) {
    const req = { session };
    const res = {
      _status: null,
      _json: null,
      status(code) { this._status = code; return this; },
      json(data) { this._json = data; return this; },
    };
    const next = jest.fn();
    return { req, res, next };
  }

  test('calls next() when session.admin exists', () => {
    const { req, res, next } = makeMocks({ admin: { id: 1, username: 'admin' } });
    requireAuth(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(res._status).toBeNull();
  });

  test('returns 401 when session is undefined', () => {
    const { req, res, next } = makeMocks(undefined);
    requireAuth(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res._status).toBe(401);
    expect(res._json.success).toBe(false);
  });

  test('returns 401 when session exists but admin is missing', () => {
    const { req, res, next } = makeMocks({});
    requireAuth(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res._status).toBe(401);
  });

  test('returns 401 when session.admin is null', () => {
    const { req, res, next } = makeMocks({ admin: null });
    requireAuth(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res._status).toBe(401);
  });
});

// ─── Error Handler Middleware ───

describe('Error Handler Middleware', () => {
  function makeMocks() {
    const req = {};
    const res = {
      _status: null,
      _json: null,
      status(code) { this._status = code; return this; },
      json(data) { this._json = data; return this; },
    };
    const next = jest.fn();
    return { req, res, next };
  }

  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    console.error.mockRestore();
  });

  test('returns 500 with generic message for unknown errors', () => {
    const { req, res, next } = makeMocks();
    errorHandler(new Error('something broke'), req, res, next);
    expect(res._status).toBe(500);
    expect(res._json.success).toBe(false);
    expect(res._json.error).toBe('Terjadi kesalahan server');
  });

  test('uses err.status when provided', () => {
    const { req, res, next } = makeMocks();
    const err = new Error('Bad request');
    err.status = 400;
    errorHandler(err, req, res, next);
    expect(res._status).toBe(400);
    expect(res._json.error).toBe('Bad request');
  });

  test('returns consistent JSON shape', () => {
    const { req, res, next } = makeMocks();
    errorHandler(new Error('fail'), req, res, next);
    expect(res._json).toHaveProperty('success', false);
    expect(res._json).toHaveProperty('error');
  });
});

// ─── User-Agent Middleware (pure logic test via mock configService) ───

describe('User-Agent Middleware — detectUserAgent', () => {
  let detectUserAgent;
  let mockConfigService;

  beforeEach(() => {
    // Clear module cache so we can inject a fresh mock each time
    jest.resetModules();
    mockConfigService = {
      get: jest.fn(),
    };
    jest.doMock('../../src/services/configService', () => mockConfigService);
    detectUserAgent = require('../../src/middleware/userAgent');
  });

  function makeMocks(userAgent) {
    const req = { headers: { 'user-agent': userAgent } };
    const res = {};
    const next = jest.fn();
    return { req, res, next };
  }

  test('sets isExamBrowser=true when UA matches whitelist (substring)', async () => {
    mockConfigService.get.mockResolvedValue({
      userAgentWhitelist: ['ExamBrowser'],
      uaDetectionMode: 'block',
    });
    const { req, res, next } = makeMocks('Mozilla/5.0 ExamBrowser/1.0');
    await detectUserAgent(req, res, next);
    expect(req.uaCheck.isExamBrowser).toBe(true);
    expect(next).toHaveBeenCalled();
  });

  test('sets isExamBrowser=false when UA does not match whitelist', async () => {
    mockConfigService.get.mockResolvedValue({
      userAgentWhitelist: ['ExamBrowser'],
      uaDetectionMode: 'block',
    });
    const { req, res, next } = makeMocks('Mozilla/5.0 Chrome/120');
    await detectUserAgent(req, res, next);
    expect(req.uaCheck.isExamBrowser).toBe(false);
    expect(req.uaCheck.mode).toBe('block');
    expect(next).toHaveBeenCalled();
  });

  test('case-insensitive matching', async () => {
    mockConfigService.get.mockResolvedValue({
      userAgentWhitelist: ['ExamBrowser'],
      uaDetectionMode: 'block',
    });
    const { req, res, next } = makeMocks('exambrowser/2.0');
    await detectUserAgent(req, res, next);
    expect(req.uaCheck.isExamBrowser).toBe(true);
  });

  test('passes mode from config to uaCheck', async () => {
    mockConfigService.get.mockResolvedValue({
      userAgentWhitelist: ['ExamBrowser'],
      uaDetectionMode: 'warn',
    });
    const { req, res, next } = makeMocks('Chrome');
    await detectUserAgent(req, res, next);
    expect(req.uaCheck.mode).toBe('warn');
  });

  test('defaults to non-exam browser on config error', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockConfigService.get.mockRejectedValue(new Error('DB down'));
    const { req, res, next } = makeMocks('ExamBrowser/1.0');
    await detectUserAgent(req, res, next);
    expect(req.uaCheck.isExamBrowser).toBe(false);
    expect(req.uaCheck.mode).toBe('block');
    expect(next).toHaveBeenCalled();
    console.error.mockRestore();
  });

  test('handles empty user-agent header', async () => {
    mockConfigService.get.mockResolvedValue({
      userAgentWhitelist: ['ExamBrowser'],
      uaDetectionMode: 'block',
    });
    const req = { headers: {} };
    const next = jest.fn();
    await detectUserAgent(req, {}, next);
    expect(req.uaCheck.isExamBrowser).toBe(false);
    expect(req.uaCheck.userAgent).toBe('');
    expect(next).toHaveBeenCalled();
  });
});

// ─── Audit Service — module exports ───

describe('Audit Service — module exports', () => {
  test('exports all required functions', () => {
    const auditService = require('../../src/services/auditService');
    expect(typeof auditService.log).toBe('function');
    expect(typeof auditService.getBySession).toBe('function');
    expect(typeof auditService.getByDate).toBe('function');
    expect(typeof auditService.getByDateRange).toBe('function');
    expect(typeof auditService.searchByName).toBe('function');
    expect(typeof auditService.deleteBySession).toBe('function');
    expect(typeof auditService.deleteByDateRange).toBe('function');
    expect(typeof auditService.countBySession).toBe('function');
  });
});
