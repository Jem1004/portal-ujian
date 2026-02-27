const configService = require('../services/configService');

/**
 * User-Agent detection middleware.
 * Checks the UA header against the whitelist from configService using substring match.
 * Attaches UACheckResult { isExamBrowser, userAgent, mode } to req.uaCheck.
 */
async function detectUserAgent(req, res, next) {
  try {
    const config = await configService.get();
    const userAgent = req.headers['user-agent'] || '';
    const secChUa = req.headers['sec-ch-ua'] || '';
    const whitelist = config.userAgentWhitelist || [];
    const mode = config.uaDetectionMode || 'block';

    const isExamBrowser = whitelist.some(
      (allowed) => {
        const lower = allowed.toLowerCase();
        return userAgent.toLowerCase().includes(lower) ||
               secChUa.toLowerCase().includes(lower);
      }
    );

    req.uaCheck = { isExamBrowser, userAgent, mode };
    next();
  } catch (err) {
    console.error('User-Agent detection error:', err);
    // Default to non-exam browser on error so validation still proceeds
    req.uaCheck = {
      isExamBrowser: false,
      userAgent: req.headers['user-agent'] || '',
      mode: 'block',
    };
    next();
  }
}

module.exports = detectUserAgent;
