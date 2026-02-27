/**
 * Session Routes Tests
 *
 * Verifies CRUD endpoints for /api/sessions
 * Uses mocked sessionService to test route logic in isolation.
 */

jest.mock('../../src/services/sessionService');

const express = require('express');
const sessionsRouter = require('../../src/routes/sessions');
const sessionService = require('../../src/services/sessionService');

const http = require('http');

// Minimal Express app for testing — simulates authenticated admin session
function createApp(authenticated = true) {
  const app = express();
  app.use(express.json());

  // Attach a fake session with admin flag for auth middleware
  app.use((req, res, next) => {
    req.session = authenticated ? { admin: true, adminId: 1, username: 'admin' } : {};
    next();
  });

  app.use('/api/sessions', sessionsRouter);

  // Simple error handler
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
    delete: (path) => makeRequest('DELETE', path),
  };
}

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

describe('Session Routes — Auth protection', () => {
  test('returns 401 when not authenticated', async () => {
    const app = createApp(false);
    const res = await request(app).get('/api/sessions');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe('Session Routes — GET /api/sessions', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns list of sessions with computed status', async () => {
    sessionService.getAll.mockResolvedValue([mockSession]);
    sessionService.getStatus.mockReturnValue('ended');
    const app = createApp();
    const res = await request(app).get('/api/sessions');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].status).toBe('ended');
    expect(sessionService.getAll).toHaveBeenCalled();
  });

  test('returns empty array when no sessions', async () => {
    sessionService.getAll.mockResolvedValue([]);
    const app = createApp();
    const res = await request(app).get('/api/sessions');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('Session Routes — POST /api/sessions', () => {
  beforeEach(() => jest.clearAllMocks());

  test('creates a session with valid data', async () => {
    sessionService.create.mockResolvedValue(mockSession);
    const app = createApp();
    const res = await request(app).post('/api/sessions', {
      name: 'Ujian Matematika',
      moodleQuizUrl: 'https://moodle.example.com/quiz/1',
      startTime: '2025-01-01T08:00:00Z',
      endTime: '2025-01-01T10:00:00Z',
    });
    expect(res.status).toBe(201);
    expect(sessionService.create).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Ujian Matematika',
      moodleQuizUrl: 'https://moodle.example.com/quiz/1',
    }));
  });

  test('returns 400 when name is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/sessions', {
      moodleQuizUrl: 'https://moodle.example.com/quiz/1',
      startTime: '2025-01-01T08:00:00Z',
      endTime: '2025-01-01T10:00:00Z',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('returns 400 when moodleQuizUrl is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/sessions', {
      name: 'Test',
      startTime: '2025-01-01T08:00:00Z',
      endTime: '2025-01-01T10:00:00Z',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('returns 400 when startTime is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/sessions', {
      name: 'Test',
      moodleQuizUrl: 'https://moodle.example.com/quiz/1',
      endTime: '2025-01-01T10:00:00Z',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('returns 400 when endTime is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/sessions', {
      name: 'Test',
      moodleQuizUrl: 'https://moodle.example.com/quiz/1',
      startTime: '2025-01-01T08:00:00Z',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('passes autoRotate and rotationInterval when provided', async () => {
    sessionService.create.mockResolvedValue({ ...mockSession, autoRotate: true, rotationInterval: 10 });
    const app = createApp();
    await request(app).post('/api/sessions', {
      name: 'Test',
      moodleQuizUrl: 'https://moodle.example.com/quiz/1',
      startTime: '2025-01-01T08:00:00Z',
      endTime: '2025-01-01T10:00:00Z',
      autoRotate: true,
      rotationInterval: 10,
    });
    expect(sessionService.create).toHaveBeenCalledWith(expect.objectContaining({
      autoRotate: true,
      rotationInterval: 10,
    }));
  });
});

describe('Session Routes — GET /api/sessions/:id', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns session with computed status', async () => {
    sessionService.getById.mockResolvedValue(mockSession);
    sessionService.getStatus.mockReturnValue('active');
    const app = createApp();
    const res = await request(app).get('/api/sessions/1');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('active');
    expect(sessionService.getById).toHaveBeenCalledWith(1);
  });

  test('returns 404 when session not found', async () => {
    sessionService.getById.mockResolvedValue(null);
    const app = createApp();
    const res = await request(app).get('/api/sessions/999');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});

describe('Session Routes — PUT /api/sessions/:id', () => {
  beforeEach(() => jest.clearAllMocks());

  test('updates session with valid data', async () => {
    sessionService.update.mockResolvedValue({ ...mockSession, name: 'Updated' });
    const app = createApp();
    const res = await request(app).put('/api/sessions/1', {
      name: 'Updated',
      moodleQuizUrl: 'https://moodle.example.com/quiz/1',
      startTime: '2025-01-01T08:00:00Z',
      endTime: '2025-01-01T10:00:00Z',
    });
    expect(res.status).toBe(200);
    expect(sessionService.update).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'Updated' }));
  });

  test('returns 400 when required fields are missing', async () => {
    const app = createApp();
    const res = await request(app).put('/api/sessions/1', { name: 'Only name' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

describe('Session Routes — DELETE /api/sessions/:id', () => {
  beforeEach(() => jest.clearAllMocks());

  test('deletes session and returns success', async () => {
    sessionService.delete.mockResolvedValue();
    const app = createApp();
    const res = await request(app).delete('/api/sessions/1');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(sessionService.delete).toHaveBeenCalledWith(1);
  });
});

describe('Session Routes — GET /api/sessions/:id/status', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns computed status for session', async () => {
    sessionService.getById.mockResolvedValue(mockSession);
    sessionService.getStatus.mockReturnValue('upcoming');
    const app = createApp();
    const res = await request(app).get('/api/sessions/1/status');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('upcoming');
  });

  test('returns 404 when session not found', async () => {
    sessionService.getById.mockResolvedValue(null);
    const app = createApp();
    const res = await request(app).get('/api/sessions/999/status');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
