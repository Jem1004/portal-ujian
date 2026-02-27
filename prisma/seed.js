const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  // Seed default admin user
  const passwordHash = await bcrypt.hash('admin', 10);
  await prisma.admin.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      passwordHash,
    },
  });
  console.log('Seeded default admin user (username: admin)');

  // Seed default system config values
  const configs = [
    { key: 'token_rotation_interval', value: '15' },
    { key: 'ua_whitelist', value: '["ExamBrowser"]' },
    { key: 'ua_detection_mode', value: 'block' },
  ];

  for (const cfg of configs) {
    await prisma.systemConfig.upsert({
      where: { key: cfg.key },
      update: {},
      create: cfg,
    });
  }
  console.log('Seeded default system config values');
}

// Export main for use by server.js
module.exports = main;

// Run directly when executed as a script (e.g., npx prisma db seed)
if (require.main === module) {
  main()
    .catch((e) => {
      console.error('Seed error:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
