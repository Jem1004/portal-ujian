/**
 * Token Routes Tests
 *
 * Verifies endpoints for /api/sessions/:id/token
 * Uses mocked tokenService and sessionService to test route logic in isolation.
 */

jest.mock('../../src/services/tokenService');
jest.mock('../../src/services/sessionService');

const express = require('express');
const tokensRouter = require('../../src/routes/tokens');
const tokenService = require('../../src/services/tokenService');
const sessionService = require('../../src/services/sessionService');

const http = require('http');

const mockSession = {
  id: 1,
  name: 'Ujian Matematika',
  moodleQuizUrl: 'https://moodle.example.com/quiz/1',
  startTime: new Date('2025-01-01T08:00:00Z'),
  endTime: new Date('2025-01-01T10:00:00Z'),
  autoRotate: false,
  rotationInterval: 15,
  createdAt: new Date('2024-12-01T00:00:00Z'),
  updatedAt: new Date('2024-12-01T00:00:00Z'),
};

// Minimal Express app for testing — simulates authenticated admin session
function createApp(authenticated = true) {
  const app = express();
  app.use(express.json());

  app.use((req, res, next) => {
    req.session = authenticated ? { admin: true, adminId: 1, username: 'admin' } : {};
    next();
  });

  // Mount at the same path structure as the real app
  app.use('/api/sessions/:id/token', tokensRouter);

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
    post: (path, body) => makeRequest('POST', path, body),
    put: (path, body) => makeRequest('PUT', path, body),
  };
}

describe('Token Routes — Auth protection', () => {
  test('returns 401 when not authenticated', async () => {
    const app = createApp(false);
    const res = await request(app).get('/api/sessions/1/token');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe('Token Routes — POST /api/sessions/:id/token/generate', () => {
  beforeEach(() => jest.clearAllMocks());

  test('generates a token for an existing session', async () => {
    sessionService.getById.mockResolvedValue(mockSession);
    tokenService.generate.mockResolvedValue('ABC123');
    const app = createApp();
    const res = await request(app).post('/api/sessions/1/token/generate');
    expect(res.status).toBe(200);
    expect(res.body.token).toBe('ABC123');
    expect(sessionService.getById).toHaveBeenCalledWith(1);
    expect(tokenService.generate).toHaveBeenCalledWith(1);
  });

  test('returns 404 when session not found', async () => {
    sessionService.getById.mockResolvedValue(null);
    const app = createApp();
    const res = await request(app).post('/api/sessions/999/token/generate');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('passes errors to error handler', async () => {
    sessionService.getById.mockRejectedValue(new Error('DB error'));
    const app = createApp();
    const res = await request(app).post('/api/sessions/1/token/generate');
    expect(res.status).toBe(500);
  });
});

describe('Token Routes — GET /api/sessions/:id/token', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns active token for an existing session', async () => {
    sessionService.getById.mockResolvedValue(mockSession);
    tokenService.getActiveToken.mockResolvedValue('XYZ789');
    const app = createApp();
    const res = await request(app).get('/api/sessions/1/token');
    expect(res.status).toBe(200);
    expect(res.body.token).toBe('XYZ789');
    expect(sessionService.getById).toHaveBeenCalledWith(1);
    expect(tokenService.getActiveToken).toHaveBeenCalledWith(1);
  });

  test('returns null token when no active token exists', async () => {
    sessionService.getById.mockResolvedValue(mockSession);
    tokenService.getActiveToken.mockResolvedValue(null);
    const app = createApp();
    const res = await request(app).get('/api/sessions/1/token');
    expect(res.status).toBe(200);
    expect(res.body.token).toBeNull();
  });

  test('returns 404 when session not found', async () => {
    sessionService.getById.mockResolvedValue(null);
    const app = createApp();
    const res = await request(app).get('/api/sessions/999/token');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});

describe('Token Routes — PUT /api/sessions/:id/token/auto-rotate', () => {
  beforeEach(() => jest.clearAllMocks());

  test('enables auto-rotation', async () => {
    sessionService.getById.mockResolvedValue(mockSession);
    sessionService.update.mockResolvedValue({ ...mockSession, autoRotate: true, rotationInterval: 10 });
    const app = createApp();
    const res = await request(app).put('/api/sessions/1/token/auto-rotate', {
      autoRotate: true,
      interval: 10,
    });
    expect(res.status).toBe(200);
    expect(res.body.autoRotate).toBe(true);
    expect(res.body.interval).toBe(10);
    expect(tokenService.startAutoRotation).toHaveBeenCalledWith(1, 10);
    expect(sessionService.update).toHaveBeenCalledWith(1, { autoRotate: true, rotationInterval: 10 });
  });

  test('disables auto-rotation', async () => {
    sessionService.getById.mockResolvedValue({ ...mockSession, autoRotate: true, rotationInterval: 10 });
    sessionService.update.mockResolvedValue({ ...mockSession, autoRotate: false });
    const app = createApp();
    const res = await request(app).put('/api/sessions/1/token/auto-rotate', {
      autoRotate: false,
      interval: 10,
    });
    expect(res.status).toBe(200);
    expect(res.body.autoRotate).toBe(false);
    expect(tokenService.stopAutoRotation).toHaveBeenCalledWith(1);
    expect(sessionService.update).toHaveBeenCalledWith(1, { autoRotate: false });
  });

  test('returns 404 when session not found', async () => {
    sessionService.getById.mockResolvedValue(null);
    const app = createApp();
    const res = await request(app).put('/api/sessions/999/token/auto-rotate', {
      autoRotate: true,
      interval: 15,
    });
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('uses existing rotationInterval when interval not provided and autoRotate is false', async () => {
    sessionService.getById.mockResolvedValue(mockSession);
    sessionService.update.mockResolvedValue({ ...mockSession, autoRotate: false });
    const app = createApp();
    const res = await request(app).put('/api/sessions/1/token/auto-rotate', {
      autoRotate: false,
    });
    expect(res.status).toBe(200);
    expect(res.body.interval).toBe(15); // falls back to session.rotationInterval
  });
});
