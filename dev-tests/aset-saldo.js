'use strict';
process.env.TZ = process.env.TZ || 'Asia/Jakarta';

const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');
const Database = require('better-sqlite3');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'aset-saldo-'));
const DB = path.join(TMP, 'school.db');
const SDB = path.join(TMP, 'saas.db');
const PORT = Number(process.env.ASET_SALDO_PORT || 3826);
process.env.DB_PATH = DB;
process.env.SAAS_DB_PATH = SDB;
const dbm = require('../db');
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
    payload = new URLSearchParams(body).toString();
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
  }
  const response = await fetch(base + url, { method, headers, body: payload, redirect: 'manual' });
  const setCookie = response.headers.get('set-cookie');
  if (setCookie) cookie = setCookie.split(';')[0];
  return { status: response.status, text: await response.text(), loc: response.headers.get('location') || '' };
}

(async () => {
  let db;
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(base + '/login')).status === 200) { ready = true; break; } } catch (e) { }
      await sleep(150);
    }
    if (!ready) throw new Error('test server did not start:\n' + log.slice(-3000));

    const login = await req('POST', '/login', { email: 'admin@sekolah.sch.id', password: 'admin123' });
    ok('login admin', login.status === 303, String(login.status));
    db = new Database(DB);
    const one = (sql, ...args) => db.prepare(sql).get(...args);
    const run = (sql, ...args) => db.prepare(sql).run(...args);
    const ta = one('SELECT * FROM tahun_ajaran WHERE aktif=1 ORDER BY id LIMIT 1');
    if (!ta) throw new Error('active school year not found');
    let otherTa = one('SELECT * FROM tahun_ajaran WHERE id<>? ORDER BY id LIMIT 1', ta.id);
    if (!otherTa) {
      run("INSERT INTO tahun_ajaran (nama,tanggal_mulai,tanggal_selesai,aktif) VALUES ('Uji Penyesuaian Kas Lain','2024-07-01','2025-06-30',0)");
      otherTa = one("SELECT * FROM tahun_ajaran WHERE nama='Uji Penyesuaian Kas Lain'");
    }

    run("INSERT INTO aset (nama,jenis,saldo,keterangan,tahun_ajaran_id) VALUES ('Duplikat Bank A','bank',125000,'uji',?)", ta.id);
    run("INSERT INTO aset (nama,jenis,saldo,keterangan,tahun_ajaran_id) VALUES ('Duplikat Bank B','bank',75000,'uji',?)", ta.id);
    run("INSERT INTO aset (nama,jenis,saldo,keterangan,tahun_ajaran_id) VALUES ('Duplikat Tunai','tunai',45000,'uji',?)", ta.id);
    run(`INSERT INTO mutasi_kas (tanggal,dari,ke,nominal,keterangan,tahun_ajaran_id)
      VALUES ('2026-10-10','bank','tunai',32000,'uji penyesuaian',?)`, ta.id);
    const otherBefore = dbm.asetKas(otherTa.id);

    const bankTarget = 7654321, tunaiTarget = 2345678;
    const saved = await req('POST', '/aset/saldo', { bank_riil: String(bankTarget), tunai_riil: String(tunaiTarget) });
    const after = dbm.asetKas(ta.id);
    ok('simpan menghasilkan saldo bank dan tunai sesuai angka yang dimasukkan',
      saved.status === 303 && after.bank === bankTarget && after.tunai === tunaiTarget,
      `bank=${after.bank}, tunai=${after.tunai}`);
    const otherAfter = dbm.asetKas(otherTa.id);
    ok('penyesuaian satu tahun ajaran tidak mengubah saldo tahun ajaran lain',
      otherAfter.bank === otherBefore.bank && otherAfter.tunai === otherBefore.tunai,
      `sebelum=${otherBefore.bank}/${otherBefore.tunai}, sesudah=${otherAfter.bank}/${otherAfter.tunai}`);

    await req('POST', '/aset/saldo', { bank_riil: String(bankTarget), tunai_riil: String(tunaiTarget) });
    const repeated = dbm.asetKas(ta.id);
    ok('menyimpan ulang angka yang sama tidak menggeser saldo',
      repeated.bank === bankTarget && repeated.tunai === tunaiTarget,
      `bank=${repeated.bank}, tunai=${repeated.tunai}`);

    const page = await req('GET', '/aset');
    ok('halaman aset menampilkan kembali nilai penyesuaian yang disimpan',
      page.status === 200 && page.text.includes('7.654.321') && page.text.includes('2.345.678'));
    db.close();
  } catch (error) {
    fail++;
    console.error('  ✗ test error:', error.stack || error);
    if (log) console.error(log.slice(-3000));
  } finally {
    if (db && db.open) db.close();
    srv.kill();
  }
  console.log(`\nHasil uji penyesuaian kas: ${pass} lulus, ${fail} gagal`);
  process.exitCode = fail ? 1 : 0;
})();
