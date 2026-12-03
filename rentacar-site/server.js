/*
 * Vellora Rent A Car - sunucu (ek bağımlılık gerektirmez, Node 22.5+)
 *  - Statik site dosyalarını sunar
 *  - REST API (SQLite): filo, müsaitlik, fiyat teklifi, rezervasyon, iptal, destek mesajı
 *  - /api/chat: Gemini API'sine güvenli proxy (API anahtarı sadece .env'de kalır)
 *  - /admin.html + /api/admin/*: yalnızca bu bilgisayardan (localhost) erişilebilir
 *
 * Çalıştırma:  node server.js   ->  http://localhost:3000
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;

/* ---- .env okuyucu (hem rentacar-site/.env hem üst klasördeki .env okunur) ---- */
(function loadEnv() {
  [path.join(ROOT, '.env'), path.join(ROOT, '..', '.env')].forEach((file) => {
    if (!fs.existsSync(file)) return;
    fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((line) => {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    });
  });
})();

const store = require('./store');
const { ApiError } = store;

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const API_KEY = process.env.GEMINI_API_KEY || '';
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'vellora2025';
const SESSION_TTL = 8 * 3600 * 1000;
const sessions = new Map(); // token -> { user, exp }

const safeStr = (v) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const sha256 = (s) => crypto.createHash('sha256').update(safeStr(s)).digest();
const safeEq = (a, b) => crypto.timingSafeEqual(sha256(a), sha256(b));

function parseCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

function currentAdmin(req) {
  const tok = parseCookie(req, 'vellora_admin');
  if (!tok) return null;
  const s = sessions.get(tok);
  if (!s || s.exp < Date.now()) { sessions.delete(tok); return null; }
  return { token: tok, user: s.user };
}

function systemPrompt(lang) {
  const k = store.chatKnowledge();
  const langRule = lang === 'en'
    ? 'Respond strictly in fluent, polite English (max 4-5 sentences).'
    : lang === 'de'
      ? 'Antworte ausschließlich auf flüssigem, freundlichem Deutsch (maximal 4-5 Sätze).'
      : 'Kısa, samimi ve net Türkçe cevap ver (en fazla 4-5 cümle).';
  return `Sen "Vella", Vellora Rent A Car'ın çok dilli yapay zeka asistanısın.
${langRule} Emoji kullanımı az olsun.
Sadece araç kiralama, Vellora hizmetleri, fiyatlar, ödeme, sürüş rotaları, blog rehberleri ve rezervasyonla ilgili sorulara cevap ver. Alakasız konularda nazikçe konuya yönlendir.
Bilmediğin bir bilgiyi uydurma; destek hattı: 0850 000 00 00. Belirli tarihte müsaitlik sorulursa, sayfadaki rezervasyon formunda tarih seçildiğinde müsaitliğin anında görüneceğini söyle.

FİLO (günlük fiyatlar):
${k.cats}

EKSTRALAR & AKSESUARLAR: ${k.ex}. Ayrıca bisiklet taşıyıcı (180 ₺/gün), 420 Lt tavan port bagaj (220 ₺/gün), kayak taşıyıcı & kar zinciri (190 ₺/gün), araç içi 5G Wi-Fi & şarj (95 ₺/gün), 12V mini soğutucu (85 ₺/gün), pati dostu evcil hayvan koruma kiti (110 ₺ tek sefer) ve ön yüklü HGS otoyol paketi (140 ₺ tek sefer) mevcuttur.
ÖDEME YÖNTEMLERİ: 1) Online 256-bit SSL & 3D Secure kredi/banka kartı (kart numarası ve CVV saklanmaz), 2) Teslimatta Ödeme (POS) — şubede veya adrese teslimatta sürücü adına kredi kartıyla POS tahsilatı.
KAMPANYALAR: Cumartesi/Pazar başlayan kiralamalarda sepette otomatik %15 indirim. Yeni müşteriye ilk rezervasyonda ek sürücü 0 ₺ (telefon numarasına göre otomatik uygulanır).
TESLİM NOKTALARI: ${k.locs}. Adrese teslimat seçilirse araç sabah 10:00'da ev/otel/kampüs adresine getirilir.
ELEKTRİKLİ & HİBRİT: Togg T10X V2 (~523 km menzil) ve Audi e-tron GT (~488 km menzil) bagajda ücretsiz hızlı şarj kablo kitiyle verilir; DC hızlı şarjda ~25 dk'da %80 doluluk sağlar. Hibrit modeller dışarıdan şarj gerektirmeden yakıt tasarrufu sunar.
KOŞULLAR: Minimum yaş 21, en az 2 yıllık ehliyet, kimlik ve kredi kartı gerekli. En fazla 60 gün kiralanabilir. Alış saati 10:00; alıştan ${store.FREE_CANCEL_HOURS} saat öncesine kadar ücretsiz iptal ("Rezervasyonum" simgesinden VL-XXXXXX kodu ve telefonla). Standart kasko ve 7/24 yol yardımı fiyata dahildir; cam/far/lastik için Muafiyetsiz Tam Kasko eklenebilir. Sayfada ayrıca Harput/Hazar Gölü rotaları ve sürüş ipuçları içeren Blog & Yol Rehberi bölümü yer alır.

Kullanıcıya bir araç öneriyorsan cevabın EN SONUNA tam olarak şu etiketi ekle: [[SEC:Araç Adı]]
(Araç Adı yukarıdaki FİLO listesindeki Türkçe sınıf veya model adlarından biri olmalı, örn. [[SEC:Premium SUV]]).
Bu bir okul projesi prototipidir; fiyatlar örnektir.`;
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};
const PUBLIC_TOP = new Set(['index.html', 'admin.html', 'css', 'js', 'images']);

