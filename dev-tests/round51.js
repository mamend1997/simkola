'use strict';
process.env.TZ = process.env.TZ || 'Asia/Jakarta';

const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');
const Database = require('better-sqlite3');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'r51-'));
const DB = path.join(TMP, 'school.db');
const SDB = path.join(TMP, 'saas.db');
const PORT = Number(process.env.R51_PORT || 3811);
process.env.DB_PATH = DB;
process.env.SAAS_DB_PATH = SDB;
const dbm = require('../db');
const access = require('../piutang_access');
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
  env: { ...process.env, PORT, DB_PATH: DB, SAAS_DB_PATH: SDB, DEMO_DB_PATH: path.join(TMP, 'demo.db') },
  stdio: ['ignore', 'pipe', 'pipe']
});
let log = '';
srv.stdout.on('data', data => { log += data; });
srv.stderr.on('data', data => { log += data; });
const base = `http://127.0.0.1:${PORT}`;
let cookie = '';
let pass = 0, fail = 0;
const ok = (label, condition, detail = '') => {
  if (condition) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.log('  ✗ ' + label + (detail ? ' — ' + detail : '')); }
};
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function req(method, url, body) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  let payload;
  if (body) {
    payload = new URLSearchParams();
    for (const [key, value] of Object.entries(body)) {
      if (Array.isArray(value)) value.forEach(item => payload.append(key, item));
      else payload.append(key, value);
    }
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    payload = payload.toString();
  }
  const response = await fetch(base + url, { method, headers, body: payload, redirect: 'manual' });
  const setCookie = response.headers.get('set-cookie');
  if (setCookie) cookie = setCookie.split(';')[0];
  return { status: response.status, text: await response.text(), loc: response.headers.get('location') || '' };
}

