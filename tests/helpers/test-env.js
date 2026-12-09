'use strict';
/**
 * İzole QA Test Ortamı Yardımcıları
 * - Canlı rentacar-site/data/vellora.db ve .env dosyalarına KESİNLİKLE dokunmaz.
 * - Her test süreci için os.tmpdir() altında benzersiz, tek kullanımlık SQLite DB oluşturur.
 */
const os = require('os');
const fs = require('fs');
const path = require('path');
const http = require('http');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vellora-qa-suite-'));
const dbFile = path.join(tmpDir, 'isolated-qa.db');

// .env dosyasındaki gerçek değerlerin yüklenmesini engellemek için ortam değişkenlerini önceden sabitle
process.env.DB_FILE = dbFile;
process.env.ADMIN_USER = 'qa_admin';
process.env.ADMIN_PASS = 'QaSecret#2026!';
process.env.GEMINI_API_KEY = '';
process.env.SITE_URL = 'http://localhost:3000';

process.on('exit', () => {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {}
});

const db = require('../../rentacar-site/db');
const store = require('../../rentacar-site/store');
const { startServer } = require('../../rentacar-site/server');

function iso(d) {
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

function addDays(d, n) {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + n);
  return x;
}

/** Cumartesi ve Pazar olmayan ileri bir hafta içi tarihi döndürür (Pazartesi tercihli) */
function futureMonday(minOffsetDays = 14) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + minOffsetDays);
  while (d.getDay() !== 1) {
    d.setDate(d.getDate() + 1);
  }
  return d;
}

/** Gelecekteki ilk Cumartesi gününü döndürür */
function futureSaturday(minOffsetDays = 10) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + minOffsetDays);
  while (d.getDay() !== 6) {
    d.setDate(d.getDate() + 1);
  }
  return d;
}

/** Geçerli 11 haneli TC Kimlik numarası üretir */
function generateValidTc(seed9 = '100000001') {
  const d = String(seed9).split('').map(Number);
  const oddSum = d[0] + d[2] + d[4] + d[6] + d[8];
  const evenSum = d[1] + d[3] + d[5] + d[7];
  const d10 = ((oddSum * 7 - evenSum) % 10 + 10) % 10;
  const d11 = (oddSum + evenSum + d10) % 10;
  return seed9 + String(d10) + String(d11);
}

/** Rastgele geçerli cep telefonu üretir */
let phoneSeq = 1000000;
function nextPhone() {
  phoneSeq += 1;
  return '0532' + String(phoneSeq).slice(-7);
}

/** Ephemeral port üzerinde izole HTTP test sunucusu başlatır */
async function createTestHttpClient() {
  const srv = startServer({ port: 0, host: '127.0.0.1' });
  await new Promise((resolve) => {
    if (srv.listening) return resolve();
    srv.once('listening', resolve);
  });
  const port = srv.address().port;

  function request(method, urlPath, body, headers = {}) {
    return new Promise((resolve, reject) => {
      const payload =
        body === undefined
          ? null
          : typeof body === 'string'
            ? body
            : JSON.stringify(body);

      const reqHeaders = Object.assign({}, headers);
      if (payload !== null && !reqHeaders['Content-Type']) {
        reqHeaders['Content-Type'] = 'application/json';
      }
      if (payload !== null) {
        reqHeaders['Content-Length'] = Buffer.byteLength(payload);
      }

      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path: urlPath,
          method,
          headers: reqHeaders
        },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8');
            let json = null;
            try {
              json = JSON.parse(raw);
            } catch {}
            resolve({
              status: res.statusCode,
              headers: res.headers,
              raw,
              json
            });
          });
        }
      );
      req.on('error', reject);
      if (payload !== null) req.write(payload);
      req.end();
    });
  }

  return {
    port,
    request,
    get: (p, h) => request('GET', p, undefined, h),
    post: (p, b, h) => request('POST', p, b, h),
    close: () => new Promise((resolve) => srv.close(() => resolve()))
  };
}

module.exports = {
  db,
  store,
  dbFile,
  iso,
  addDays,
  futureMonday,
  futureSaturday,
  generateValidTc,
  nextPhone,
  createTestHttpClient,
  ADMIN_USER: process.env.ADMIN_USER,
  ADMIN_PASS: process.env.ADMIN_PASS
};

