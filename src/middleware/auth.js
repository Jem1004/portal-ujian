/**
 * Auth middleware — checks if admin session is authenticated.
 * Returns HTTP 401 JSON response if not authenticated.
 */
function requireAuth(req, res, next) {
  if (req.session && req.session.adminId) {
    return next();
  }
  return res.status(401).json({
    success: false,
    error: 'Sesi telah berakhir, silakan login kembali',
  });
}

module.exports = requireAuth;
