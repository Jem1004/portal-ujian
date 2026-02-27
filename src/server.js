const { Pool } = require('pg');
const app = require('./app');
const config = require('./config/default');
const { createSessionTable } = require('./lib/sessionTable');
const seed = require('../prisma/seed');
const sessionService = require('./services/sessionService');
const tokenService = require('./services/tokenService');

(async () => {
  try {
    // 1. Create pg pool and ensure session table exists
    const pool = new Pool({ connectionString: config.databaseUrl });
    await createSessionTable(pool);
    console.log('Session table ready');

    // 2. Run seed data
    await seed();
    console.log('Seed data applied');

    // 3. Resume auto-rotation for active sessions that have autoRotate enabled
    const activeSessions = await sessionService.getActive();
    for (const session of activeSessions) {
      if (session.autoRotate) {
        await tokenService.startAutoRotation(session.id, session.rotationInterval);
        console.log(`Auto-rotation resumed for session ${session.id} (${session.name})`);
      }
    }

    // 4. Start server
    app.listen(config.port, () => {
      console.log(`Server running on port ${config.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
})();
