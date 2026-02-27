/**
 * Prisma Test Setup
 *
 * Provides helpers for integration tests that need a real PostgreSQL database.
 * Uses DATABASE_URL env var (should point to exam_portal_test database).
 *
 * Usage:
 *   const { prisma, cleanDatabase } = require('./helpers/prismaTestSetup');
 *
 *   beforeEach(async () => { await cleanDatabase(); });
 *   afterAll(async () => { await prisma.$disconnect(); });
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

/**
 * Clean all data from the database between tests.
 * Order matters due to foreign key constraints.
 */
async function cleanDatabase() {
  await prisma.auditLog.deleteMany();
  await prisma.accessToken.deleteMany();
  await prisma.examSession.deleteMany();
  await prisma.admin.deleteMany();
  await prisma.systemConfig.deleteMany();
}

module.exports = { prisma, cleanDatabase };
