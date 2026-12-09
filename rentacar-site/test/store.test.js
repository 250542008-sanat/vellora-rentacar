'use strict';
// Çalıştırma: npm test   (geçici bir veritabanı kullanır, gerçek veriye dokunmaz)
const os = require('os');
const path = require('path');
const fs = require('fs');
const test = require('node:test');
const assert = require('node:assert');

const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vellora-')), 'test.db');
process.env.DB_FILE = tmp;
const store = require('../store');

const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function nextWeekday(offsetDays) { // Cumartesi/Pazar olmayan, gelecekte bir gün
  const d = new Date(); d.setDate(d.getDate() + offsetDays);
  while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1);
  return d;
}
function nextSaturday() {
  const d = new Date(); d.setDate(d.getDate() + 3);
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
  return d;
}
const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const base = nextWeekday(10);
const body = (over) => Object.assign({
  fullname: 'Ayşe Yılmaz', phone: '0532 111 22 33', location: 1, category: 'suv',
  pickup: iso(base), dropoff: iso(add(base, 3)), extras: []
}, over);
const modelsOf = (slug) => store.bootstrap().models.filter((m) => m.category === slug);

test('filo, modeller ve tohum verisi yüklenir', () => {
  const b = store.bootstrap();
  assert.strictEqual(b.categories.length, 7);
  assert.strictEqual(b.models.length, 15);
  assert.strictEqual(b.locations.length, 9);
  assert.ok(b.stats.vehicles >= 100);
  // her kategorinin en az 2 modeli var ve her modelin kendi görseli tanımlı
  b.categories.forEach((c) => assert.ok(modelsOf(c.slug).length >= 2, c.slug));
  b.models.forEach((m) => assert.ok(m.image && m.color));
  // görsel yolları benzersiz (her modele ayrı görsel)
  assert.strictEqual(new Set(fs.readFileSync(path.join(__dirname, '../db.js'), 'utf8').match(/images\/[\w/.-]+\.png/g)).size, 15);
});

test('fiyat teklifi: gün x günlük ücret + ekstralar', () => {
  const q = store.quote({ category: 'suv', pickup: iso(base), dropoff: iso(add(base, 3)), extras: ['full'] });
  assert.strictEqual(q.days, 3);
  assert.strictEqual(q.total, 3 * (1450 + 250));
});

test('hafta sonu alışlarında %15 indirim', () => {
  const sat = nextSaturday();
  const q = store.quote({ category: 'ekonomik', pickup: iso(sat), dropoff: iso(add(sat, 2)), extras: [] });
  assert.strictEqual(q.weekend, true);
  assert.strictEqual(q.discount, Math.round(2 * 650 * 0.15));
});

test('geçersiz tarihler ve model-sınıf uyumsuzluğu reddedilir', () => {
  assert.throws(() => store.quote({ category: 'suv', pickup: '2020-01-01', dropoff: '2020-01-03' }), /geçmişte/);
  assert.throws(() => store.quote({ category: 'suv', pickup: iso(base), dropoff: iso(base) }), /sonra/);
  const luks = modelsOf('luks')[0];
  assert.throws(() => store.quote({ category: 'suv', model: luks.id, pickup: iso(base), dropoff: iso(add(base, 2)) }), /sınıfında değil/);
});

test('rezervasyon oluşturulur, ilk rezervasyonda ek sürücü ücretsiz', () => {
  const r = store.createReservation(body({ extras: ['driver'] }));
  assert.match(r.reservation.code, /^VL-[A-Z0-9]{6}$/);
  assert.strictEqual(r.quote.first_free, true);
  assert.strictEqual(r.reservation.total, 3 * 1450);
  assert.ok(r.reservation.model && r.reservation.image);
  const r2 = store.createReservation(body({ category: 'ekonomik', extras: ['driver'] }));
  assert.strictEqual(r2.quote.first_free, false);
  assert.strictEqual(r2.reservation.total, 3 * (650 + 120));
});

test('belirli model seçilince o modelin aracı atanır', () => {
  const m = modelsOf('minivan')[1];
  const r = store.createReservation(body({ category: 'minivan', model: m.id, location: 2, phone: '0535 222 33 44' }));
  assert.strictEqual(r.reservation.model, m.name);
  assert.strictEqual(r.reservation.color, m.color);
});

