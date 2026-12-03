/*
 * Vellora - SQLite veritabanı (Node'un yerleşik node:sqlite modülü, ek paket gerekmez)
 * Şema + ilk veri (seed). Dosya: data/vellora.db (ilk çalıştırmada otomatik oluşur)
 *
 * İlişkiler:
 *   categories 1─N models 1─N vehicles N─1 locations
 *   customers 1─N reservations N─1 vehicles
 *   reservations N─M extras (reservation_extras)
 */
'use strict';

const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(process.env.DB_FILE || path.join(DATA_DIR, 'vellora.db'));
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS locations (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL UNIQUE,
  city  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id           INTEGER PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL UNIQUE,
  daily_price  INTEGER NOT NULL CHECK (daily_price > 0),
  seats        INTEGER NOT NULL,
  bags         INTEGER NOT NULL,
  transmission TEXT NOT NULL,
  fuel         TEXT NOT NULL,
  description  TEXT NOT NULL,
  image        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS models (
  id           INTEGER PRIMARY KEY,
  category_id  INTEGER NOT NULL REFERENCES categories(id),
  name         TEXT NOT NULL UNIQUE,
  color        TEXT NOT NULL,
  image        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vehicles (
  id           INTEGER PRIMARY KEY,
  model_id     INTEGER NOT NULL REFERENCES models(id),
  location_id  INTEGER NOT NULL REFERENCES locations(id),
  plate        TEXT NOT NULL UNIQUE,
  year         INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','maintenance','passive'))
);

CREATE TABLE IF NOT EXISTS customers (
  id          INTEGER PRIMARY KEY,
  full_name   TEXT NOT NULL,
  phone       TEXT NOT NULL UNIQUE,
  email       TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS extras (
  id     INTEGER PRIMARY KEY,
  key    TEXT NOT NULL UNIQUE,
  name   TEXT NOT NULL,
  price  INTEGER NOT NULL,
  per    TEXT NOT NULL CHECK (per IN ('day','once'))
);

CREATE TABLE IF NOT EXISTS reservations (
  id               INTEGER PRIMARY KEY,
  code             TEXT NOT NULL UNIQUE,
  customer_id      INTEGER NOT NULL REFERENCES customers(id),
  customer_name    TEXT,
  vehicle_id       INTEGER NOT NULL REFERENCES vehicles(id),
  pickup_date      TEXT NOT NULL,
  dropoff_date     TEXT NOT NULL,
  days             INTEGER NOT NULL,
  daily_rate       INTEGER NOT NULL,
  extras_total     INTEGER NOT NULL,
  discount         INTEGER NOT NULL,
  total            INTEGER NOT NULL,
  delivery_address TEXT,
  payment_method   TEXT NOT NULL DEFAULT 'online_card',
  payment_status   TEXT NOT NULL DEFAULT 'paid',
  card_last4       TEXT,
  status           TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled','completed')),
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  cancelled_at     TEXT,
  CHECK (dropoff_date > pickup_date)
);

CREATE TABLE IF NOT EXISTS reservation_extras (
  reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  extra_id       INTEGER NOT NULL REFERENCES extras(id),
  price          INTEGER NOT NULL,
  PRIMARY KEY (reservation_id, extra_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL,
  message     TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_res_vehicle ON reservations (vehicle_id, status, pickup_date, dropoff_date);
CREATE INDEX IF NOT EXISTS idx_res_customer ON reservations (customer_id);
CREATE INDEX IF NOT EXISTS idx_veh_model ON vehicles (model_id, location_id);
`);

/* Eski şema (models tablosu olmayan sürüm) algılanırsa net bir uyarı ver */
(function guardOldSchema() {
  const cols = db.prepare("PRAGMA table_info('vehicles')").all().map((c) => c.name);
  if (cols.includes('category_id') || cols.includes('model')) {
    throw new Error('data/vellora.db eski şemayla oluşturulmuş. Dosyayı silip (rm -r data) sunucuyu yeniden başlatın.');
  }
})();

/* ---------------- İlk veri ---------------- */
function seed() {
  if (db.prepare('SELECT COUNT(*) AS n FROM categories').get().n > 0) return;

  const locations = [
    ['Elazığ Havalimanı', 'Elazığ'], ['Elazığ Terminal', 'Elazığ'], ['Elazığ Fırat Üniversitesi', 'Elazığ'],
    ['İstanbul Havalimanı', 'İstanbul'], ['Sabiha Gökçen Havalimanı', 'İstanbul'],
    ['Ankara Esenboğa', 'Ankara'], ['İzmir Adnan Menderes', 'İzmir'],
    ['Antalya Havalimanı', 'Antalya'], ['Bodrum Milas', 'Muğla']
  ];

  // [slug, ad, günlük fiyat, koltuk, bavul, vites, yakıt, açıklama, [ [model, renk, görsel], ... ]]
  const categories = [
    ['ekonomik', 'Ekonomik Hatchback', 650, 5, 2, 'Manuel', 'Benzin',
      'Şehir içi için akıllı seçim. Düşük yakıt tüketimi, kolay park ve uygun fiyat.',
      [['Honda Civic 1.5 Hatchback', 'Beyaz', 'images/economy.png'], ['Renault Clio 1.0 TCe', 'Mavi', 'images/models/hatch-blue.png']]],
    ['hibrit', 'Hibrit Konfor', 900, 5, 3, 'Otomatik', 'Hibrit',
      'Benzinli motor ve elektrik desteğiyle düşük tüketim, sessiz şehir sürüşü.',
      [['Toyota Corolla Hybrid', 'Gümüş', 'images/models/hybrid-sedan.png'], ['Toyota C-HR Hybrid', 'Turuncu', 'images/models/hybrid-crossover.png']]],
    ['sedan', 'Prestige Sedan', 1100, 5, 3, 'Otomatik', 'Dizel',
      'İş seyahatleri ve uzun yollar için konforlu, sessiz ve geniş iç hacimli sedan.',
      [['Mercedes-Benz S 400d', 'Zümrüt Siyah', 'images/hero-sedan.png'], ['Volkswagen Passat 1.6 TDI', 'Beyaz', 'images/models/sedan-silver.png'], ['Škoda Superb 2.0 TDI', 'Kahve', 'images/models/sedan-green.png']]],
    ['suv', 'Premium SUV', 1450, 5, 4, 'Otomatik', 'Dizel',
      'Aile ve tatil için geniş bagaj, yüksek sürüş konumu ve her yola uygun yapı.',
      [['Range Rover Velar D200', 'Antrasit Gri', 'images/suv.png'], ['Volvo XC60 D4', 'Bronz', 'images/models/suv-white.png']]],
    ['minivan', 'Aile & Minivan', 1600, 8, 5, 'Otomatik', 'Dizel',
      '8 kişiye kadar yolcu ve geniş bagaj. Kalabalık aileler ve grup transferleri için ideal.',
      [['Mercedes-Benz V-Serisi 250d', 'Siyah', 'images/models/minivan-grey.png'], ['Volkswagen Multivan 2.0 TDI', 'Beyaz', 'images/models/minivan-white.png']]],
    ['elektrikli', 'Elektrikli GT', 1750, 5, 3, 'Otomatik', 'Elektrik',
      'Sıfır emisyon, sessiz sürüş ve hızlı şarj desteği ile geleceğin yolculuğu.',
      [['Audi e-tron GT', 'Gümüş', 'images/electric.png'], ['Togg T10X V2', 'Oltu Siyahı', 'images/models/electric-suv.png']]],
    ['luks', 'Lüks Cabrio', 3200, 2, 1, 'Otomatik', 'Benzin',
      'Özel günler ve unutulmaz yolculuklar için üstü açılabilir lüks coupe.',
      [['Aston Martin DBS Volante', 'Kırmızı', 'images/luxury.png'], ['BMW Z4 sDrive30i', 'Gri', 'images/models/convertible-silver.png']]]
  ];
  const extras = [
    ['driver', 'Ek sürücü', 120, 'day'],
    ['seat', 'Bebek koltuğu', 80, 'day'],
    ['full', 'Tam kasko', 250, 'day'],
    ['delivery', 'Adrese teslimat', 300, 'once']
  ];

  db.exec('BEGIN');
  try {
    const insLoc = db.prepare('INSERT INTO locations (name, city) VALUES (?, ?)');
    locations.forEach((l) => insLoc.run(l[0], l[1]));

    const insCat = db.prepare('INSERT INTO categories (slug,name,daily_price,seats,bags,transmission,fuel,description,image) VALUES (?,?,?,?,?,?,?,?,?)');
    const insModel = db.prepare('INSERT INTO models (category_id,name,color,image) VALUES (?,?,?,?)');
    const modelRows = []; // { id, catIdx }
    categories.forEach((c, ci) => {
      const catId = Number(insCat.run(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8][0][2]).lastInsertRowid);
      c[8].forEach((m) => {
        modelRows.push({ id: Number(insModel.run(catId, m[0], m[1], m[2]).lastInsertRowid), catIdx: ci });
      });
    });

    const insExtra = db.prepare('INSERT INTO extras (key,name,price,per) VALUES (?,?,?,?)');
    extras.forEach((e) => insExtra.run(...e));

    const insVeh = db.prepare('INSERT INTO vehicles (model_id,location_id,plate,year,status) VALUES (?,?,?,?,?)');
    let n = 0;
    const addVehicle = (model, locIdx, status) => {
      n += 1;
      const plate = '23 VLR ' + String(100 + n);
      insVeh.run(model.id, locIdx + 1, plate, 2023 + (n % 3), status || 'active');
    };
    // Her modelden her noktada 1 araç. Antalya Havalimanı'ndaki elektrikli araçlar bakımda (müsaitlik mantığını göstermek için)
    locations.forEach((loc, li) => modelRows.forEach((m) => {
      addVehicle(m, li, loc[0] === 'Antalya Havalimanı' && categories[m.catIdx][0] === 'elektrikli' ? 'maintenance' : 'active');
    }));
    // Elazığ ve İstanbul noktalarında ekonomik, hibrit ve sedan modellerinden ikinci araç
    locations.forEach((loc, li) => {
      if (loc[1] === 'Elazığ' || loc[1] === 'İstanbul') {
        modelRows.filter((m) => ['ekonomik', 'hibrit', 'sedan'].includes(categories[m.catIdx][0])).forEach((m) => addVehicle(m, li));
      }
    });
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

seed();

/* Mevcut veritabanına rezervasyon anlık müşteri adı + ödeme sütunlarını güvenle ekle */
(function ensureReservationColumns() {
  const cols = new Set(db.prepare("PRAGMA table_info('reservations')").all().map((c) => c.name));
  if (!cols.has('customer_name')) db.exec('ALTER TABLE reservations ADD COLUMN customer_name TEXT');
  if (!cols.has('payment_method')) db.exec("ALTER TABLE reservations ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'online_card'");
  if (!cols.has('payment_status')) db.exec("ALTER TABLE reservations ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'paid'");
  if (!cols.has('card_last4')) db.exec('ALTER TABLE reservations ADD COLUMN card_last4 TEXT');
  db.exec(`UPDATE reservations
           SET customer_name = (SELECT full_name FROM customers WHERE customers.id = reservations.customer_id)
           WHERE customer_name IS NULL OR TRIM(customer_name) = ''`);
})();

/* Mevcut veritabanına Elazığ teslim noktalarını (filosuyla birlikte) ve yeni araç aksesuarlarını güvenle ekle */
(function ensureLocationsAndAccessories() {
  const extraItems = [
    ['bike', 'Arka bagaj bisiklet taşıyıcı', 180, 'day'],
    ['roofbox', 'Tavan port bagaj (420 Lt)', 220, 'day'],
    ['ski', 'Kayak taşıyıcı & kar zinciri', 190, 'day'],
    ['wifi', 'Araç içi 5G Wi-Fi & şarj kiti', 95, 'day'],
    ['pet', 'Evcil hayvan koltuk koruma kiti', 110, 'once'],
    ['cooler', '12V araç içi mini soğutucu dolap', 85, 'day'],
    ['hgs', 'Hızlı geçiş HGS & otoyol paketi', 140, 'once']
  ];
  const exStmt = db.prepare('INSERT OR IGNORE INTO extras (key, name, price, per) VALUES (?, ?, ?, ?)');
  extraItems.forEach((e) => exStmt.run(...e));

  const elazigLocs = [
    ['Elazığ Havalimanı', 'Elazığ'],
    ['Elazığ Terminal', 'Elazığ'],
    ['Elazığ Fırat Üniversitesi', 'Elazığ']
  ];
  const insLoc = db.prepare('INSERT OR IGNORE INTO locations (name, city) VALUES (?, ?)');
  elazigLocs.forEach((l) => insLoc.run(l[0], l[1]));

  const models = db.prepare('SELECT id FROM models ORDER BY id').all();
  if (!models.length) return;

  let maxNum = 300;
  db.prepare('SELECT plate FROM vehicles').all().forEach((r) => {
    const m = String(r.plate).match(/(\d+)$/);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  });

  const insVeh = db.prepare('INSERT OR IGNORE INTO vehicles (model_id, location_id, plate, year, status) VALUES (?, ?, ?, ?, ?)');
  db.exec('BEGIN');
  try {
    elazigLocs.forEach((l) => {
      const locRow = db.prepare('SELECT id FROM locations WHERE name = ?').get(l[0]);
      if (!locRow) return;
      const cnt = db.prepare('SELECT COUNT(*) AS n FROM vehicles WHERE location_id = ?').get(locRow.id).n;
      if (cnt === 0) {
        models.forEach((m) => {
          maxNum += 1;
          insVeh.run(m.id, locRow.id, '23 VLR ' + maxNum, 2024 + (maxNum % 2), 'active');
        });
      }
    });
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
})();

/* Mevcut eski vellora.db dosyalarında vehicles/reservations CHECK kısıtlarını veri kayıpsız güncelle */
(function ensureStatusConstraints() {
  const vehSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='vehicles'").get() || {}).sql || '';
  if (vehSql && !vehSql.includes("'passive'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(`
        CREATE TABLE vehicles_migrated (
          id           INTEGER PRIMARY KEY,
          model_id     INTEGER NOT NULL REFERENCES models(id),
          location_id  INTEGER NOT NULL REFERENCES locations(id),
          plate        TEXT NOT NULL UNIQUE,
          year         INTEGER NOT NULL,
          status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','maintenance','passive'))
        );
        INSERT INTO vehicles_migrated (id, model_id, location_id, plate, year, status)
        SELECT id, model_id, location_id, plate, year, status FROM vehicles;
        DROP TABLE vehicles;
        ALTER TABLE vehicles_migrated RENAME TO vehicles;
        CREATE INDEX IF NOT EXISTS idx_veh_model ON vehicles (model_id, location_id);
      `);
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  const resSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='reservations'").get() || {}).sql || '';
  if (resSql && !resSql.includes("'completed'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(`
        CREATE TABLE reservations_migrated (
          id               INTEGER PRIMARY KEY,
          code             TEXT NOT NULL UNIQUE,
          customer_id      INTEGER NOT NULL REFERENCES customers(id),
          customer_name    TEXT,
          vehicle_id       INTEGER NOT NULL REFERENCES vehicles(id),
          pickup_date      TEXT NOT NULL,
          dropoff_date     TEXT NOT NULL,
          days             INTEGER NOT NULL,
          daily_rate       INTEGER NOT NULL,
          extras_total     INTEGER NOT NULL,
          discount         INTEGER NOT NULL,
          total            INTEGER NOT NULL,
          delivery_address TEXT,
          payment_method   TEXT NOT NULL DEFAULT 'online_card',
          payment_status   TEXT NOT NULL DEFAULT 'paid',
          card_last4       TEXT,
          status           TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled','completed')),
          created_at       TEXT NOT NULL DEFAULT (datetime('now')),
          cancelled_at     TEXT,
          CHECK (dropoff_date > pickup_date)
        );
        INSERT INTO reservations_migrated
          (id, code, customer_id, customer_name, vehicle_id, pickup_date, dropoff_date, days, daily_rate, extras_total, discount, total, delivery_address, payment_method, payment_status, card_last4, status, created_at, cancelled_at)
        SELECT
          id, code, customer_id, customer_name, vehicle_id, pickup_date, dropoff_date, days, daily_rate, extras_total, discount, total, delivery_address, payment_method, payment_status, card_last4, status, created_at, cancelled_at
        FROM reservations;
        DROP TABLE reservations;
        ALTER TABLE reservations_migrated RENAME TO reservations;
        CREATE INDEX IF NOT EXISTS idx_res_vehicle ON reservations (vehicle_id, status, pickup_date, dropoff_date);
        CREATE INDEX IF NOT EXISTS idx_res_customer ON reservations (customer_id);
      `);
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }
})();

module.exports = db;
