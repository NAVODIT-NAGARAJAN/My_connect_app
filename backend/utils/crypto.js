const crypto = require('crypto');
const { getConfig } = require('../config/env');

// Encrypt/decrypt helpers for storing telephony credentials at rest.
function getKey() {
  const config = getConfig();
  const secret = config.jwtSecret;
  if (!secret) throw new Error('JWT_SECRET not configured for encryption');
  // Hash to 32 bytes for AES-256
  return crypto.createHash('sha256').update(secret).digest();
}

function encrypt(plaintext) {
  if (!plaintext) return null;
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  // Format: iv:authTag:ciphertext all hex
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decrypt(payload) {
  if (!payload) return null;
  try {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(tagHex, 'hex');
    const data = Buffer.from(dataHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch (_) {
    return null;
  }
}

function hashWebhookSignature(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function verifyWebhookSignature(payload, secret, expectedHex) {
  if (!secret || !expectedHex) return false;
  try {
    const actual = Buffer.from(hashWebhookSignature(payload, secret), 'hex');
    const expected = Buffer.from(expectedHex, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch (_) {
    return false;
  }
}

function generateWebhookSecret() {
  return crypto.randomBytes(32).toString('hex');
}

module.exports = { encrypt, decrypt, hashWebhookSignature, verifyWebhookSignature, generateWebhookSecret };