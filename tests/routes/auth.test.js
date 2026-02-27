/**
 * Auth Routes Tests
 *
 * Verifies POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
 * Uses mocked authService to test route logic in isolation.
 */

jest.mock('../../src/services/authService');

const express = require('express');
const authRouter = require('../../src/routes/auth');
const authService = require('../../src/services/authService');

// Minimal Express app for testing
function createApp() {
  const app = express();
  app.use(express.json());

  // Attach a fake session object to every request
  app.use((req, res, next) => {
    if (!req.session) req.session = {};
    Object.assign(req.session, app._testSession || {});
    req.session.destroy = (cb) => {
      req.session = {};
      cb(null);
    };
    next();
  });

  app.use('/api/auth', authRouter);

  // Simple error handler
  app.use((err, req, res, next) => {
    res.status(500).json({ success: false, error: 'Terjadi kesalahan server' });
  });

  return app;
}

// Lightweight supertest-like helper using Node http
const http = require('http');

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
    get: (path) => makeRequest('GET', path),
  };
}

describe('Auth Routes — POST /api/auth/login', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns 400 when username is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/login', { password: 'pass' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('returns 400 when password is missing', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/login', { username: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('returns 401 when credentials are invalid', async () => {
    authService.login.mockResolvedValue({ success: false, error: 'Username atau password salah' });
    const app = createApp();
    const res = await request(app).post('/api/auth/login', { username: 'admin', password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('Username atau password salah');
  });

  test('returns success when credentials are valid', async () => {
    authService.login.mockResolvedValue({ success: true });
    const app = createApp();
    const res = await request(app).post('/api/auth/login', { username: 'admin', password: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('passes session object to authService.login', async () => {
    authService.login.mockResolvedValue({ success: true });
    const app = createApp();
    await request(app).post('/api/auth/login', { username: 'admin', password: 'admin' });
    expect(authService.login).toHaveBeenCalledWith('admin', 'admin', expect.any(Object));
  });

  test('returns 500 when authService throws', async () => {
    authService.login.mockRejectedValue(new Error('DB down'));
    const app = createApp();
    const res = await request(app).post('/api/auth/login', { username: 'admin', password: 'admin' });
    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});

describe('Auth Routes — POST /api/auth/logout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns success on logout', async () => {
    authService.logout.mockResolvedValue();
    const app = createApp();
    const res = await request(app).post('/api/auth/logout', {});
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('returns 500 when session destroy fails', async () => {
    authService.logout.mockRejectedValue(new Error('Session destroy failed'));
    const app = createApp();
    const res = await request(app).post('/api/auth/logout', {});
    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});

describe('Auth Routes — GET /api/auth/me', () => {
  test('returns authenticated=true when session has adminId', async () => {
    const app = createApp();
    app._testSession = { adminId: 1, username: 'admin' };
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.authenticated).toBe(true);
    expect(res.body.username).toBe('admin');
  });

  test('returns authenticated=false when session has no adminId', async () => {
    const app = createApp();
    app._testSession = {};
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.authenticated).toBe(false);
    expect(res.body.username).toBeUndefined();
  });

  test('returns authenticated=false when session is empty', async () => {
    const app = createApp();
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.authenticated).toBe(false);
  });
});
