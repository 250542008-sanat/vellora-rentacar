/*
 * Vellora - iş mantığı katmanı: fiyat hesabı, müsaitlik, rezervasyon, iptal, mesajlar, yönetim.
 * Fiyat ve müsaitlik kararları her zaman burada (sunucuda) verilir; istemciye güvenilmez.
 */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const db = require('./db');

class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/* ---------------- Yardımcılar ---------------- */
const DAY_MS = 86400000;
const WEEKEND_DISCOUNT = 0.15;
const LONG_TERM_DISCOUNT = 0.10;
const VAT_RATE = 0.20;
const LATE_PENALTY_MULTIPLIER = 1.5;
const MAX_DAYS = 60;
const PICKUP_HOUR = 10;          // alış saati
const FREE_CANCEL_HOURS = 24;    // alıştan en geç 24 saat önce ücretsiz iptal

const asStr = (v) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

function isDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
const dayNum = (s) => Date.parse(s + 'T00:00:00Z') / DAY_MS;

function todayStr() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

function normPhone(p) {
  if (p !== undefined && p !== null && typeof p !== 'string' && typeof p !== 'number') return null;
  let d = asStr(p).replace(/\D/g, '');
  if (d.startsWith('90') && d.length === 12) d = d.slice(2);
  if (d.length === 10) d = '0' + d;
  return /^05\d{9}$/.test(d) ? d : null;
}

