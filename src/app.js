const express = require('express');
const cors = require('cors');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const { Pool } = require('pg');
const config = require('./config/default');
const errorHandler = require('./middleware/errorHandler');

// Route imports
const gateRoutes = require('./routes/gate');
const authRoutes = require('./routes/auth');
const sessionRoutes = require('./routes/sessions');
const tokenRoutes = require('./routes/tokens');
const dashboardRoutes = require('./routes/dashboard');
const auditRoutes = require('./routes/audit');
const dataManagementRoutes = require('./routes/dataManagement');
const configRoutes = require('./routes/config');

const app = express();

// CORS — allow frontend origin with credentials
app.use(cors({
  origin: config.clientUrl,
  credentials: true,
}));

// JSON body parser
app.use(express.json());

// Session store backed by PostgreSQL
const sessionPool = new Pool({ connectionString: config.databaseUrl });

app.use(session({
  store: new pgSession({
    pool: sessionPool,
    tableName: 'session',
  }),
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
  },
}));

// Mount routes
app.use('/api/gate', gateRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/sessions/:id/token', tokenRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/data', dataManagementRoutes);
app.use('/api/config', configRoutes);

// Global error handler (must be last middleware)
app.use(errorHandler);

module.exports = app;
