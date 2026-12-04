'use strict';

const wa = require('../wa');
const piutangAccess = require('../piutang_access');
const publicUrl = require('../publicurl');
const { TYPES, buildPiutangMessage } = require('../piutang_message');

module.exports = ({ get, post, dbm, lib, ui, page, ctx, guard, can, flashUrl, queue, saas }) => {
  const { db } = dbm;
  const { esc, rupiah, phoneDisplay } = lib;
  const MODUL = 'piutang_lainnya';
  const PATH = '/pengingat-piutang';
  const nameKey = value => String(value || '').trim().toLocaleLowerCase('id');

  function addDebt(map, nama, jenis, label, sisa) {
    const key = nameKey(nama), amount = Math.max(0, Number(sisa) || 0);
    if (!key || !amount) return;
    if (!map.has(key)) map.set(key, { key, nama: String(nama || '').trim(), items: [], total: 0 });
    const row = map.get(key);
    row.items.push({ jenis, label: String(label || jenis), sisa: amount });
    row.total += amount;
  }

  function finishRecipient(row, matches) {
    if (!row) return null;
    const phones = [...new Set(matches.map(p => wa.normalizePhone(p.whatsapp)).filter(Boolean))];
    const employee = phones.length === 1
      ? matches.find(p => wa.normalizePhone(p.whatsapp) === phones[0]) : null;
    row.nama = employee ? employee.nama : row.nama;
    row.pegawaiId = employee ? Number(employee.id) : 0;
    row.phone = employee ? phones[0] : '';
    row.phoneDisplay = employee ? phoneDisplay(employee.phone || phones[0]) : '';
    row.contactIssue = phones.length > 1 ? 'Nama cocok dengan beberapa nomor WA.'
      : !phones.length ? 'Nomor WA pegawai belum tersedia.' : '';
    row.typeTotals = Object.fromEntries(TYPES.map(jenis => [jenis,
      row.items.filter(item => item.jenis === jenis).reduce((sum, item) => sum + item.sisa, 0)]));
    row.items.sort((a, b) => TYPES.indexOf(a.jenis) - TYPES.indexOf(b.jenis) || a.label.localeCompare(b.label, 'id'));
    return row;
  }

  function recipientRows() {
    const map = new Map();

    for (const b of dbm.piutangBucketsAll('umum')) {
      if (b.sisa > 0) addDebt(map, b.nama, TYPES[0], b.base, b.sisa);
    }
    for (const b of dbm.piutangBucketsAll('lain')) {
      if (b.sisa > 0) addDebt(map, b.nama, TYPES[1], b.base, b.sisa);
    }
    for (const p of dbm.piutangLainnyaRows()) {
      if (p.sisa > 0) {
        const label = [p.kategori_nama || 'Kategori lain', p.keterangan].filter(Boolean).join(' — ');
        addDebt(map, p.nama, TYPES[2], label, p.sisa);
      }
    }

    const employees = db.prepare('SELECT id,nama,jabatan,whatsapp FROM pegawai WHERE aktif=1 ORDER BY nama,id').all();
    const byName = new Map();
    for (const employee of employees) {
      const key = nameKey(employee.nama);
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key).push({ ...employee, phone: wa.normalizePhone(employee.whatsapp) });
    }

    return [...map.values()].map(row => finishRecipient(row, byName.get(row.key) || []))
      .sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, 'id'));
  }

  function recipientForEmployee(pegawaiId) {
    const employee = db.prepare('SELECT id,nama,whatsapp FROM pegawai WHERE id=? AND aktif=1').get(Number(pegawaiId) || 0);
    if (!employee) return null;
    const key = nameKey(employee.nama), map = new Map();
    const ring = dbm.piutangRingkasan(employee.nama);
    for (const b of ring.umum.aktif) addDebt(map, employee.nama, TYPES[0], b.base, b.sisa);
    for (const b of ring.lain.aktif) addDebt(map, employee.nama, TYPES[1], b.base, b.sisa);
    for (const p of dbm.piutangLainnyaRows(null, { q: employee.nama })) {
      if (nameKey(p.nama) !== key || !(p.sisa > 0)) continue;
      const label = [p.kategori_nama || 'Kategori lain', p.keterangan].filter(Boolean).join(' — ');
      addDebt(map, employee.nama, TYPES[2], label, p.sisa);
    }
    const matches = db.prepare(`SELECT id,nama,jabatan,whatsapp FROM pegawai
      WHERE aktif=1 AND lower(trim(nama))=lower(trim(?)) ORDER BY nama,id`).all(employee.nama);
    return finishRecipient(map.get(key), matches);
  }

  function messageFor(row, baseUrl) {
    const link = piutangAccess.portalLink(dbm, row.pegawaiId, { baseUrl });
    return buildPiutangMessage({
      nama: row.nama, items: row.items, total: row.total, link,
      sekolah: dbm.getSetting('sekolah_nama', 'Sekolah')
    });
  }

  function findRecipient(pegawaiId) {
    return recipientForEmployee(pegawaiId);
  }

  function enqueue(req, row) {
    if (!queue || !req.tenant || !req.tenant.id) throw new Error('Antrean WhatsApp belum siap.');
    const baseUrl = publicUrl.baseUrl(dbm, req);
    return queue.push('wa.piutang', {
      tenantId: Number(req.tenant.id),
      pegawaiId: Number(row.pegawaiId),
      baseUrl
    });
  }

  get(PATH, (req, res) => {
    guard(req, res, MODUL, 'view');
    const c = ctx(req);
    const q = String(req.query.get('q') || '').trim();
    const rows = recipientRows().filter(row => !q || [row.nama, row.phoneDisplay,
      ...row.items.map(item => `${item.jenis} ${item.label}`)].some(value => String(value).toLocaleLowerCase('id').includes(q.toLocaleLowerCase('id'))));
    const editable = c.can(MODUL, 'edit');
    const gateway = wa.waConfig();
    const tableRows = rows.map((row, index) => `<tr>
      <td class="pick-cell"><input type="checkbox" name="ids" value="${row.pegawaiId}" data-check-item="ids" data-check-scope="#tblPengingatPiutang" aria-label="Pilih ${esc(row.nama)}" ${!editable || !row.pegawaiId ? 'disabled' : ''}></td>
      <td class="num">${index + 1}</td>
      <td><div class="t-strong">${esc(row.nama)}</div>
        <div class="small muted">${row.phoneDisplay ? `WA ${esc(row.phoneDisplay)}` : esc(row.contactIssue)}</div>
        <div class="piutang-wa-breakdown">${TYPES.filter(jenis => row.typeTotals[jenis] > 0).map(jenis => {
          const items = row.items.filter(item => item.jenis === jenis);
          return `<div><b>${esc(jenis)} · ${rupiah(row.typeTotals[jenis])}</b><span>${items.map(item => esc(item.label)).join(' · ')}</span></div>`;
        }).join('')}</div></td>
      <td class="num t-strong">${rupiah(row.total)}</td>
      <td class="right nowrap">${editable && row.pegawaiId
        ? `<form method="post" action="${c.base}${PATH}/kirim" data-confirm="Masukkan pengingat piutang ${esc(row.nama)} ke antrean WhatsApp?"><input type="hidden" name="pegawai_id" value="${row.pegawaiId}"><input type="hidden" name="mode" value="single"><button class="btn btn-sm wa-icon-btn">${ui.icon('whatsapp')}Kirim WA</button></form>`
        : `<span class="small muted">${editable ? esc(row.contactIssue) : 'Tidak diizinkan'}</span>`}</td>
    </tr>`).join('');
    const content = `<div class="card">
      <div class="card-head"><div><h3>Pengingat Piutang</h3>
        <div class="sub">${rows.length} penerima · total sisa piutang ${rupiah(rows.reduce((sum, row) => sum + row.total, 0))}</div></div>
        ${editable ? `<button class="btn btn-primary" type="submit" form="fPengingatPiutang" data-confirm="Kirim pengingat melalui WhatsApp kepada semua nama yang dicentang? Pesan akan dimasukkan ke antrean.">${ui.icon('whatsapp')}Kirim Tagihan Piutang Masal (WA) (<b data-check-count="ids" data-check-scope="#tblPengingatPiutang">0</b>)</button>` : ''}
      </div>
      ${gateway.url ? `<div class="alert info">${ui.icon('whatsapp')}<div>Gateway WhatsApp aktif (${gateway.source === 'pusat' ? 'pusat' : gateway.source === 'env' ? '.env' : 'sekolah'}). Pesan akan dikirim bertahap melalui antrean.</div></div>`
        : `<div class="alert warn">${ui.icon('alert')}<div>Gateway WhatsApp belum diatur. Periksa Pengaturan Sistem atau konfigurasi WA pusat sebelum mengirim pengingat.</div></div>`}
      <div class="alert info">${ui.icon('info')}<div>Saldo menggabungkan Piutang Pegawai, Piutang Sertifikasi, dan Piutang Lainnya lintas tahun ajaran. Pengiriman memakai gateway WhatsApp aktif dan diproses bertahap melalui antrean.</div></div>
      <form method="get" action="${c.base}${PATH}" class="filterbar">
        <div class="field"><label>Cari nama, nomor WA, atau rincian piutang</label><input name="q" value="${esc(q)}" placeholder="Cari penerima" data-table-search="#tblPengingatPiutang" autocomplete="off"></div>
        <button class="btn">${ui.icon('search')}Terapkan</button>
        ${q ? `<a class="btn" href="${c.base}${PATH}">Reset</a>` : ''}
      </form>
      ${editable ? `<form method="post" action="${c.base}${PATH}/kirim" id="fPengingatPiutang"><input type="hidden" name="mode" value="massal"></form>` : ''}
      ${rows.length ? `<div class="table-wrap"><table id="tblPengingatPiutang"><thead><tr>
        <th class="pick-cell"><input type="checkbox" data-check-all-box="ids" data-check-scope="#tblPengingatPiutang" aria-label="Pilih semua penerima"></th>
        <th>NO</th><th>NAMA</th><th class="num">TOTAL TAGIHAN PIUTANG</th><th class="right">AKSI</th>
      </tr></thead><tbody>${tableRows}</tbody></table></div>` : ui.emptyState('Tidak ada piutang aktif', q ? 'Coba ubah kata pencarian.' : 'Belum ada sisa tagihan piutang yang perlu diingatkan.')}
    </div>`;
    page(req, res, { title: 'Pengingat Piutang', sub: 'Pengingat WhatsApp lintas jenis piutang', active: 'pengingat_piutang', content });
  });

  post(PATH + '/kirim', (req, res) => {
    guard(req, res, MODUL, 'edit');
    const single = String(req.body.mode || '') === 'single';
    const rawIds = single ? [req.body.pegawai_id] : [].concat(req.body.ids || []);
    const ids = [...new Set(rawIds.map(value => Number(value) || 0).filter(Boolean))];
    if (!ids.length) return res.redirect(req.BASE + flashUrl(PATH, 'err', 'Pilih minimal satu penerima yang memiliki nomor WhatsApp unik.'));
    if (ids.length > 200) return res.redirect(req.BASE + flashUrl(PATH, 'err', 'Maksimal 200 penerima per pengiriman massal.'));
    let queued = 0, skipped = 0;
    const rowById = new Map(recipientRows().filter(row => row.pegawaiId).map(row => [row.pegawaiId, row]));
    for (const id of ids) {
      const row = rowById.get(id);
      if (!row || !row.phone || row.total <= 0) { skipped++; continue; }
      try { enqueue(req, row); queued++; } catch (e) { skipped++; }
    }
    if (queued) dbm.logAudit(req.user, 'ANTREKAN PENGINGAT PIUTANG', MODUL,
      `${single ? 'Satu' : 'Massal'}: ${queued} pengingat masuk antrean${skipped ? `, ${skipped} dilewati` : ''}`);
    const msg = queued
      ? `${queued} pengingat masuk antrean WhatsApp${skipped ? `; ${skipped} penerima dilewati karena kontak/data tidak valid` : ''}.`
      : 'Tidak ada pengingat yang dapat dimasukkan ke antrean. Periksa saldo aktif dan nomor WhatsApp pegawai.';
    res.redirect(req.BASE + flashUrl(PATH, queued ? 'ok' : 'err', msg));
  });

  if (queue && saas) queue.register('wa.piutang', async payload => {
    const tenant = saas.tenantById(Number(payload.tenantId) || 0);
    if (!tenant) return { note: 'tenant tidak ditemukan' };
    return dbm.runAsTenant(tenant, async () => {
      const employee = db.prepare('SELECT id,nama,whatsapp FROM pegawai WHERE id=? AND aktif=1').get(Number(payload.pegawaiId) || 0);
      if (!employee) return { note: 'pegawai tidak aktif atau tidak ditemukan' };
      const row = recipientForEmployee(employee.id);
      if (!row || !row.phone || row.total <= 0) return { note: 'tidak ada saldo aktif atau nomor WA valid' };
      const result = await wa.sendWA(row.phone, messageFor(row, String(payload.baseUrl || '')));
      if (!result.ok) throw new Error(result.reason || 'Pengiriman WhatsApp gagal.');
      await new Promise(resolve => setTimeout(resolve, 2000 + Math.floor(Math.random() * 3001)));
      return { note: `pengingat piutang terkirim ke pegawai ${employee.id}` };
    });
  });
};