test('müsaitlik: bakımdaki araçlar ve çakışan tarihler', () => {
  const bLocs = store.bootstrap().locations;
  const antalyaId = bLocs.find((l) => l.name === 'Antalya Havalimanı').id;
  const ankaraId = bLocs.find((l) => l.name === 'Ankara Esenboğa').id;
  // Antalya elektrikli araçları bakımda -> sınıf ve modeller müsait değil
  const av = store.availability({ location: antalyaId, pickup: iso(base), dropoff: iso(add(base, 2)) });
  assert.strictEqual(av.categories.find((a) => a.slug === 'elektrikli').available, 0);
  modelsOf('elektrikli').forEach((m) => assert.strictEqual(av.models.find((x) => x.id === m.id).available, 0));
  assert.throws(() => store.createReservation(body({ location: antalyaId, category: 'elektrikli' })), /müsait araç/);

  // Ankara SUV: iki model, her birinden 1 araç
  const [a, b] = modelsOf('suv');
  const bk = (over) => body(Object.assign({ location: ankaraId, category: 'suv', phone: '0555 000 11 22' }, over));
  const p1 = iso(add(base, 20)), p2 = iso(add(base, 23));
  store.createReservation(bk({ model: a.id, pickup: p1, dropoff: p2 }));
  assert.throws(() => store.createReservation(bk({ model: a.id, pickup: iso(add(base, 21)), dropoff: iso(add(base, 24)) })), /modelden/);
  // modelsiz istek diğer modeli alır; ardından sınıf dolar
  assert.strictEqual(store.createReservation(bk({ pickup: iso(add(base, 21)), dropoff: iso(add(base, 24)) })).reservation.model, b.name);
  assert.throws(() => store.createReservation(bk({ pickup: iso(add(base, 21)), dropoff: iso(add(base, 24)) })), /müsait araç/);
  const av2 = store.availability({ location: ankaraId, pickup: iso(add(base, 21)), dropoff: iso(add(base, 22)) });
  assert.strictEqual(av2.categories.find((x) => x.slug === 'suv').available, 0);
  // çakışmayan tarih alınabilir (teslim günü = sonraki alış günü)
  store.createReservation(bk({ model: a.id, pickup: p2, dropoff: iso(add(base, 25)) }));
});

test('sorgu telefon + kod gerektirir; iptal müsaitliği geri açar', () => {
  const m = modelsOf('luks')[0];
  const mk = (phone) => body({ location: 4, category: 'luks', model: m.id, phone, pickup: iso(add(base, 40)), dropoff: iso(add(base, 42)) });
  const r = store.createReservation(mk('0544 333 44 55'));
  const code = r.reservation.code;
  assert.throws(() => store.lookup({ code, phone: '0500 000 00 00' }), /bulunamadı/);
  assert.strictEqual(store.lookup({ code, phone: '0544 333 44 55' }).status, 'active');
  assert.throws(() => store.createReservation(mk('0566 999 88 77')), /müsait araç|modelden/);
  assert.strictEqual(store.cancel({ code, phone: '0544 333 44 55' }, false).status, 'cancelled');
  assert.throws(() => store.cancel({ code, phone: '0544 333 44 55' }, false), /zaten iptal/);
  store.createReservation(mk('0566 999 88 77'));
});

test('24 saatten az kala iptal edilemez', () => {
  const soon = new Date(); if (soon.getHours() >= 10) soon.setDate(soon.getDate() + 1);
  const r = store.createReservation(body({ location: 6, category: 'ekonomik', phone: '0533 777 66 55', pickup: iso(soon), dropoff: iso(add(soon, 2)) }));
  assert.strictEqual(r.reservation.cancellable, false);
  assert.throws(() => store.cancel({ code: r.reservation.code, phone: '0533 777 66 55' }, false), /Ücretsiz iptal süresi/);
});

test('adrese teslimat için adres zorunlu; destek mesajı ve Vella sohbeti kaydedilir', () => {
  assert.throws(() => store.createReservation(body({ location: 2, extras: ['delivery'], phone: '0534 100 20 30' })), /adres/);
  assert.deepStrictEqual(store.addMessage({ name: 'Ali', phone: '0532 000 00 01', message: 'Merhaba, bilgi almak istiyorum' }), { ok: true });
  assert.deepStrictEqual(store.addChatLog({ question: 'Elazığ Havalimanı SUV var mı?', reply: 'Evet, Premium SUV müsait.', mode: 'local' }), { ok: true });
  assert.throws(() => store.addMessage({ name: 'A', phone: '123', message: 'x' }));
  assert.ok(store.adminOverview().messages.length >= 2);
});

