/**
 * Dashboard Routes Tests
 *
 * Verifies GET /api/dashboard/:sessionId endpoint.
 * Uses mocked Prisma client to test route logic in isolation.
 */

jest.mock('../../src/lib/prisma', () => ({
  auditLog: {
    findMany: jest.fn(),
  },
}));

const express = require('express');
const dashboardRouter = require('../../src/routes/dashboard');
const prisma = require('../../src/lib/prisma');

const http = require('http');

// Minimal Express app for testing — simulates authenticated admin session
function createApp(authenticated = true) {
  const app = express();
  app.use(express.json());

  app.use((req, res, next) => {
    req.session = authenticated ? { admin: true, adminId: 1, username: 'admin' } : {};
    next();
  });

  app.use('/api/dashboard', dashboardRouter);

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
    timestamp: new Date('2025-01-01T08:05:00Z'),
    validationResult: 'success',
    uaStatus: 'exam_browser',
    eventType: 'redirect',
    sessionId: 1,
  },
  {
    id: 2,
    studentName: 'Ani',
    token: 'ABC123',
    ipAddress: '192.168.1.11',
    userAgent: 'Mozilla/5.0',
    timestamp: new Date('2025-01-01T08:06:00Z'),
    validationResult: 'success',
    uaStatus: 'non_exam_browser',
    eventType: 'redirect',
    sessionId: 1,
  },
  {
    id: 3,
    studentName: 'Citra',
    token: 'ABC123',
    ipAddress: '192.168.1.12',
    userAgent: 'ExamBrowser/1.0',
    timestamp: new Date('2025-01-01T08:07:00Z'),
    validationResult: 'success',
    uaStatus: 'exam_browser',
    eventType: 'redirect',
    sessionId: 1,
  },
];

describe('Dashboard Routes — Auth protection', () => {
  test('returns 401 when not authenticated', async () => {
    const app = createApp(false);
    const res = await request(app).get('/api/dashboard/1');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe('Dashboard Routes — GET /api/dashboard/:sessionId', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns students, total, and flagged count', async () => {
    prisma.auditLog.findMany.mockResolvedValue(mockLogs);
    const app = createApp();
    const res = await request(app).get('/api/dashboard/1');

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.flagged).toBe(1);
    expect(res.body.students).toHaveLength(3);

    // Verify student entry shape
    const student = res.body.students[0];
    expect(student).toHaveProperty('studentName');
    expect(student).toHaveProperty('timestamp');
    expect(student).toHaveProperty('userAgent');
    expect(student).toHaveProperty('ipAddress');
    expect(student).toHaveProperty('uaStatus');
  });

  test('queries Prisma with correct filters', async () => {
    prisma.auditLog.findMany.mockResolvedValue([]);
    const app = createApp();
    await request(app).get('/api/dashboard/5');

    expect(prisma.auditLog.findMany).toHaveBeenCalledWith({
      where: {
        sessionId: 5,
        validationResult: 'success',
        eventType: 'redirect',
      },
      orderBy: { timestamp: 'desc' },
    });
  });

  test('returns empty list when no logs exist', async () => {
    prisma.auditLog.findMany.mockResolvedValue([]);
    const app = createApp();
    const res = await request(app).get('/api/dashboard/1');

    expect(res.status).toBe(200);
    expect(res.body.students).toEqual([]);
    expect(res.body.total).toBe(0);
    expect(res.body.flagged).toBe(0);
  });

  test('returns 400 for non-numeric sessionId', async () => {
    const app = createApp();
    const res = await request(app).get('/api/dashboard/abc');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('counts flagged students correctly when all are flagged', async () => {
    const allFlagged = mockLogs.map((l) => ({ ...l, uaStatus: 'non_exam_browser' }));
    prisma.auditLog.findMany.mockResolvedValue(allFlagged);
    const app = createApp();
    const res = await request(app).get('/api/dashboard/1');

    expect(res.body.total).toBe(3);
    expect(res.body.flagged).toBe(3);
  });

  test('counts flagged students correctly when none are flagged', async () => {
    const noneFlagged = mockLogs.map((l) => ({ ...l, uaStatus: 'exam_browser' }));
    prisma.auditLog.findMany.mockResolvedValue(noneFlagged);
    const app = createApp();
    const res = await request(app).get('/api/dashboard/1');

    expect(res.body.total).toBe(3);
    expect(res.body.flagged).toBe(0);
  });

  test('passes errors to error handler', async () => {
    prisma.auditLog.findMany.mockRejectedValue(new Error('DB error'));
    const app = createApp();
    const res = await request(app).get('/api/dashboard/1');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});
