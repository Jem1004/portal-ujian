/**
 * Audit Log Routes Tests
 *
 * Verifies GET /api/audit and GET /api/audit/count endpoints.
 * Uses mocked Prisma client and auditService to test route logic in isolation.
 */

jest.mock('../../src/lib/prisma', () => ({
  auditLog: {
    findMany: jest.fn(),
    count: jest.fn(),
  },
}));

jest.mock('../../src/services/auditService');

const express = require('express');
const auditRouter = require('../../src/routes/audit');
const prisma = require('../../src/lib/prisma');
const auditService = require('../../src/services/auditService');

const http = require('http');

// Minimal Express app for testing — simulates authenticated admin session
function createApp(authenticated = true) {
  const app = express();
  app.use(express.json());

  app.use((req, res, next) => {
    req.session = authenticated ? { admin: true, adminId: 1, username: 'admin' } : {};
    next();
  });

  app.use('/api/audit', auditRouter);

  app.use((err, req, res, next) => {
    res.status(500).json({ success: false, error: 'Terjadi kesalahan server' });
  });

  return app;
}

function request(app) {
  const server = http.createServer(app);

  function makeRequest(method, path) {
    return new Promise((resolve, reject) => {
      server.listen(0, () => {
        const port = server.address().port;
        const options = {
          hostname: '127.0.0.1',
          port,
          path,
          method,
          headers: { 'Content-Type': 'application/json' },
        };
        const req = http.request(options, (res) => {
          let data = '';
          res.on('data', (chunk) => { data += chunk; });
          res.on('end', () => {
            server.close();
            resolve({ status: res.statusCode, body: JSON.parse(data) });
          });
        });
        req.on('error', (err) => { server.close(); reject(err); });
        req.end();
      });
    });
  }

  return {
    get: (path) => makeRequest('GET', path),
  };
}

const mockLogs = [
  {
    id: 1,
    studentName: 'Budi',
    token: 'ABC123',
    ipAddress: '192.168.1.10',
    userAgent: 'ExamBrowser/1.0',
    timestamp: new Date('2025-01-15T08:05:00Z'),
    validationResult: 'success',
    uaStatus: 'exam_browser',
    eventType: 'gate_access',
    sessionId: 1,
  },
  {
    id: 2,
    studentName: 'Ani',
    token: 'ABC123',
    ipAddress: '192.168.1.11',
    userAgent: 'Mozilla/5.0',
    timestamp: new Date('2025-01-15T08:06:00Z'),
    validationResult: 'invalid_token',
    uaStatus: 'non_exam_browser',
    eventType: 'gate_access',
    sessionId: 1,
  },
  {
    id: 3,
    studentName: 'Citra',
    token: 'DEF456',
    ipAddress: '192.168.1.12',
    userAgent: 'ExamBrowser/1.0',
    timestamp: new Date('2025-01-15T08:07:00Z'),
    validationResult: 'success',
    uaStatus: 'exam_browser',
    eventType: 'redirect',
    sessionId: 2,
  },
];