test('yönetim özeti araç, müşteri, fiyat güncelleme ve yeni araç eklemeyi destekler', () => {
  const o = store.adminOverview();
  assert.ok(o.vehicles.length >= 100 && o.vehicles.every((v) => v.model && v.color));
  assert.ok(o.reservations.length >= 5 && o.stats.activeReservations >= 1);
  assert.ok(o.stats.maintenance >= 2);
  assert.ok(o.customers.length >= 1);

  const added = store.addVehicle({ model_id: o.models[0].id, location_id: 1, plate: '23vlr999', year: 2025 });
  assert.strictEqual(added.plate, '23 VLR 999');
  assert.throws(() => store.addVehicle({ model_id: o.models[0].id, location_id: 1, plate: '23 VLR 999', year: 2025 }), /zaten kayıtlı/);
  assert.strictEqual(store.deleteVehicle(added.id).ok, true);

  // Yeni model + görsel yükleme (1x1 geçerli PNG) ve geçersiz görsel reddi
  const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  assert.throws(() => store.addVehicle({ new_model: true, category_id: o.categories[0].id, model_name: 'Bad Img', model_color: 'Gri', location_id: 1, plate: '23 VLR 998', year: 2025, image_data: 'data:image/png;base64,AAAA' }), /Görsel/);
  const addedNew = store.addVehicle({ new_model: true, category_id: o.categories[0].id, model_name: 'Opel Corsa 1.2', model_color: 'Sarı', location_id: 1, plate: '23 VLR 997', year: 2025, image_data: tinyPng });
  assert.ok(addedNew.image && addedNew.image.startsWith('images/models/custom-'));
  // Testin oluşturduğu geçici görsel dosyasını temizle
  fs.unlinkSync(path.join(__dirname, '..', addedNew.image));
  assert.strictEqual(store.deleteVehicle(addedNew.id).ok, true);

  const cat = o.categories[0];
  const upd = store.updateCategoryPrice(cat.id, cat.daily_price + 50);
  assert.strictEqual(upd.daily_price, cat.daily_price + 50);
  store.updateCategoryPrice(cat.id, cat.daily_price);

  const msgId = o.messages[0].id;
  assert.deepStrictEqual(store.deleteMessage(msgId), { ok: true });

  // Yeni teslim noktası ekleme (başlangıç filosu ile) ve silme
  const newLoc = store.addLocation({ name: 'Malatya Erhaç Havalimanı', city: 'Malatya', seed_fleet: true });
  assert.strictEqual(newLoc.ok, true);
  assert.strictEqual(newLoc.seeded_vehicles, 7);
  assert.throws(() => store.addLocation({ name: 'malatya erhaç havalimanı', city: 'Malatya' }), /zaten kayıtlı/);
  const avLoc = store.availability({ location: newLoc.id, pickup: iso(base), dropoff: iso(add(base, 2)) });
  assert.strictEqual(avLoc.categories.filter((c) => c.available >= 1).length, 7);
  assert.strictEqual(store.deleteLocation(newLoc.id).ok, true);
});

test('SQL enjeksiyonu denemesi zararsız', () => {
  assert.throws(() => store.lookup({ code: "x' OR '1'='1", phone: '0532 111 22 33' }), /bulunamadı/);
  assert.throws(() => store.quote({ category: "suv' OR 1=1 --", pickup: iso(base), dropoff: iso(add(base, 2)) }), /bulunamadı/);
});

test('aynı telefonla farklı isimde yeni rezervasyon eski rezervasyon adını değiştirmez ve ödeme doğrulanır', () => {
  const samePhone = '0538 888 77 66';
  const r1 = store.createReservation(body({
    fullname: 'Zeynep Kaya', phone: samePhone, location: 1, category: 'ekonomik',
    pickup: iso(add(base, 26)), dropoff: iso(add(base, 28)),
    payment_method: 'online_card', card_holder: 'Zeynep Kaya',
    card_number: '4543 1234 5678 9012', card_expiry: '12/29', card_cvv: '345'
  }));
  const r2 = store.createReservation(body({
    fullname: 'Mehmet Demir', phone: samePhone, location: 1, category: 'hibrit',
    pickup: iso(add(base, 29)), dropoff: iso(add(base, 31)),
    payment_method: 'pay_at_pickup'
  }));

  const look1 = store.lookup({ code: r1.reservation.code, phone: samePhone });
  const look2 = store.lookup({ code: r2.reservation.code, phone: samePhone });
  assert.strictEqual(look1.customer, 'Zeynep Kaya');
  assert.strictEqual(look2.customer, 'Mehmet Demir');
  assert.strictEqual(look1.payment_method, 'online_card');
  assert.strictEqual(look1.card_last4, '9012');
  assert.strictEqual(look2.payment_method, 'pay_at_pickup');
  assert.strictEqual(look2.payment_status, 'pay_at_pickup');
  assert.strictEqual(store.markReservationPaid(r2.reservation.code).payment_status, 'paid');

  assert.throws(() => store.createReservation(body({
    fullname: 'Test Kişi', phone: '0539 111 22 33', location: 1, category: 'sedan',
    pickup: iso(add(base, 32)), dropoff: iso(add(base, 34)),
    payment_method: 'online_card', card_holder: 'Test Kişi',
    card_number: '4543', card_expiry: '12/29', card_cvv: '123'
  })), /16 haneli/);
});

