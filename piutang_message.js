'use strict';

const lib = require('./lib');

const TYPES = ['Piutang Pegawai', 'Piutang Sertifikasi', 'Piutang Lainnya'];

function buildPiutangMessage({ nama, items, total, link, sekolah }) {
  const rows = Array.isArray(items) ? items : [];
  const lines = [`Yth. ${String(nama || '').trim()},`, '', 'Berikut rincian sisa tagihan piutang Anda:'];
  for (const jenis of TYPES) {
    const group = rows.filter(item => item.jenis === jenis && Number(item.sisa) > 0);
    if (!group.length) continue;
    const subtotal = group.reduce((sum, item) => sum + Number(item.sisa || 0), 0);
    lines.push('', `*${jenis} — ${lib.rupiah(subtotal)}*`);
    for (const item of group) lines.push(`- ${String(item.label || jenis)}: ${lib.rupiah(item.sisa)}`);
  }
  lines.push('', `*GRAND TOTAL: ${lib.rupiah(total)}*`, '', `Rincian dan riwayat pembayaran: ${String(link || '')}`,
    '', 'Terima kasih,', String(sekolah || 'Sekolah'));
  return lines.join('\n');
}

module.exports = { TYPES, buildPiutangMessage };