describe('Audit Routes — Auth protection', () => {
  test('returns 401 when not authenticated', async () => {
    const app = createApp(false);
    const res = await request(app).get('/api/audit');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe('Audit Routes — GET /api/audit', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns paginated audit entries with defaults (today, page 1, limit 50)', async () => {
    prisma.auditLog.findMany.mockResolvedValue(mockLogs);
    prisma.auditLog.count.mockResolvedValue(3);
    const app = createApp();
    const res = await request(app).get('/api/audit');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.total).toBe(3);
    expect(res.body.page).toBe(1);
    expect(res.body.limit).toBe(50);

    // Verify Prisma was called with today's date range
    const callArgs = prisma.auditLog.findMany.mock.calls[0][0];
    expect(callArgs.where.timestamp).toBeDefined();
    expect(callArgs.where.timestamp.gte).toBeInstanceOf(Date);
    expect(callArgs.where.timestamp.lte).toBeInstanceOf(Date);
    expect(callArgs.orderBy).toEqual({ timestamp: 'desc' });
    expect(callArgs.skip).toBe(0);
    expect(callArgs.take).toBe(50);
  });

  test('filters by sessionId', async () => {
    prisma.auditLog.findMany.mockResolvedValue([mockLogs[0]]);
    prisma.auditLog.count.mockResolvedValue(1);
    const app = createApp();
    const res = await request(app).get('/api/audit?sessionId=1');

    expect(res.status).toBe(200);
    const callArgs = prisma.auditLog.findMany.mock.calls[0][0];
    expect(callArgs.where.sessionId).toBe(1);
  });

  test('filters by name (case-insensitive)', async () => {
    prisma.auditLog.findMany.mockResolvedValue([mockLogs[0]]);
    prisma.auditLog.count.mockResolvedValue(1);
    const app = createApp();
    const res = await request(app).get('/api/audit?name=budi');

    expect(res.status).toBe(200);
    const callArgs = prisma.auditLog.findMany.mock.calls[0][0];
    expect(callArgs.where.studentName).toEqual({ contains: 'budi', mode: 'insensitive' });
  });

  test('filters by single date', async () => {
    prisma.auditLog.findMany.mockResolvedValue(mockLogs);
    prisma.auditLog.count.mockResolvedValue(3);
    const app = createApp();
    const res = await request(app).get('/api/audit?date=2025-01-15');

    expect(res.status).toBe(200);
    const callArgs = prisma.auditLog.findMany.mock.calls[0][0];
    const gte = callArgs.where.timestamp.gte;
    const lte = callArgs.where.timestamp.lte;
    expect(gte.getFullYear()).toBe(2025);
    expect(gte.getMonth()).toBe(0); // January
    expect(gte.getDate()).toBe(15);
    expect(gte.getHours()).toBe(0);
    expect(lte.getHours()).toBe(23);
    expect(lte.getMinutes()).toBe(59);
  });

  test('filters by date range (startDate and endDate)', async () => {
    prisma.auditLog.findMany.mockResolvedValue(mockLogs);
    prisma.auditLog.count.mockResolvedValue(3);
    const app = createApp();
    const res = await request(app).get('/api/audit?startDate=2025-01-10&endDate=2025-01-20');

    expect(res.status).toBe(200);
    const callArgs = prisma.auditLog.findMany.mock.calls[0][0];
    const gte = callArgs.where.timestamp.gte;
    const lte = callArgs.where.timestamp.lte;
    expect(gte.getDate()).toBe(10);
    expect(lte.getDate()).toBe(20);
  });

  test('supports pagination with page and limit', async () => {
    prisma.auditLog.findMany.mockResolvedValue([mockLogs[2]]);
    prisma.auditLog.count.mockResolvedValue(3);
    const app = createApp();
    const res = await request(app).get('/api/audit?page=2&limit=2');

    expect(res.status).toBe(200);
    expect(res.body.page).toBe(2);
    expect(res.body.limit).toBe(2);
    const callArgs = prisma.auditLog.findMany.mock.calls[0][0];
    expect(callArgs.skip).toBe(2); // (2-1) * 2
    expect(callArgs.take).toBe(2);
  });

  test('combines multiple filters', async () => {
    prisma.auditLog.findMany.mockResolvedValue([mockLogs[0]]);
    prisma.auditLog.count.mockResolvedValue(1);
    const app = createApp();
    const res = await request(app).get('/api/audit?sessionId=1&name=budi&date=2025-01-15');

    expect(res.status).toBe(200);
    const callArgs = prisma.auditLog.findMany.mock.calls[0][0];
    expect(callArgs.where.sessionId).toBe(1);
    expect(callArgs.where.studentName).toEqual({ contains: 'budi', mode: 'insensitive' });
    expect(callArgs.where.timestamp).toBeDefined();
  });

  test('returns empty data when no entries match', async () => {
    prisma.auditLog.findMany.mockResolvedValue([]);
    prisma.auditLog.count.mockResolvedValue(0);
    const app = createApp();
    const res = await request(app).get('/api/audit');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.total).toBe(0);
  });

  test('passes errors to error handler', async () => {
    prisma.auditLog.findMany.mockRejectedValue(new Error('DB error'));
    const app = createApp();
    const res = await request(app).get('/api/audit');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});

describe('Audit Routes — GET /api/audit/count', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns total and flagged count for a session', async () => {
    auditService.countBySession.mockResolvedValue({ total: 10, flagged: 3 });
    const app = createApp();
    const res = await request(app).get('/api/audit/count?sessionId=1');

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(10);
    expect(res.body.flagged).toBe(3);
    expect(auditService.countBySession).toHaveBeenCalledWith(1);
  });

  test('returns 400 when sessionId is missing', async () => {
    const app = createApp();
    const res = await request(app).get('/api/audit/count');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('sessionId harus disertakan');
  });

  test('passes errors to error handler', async () => {
    auditService.countBySession.mockRejectedValue(new Error('DB error'));
    const app = createApp();
    const res = await request(app).get('/api/audit/count?sessionId=1');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});
