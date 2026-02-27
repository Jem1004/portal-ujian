/**
 * Data Management Routes Tests
 *
 * Verifies POST /api/data/preview-delete-by-session, POST /api/data/preview-delete-by-date,
 * POST /api/data/delete-by-session, POST /api/data/delete-by-date-range endpoints.
 * Uses mocked Prisma client and auditService to test route logic in isolation.
 */

jest.mock('../../src/lib/prisma', () => ({
  auditLog: {
    count: jest.fn(),
  },
}));

jest.mock('../../src/services/auditService');

const express = require('express');
const dataManagementRouter = require('../../src/routes/dataManagement');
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

  app.use('/api/data', dataManagementRouter);

  app.use((err, req, res, next) => {
    res.status(500).json({ success: false, error: 'Terjadi kesalahan server' });
  });

  return app;
}

function request(app) {
  const server = http.createServer(app);

  function makeRequest(method, path, body) {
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
        if (body) req.write(JSON.stringify(body));
        req.end();
      });
    });
  }

  return {
    post: (path, body) => makeRequest('POST', path, body),
  };
}

describe('Data Management Routes — Auth protection', () => {
  test('returns 401 when not authenticated', async () => {
    const app = createApp(false);
    const res = await request(app).post('/api/data/preview-delete-by-session', { sessionId: 1 });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe('Data Management Routes — POST /api/data/preview-delete-by-session', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns count of audit logs for a session', async () => {
    prisma.auditLog.count.mockResolvedValue(5);
    const app = createApp();
    const res = await request(app).post('/api/data/preview-delete-by-session', { sessionId: 1 });

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(5);
    expect(prisma.auditLog.count).toHaveBeenCalledWith({
      where: { sessionId: 1 },
    });
  });

  test('returns 400 when sessionId is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/data/preview-delete-by-session', {});

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('sessionId harus disertakan');
  });

  test('returns count 0 when no logs exist for session', async () => {
    prisma.auditLog.count.mockResolvedValue(0);
    const app = createApp();
    const res = await request(app).post('/api/data/preview-delete-by-session', { sessionId: 999 });

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(0);
  });

  test('passes errors to error handler', async () => {
    prisma.auditLog.count.mockRejectedValue(new Error('DB error'));
    const app = createApp();
    const res = await request(app).post('/api/data/preview-delete-by-session', { sessionId: 1 });

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});

describe('Data Management Routes — POST /api/data/preview-delete-by-date', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns count of audit logs in date range', async () => {
    prisma.auditLog.count.mockResolvedValue(12);
    const app = createApp();
    const res = await request(app).post('/api/data/preview-delete-by-date', {
      startDate: '2025-01-10',
      endDate: '2025-01-20',
    });

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(12);

    const callArgs = prisma.auditLog.count.mock.calls[0][0];
    const gte = callArgs.where.timestamp.gte;
    const lte = callArgs.where.timestamp.lte;
    expect(gte.getDate()).toBe(10);
    expect(gte.getHours()).toBe(0);
    expect(lte.getDate()).toBe(20);
    expect(lte.getHours()).toBe(23);
    expect(lte.getMinutes()).toBe(59);
  });

  test('returns 400 when startDate is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/data/preview-delete-by-date', { endDate: '2025-01-20' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('startDate dan endDate harus disertakan');
  });

  test('returns 400 when endDate is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/data/preview-delete-by-date', { startDate: '2025-01-10' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('returns 400 when both dates are missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/data/preview-delete-by-date', {});

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('passes errors to error handler', async () => {
    prisma.auditLog.count.mockRejectedValue(new Error('DB error'));
    const app = createApp();
    const res = await request(app).post('/api/data/preview-delete-by-date', {
      startDate: '2025-01-10',
      endDate: '2025-01-20',
    });

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});

describe('Data Management Routes — POST /api/data/delete-by-session', () => {
  beforeEach(() => jest.clearAllMocks());

  test('deletes audit logs for a session and returns count', async () => {
    auditService.deleteBySession.mockResolvedValue(7);
    const app = createApp();
    const res = await request(app).post('/api/data/delete-by-session', { sessionId: 1 });

    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(7);
    expect(auditService.deleteBySession).toHaveBeenCalledWith(1);
  });

  test('returns 400 when sessionId is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/data/delete-by-session', {});

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('sessionId harus disertakan');
  });

  test('returns deleted 0 when no logs exist', async () => {
    auditService.deleteBySession.mockResolvedValue(0);
    const app = createApp();
    const res = await request(app).post('/api/data/delete-by-session', { sessionId: 999 });

    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(0);
  });

  test('passes errors to error handler', async () => {
    auditService.deleteBySession.mockRejectedValue(new Error('DB error'));
    const app = createApp();
    const res = await request(app).post('/api/data/delete-by-session', { sessionId: 1 });

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});

describe('Data Management Routes — POST /api/data/delete-by-date-range', () => {
  beforeEach(() => jest.clearAllMocks());

  test('deletes audit logs in date range and returns count', async () => {
    auditService.deleteByDateRange.mockResolvedValue(15);
    const app = createApp();
    const res = await request(app).post('/api/data/delete-by-date-range', {
      startDate: '2025-01-10',
      endDate: '2025-01-20',
    });

    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(15);
    expect(auditService.deleteByDateRange).toHaveBeenCalledWith('2025-01-10', '2025-01-20');
  });

  test('returns 400 when startDate is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/data/delete-by-date-range', { endDate: '2025-01-20' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('startDate dan endDate harus disertakan');
  });

  test('returns 400 when endDate is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/data/delete-by-date-range', { startDate: '2025-01-10' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('returns deleted 0 when no logs in range', async () => {
    auditService.deleteByDateRange.mockResolvedValue(0);
    const app = createApp();
    const res = await request(app).post('/api/data/delete-by-date-range', {
      startDate: '2020-01-01',
      endDate: '2020-01-02',
    });

    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(0);
  });

  test('passes errors to error handler', async () => {
    auditService.deleteByDateRange.mockRejectedValue(new Error('DB error'));
    const app = createApp();
    const res = await request(app).post('/api/data/delete-by-date-range', {
      startDate: '2025-01-10',
      endDate: '2025-01-20',
    });

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});
