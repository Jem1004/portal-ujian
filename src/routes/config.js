const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const configService = require('../services/configService');

// All routes protected by auth middleware
router.use(requireAuth);

/**
 * GET /api/config
 * Return current system configuration.
 */
router.get('/', async (req, res, next) => {
  try {
    const config = await configService.get();
    return res.json(config);
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/config
 * Update system configuration. Accepts partial config object.
 */
router.put('/', async (req, res, next) => {
  try {
    const { tokenRotationInterval, userAgentWhitelist, uaDetectionMode } = req.body;

    const updates = {};
    if (tokenRotationInterval !== undefined) updates.tokenRotationInterval = tokenRotationInterval;
    if (userAgentWhitelist !== undefined) updates.userAgentWhitelist = userAgentWhitelist;
    if (uaDetectionMode !== undefined) updates.uaDetectionMode = uaDetectionMode;

    const updated = await configService.update(updates);
    return res.json(updated);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
