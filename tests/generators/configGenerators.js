/**
 * fast-check generators for SystemConfig data.
 */
const fc = require('fast-check');

/** Generate a valid token rotation interval (1-120 minutes). */
const tokenRotationInterval = () => fc.integer({ min: 1, max: 120 });

/** Generate a UA detection mode. */
const uaDetectionMode = () => fc.constantFrom('block', 'warn');

/** Generate a UA whitelist array. */
const userAgentWhitelist = () =>
  fc.array(fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0), { minLength: 1, maxLength: 5 });

/** Generate a complete SystemConfig object. */
const systemConfig = () =>
  fc.record({
    tokenRotationInterval: tokenRotationInterval(),
    userAgentWhitelist: userAgentWhitelist(),
    uaDetectionMode: uaDetectionMode(),
  });

module.exports = { tokenRotationInterval, uaDetectionMode, userAgentWhitelist, systemConfig };
