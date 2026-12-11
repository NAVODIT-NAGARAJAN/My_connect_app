const { decrypt } = require('../../utils/crypto');
const { ValidationError } = require('../../utils/errors');

/**
 * Provider adapter contract. Other adapters implement this shape.
 *
 * Required methods:
 *  - normalizeWebhook(payload, headers) => { providerCallId, direction, status, fromNumber, toNumber, startedAt, answeredAt, endedAt, durationSeconds, raw }
 *  - initiateCall({ fromNumber, toNumber, employeeId, config }) => Promise<{ providerCallId, status }>
 *  - verifyWebhookSignature(payloadRawBody, headers, secret) => Boolean
 */
class BaseAdapter {
  constructor(config) {
    this.configDocument = config;
    this.credentials = null;
    if (config && config.credentials) {
      try {
        this.credentials = JSON.parse(decrypt(config.credentials) || '{}');
      } catch (_) {
        this.credentials = {};
      }
    }
  }

  normalizeStatus(providerStatus) {
    // Provider adapters override this mapping.
    return 'initiated';
  }

  normalizeWebhook(_payload, _headers) {
    throw new ValidationError('normalizeWebhook not implemented by provider adapter');
  }

  async initiateCall(_options) {
    throw new ValidationError('Provider telephony is not configured; cannot initiate call');
  }

  verifyWebhookSignature(_payloadRawBody, _headers, _secret) {
    return false;
  }

  // Common TwiML/XML responses returned to providers that request call-control XML.
  xmlForIncoming(_call) {
    return '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Thank you for calling.</Say><Hangup/></Response>';
  }
}

module.exports = BaseAdapter;