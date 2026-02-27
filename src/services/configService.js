const prisma = require('../lib/prisma');

// In-memory cache for config values
let configCache = null;

const DEFAULTS = {
  token_rotation_interval: '15',
  ua_whitelist: JSON.stringify(['ExamBrowser']),
  ua_detection_mode: 'block',
};

/**
 * Load all config from DB into memory cache.
 */
async function loadConfig() {
  const rows = await prisma.systemConfig.findMany();
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  configCache = {
    tokenRotationInterval: parseInt(map.token_rotation_interval ?? DEFAULTS.token_rotation_interval, 10),
    userAgentWhitelist: JSON.parse(map.ua_whitelist ?? DEFAULTS.ua_whitelist),
    uaDetectionMode: map.ua_detection_mode ?? DEFAULTS.ua_detection_mode,
  };
  return configCache;
}

/**
 * Get current system config. Returns from cache if available, otherwise loads from DB.
 */
async function get() {
  if (!configCache) {
    await loadConfig();
  }
  return { ...configCache };
}

/**
 * Update system config. Writes to DB via Prisma and updates in-memory cache.
 * @param {Partial<{tokenRotationInterval: number, userAgentWhitelist: string[], uaDetectionMode: string}>} config
 */
async function update(config) {
  const keyValuePairs = [];

  if (config.tokenRotationInterval !== undefined) {
    keyValuePairs.push({ key: 'token_rotation_interval', value: String(config.tokenRotationInterval) });
  }
  if (config.userAgentWhitelist !== undefined) {
    keyValuePairs.push({ key: 'ua_whitelist', value: JSON.stringify(config.userAgentWhitelist) });
  }
  if (config.uaDetectionMode !== undefined) {
    keyValuePairs.push({ key: 'ua_detection_mode', value: config.uaDetectionMode });
  }

  // Upsert each key-value pair
  for (const { key, value } of keyValuePairs) {
    await prisma.systemConfig.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }

  // Reload cache from DB to ensure consistency
  return loadConfig();
}

module.exports = { get, update, loadConfig };
