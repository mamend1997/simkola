'use strict';

const crypto = require('crypto');
const publicUrl = require('./publicurl');

const TOKEN_DAYS = 30;
const TOKEN_SECONDS = TOKEN_DAYS * 86400;
const TOKEN_SETTING = 'portal_piutang_token_secret';

function secret(dbm) {
  let value = String(dbm.getSetting(TOKEN_SETTING, '') || '').trim();
  if (!value) {
    value = crypto.randomBytes(32).toString('hex');
    dbm.setSetting(TOKEN_SETTING, value);
  }
  return value;
}

function signature(dbm, id, expires) {
  return crypto.createHmac('sha256', secret(dbm))
    .update(`pegawai-piutang:${id}:${expires}`)
    .digest('hex')
    .slice(0, 32);
}

function createToken(dbm, pegawaiId, opts = {}) {
  const id = Number(pegawaiId) || 0;
  if (!id) return '';
  const nowMs = opts.nowMs === undefined ? Date.now() : Number(opts.nowMs);
  const days = Math.min(TOKEN_DAYS, Math.max(1, Number(opts.days) || TOKEN_DAYS));
  const expires = Math.floor(nowMs / 1000) + days * 86400;
  return `${id}.${expires}.${signature(dbm, id, expires)}`;
}

function verifyToken(dbm, token, opts = {}) {
  const match = /^(\d{1,12})\.(\d{10})\.([a-f0-9]{32})$/.exec(String(token || '').trim());
  if (!match) return 0;
  const id = Number(match[1]);
  const expires = Number(match[2]);
  const nowMs = opts.nowMs === undefined ? Date.now() : Number(opts.nowMs);
  const now = Math.floor(nowMs / 1000);
  if (!id || expires <= now || expires > now + TOKEN_SECONDS) return 0;
  const expected = signature(dbm, id, expires);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(match[3], 'utf8')) ? id : 0;
  } catch (e) { return 0; }
}

function portalLink(dbm, pegawaiId, opts = {}) {
  const id = Number(pegawaiId) || 0;
  if (!id) return '';
  const hasBase = Object.prototype.hasOwnProperty.call(opts, 'baseUrl');
  const base = String(hasBase ? opts.baseUrl || '' : publicUrl.baseUrl(dbm) || '').replace(/\/+$/, '');
  const slug = (() => { try { return dbm.portalSlugs().pegawai; } catch (e) { return 'portal-pegawai'; } })();
  const token = createToken(dbm, id, opts);
  const path = `/${slug}?akses=${encodeURIComponent(token)}`;
  return base ? base + path : path;
}

module.exports = { TOKEN_DAYS, createToken, verifyToken, portalLink };