/* ---- Basit hız sınırı: IP + kova başına dakikada N istek (otomatik bellek temizliği ile) ---- */
const hits = new Map();
function limited(ip, bucket, max) {
  const key = bucket + '|' + ip;
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < 60000);
  arr.push(now);
  hits.set(key, arr);
  return arr.length > max;
}

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [k, arr] of hits.entries()) {
    const fresh = arr.filter((t) => now - t < 60000);
    if (fresh.length) hits.set(k, fresh);
    else hits.delete(k);
  }
  for (const [tok, s] of sessions.entries()) {
    if (!s || s.exp < now) sessions.delete(tok);
  }
}, 5 * 60 * 1000);
if (cleanupTimer.unref) cleanupTimer.unref();

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};

function isHttps(req) {
  return Boolean((req.socket && req.socket.encrypted) || req.headers['x-forwarded-proto'] === 'https');
}

function sendJson(res, code, obj, extraHeaders) {
  res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, SECURITY_HEADERS, extraHeaders || {}));
  res.end(JSON.stringify(obj));
}

function readJson(req, limit = 20000) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > limit) { reject(new ApiError(413, 'İstek çok büyük.')); req.destroy(); }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        const parsed = JSON.parse(data);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return reject(new ApiError(400, 'Geçersiz JSON istek gövdesi.'));
        }
        resolve(parsed);
      } catch (e) {
        reject(new ApiError(400, 'Geçersiz istek.'));
      }
    });
    req.on('error', reject);
  });
}

const isLocal = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);

/* ---------------- Sohbet (Gemini) ---------------- */
async function handleChat(req, res) {
  if (!API_KEY) return sendJson(res, 503, { error: 'no_key' });
  const payload = await readJson(req);

  const history = Array.isArray(payload.messages) ? payload.messages.slice(-10) : [];
  const contents = history
    .filter((m) => m && typeof m.text === 'string' && (m.role === 'user' || m.role === 'bot'))
    .map((m) => ({ role: m.role === 'bot' ? 'model' : 'user', parts: [{ text: m.text.slice(0, 600) }] }));
  if (!contents.length || contents[contents.length - 1].role !== 'user') throw new ApiError(400, 'Mesaj boş.');
  while (contents.length && contents[0].role !== 'user') contents.shift();

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt(payload.lang) }] },
        contents,
        generationConfig: { temperature: 0.6, maxOutputTokens: 1024 }
      })
    });
    if (!r.ok) {
      console.error('Gemini hata:', r.status, (await r.text()).slice(0, 300));
      return sendJson(res, 502, { error: 'ai_unavailable' });
    }
    const data = await r.json();
    const reply = (data.candidates && data.candidates[0] && data.candidates[0].content &&
      data.candidates[0].content.parts || []).map((p) => p.text || '').join('').trim();
    if (!reply) return sendJson(res, 502, { error: 'empty' });
    sendJson(res, 200, { reply });
  } catch (e) {
    console.error('Gemini isteği başarısız:', e.message);
    sendJson(res, 502, { error: 'ai_unavailable' });
  }
}

