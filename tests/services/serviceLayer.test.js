/**
 * Service Layer Checkpoint Tests
 *
 * Verifies the core pure logic of all service layer modules:
 * - Token generation format (Property 4)
 * - Session status determination (Property 2)
 * - Password hashing round-trip (Property 7)
 * - Config service module exports
 */

const { generateTokenString } = require('../../src/services/tokenService');
const { getStatus } = require('../../src/services/sessionService');
const { hashPassword, verifyPassword } = require('../../src/services/authService');

const AMBIGUOUS_CHARS = ['0', 'O', '1', 'l', 'I'];

describe('Token Service — generateTokenString', () => {
  test('generates token with minimum length of 6', () => {
    const token = generateTokenString();
    expect(token.length).toBeGreaterThanOrEqual(6);
  });

  test('generates token with specified length', () => {
    const token = generateTokenString(12);
    expect(token.length).toBe(12);
  });

  test('enforces minimum length even when requested shorter', () => {
    const token = generateTokenString(3);
    expect(token.length).toBeGreaterThanOrEqual(6);
  });

  test('generates only alphanumeric characters', () => {
    for (let i = 0; i < 20; i++) {
      const token = generateTokenString();
      expect(token).toMatch(/^[A-Za-z0-9]+$/);
    }
  });

  test('does not contain ambiguous characters (0, O, 1, l, I)', () => {
    for (let i = 0; i < 50; i++) {
      const token = generateTokenString();
      for (const ch of AMBIGUOUS_CHARS) {
        expect(token).not.toContain(ch);
      }
    }
  });

  test('generates unique tokens', () => {
    const tokens = new Set();
    for (let i = 0; i < 100; i++) {
      tokens.add(generateTokenString());
    }
    // With 8-char tokens from a large charset, collisions in 100 should be essentially zero
    expect(tokens.size).toBe(100);
  });
});

describe('Session Service — getStatus', () => {
  const makeSession = (startOffset, endOffset) => {
    const now = new Date();
    return {
      startTime: new Date(now.getTime() + startOffset),
      endTime: new Date(now.getTime() + endOffset),
    };
  };

  test('returns "upcoming" when now < startTime', () => {
    const session = makeSession(60000, 120000); // starts in 1 min, ends in 2 min
    expect(getStatus(session)).toBe('upcoming');
  });

  test('returns "active" when startTime <= now <= endTime', () => {
    const session = makeSession(-60000, 60000); // started 1 min ago, ends in 1 min
    expect(getStatus(session)).toBe('active');
  });

  test('returns "ended" when now > endTime', () => {
    const session = makeSession(-120000, -60000); // started 2 min ago, ended 1 min ago
    expect(getStatus(session)).toBe('ended');
  });

  test('returns "active" at exact startTime', () => {
    const now = new Date();
    const session = { startTime: now, endTime: new Date(now.getTime() + 60000) };
    expect(getStatus(session, now)).toBe('active');
  });

  test('returns "active" at exact endTime', () => {
    const now = new Date();
    const session = { startTime: new Date(now.getTime() - 60000), endTime: now };
    expect(getStatus(session, now)).toBe('active');
  });

  test('handles string date inputs', () => {
    const now = new Date();
    const session = {
      startTime: new Date(now.getTime() - 60000).toISOString(),
      endTime: new Date(now.getTime() + 60000).toISOString(),
    };
    expect(getStatus(session)).toBe('active');
  });
});

describe('Auth Service — password hashing', () => {
  test('hashPassword returns a non-plaintext hash', async () => {
    const password = 'testPassword123';
    const hash = await hashPassword(password);
    expect(hash).not.toBe(password);
    expect(hash.length).toBeGreaterThan(0);
    // bcrypt hashes start with $2a$ or $2b$
    expect(hash).toMatch(/^\$2[ab]\$/);
  });

  test('verifyPassword returns true for correct password', async () => {
    const password = 'mySecurePass';
    const hash = await hashPassword(password);
    const result = await verifyPassword(password, hash);
    expect(result).toBe(true);
  });

  test('verifyPassword returns false for wrong password', async () => {
    const password = 'correctPassword';
    const hash = await hashPassword(password);
    const result = await verifyPassword('wrongPassword', hash);
    expect(result).toBe(false);
  });

  test('different passwords produce different hashes', async () => {
    const hash1 = await hashPassword('password1');
    const hash2 = await hashPassword('password2');
    expect(hash1).not.toBe(hash2);
  });
});

describe('Config Service — module exports', () => {
  test('exports get, update, and loadConfig functions', () => {
    const configService = require('../../src/services/configService');
    expect(typeof configService.get).toBe('function');
    expect(typeof configService.update).toBe('function');
    expect(typeof configService.loadConfig).toBe('function');
  });
});

describe('Token Service — module exports', () => {
  test('exports all required functions', () => {
    const tokenService = require('../../src/services/tokenService');
    expect(typeof tokenService.generate).toBe('function');
    expect(typeof tokenService.validate).toBe('function');
    expect(typeof tokenService.invalidate).toBe('function');
    expect(typeof tokenService.getActiveToken).toBe('function');
    expect(typeof tokenService.startAutoRotation).toBe('function');
    expect(typeof tokenService.stopAutoRotation).toBe('function');
  });
});

describe('Session Service — module exports', () => {
  test('exports all required functions', () => {
    const sessionService = require('../../src/services/sessionService');
    expect(typeof sessionService.create).toBe('function');
    expect(typeof sessionService.update).toBe('function');
    expect(typeof sessionService.delete).toBe('function');
    expect(typeof sessionService.getById).toBe('function');
    expect(typeof sessionService.getAll).toBe('function');
    expect(typeof sessionService.getActive).toBe('function');
    expect(typeof sessionService.getStatus).toBe('function');
  });
});
