/**
 * Creates the session table for connect-pg-simple if it doesn't exist.
 * This table is NOT managed by Prisma — it's created via raw SQL at server startup.
 * @param {import('pg').Pool} pool - PostgreSQL connection pool
 */
async function createSessionTable(pool) {
  const sql = `
    CREATE TABLE IF NOT EXISTS "session" (
      "sid" VARCHAR NOT NULL COLLATE "default",
      "sess" JSON NOT NULL,
      "expire" TIMESTAMP(6) NOT NULL,
      PRIMARY KEY ("sid")
    );
    CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
  `;
  await pool.query(sql);
}

module.exports = { createSessionTable };
