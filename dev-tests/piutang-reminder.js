'use strict';
process.env.TZ = process.env.TZ || 'Asia/Jakarta';

const assert = require('assert');
const piutangAccess = require('../piutang_access');
const { buildPiutangMessage } = require('../piutang_message');
const { SRC_INCLUDE_FILES } = require('../sourcepack');

const store = new Map();
const dbm = {
  getSetting: (key, fallback = '') => store.has(key) ? store.get(key) : fallback,
  setSetting: (key, value) => store.set(key, String(value)),
  portalSlugs: () => ({ pegawai: 'sekolah-uji/portal-pegawai' })
};
const nowMs = Date.parse('2026-12-04T00:00:00Z');
const message = buildPiutangMessage({
  nama: 'Budi Santoso',
  items: [
    { jenis: 'Piutang Pegawai', label: 'Pinjaman koperasi', sisa: 80000 },
    { jenis: 'Piutang Sertifikasi', label: 'Sertifikasi 2026', sisa: 150000 },
    { jenis: 'Piutang Lainnya', label: 'Seragam', sisa: 275000 }
  ],
  total: 505000,
  link: 'https://sekolah.example/sekolah-uji/portal-pegawai?akses=token',
  sekolah: 'Sekolah Uji'
});
assert(message.includes('Yth. Budi Santoso,'));
assert(message.includes('*Piutang Pegawai — Rp 80.000*') && message.includes('- Pinjaman koperasi: Rp 80.000'));
assert(message.includes('*Piutang Sertifikasi — Rp 150.000*') && message.includes('- Sertifikasi 2026: Rp 150.000'));
assert(message.includes('*Piutang Lainnya — Rp 275.000*') && message.includes('- Seragam: Rp 275.000'));
assert(message.includes('*GRAND TOTAL: Rp 505.000*'));
assert(message.includes('https://sekolah.example/sekolah-uji/portal-pegawai?akses=token'));

const token = piutangAccess.createToken(dbm, 27, { nowMs });
assert.strictEqual(piutangAccess.verifyToken(dbm, token, { nowMs }), 27);
assert.strictEqual(piutangAccess.verifyToken(dbm, token, { nowMs: nowMs + 31 * 86400000 }), 0);
assert.strictEqual(piutangAccess.verifyToken(dbm, token + '0', { nowMs }), 0);
const link = piutangAccess.portalLink(dbm, 27, { nowMs, baseUrl: 'https://sekolah.example/base' });
assert(link.startsWith('https://sekolah.example/base/sekolah-uji/portal-pegawai?akses='));
assert(SRC_INCLUDE_FILES.includes('publicurl.js') && SRC_INCLUDE_FILES.includes('piutang_access.js')
  && SRC_INCLUDE_FILES.includes('piutang_message.js'));
console.log('PASS: format pesan, link portal bertoken, tanda tangan, dan kedaluwarsa');