/**
 * Config Routes Tests
 *
 * Verifies GET /api/config and PUT /api/config endpoints.
 * Uses mocked configService to test route logic in isolation.
 */

jest.mock('../../src/services/configService');

const express = require('express');
const configRouter = require('../../src/routes/config');
const configService = require('../../src/services/configService');

const http = require('http');

// Minimal Express app for testing — simulates authenticated admin session
function createApp(authenticated = true) {
  const app = express();
  app.use(express.json());

  app.use((req, res, next) => {
    req.session = authenticated ? { admin: true, adminId: 1, username: 'admin' } : {};
    next();
  });

  app.use('/api/config', configRouter);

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
    get: (path) => makeRequest('GET', path),
    put: (path, body) => makeRequest('PUT', path, body),
  };
}

const mockConfig = {
  tokenRotationInterval: 15,
  userAgentWhitelist: ['ExamBrowser'],
  uaDetectionMode: 'block',
};

describe('Config Routes — Auth protection', () => {
  test('GET returns 401 when not authenticated', async () => {
    const app = createApp(false);
    const res = await request(app).get('/api/config');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('PUT returns 401 when not authenticated', async () => {
    const app = createApp(false);
    const res = await request(app).put('/api/config', { tokenRotationInterval: 10 });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe('Config Routes — GET /api/config', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns current system config', async () => {
    configService.get.mockResolvedValue(mockConfig);
    const app = createApp();
    const res = await request(app).get('/api/config');

    expect(res.status).toBe(200);
    expect(res.body.tokenRotationInterval).toBe(15);
    expect(res.body.userAgentWhitelist).toEqual(['ExamBrowser']);
    expect(res.body.uaDetectionMode).toBe('block');
    expect(configService.get).toHaveBeenCalled();
  });

  test('passes errors to error handler', async () => {
    configService.get.mockRejectedValue(new Error('DB error'));
    const app = createApp();
    const res = await request(app).get('/api/config');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});

describe('Config Routes — PUT /api/config', () => {
  beforeEach(() => jest.clearAllMocks());

  test('updates config with all fields', async () => {
    const updatedConfig = {
      tokenRotationInterval: 10,
      userAgentWhitelist: ['ExamBrowser', 'SafeExam'],
      uaDetectionMode: 'warn',
    };
    configService.update.mockResolvedValue(updatedConfig);
    const app = createApp();
    const res = await request(app).put('/api/config', updatedConfig);

    expect(res.status).toBe(200);
    expect(res.body.tokenRotationInterval).toBe(10);
    expect(res.body.userAgentWhitelist).toEqual(['ExamBrowser', 'SafeExam']);
    expect(res.body.uaDetectionMode).toBe('warn');
    expect(configService.update).toHaveBeenCalledWith(updatedConfig);
  });

  test('updates config with partial fields (tokenRotationInterval only)', async () => {
    configService.update.mockResolvedValue({ ...mockConfig, tokenRotationInterval: 20 });
    const app = createApp();
    const res = await request(app).put('/api/config', { tokenRotationInterval: 20 });

    expect(res.status).toBe(200);
    expect(res.body.tokenRotationInterval).toBe(20);
    expect(configService.update).toHaveBeenCalledWith({ tokenRotationInterval: 20 });
  });

  test('updates config with partial fields (uaDetectionMode only)', async () => {
    configService.update.mockResolvedValue({ ...mockConfig, uaDetectionMode: 'warn' });
    const app = createApp();
    const res = await request(app).put('/api/config', { uaDetectionMode: 'warn' });

    expect(res.status).toBe(200);
    expect(res.body.uaDetectionMode).toBe('warn');
    expect(configService.update).toHaveBeenCalledWith({ uaDetectionMode: 'warn' });
  });

  test('updates config with partial fields (userAgentWhitelist only)', async () => {
    const newWhitelist = ['ExamBrowser', 'SafeExam'];
    configService.update.mockResolvedValue({ ...mockConfig, userAgentWhitelist: newWhitelist });
    const app = createApp();
    const res = await request(app).put('/api/config', { userAgentWhitelist: newWhitelist });

    expect(res.status).toBe(200);
    expect(res.body.userAgentWhitelist).toEqual(newWhitelist);
    expect(configService.update).toHaveBeenCalledWith({ userAgentWhitelist: newWhitelist });
  });

  test('ignores unknown fields in request body', async () => {
    configService.update.mockResolvedValue(mockConfig);
    const app = createApp();
    const res = await request(app).put('/api/config', {
      tokenRotationInterval: 15,
      unknownField: 'should be ignored',
    });

    expect(res.status).toBe(200);
    expect(configService.update).toHaveBeenCalledWith({ tokenRotationInterval: 15 });
  });

  test('handles empty body gracefully', async () => {
    configService.update.mockResolvedValue(mockConfig);
    const app = createApp();
    const res = await request(app).put('/api/config', {});

    expect(res.status).toBe(200);
    expect(configService.update).toHaveBeenCalledWith({});
  });

  test('passes errors to error handler', async () => {
    configService.update.mockRejectedValue(new Error('DB error'));
    const app = createApp();
    const res = await request(app).put('/api/config', { tokenRotationInterval: 10 });

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});