(async () => {
  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(base + '/login')).status === 200) { ready = true; break; } } catch (e) { }
      await sleep(150);
    }
    if (!ready) throw new Error('test server did not start:\n' + log.slice(-3000));
    const login = await req('POST', '/login', { email: 'admin@sekolah.sch.id', password: 'admin123' });
    ok('login admin', login.status === 303, String(login.status));

    const db = new Database(DB);
    const run = (sql, ...args) => db.prepare(sql).run(...args);
    const one = (sql, ...args) => db.prepare(sql).get(...args);
    run('INSERT INTO pegawai (nama,jabatan,tipe,aktif,whatsapp,tanggal_lahir) VALUES (?,?,?,1,?,?)',
      'Penerima R51', 'Guru', 'guru', '081234567890', '1990-01-02');
    const pegawaiId = Number(one("SELECT id FROM pegawai WHERE nama='Penerima R51'").id);
    run(`INSERT INTO piutang (nama_pegawai,tanggal_utang,nominal,keterangan,status,created_at)
      VALUES ('Penerima R51','2026-10-01',100000,'Pinjaman umum R51','belum','2026-10-01 08:00:00')`);
    const umumId = Number(one('SELECT last_insert_rowid() id').id);
    run("INSERT INTO piutang_bayar (piutang_id,tanggal,nominal,metode,created_at) VALUES (?,? ,20000,'tunai',?)", umumId, '2026-11-01', '2026-11-01 08:00:00');
    run(`INSERT INTO piutang_lain (nama,kategori,tanggal,nominal,keterangan,status,created_at)
      VALUES ('Penerima R51','Sertifikasi','2026-10-01',200000,'Sertifikasi R51','belum','2026-10-01 08:00:00')`);
    const sertId = Number(one('SELECT last_insert_rowid() id').id);
    run("INSERT INTO piutang_lain_bayar (piutang_id,tanggal,nominal,metode,created_at) VALUES (?,? ,50000,'tunai',?)", sertId, '2026-11-01', '2026-11-01 08:00:00');
    run("INSERT INTO piutang_kategori (nama,aktif,urutan,created_at) VALUES ('Kategori R51',1,1,'2026-10-01 08:00:00')");
    const kategoriId = Number(one("SELECT id FROM piutang_kategori WHERE nama='Kategori R51'").id);
    run(`INSERT INTO piutang_lainnya (kategori_id,nama,tanggal,nominal,keterangan,status,created_at)
      VALUES (?,'Penerima R51','2026-10-01',300000,'Tagihan lainnya R51','belum','2026-10-01 08:00:00')`, kategoriId);
    const lainnyaId = Number(one('SELECT last_insert_rowid() id').id);
    run("INSERT INTO piutang_lainnya_bayar (piutang_id,tanggal,nominal,metode,created_at) VALUES (?,? ,25000,'tunai',?)", lainnyaId, '2026-11-01', '2026-11-01 08:00:00');

    const page = await req('GET', '/pengingat-piutang');
    ok('halaman dan menu Pengingat Piutang tampil sekali', page.status === 200
      && (page.text.match(/Pengingat Piutang/g) || []).length >= 1
      && page.text.includes('href="/pengingat-piutang"'));
    ok('checkbox semua dan per baris tersedia', /data-check-all-box="ids"/.test(page.text)
      && /data-check-item="ids"/.test(page.text));
    ok('agregasi menggabungkan sisa tiga jenis menjadi Rp 505.000', page.text.includes('Rp 505.000')
      && page.text.includes('Pinjaman umum R51') && page.text.includes('Sertifikasi R51')
      && page.text.includes('Kategori R51'));
    ok('kontak WhatsApp ditampilkan', page.text.includes('WA 081234567890'));

    const sent = await req('POST', '/pengingat-piutang/kirim', { mode: 'massal', ids: [String(pegawaiId)] });
    const control = new Database(SDB, { readonly: true });
    const job = control.prepare("SELECT * FROM saas_jobs WHERE jenis='wa.piutang' ORDER BY id DESC LIMIT 1").get();
    const jobData = job ? JSON.parse(job.payload || '{}') : {};
    ok('aksi massal mengantrekan pengiriman per pegawai', sent.status === 303 && !!job && jobData.pegawaiId === pegawaiId);
    ok('payload antrean tidak menyimpan nominal atau rincian utang', !!job
      && !/505000|100000|200000|300000/.test(job.payload || ''));

    const token = access.createToken(dbm, pegawaiId);
    const validLink = new URL(access.portalLink(dbm, pegawaiId, { baseUrl: base }));
    const direct = await req('GET', validLink.pathname + validLink.search);
    ok('tautan token langsung membuka rincian tanpa form pencarian', direct.status === 200
      && direct.text.includes('Rekapitulasi Saldo Piutang') && direct.text.includes('Penerima R51')
      && !direct.text.includes('name="lahir"') && !direct.text.includes('Kolom Catatan untuk Bendahara'));
    ok('halaman bertoken noindex dan no-referrer', /name="robots" content="noindex,nofollow"/.test(direct.text)
      && /name="referrer" content="no-referrer"/.test(direct.text));

    const tampered = token.slice(0, -1) + (token.endsWith('0') ? '1' : '0');
    const invalid = await req('GET', `${validLink.pathname}?akses=${encodeURIComponent(tampered)}`);
    ok('token salah menampilkan error tanpa membuka data', invalid.status === 200
      && /Tautan pengingat tidak valid atau sudah kedaluwarsa/.test(invalid.text)
      && !invalid.text.includes('Pinjaman umum R51'));
    const expiredToken = access.createToken(dbm, pegawaiId, { nowMs: Date.now() - 31 * 86400000 });
    const expired = await req('GET', `${validLink.pathname}?akses=${encodeURIComponent(expiredToken)}`);
    ok('token kedaluwarsa ditolak', expired.status === 200
      && /Tautan pengingat tidak valid atau sudah kedaluwarsa/.test(expired.text)
      && !expired.text.includes('Pinjaman umum R51'));

    control.close();
    db.close();
  } catch (error) {
    fail++;
    console.error('  ✗ test error:', error.stack || error);
    if (log) console.error(log.slice(-3000));
  } finally {
    srv.kill();
  }
  console.log(`\nHasil ronde 51: ${pass} lulus, ${fail} gagal`);
  process.exitCode = fail ? 1 : 0;
})();