/* ---------------- API yönlendirme ---------------- */
async function handleApi(req, res, url) {
  const p = url.pathname;
  const ip = req.socket.remoteAddress || 'x';
  const m = req.method;

  if (m === 'GET' && p === '/api/status') return sendJson(res, 200, { ai: !!API_KEY });
  if (m === 'GET' && p === '/api/bootstrap') return sendJson(res, 200, store.bootstrap());
  if (m === 'GET' && p === '/api/availability') {
    return sendJson(res, 200, store.availability({
      location: url.searchParams.get('location'), pickup: url.searchParams.get('pickup'), dropoff: url.searchParams.get('dropoff')
    }));
  }

  /* Yönetim: yalnızca localhost + yönetici girişi */
  if (p.startsWith('/api/admin/')) {
    if (!isLocal(req)) throw new ApiError(403, 'Yönetim paneline sadece bu bilgisayardan erişilebilir.');
    if (m === 'GET' && p === '/api/admin/me') {
      const a = currentAdmin(req);
      const siteUrl = process.env.SITE_URL || '';
      if (!a) return sendJson(res, 401, { authenticated: false, siteUrl, error: 'Yönetici girişi gerekli.' });
      return sendJson(res, 200, { authenticated: true, user: a.user, siteUrl });
    }
    if (m === 'POST' && p === '/api/admin/login') {
      if (limited(ip, 'admin_login', 10)) throw new ApiError(429, 'Çok fazla giriş denemesi, lütfen 1 dakika bekleyin.');
      const body = await readJson(req);
      if (!safeEq(body.username, ADMIN_USER) || !safeEq(body.password, ADMIN_PASS)) {
        throw new ApiError(401, 'Kullanıcı adı veya şifre hatalı.');
      }
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, { user: ADMIN_USER, exp: Date.now() + SESSION_TTL });
      const secFlag = isHttps(req) ? '; Secure' : '';
      return sendJson(res, 200, { ok: true, user: ADMIN_USER }, {
        'Set-Cookie': `vellora_admin=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL / 1000)}${secFlag}`
      });
    }
    if (m === 'POST' && p === '/api/admin/logout') {
      const a = currentAdmin(req);
      if (a) sessions.delete(a.token);
      const secFlag = isHttps(req) ? '; Secure' : '';
      return sendJson(res, 200, { ok: true }, {
        'Set-Cookie': `vellora_admin=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secFlag}`
      });
    }

    if (!currentAdmin(req)) throw new ApiError(401, 'Bu işlem için yönetici girişi yapmalısınız.');
    if (m === 'GET' && p === '/api/admin/overview') return sendJson(res, 200, store.adminOverview());
    let mm;
    if (m === 'POST' && p === '/api/admin/vehicles') {
      return sendJson(res, 201, store.addVehicle(await readJson(req, 8 * 1024 * 1024)));
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/admin\/vehicles\/(\d+)\/status$/))) {
      return sendJson(res, 200, store.setVehicleStatus(mm[1], (await readJson(req)).status));
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/admin\/vehicles\/(\d+)\/delete$/))) {
      return sendJson(res, 200, store.deleteVehicle(mm[1]));
    }
    if (m === 'POST' && p === '/api/admin/locations') {
      return sendJson(res, 201, store.addLocation(await readJson(req)));
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/admin\/locations\/(\d+)\/delete$/))) {
      return sendJson(res, 200, store.deleteLocation(mm[1]));
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/admin\/categories\/(\d+)\/price$/))) {
      return sendJson(res, 200, store.updateCategoryPrice(mm[1], (await readJson(req)).daily_price));
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/admin\/messages\/(\d+)\/delete$/))) {
      return sendJson(res, 200, store.deleteMessage(mm[1]));
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/admin\/reservations\/([A-Za-z0-9-]+)\/pay$/))) {
      return sendJson(res, 200, store.markReservationPaid(mm[1]));
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/admin\/reservations\/([A-Za-z0-9-]+)\/complete$/))) {
      return sendJson(res, 200, store.completeReservation(mm[1]));
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/admin\/reservations\/([A-Za-z0-9-]+)\/cancel$/))) {
      return sendJson(res, 200, store.cancel({ code: mm[1] }, true));
    }
    throw new ApiError(404, 'Bulunamadı.');
  }

  if (m === 'POST') {
    const isReadPost = p === '/api/quote' || p === '/api/reservations/mine' || p === '/api/reservations/lookup';
    const bucket = p === '/api/chat' ? 'chat' : (isReadPost ? 'read_post' : 'write');
    const maxReq = p === '/api/chat' ? 20 : (isReadPost ? 180 : 60);
    if (limited(ip, bucket, maxReq)) {
      throw new ApiError(429, 'Çok fazla istek, lütfen biraz bekleyin.');
    }
    if (p === '/api/chat') return handleChat(req, res);
    const body = await readJson(req);
    if (p === '/api/quote') return sendJson(res, 200, store.quote(body));
    if (p === '/api/reservations') return sendJson(res, 201, store.createReservation(body));
    if (p === '/api/reservations/lookup') return sendJson(res, 200, store.lookup(body));
    if (p === '/api/reservations/mine') return sendJson(res, 200, store.mine(body.items));
    if (p === '/api/messages') return sendJson(res, 201, store.addMessage(body));
    if (p === '/api/chat-log') return sendJson(res, 201, store.addChatLog(body));
    const mm = p.match(/^\/api\/reservations\/([A-Za-z0-9-]+)\/cancel$/);
    if (mm) return sendJson(res, 200, store.cancel({ code: mm[1], phone: body.phone }, false));
  }
  throw new ApiError(404, 'Bulunamadı.');
}

