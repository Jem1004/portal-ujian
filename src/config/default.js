const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const config = {
  port: parseInt(process.env.PORT, 10) || 3005,
  sessionSecret: process.env.SESSION_SECRET || 'default-secret-change-me',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/exam_portal',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3006',
};

module.exports = config;