function isValidFullName(name) {
  if (!name || name.length < 5 || name.length > 80) return false;
  if (/[^ \p{L}0-9\-'.]/u.test(name)) return false;
  const parts = name.split(' ').filter(Boolean);
  if (parts.length < 2) return false;
  const alphaWords = parts.filter((w) => /^[\p{L}]{2,}(?:[-'.][\p{L}]+)*$/u.test(w));
  return alphaWords.length >= 2;
}

function isValidEmail(email) {
  return email.length <= 254 && /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(email);
}

function isValidTcKimlik(raw) {
  const s = asStr(raw).trim();
  if (!/^[1-9]\d{10}$/.test(s)) return false;
  const d = s.split('').map(Number);
  const odd = d[0] + d[2] + d[4] + d[6] + d[8];
  const even = d[1] + d[3] + d[5] + d[7];
  const d10 = ((odd * 7 - even) % 10 + 10) % 10;
  const d11 = (odd + even + d[9]) % 10;
  return d[9] === d10 && d[10] === d11;
}

function checkDates(pickup, dropoff) {
  if (!isDate(pickup) || !isDate(dropoff)) throw new ApiError(400, 'Geçerli alış ve teslim tarihi seçin.');
  if (pickup < todayStr()) throw new ApiError(400, 'Alış tarihi geçmişte olamaz.');
  const days = dayNum(dropoff) - dayNum(pickup);
  if (days < 1) throw new ApiError(400, 'Teslim tarihi alış tarihinden sonra olmalı.');
  if (days > MAX_DAYS) throw new ApiError(400, 'En fazla ' + MAX_DAYS + ' gün kiralanabilir.');
  return days;
}

/* ---------------- Listeleme ---------------- */
// Görsel dosyası henüz yoksa kategorinin varsayılan görseline düşer (kırık resim görünmez)
const imgCache = new Map();
function imgPath(p, fallback) {
  if (!imgCache.has(p)) imgCache.set(p, fs.existsSync(path.join(__dirname, p)));
  return imgCache.get(p) ? p : fallback;
}

function getCategories() {
  return db.prepare(`
    SELECT c.*, (SELECT COUNT(*) FROM vehicles v JOIN models m ON m.id = v.model_id
                 WHERE m.category_id = c.id AND v.status = 'active') AS fleet
    FROM categories c ORDER BY c.daily_price`).all()
    .map((c) => Object.assign(c, { image: imgPath(c.image, 'images/hero-sedan.png') }));
}

function getModels() {
  const cats = {};
  getCategories().forEach((c) => { cats[c.id] = c; });
  return db.prepare(`
    SELECT m.*, c.slug AS category, (SELECT COUNT(*) FROM vehicles v WHERE v.model_id = m.id AND v.status = 'active') AS fleet
    FROM models m JOIN categories c ON c.id = m.category_id ORDER BY c.daily_price, m.id`).all()
    .map((m) => Object.assign(m, { image: imgPath(m.image, cats[m.category_id].image) }));
}
const getLocations = () => db.prepare("SELECT * FROM locations ORDER BY CASE WHEN city = 'Elazığ' THEN 0 ELSE 1 END, id").all();
const getExtras = () => db.prepare('SELECT * FROM extras ORDER BY id').all();

function getStats() {
  const one = (sql) => db.prepare(sql).get().n;
  return {
    vehicles: one("SELECT COUNT(*) AS n FROM vehicles WHERE status = 'active'"),
    locations: one('SELECT COUNT(*) AS n FROM locations'),
    categories: one('SELECT COUNT(*) AS n FROM categories'),
    models: one('SELECT COUNT(*) AS n FROM models')
  };
}

function bootstrap() {
  return { categories: getCategories(), models: getModels(), locations: getLocations(), extras: getExtras(), stats: getStats(), policy: { weekendDiscount: WEEKEND_DISCOUNT, freeCancelHours: FREE_CANCEL_HOURS, maxDays: MAX_DAYS } };
}

/* ---------------- Müsaitlik ---------------- */
const FREE_VEHICLE_SQL = `
  SELECT v.* FROM vehicles v JOIN models m ON m.id = v.model_id
  WHERE m.category_id = ? AND (? = 0 OR m.id = ?) AND v.location_id = ? AND v.status = 'active'
    AND NOT EXISTS (
      SELECT 1 FROM reservations r
      WHERE r.vehicle_id = v.id AND r.status = 'active'
        AND r.pickup_date < ? AND r.dropoff_date > ?)
  ORDER BY v.id LIMIT 1`;

// modelId = 0 -> sınıftaki herhangi bir model
function findVehicle(categoryId, modelId, locationId, pickup, dropoff) {
  return db.prepare(FREE_VEHICLE_SQL).get(categoryId, modelId, modelId, locationId, dropoff, pickup);
}

function availability({ location, pickup, dropoff }) {
  checkDates(pickup, dropoff);
  const loc = db.prepare('SELECT id FROM locations WHERE id = ?').get(Number(location));
  if (!loc) throw new ApiError(400, 'Teslim noktası bulunamadı.');
  const free = `AND v.location_id = ? AND v.status = 'active'
      AND NOT EXISTS (SELECT 1 FROM reservations r WHERE r.vehicle_id = v.id AND r.status = 'active'
                      AND r.pickup_date < ? AND r.dropoff_date > ?)`;
  const cats = db.prepare(`
    SELECT c.slug, COUNT(v.id) AS available FROM categories c
    LEFT JOIN models m ON m.category_id = c.id
    LEFT JOIN vehicles v ON v.model_id = m.id ${free}
    GROUP BY c.id ORDER BY c.daily_price`).all(loc.id, dropoff, pickup);
  const models = db.prepare(`
    SELECT m.id, COUNT(v.id) AS available FROM models m
    LEFT JOIN vehicles v ON v.model_id = m.id ${free}
    GROUP BY m.id ORDER BY m.id`).all(loc.id, dropoff, pickup);
  return {
    categories: cats.map((r) => ({ slug: r.slug, available: Number(r.available) })),
    models: models.map((r) => ({ id: r.id, available: Number(r.available) }))
  };
}

/* ---------------- Fiyat teklifi ---------------- */
function parseStrictNumber(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
  if (typeof val === 'string' && /^\s*-?\d+(?:\.\d+)?\s*$/.test(val)) {
    const n = Number(val);
    return Number.isFinite(n) ? n : NaN;
  }
  return NaN;
}

function quote(opts) {
  if (!opts || typeof opts !== 'object' || Array.isArray(opts)) throw new ApiError(400, 'Geçersiz fiyat teklifi isteği.');
  const { category, model, pickup, dropoff, extras, phone, discount_percent, discount_amount, late_days } = opts;
  const days = checkDates(pickup, dropoff);
  const cat = db.prepare('SELECT * FROM categories WHERE slug = ?').get(asStr(category));
  if (!cat) throw new ApiError(400, 'Araç sınıfı bulunamadı.');
  let modelId = 0;
  if (model) {
    const mo = db.prepare('SELECT id FROM models WHERE id = ? AND category_id = ?').get(Number(model), cat.id);
    if (!mo) throw new ApiError(400, 'Seçilen model bu araç sınıfında değil.');
    modelId = mo.id;
  }

  const keys = Array.from(new Set(Array.isArray(extras) ? extras.map(asStr) : []));
  const all = getExtras();
  const chosen = keys.map((k) => {
    const e = all.find((x) => x.key === k);
    if (!e) throw new ApiError(400, 'Geçersiz ek hizmet.');
    return e;
  });

  // İlk aktif/tamamlanmış rezervasyonda ek sürücü ücretsiz (iptal edilmiş rezervasyonlar hakkı yakmaz)
  let firstFree = false;
  const np = normPhone(phone);
  if (np) {
    const c = db.prepare('SELECT id FROM customers WHERE phone = ?').get(np);
    firstFree = !c || !db.prepare("SELECT 1 FROM reservations WHERE customer_id = ? AND status != 'cancelled'").get(c.id);
  }

  let dayExtraUnits = 0, dayExtraTotal = 0, onceTotal = 0;
  const lines = chosen.map((e) => {
    const free = e.key === 'driver' && firstFree;
    const unit = free ? 0 : e.price;
    const price = e.per === 'day' ? unit * days : unit;
    if (e.per === 'day') { dayExtraUnits += unit; dayExtraTotal += price; } else { onceTotal += price; }
    return { key: e.key, name: e.name, price, free };
  });

  const rentalBase = days * cat.daily_price + dayExtraTotal;
  const grossSubtotal = rentalBase + onceTotal;
  const weekend = [0, 6].includes(new Date(pickup + 'T00:00:00Z').getUTCDay());
  const longTerm = !weekend && days >= 7;
  let discount = weekend
    ? Math.round(rentalBase * WEEKEND_DISCOUNT)
    : (longTerm ? Math.round(rentalBase * LONG_TERM_DISCOUNT) : 0);

  if (discount_percent !== undefined && discount_percent !== null && discount_percent !== '') {
    const pct = parseStrictNumber(discount_percent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      throw new ApiError(400, 'İndirim yüzdesi 0 ile 100 arasında olmalıdır.');
    }
    discount = Math.round(rentalBase * (pct / 100));
  }

  if (discount_amount !== undefined && discount_amount !== null && discount_amount !== '') {
    const amt = parseStrictNumber(discount_amount);
    if (!Number.isFinite(amt) || amt < 0 || amt > grossSubtotal - discount) {
      throw new ApiError(400, 'Sabit indirim tutarı negatif olamaz ve toplam kiralama bedelini aşamaz.');
    }
    discount += Math.round(amt);
  }

  let lateDays = 0;
  if (late_days !== undefined && late_days !== null && late_days !== '') {
    const ld = parseStrictNumber(late_days);
    if (!Number.isInteger(ld) || ld < 0 || ld > MAX_DAYS) {
      throw new ApiError(400, 'Geç teslim günü 0 ile ' + MAX_DAYS + ' arasında tam sayı olmalıdır.');
    }
    lateDays = ld;
  }
  const latePenalty = lateDays * Math.round(cat.daily_price * LATE_PENALTY_MULTIPLIER);

  const total = grossSubtotal - discount + latePenalty;
  if (total < 0) throw new ApiError(400, 'Toplam tutar negatif olamaz.');

  const subtotalExclVat = Math.round(total / (1 + VAT_RATE));
  const vatAmount = total - subtotalExclVat;

  return {
    days, category: cat.slug, category_name: cat.name, model_id: modelId,
    daily_rate: cat.daily_price, daily_total: cat.daily_price + dayExtraUnits,
    lines, extras_total: dayExtraTotal + onceTotal,
    weekend, long_term: longTerm, discount,
    late_days: lateDays, late_penalty: latePenalty,
    vat_rate: VAT_RATE, subtotal_excl_vat: subtotalExclVat, vat_amount: vatAmount,
    first_free: firstFree && chosen.some((e) => e.key === 'driver'), total
  };
}

/* ---------------- Rezervasyon ---------------- */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() {
  for (let i = 0; i < 20; i++) {
    let s = 'VL-';
    for (let j = 0; j < 6; j++) s += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    if (!db.prepare('SELECT 1 FROM reservations WHERE code = ?').get(s)) return s;
  }
  throw new ApiError(500, 'Rezervasyon kodu üretilemedi.');
}

function cancelDeadline(pickup) {
  return new Date(new Date(pickup + 'T' + String(PICKUP_HOUR).padStart(2, '0') + ':00:00').getTime() - FREE_CANCEL_HOURS * 3600000);
}

const RES_SELECT = `
  SELECT r.*, COALESCE(NULLIF(r.customer_name, ''), c.full_name) AS full_name, c.phone,
         v.plate, v.year, v.id AS vehicle_no, m.name AS model, m.color, m.image AS model_image,
         l.name AS location, l.city, cat.name AS category, cat.slug, cat.image
  FROM reservations r
  JOIN customers c ON c.id = r.customer_id
  JOIN vehicles v ON v.id = r.vehicle_id
  JOIN models m ON m.id = v.model_id
  JOIN locations l ON l.id = v.location_id
  JOIN categories cat ON cat.id = m.category_id`;

function view(row, admin) {
  const extras = db.prepare(`SELECT e.key, e.name, re.price FROM reservation_extras re JOIN extras e ON e.id = re.extra_id WHERE re.reservation_id = ?`).all(row.id);
  const deadline = cancelDeadline(row.pickup_date);
  const out = {
    code: row.code, status: row.status, category: row.category, slug: row.slug, image: imgPath(row.model_image, imgPath(row.image, 'images/hero-sedan.png')),
    model: row.model, plate: row.plate, color: row.color, year: row.year,
    location: row.location, city: row.city, pickup: row.pickup_date, dropoff: row.dropoff_date,
    days: row.days, daily_rate: row.daily_rate, extras, extras_total: row.extras_total,
    discount: row.discount, total: row.total, delivery_address: row.delivery_address,
    customer: row.full_name,
    payment_method: row.payment_method || 'online_card',
    payment_status: row.payment_status || 'paid',
    card_last4: row.card_last4 || null,
    created_at: row.created_at,
    cancellable: row.status === 'active' && Date.now() <= deadline.getTime(),
    cancel_deadline: deadline.toISOString()
  };
  if (admin) { out.phone = row.phone; }
  return out;
}

function validatePayment(b) {
  if (!b.payment_method) {
    return { method: 'pay_at_pickup', status: 'pay_at_pickup', last4: null };
  }
  if (b.payment_method === 'pay_at_pickup') {
    return { method: 'pay_at_pickup', status: 'pay_at_pickup', last4: null };
  }
  if (b.payment_method !== 'online_card') {
    throw new ApiError(400, 'Geçersiz ödeme yöntemi.');
  }
  const holder = asStr(b.card_holder).trim().replace(/\s+/g, ' ');
  const digits = asStr(b.card_number).replace(/\D/g, '');
  const exp = asStr(b.card_expiry).trim();
  const cvv = asStr(b.card_cvv).replace(/\D/g, '');
  if (!isValidFullName(holder)) {
    throw new ApiError(400, 'Kart üzerindeki ad ve soyadı girin.');
  }
  if (!/^\d{16}$/.test(digits) || /^0+$/.test(digits)) {
    throw new ApiError(400, 'Geçerli 16 haneli kart numarası girin.');
  }
  const em = exp.match(/^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/);
  if (!em) {
    throw new ApiError(400, 'Son kullanma tarihini AA/YY biçiminde girin.');
  }
  const expMonth = Number(em[1]);
  const expYear = 2000 + Number(em[2]);
  const now = new Date();
  if (expYear < now.getFullYear() || (expYear === now.getFullYear() && expMonth < (now.getMonth() + 1))) {
    throw new ApiError(400, 'Kartın son kullanma tarihi geçmiş.');
  }
  if (!/^\d{3,4}$/.test(cvv)) {
    throw new ApiError(400, 'Geçerli CVV güvenlik kodunu girin.');
  }
  return { method: 'online_card', status: 'paid', last4: digits.slice(-4) };
}

function createReservation(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new ApiError(400, 'Geçersiz rezervasyon isteği.');
  if (b.fullname !== undefined && typeof b.fullname !== 'string') throw new ApiError(400, 'Lütfen ad ve soyadınızı girin.');
  const name = asStr(b.fullname).trim().replace(/\s+/g, ' ');
  if (!isValidFullName(name)) throw new ApiError(400, 'Lütfen geçerli ad ve soyadınızı girin.');
  const phone = normPhone(b.phone);
  if (!phone) throw new ApiError(400, 'Geçerli bir cep telefonu girin (05xx xxx xx xx).');
  const email = asStr(b.email).trim();
  if (email && !isValidEmail(email)) throw new ApiError(400, 'E-posta adresi geçersiz.');

  if (b.tc_no !== undefined && b.tc_no !== null && asStr(b.tc_no).trim() !== '') {
    if (!isValidTcKimlik(b.tc_no)) throw new ApiError(400, 'Geçerli 11 haneli TC Kimlik numarası girin.');
  }
  if (b.license_no !== undefined && b.license_no !== null && asStr(b.license_no).trim() !== '') {
    if (!/^[A-Za-z0-9-]{5,20}$/.test(asStr(b.license_no).trim())) {
      throw new ApiError(400, 'Geçerli bir sürücü belgesi (ehliyet) numarası girin.');
    }
  }
  if (b.driver_age !== undefined && b.driver_age !== null && b.driver_age !== '') {
    const age = parseStrictNumber(b.driver_age);
    if (!Number.isInteger(age) || age < 21 || age > 90) {
      throw new ApiError(400, 'Sürücü yaşı en az 21 olmalıdır.');
    }
  }
  if (b.license_years !== undefined && b.license_years !== null && b.license_years !== '') {
    const yrs = parseStrictNumber(b.license_years);
    if (!Number.isFinite(yrs) || yrs < 2 || yrs > 70) {
      throw new ApiError(400, 'En az 2 yıllık geçerli ehliyet süresi gereklidir.');
    }
  }

  const loc = db.prepare('SELECT * FROM locations WHERE id = ?').get(Number(b.location));
  if (!loc) throw new ApiError(400, 'Teslim noktası seçin.');
  const pay = validatePayment(b);

  const q = quote({
    category: b.category, model: b.model, pickup: b.pickup, dropoff: b.dropoff, extras: b.extras, phone,
    discount_percent: b.discount_percent, discount_amount: b.discount_amount, late_days: b.late_days
  });
  const keys = q.lines.map((l) => l.key);
  const address = asStr(b.address).trim();
  if (keys.includes('delivery') && address.length < 8) throw new ApiError(400, 'Adrese teslimat için açık adresinizi yazın.');

  db.exec('BEGIN IMMEDIATE');
  try {
    const cat = db.prepare('SELECT id FROM categories WHERE slug = ?').get(q.category);
    const veh = findVehicle(cat.id, q.model_id, loc.id, b.pickup, b.dropoff);
    if (!veh) throw new ApiError(409, q.model_id ? 'Seçtiğiniz modelden bu tarihlerde bu noktada müsait araç kalmadı. Başka bir model, tarih veya sınıf deneyin.' : 'Seçtiğiniz tarihlerde bu noktada bu sınıfta müsait araç kalmadı. Başka bir tarih veya sınıf deneyin.');

    let cust = db.prepare('SELECT id FROM customers WHERE phone = ?').get(phone);
    if (cust) {
      if (email) {
        db.prepare("UPDATE customers SET email = COALESCE(NULLIF(?, ''), email) WHERE id = ?").run(email, cust.id);
      }
    } else {
      cust = { id: Number(db.prepare('INSERT INTO customers (full_name, phone, email) VALUES (?, ?, ?)').run(name, phone, email || null).lastInsertRowid) };
    }

    const code = newCode();
    const rid = Number(db.prepare(`INSERT INTO reservations
      (code, customer_id, customer_name, vehicle_id, pickup_date, dropoff_date, days, daily_rate, extras_total, discount, total, delivery_address, payment_method, payment_status, card_last4)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      code, cust.id, name, veh.id, b.pickup, b.dropoff, q.days, q.daily_rate, q.extras_total, q.discount, q.total,
      keys.includes('delivery') ? address : null, pay.method, pay.status, pay.last4
    ).lastInsertRowid);

    const insEx = db.prepare('INSERT INTO reservation_extras (reservation_id, extra_id, price) VALUES (?,?,?)');
    q.lines.forEach((l) => insEx.run(rid, db.prepare('SELECT id FROM extras WHERE key = ?').get(l.key).id, l.price));

    db.exec('COMMIT');
    return { reservation: view(db.prepare(RES_SELECT + ' WHERE r.id = ?').get(rid)), quote: q, phone };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

function findByCode(code, phone) {
  const np = normPhone(phone);
  const cd = asStr(code).trim();
  if (!np || !cd) return null;
  return db.prepare(RES_SELECT + ' WHERE r.code = ? AND c.phone = ?').get(cd.toUpperCase(), np) || null;
}

function lookup(opts) {
  if (!opts || typeof opts !== 'object') throw new ApiError(400, 'Geçersiz sorgu isteği.');
  const row = findByCode(opts.code, opts.phone);
  if (!row) throw new ApiError(404, 'Bu kod ve telefon numarasıyla eşleşen rezervasyon bulunamadı.');
  return view(row);
}

function mine(items) {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 20).map((i) => findByCode(i && i.code, i && i.phone)).filter(Boolean).map((r) => view(r))
    .sort((a, b) => (a.pickup < b.pickup ? 1 : -1));
}

function cancel(opts, force) {
  if (!opts || typeof opts !== 'object') throw new ApiError(400, 'Geçersiz iptal isteği.');
  const { code, phone } = opts;
  const row = force
    ? db.prepare(RES_SELECT + ' WHERE r.code = ?').get(asStr(code).trim().toUpperCase())
    : findByCode(code, phone);
  if (!row) throw new ApiError(404, 'Rezervasyon bulunamadı.');
  if (row.status === 'cancelled') throw new ApiError(409, 'Bu rezervasyon zaten iptal edilmiş.');
  if (row.status === 'completed') throw new ApiError(409, 'Tamamlanmış rezervasyon iptal edilemez.');
  if (!force && Date.now() > cancelDeadline(row.pickup_date).getTime()) {
    throw new ApiError(409, 'Ücretsiz iptal süresi (alıştan ' + FREE_CANCEL_HOURS + ' saat önce) geçti. Lütfen 0850 000 00 00 ile iletişime geçin.');
  }
  db.prepare("UPDATE reservations SET status = 'cancelled', cancelled_at = datetime('now') WHERE id = ?").run(row.id);
  return view(db.prepare(RES_SELECT + ' WHERE r.id = ?').get(row.id), force);
}

function completeReservation(code) {
  const row = db.prepare(RES_SELECT + ' WHERE r.code = ?').get(asStr(code).trim().toUpperCase());
  if (!row) throw new ApiError(404, 'Rezervasyon bulunamadı.');
  if (row.status === 'cancelled') throw new ApiError(409, 'İptal edilmiş rezervasyon tamamlanamaz.');
  if (row.status === 'completed') throw new ApiError(409, 'Bu rezervasyon zaten tamamlanmış.');
  db.prepare("UPDATE reservations SET status = 'completed' WHERE id = ?").run(row.id);
  return view(db.prepare(RES_SELECT + ' WHERE r.id = ?').get(row.id), true);
}

/* ---------------- Destek mesajları ---------------- */
function addMessage(b) {
  if (!b || typeof b !== 'object') throw new ApiError(400, 'Geçersiz mesaj isteği.');
  const name = asStr(b.name).trim();
  const phone = normPhone(b.phone);
  const message = asStr(b.message).trim();
  if (name.length < 2) throw new ApiError(400, 'Adınızı yazın.');
  if (!phone) throw new ApiError(400, 'Geçerli bir cep telefonu girin.');
  if (message.length < 5) throw new ApiError(400, 'Mesajınız en az 5 karakter olmalı.');
  if (message.length > 1000) throw new ApiError(400, 'Mesaj en fazla 1000 karakter olabilir.');
  db.prepare('INSERT INTO messages (name, phone, message) VALUES (?, ?, ?)').run(name, phone, message);
  return { ok: true };
}

function addChatLog(b) {
  const q = String((b && b.question) || '').trim().slice(0, 400);
  const r = String((b && b.reply) || '').replace(/\[\[SEC:[^\]]*\]\]/g, '').trim().slice(0, 700);
  if (q.length < 1 || r.length < 1) throw new ApiError(400, 'Geçersiz sohbet kaydı.');
  const mode = b && b.mode === 'gemini' ? 'Gemini AI' : 'Vella Asistan';
  const combined = ('Soru: ' + q + '  |  Yanıt: ' + r).slice(0, 1000);
  db.prepare('INSERT INTO messages (name, phone, message) VALUES (?, ?, ?)').run('Vella Sohbet (' + mode + ')', 'Web Vitrini', combined);
  return { ok: true };
}

/* ---------------- Yönetim (yalnızca yerel erişim) ---------------- */
function adminOverview() {
  const today = todayStr();
  const reservations = db.prepare(RES_SELECT + ' ORDER BY r.id DESC LIMIT 200').all().map((r) => view(r, true));
  const vehicles = db.prepare(`
    SELECT v.id, v.plate, m.name AS model, m.image AS model_image, c.image AS cat_image, v.year, m.color, v.status, c.name AS category, l.name AS location, l.id AS location_id,
      EXISTS (SELECT 1 FROM reservations r WHERE r.vehicle_id = v.id AND r.status = 'active'
              AND r.pickup_date <= ? AND r.dropoff_date > ?) AS rented_today
    FROM vehicles v JOIN models m ON m.id = v.model_id JOIN categories c ON c.id = m.category_id JOIN locations l ON l.id = v.location_id
    ORDER BY l.id, c.daily_price, m.id`).all(today, today)
    .map((v) => Object.assign(v, { image: imgPath(v.model_image, imgPath(v.cat_image, 'images/hero-sedan.png')) }));
  const customers = db.prepare(`
    SELECT c.id, c.full_name, c.phone, c.email, c.created_at,
      COALESCE(GROUP_CONCAT(DISTINCT NULLIF(TRIM(r.customer_name), '')), c.full_name) AS booking_names,
      COUNT(r.id) AS total_bookings,
      COALESCE(SUM(CASE WHEN r.status = 'active' THEN 1 ELSE 0 END), 0) AS active_bookings,
      COALESCE(SUM(CASE WHEN r.status = 'active' THEN r.total ELSE 0 END), 0) AS total_spent
    FROM customers c
    LEFT JOIN reservations r ON r.customer_id = c.id
    GROUP BY c.id ORDER BY c.id DESC LIMIT 200`).all();
  const messages = db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 100').all();
  const one = (sql, ...a) => db.prepare(sql).get(...a).n;
  const locations = db.prepare(`
    SELECT l.*,
      (SELECT COUNT(*) FROM vehicles v WHERE v.location_id = l.id) AS vehicle_count,
      (SELECT COUNT(*) FROM vehicles v WHERE v.location_id = l.id AND v.status = 'active') AS active_vehicles,
      (SELECT COUNT(*) FROM reservations r JOIN vehicles v ON v.id = r.vehicle_id WHERE v.location_id = l.id AND r.status = 'active') AS active_reservations
    FROM locations l
    ORDER BY CASE WHEN l.city = 'Elazığ' THEN 0 ELSE 1 END, l.id`).all();
  return {
    stats: {
      vehicles: one('SELECT COUNT(*) AS n FROM vehicles'),
      maintenance: one("SELECT COUNT(*) AS n FROM vehicles WHERE status = 'maintenance'"),
      passive: one("SELECT COUNT(*) AS n FROM vehicles WHERE status = 'passive'"),
      rentedToday: vehicles.filter((v) => v.rented_today).length,
      customers: one('SELECT COUNT(*) AS n FROM customers'),
      activeReservations: one("SELECT COUNT(*) AS n FROM reservations WHERE status = 'active'"),
      revenue: one("SELECT COALESCE(SUM(total), 0) AS n FROM reservations WHERE status IN ('active', 'completed')"),
      messages: one('SELECT COUNT(*) AS n FROM messages'),
      locations: locations.length
    },
    categories: getCategories(),
    models: getModels(),
    locations,
    reservations, vehicles, customers, messages
  };
}

function setVehicleStatus(id, status) {
  if (!['active', 'maintenance', 'passive'].includes(status)) throw new ApiError(400, 'Geçersiz durum.');
  const vid = Number(id);
  if (!Number.isInteger(vid) || vid <= 0) throw new ApiError(404, 'Araç bulunamadı.');
  const veh = db.prepare('SELECT id FROM vehicles WHERE id = ?').get(vid);
  if (!veh) throw new ApiError(404, 'Araç bulunamadı.');

  if (status !== 'active') {
    const today = todayStr();
    const rentedNow = db.prepare(
      `SELECT 1 FROM reservations
       WHERE vehicle_id = ? AND status = 'active' AND pickup_date <= ? AND dropoff_date > ?`
    ).get(vid, today, today);
    if (rentedNow) {
      throw new ApiError(409, 'Araç şu anda aktif kirada (müşteride) olduğu için bakıma veya pasife alınamaz.');
    }
  }

  db.prepare('UPDATE vehicles SET status = ? WHERE id = ?').run(status, vid);
  return { ok: true, status };
}

function saveModelImage(dataUrl) {
  if (!dataUrl) return null;
  const m = String(dataUrl).match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/);
  if (!m) throw new ApiError(400, 'Görsel formatı PNG, JPG veya WEBP olmalıdır.');
  const mime = m[1];
  const buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
  if (buf.length < 32 || buf.length > 5 * 1024 * 1024) throw new ApiError(400, 'Görsel boyutu en fazla 5 MB olabilir.');
  // Gerçek dosya başlığı (magic bytes) kontrolü
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp = buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
  const ext = (mime === 'image/png' && isPng) ? 'png'
    : (mime === 'image/jpeg' && isJpg) ? 'jpg'
      : (mime === 'image/webp' && isWebp) ? 'webp' : null;
  if (!ext) throw new ApiError(400, 'Geçersiz görsel dosyası.');

  const dir = path.join(__dirname, 'images', 'models');
  fs.mkdirSync(dir, { recursive: true });
  const fname = 'custom-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex') + '.' + ext;
  const full = path.join(dir, fname);
  fs.writeFileSync(full, buf);
  const rel = 'images/models/' + fname;
  imgCache.set(rel, true);
  return { rel, full };
}

function markReservationPaid(code) {
  const row = db.prepare(RES_SELECT + ' WHERE r.code = ?').get(String(code || '').trim().toUpperCase());
  if (!row) throw new ApiError(404, 'Rezervasyon bulunamadı.');
  if (row.status === 'cancelled') throw new ApiError(409, 'İptal edilmiş rezervasyon için tahsilat yapılamaz.');
  db.prepare("UPDATE reservations SET payment_status = 'paid' WHERE id = ?").run(row.id);
  return view(db.prepare(RES_SELECT + ' WHERE r.id = ?').get(row.id), true);
}

function deleteVehicle(id) {
  const vid = Number(id);
  const veh = db.prepare('SELECT id, plate, model_id FROM vehicles WHERE id = ?').get(vid);
  if (!veh) throw new ApiError(404, 'Araç bulunamadı.');
  const activeRes = db.prepare("SELECT 1 FROM reservations WHERE vehicle_id = ? AND status = 'active'").get(vid);
  if (activeRes) throw new ApiError(409, 'Bu araca ait aktif rezervasyon bulunduğu için silinemez. Önce bakıma alabilirsiniz.');
  const anyRes = db.prepare('SELECT 1 FROM reservations WHERE vehicle_id = ?').get(vid);
  if (anyRes) throw new ApiError(409, 'Geçmiş rezervasyon kaydı bulunan araç silinemez; durumunu "Bakımda" yapabilirsiniz.');
  db.prepare('DELETE FROM vehicles WHERE id = ?').run(vid);
  if (veh.model_id > 15) {
    db.prepare('DELETE FROM models WHERE id = ? AND NOT EXISTS (SELECT 1 FROM vehicles WHERE model_id = models.id)').run(veh.model_id);
  }
  return { ok: true, plate: veh.plate };
}

function normalizeTrPlate(raw) {
  if (raw !== undefined && raw !== null && typeof raw !== 'string') return null;
  const cleaned = asStr(raw).trim().toUpperCase().replace(/\s+/g, ' ');
  const compact = cleaned.replace(/\s+/g, '');
  const m = compact.match(/^([0-9]{2})([A-Z]{1,3})([0-9]{2,4})$/);
  if (!m) return null;
  const prov = Number(m[1]);
  const serial = Number(m[3]);
  if (prov < 1 || prov > 81 || serial <= 0) return null;
  return `${m[1]} ${m[2]} ${m[3]}`;
}

function addVehicle(b) {
  const locId = Number(b.location_id);
  const year = Number(b.year);
  const plate = normalizeTrPlate(b.plate);
  if (!db.prepare('SELECT id FROM locations WHERE id = ?').get(locId)) throw new ApiError(400, 'Geçerli bir teslim noktası seçin.');
  if (!plate) throw new ApiError(400, 'Geçerli bir Türkiye plakası girin (örn. 23 VLR 250).');
  if (!Number.isInteger(year) || year < 2018 || year > 2027) throw new ApiError(400, 'Model yılı 2018-2027 arasında olmalı.');
  if (db.prepare('SELECT id FROM vehicles WHERE REPLACE(UPPER(plate), \' \', \'\') = ?').get(plate.replace(/\s+/g, ''))) {
    throw new ApiError(409, 'Bu plaka zaten kayıtlı.');
  }

  const isNewModel = Boolean(b.new_model);
  let savedImg = null;
  if (b.image_data) savedImg = saveModelImage(b.image_data);

  db.exec('BEGIN IMMEDIATE');
  try {
    let modelId;
    if (isNewModel) {
      const catId = Number(b.category_id);
      const cat = db.prepare('SELECT id, image FROM categories WHERE id = ?').get(catId);
      if (!cat) throw new ApiError(400, 'Geçerli bir araç sınıfı seçin.');
      const mName = String(b.model_name || '').trim().replace(/\s+/g, ' ');
      const mColor = String(b.model_color || '').trim();
      if (mName.length < 3 || mName.length > 60) throw new ApiError(400, 'Model adı 3-60 karakter arasında olmalı.');
      if (mColor.length < 2 || mColor.length > 30) throw new ApiError(400, 'Renk bilgisi girin.');
      const dupModel = db.prepare('SELECT id, name FROM models').all()
        .find((row) => row.name.toLocaleLowerCase('tr') === mName.toLocaleLowerCase('tr'));
      if (dupModel) {
        throw new ApiError(409, 'Bu model adı zaten mevcut. "Mevcut Modele Araç Ekle" seçeneğini kullanın.');
      }
      const imgRel = savedImg ? savedImg.rel : cat.image;
      modelId = Number(db.prepare('INSERT INTO models (category_id, name, color, image) VALUES (?, ?, ?, ?)').run(catId, mName, mColor, imgRel).lastInsertRowid);
    } else {
      modelId = Number(b.model_id);
      if (!db.prepare('SELECT id FROM models WHERE id = ?').get(modelId)) throw new ApiError(400, 'Geçerli bir araç modeli seçin.');
      if (savedImg) {
        db.prepare('UPDATE models SET image = ? WHERE id = ?').run(savedImg.rel, modelId);
      }
    }

    const id = Number(db.prepare("INSERT INTO vehicles (model_id, location_id, plate, year, status) VALUES (?, ?, ?, ?, 'active')").run(modelId, locId, plate, year).lastInsertRowid);
    db.exec('COMMIT');
    return { ok: true, id, model_id: modelId, plate, image: savedImg ? savedImg.rel : null };
  } catch (e) {
    db.exec('ROLLBACK');
    if (savedImg) { try { fs.unlinkSync(savedImg.full); imgCache.delete(savedImg.rel); } catch {} }
    throw e;
  }
}

function updateCategoryPrice(id, dailyPrice) {
  const parsed = parseStrictNumber(dailyPrice);
  const price = Math.round(parsed);
  if (!Number.isFinite(parsed) || price < 100 || price > 50000) throw new ApiError(400, 'Günlük fiyat 100 ₺ ile 50.000 ₺ arasında olmalı.');
  const r = db.prepare('UPDATE categories SET daily_price = ? WHERE id = ?').run(price, Number(id));
  if (!r.changes) throw new ApiError(404, 'Araç sınıfı bulunamadı.');
  return { ok: true, daily_price: price };
}

function addLocation(b) {
  const name = String((b && b.name) || '').trim().replace(/\s+/g, ' ');
  const city = String((b && b.city) || '').trim().replace(/\s+/g, ' ');
  if (name.length < 3 || name.length > 60) throw new ApiError(400, 'Teslim noktası adı 3-60 karakter arasında olmalı.');
  if (city.length < 2 || city.length > 40) throw new ApiError(400, 'Şehir adı 2-40 karakter arasında olmalı.');
  const dup = db.prepare('SELECT id, name FROM locations').all()
    .find((row) => row.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'));
  if (dup) throw new ApiError(409, 'Bu teslim noktası zaten kayıtlı.');

  const seedFleet = !(b && b.seed_fleet === false);
  db.exec('BEGIN IMMEDIATE');
  try {
    const locId = Number(db.prepare('INSERT INTO locations (name, city) VALUES (?, ?)').run(name, city).lastInsertRowid);
    let seeded = 0;
    if (seedFleet) {
      const starterModels = db.prepare('SELECT MIN(id) AS id FROM models GROUP BY category_id ORDER BY category_id').all();
      const insVeh = db.prepare("INSERT INTO vehicles (model_id, location_id, plate, year, status) VALUES (?, ?, ?, 2025, 'active')");
      const checkPlate = db.prepare("SELECT 1 FROM vehicles WHERE REPLACE(UPPER(plate), ' ', '') = ?");
      let seq = Number(db.prepare('SELECT COALESCE(MAX(id), 0) AS m FROM vehicles').get().m) + 500;
      starterModels.forEach((m) => {
        let plate;
        do {
          seq += 1;
          plate = '23 VLR ' + seq;
        } while (checkPlate.get(plate.replace(/\s+/g, '')));
        insVeh.run(m.id, locId, plate);
        seeded += 1;
      });
    }
    db.exec('COMMIT');
    return { ok: true, id: locId, name, city, seeded_vehicles: seeded };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

function deleteLocation(id) {
  const lid = Number(id);
  const loc = db.prepare('SELECT id, name FROM locations WHERE id = ?').get(lid);
  if (!loc) throw new ApiError(404, 'Teslim noktası bulunamadı.');
  const hasRes = db.prepare('SELECT 1 FROM reservations r JOIN vehicles v ON v.id = r.vehicle_id WHERE v.location_id = ? LIMIT 1').get(lid);
  if (hasRes) throw new ApiError(409, 'Bu teslim noktasına bağlı rezervasyon kayıtları bulunduğu için silinemez.');
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM vehicles WHERE location_id = ?').run(lid);
    db.prepare('DELETE FROM locations WHERE id = ?').run(lid);
    db.exec('COMMIT');
    return { ok: true, name: loc.name };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

function deleteMessage(id) {
  const r = db.prepare('DELETE FROM messages WHERE id = ?').run(Number(id));
  if (!r.changes) throw new ApiError(404, 'Mesaj bulunamadı.');
  return { ok: true };
}

/* ---------------- Sohbet botu için bilgi metni ---------------- */
function chatKnowledge() {
  const models = getModels();
  const cats = getCategories().map((c) => {
    const ms = models.filter((m) => m.category_id === c.id).map((m) => `${m.name} (${m.color})`).join(', ');
    return `- ${c.name}: ${c.daily_price.toLocaleString('tr-TR')} ₺/gün, ${c.seats} kişi, ${c.bags} bavul, ${c.transmission}, ${c.fuel}. ${c.description} Modeller (veya benzeri): ${ms}.`;
  }).join('\n');
  const ex = getExtras().map((e) => `${e.name} ${e.price} ₺${e.per === 'day' ? '/gün' : ' (tek sefer)'}`).join(', ');
  const locs = getLocations().map((l) => l.name).join(', ');
  return { cats, ex, locs };
}

module.exports = {
  ApiError, bootstrap, getCategories, getModels, getLocations, getExtras, availability, quote,
  createReservation, lookup, mine, cancel, completeReservation, addMessage, addChatLog, adminOverview, setVehicleStatus,
  addVehicle, deleteVehicle, addLocation, deleteLocation, markReservationPaid, updateCategoryPrice, deleteMessage, chatKnowledge,
  FREE_CANCEL_HOURS, WEEKEND_DISCOUNT, LONG_TERM_DISCOUNT, VAT_RATE
};
