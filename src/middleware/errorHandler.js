const { PrismaClientKnownRequestError } = require('@prisma/client/runtime/library');

/**
 * Global error handler middleware.
 * Returns consistent JSON error responses, including Prisma-specific error handling.
 */
function errorHandler(err, req, res, next) {
  console.error(err);

  if (err instanceof PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002':
        return res.status(409).json({ success: false, error: 'Data sudah ada' });
      case 'P2025':
        return res.status(404).json({ success: false, error: 'Data tidak ditemukan' });
      default:
        return res.status(500).json({ success: false, error: 'Database error' });
    }
  }

  const status = err.status || 500;
  const message = err.message || 'Terjadi kesalahan server';

  res.status(status).json({ success: false, error: status === 500 ? 'Terjadi kesalahan server' : message });
}

module.exports = errorHandler;