function serveStatic(req, res, url, adminOnly) {
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); return res.end(); }
  if (adminOnly) {
    if (rel === '/' || rel === '/admin' || rel === '/admin/') rel = '/admin.html';
    if (rel === '/index.html') { res.writeHead(404); return res.end('Bulunamadı'); }
  } else {
    if (rel === '/') rel = '/index.html';
    if (rel === '/admin' || rel === '/admin/') rel = '/admin.html';
  }
  const file = path.normalize(path.join(ROOT, rel));
  const top = path.relative(ROOT, file).split(path.sep)[0];
  if (!file.startsWith(ROOT + path.sep) || !PUBLIC_TOP.has(top)) {
    res.writeHead(404); return res.end('Bulunamadı');
  }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Bulunamadı'); }
    res.writeHead(200, Object.assign({ 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }, SECURITY_HEADERS));
    res.end(buf);
  });
}

function startServer(opts) {
  opts = opts || {};
  const adminOnly = Boolean(opts.adminOnly);
  const port = opts.port !== undefined && opts.port !== null ? Number(opts.port) : PORT;
  const host = opts.host || HOST;

  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      if (adminOnly && !url.pathname.startsWith('/api/admin/')) {
        return sendJson(res, 404, { error: 'Bulunamadı.' });
      }
      handleApi(req, res, url).catch((e) => {
        if (e instanceof ApiError) return sendJson(res, e.status, { error: e.message });
        console.error(e);
        sendJson(res, 500, { error: 'Beklenmeyen bir hata oluştu.' });
      });
      return;
    }
    if (req.method === 'GET') return serveStatic(req, res, url, adminOnly);
    res.writeHead(405); res.end();
  }).listen(port, host, () => {
    if (adminOnly) {
      console.log(`Vellora Admin Paneli (ayrı port): http://localhost:${port}`);
    } else {
      console.log(`Vellora Müşteri Sitesi: http://localhost:${port}`);
      console.log(`Vellora Admin Paneli  : http://localhost:${port}/admin`);
      console.log(API_KEY ? `Yapay zeka: Gemini (${MODEL})` : 'Yapay zeka anahtarı yok (.env) - yerleşik yedek asistan kullanılacak.');
    }
  });
}

if (require.main === module) startServer();

module.exports = { startServer };
