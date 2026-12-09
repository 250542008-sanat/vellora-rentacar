'use strict';
/**
 * AŞAMA 2.1 — Çifte Rezervasyon (Double Booking) & Eşzamanlı Çakışma Testleri
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  db,
  store,
  dbFile,
  iso,
  addDays,
  futureMonday,
  nextPhone,
  createTestHttpClient
} = require('./helpers/test-env');

const baseMon = futureMonday(20);

function singleVehicleTarget() {
  const boot = store.bootstrap();
  const ankara = boot.locations.find((l) => l.name === 'Ankara Esenboğa');
  const luksModels = boot.models.filter((m) => m.category === 'luks');
  return { locationId: ankara.id, category: 'luks', modelId: luksModels[0].id, altModelId: luksModels[1].id };
}

test('İzolasyon doğrulaması: Test veritabanı canlı vellora.db dosyasından tamamen ayrıdır', () => {
  assert.ok(!dbFile.includes('rentacar-site/data/vellora.db'), 'Canlı DB kullanılmamalı');
  assert.ok(dbFile.includes('vellora-qa-suite-'), 'Geçici dizin kullanılmalı');
});

test('Double Booking 1: Tek araçlık modelde birebir aynı tarihlerde ikinci kiralama 409 ile reddedilir', () => {
  const t = singleVehicleTarget();
  const p = iso(baseMon);
  const d = iso(addDays(baseMon, 4)); // [Pzt, Cum)

  const r1 = store.createReservation({
    fullname: 'Kaan Yıldırım',
    phone: nextPhone(),
    location: t.locationId,
    category: t.category,
    model: t.modelId,
    pickup: p,
    dropoff: d,
    payment_method: 'pay_at_pickup'
  });
  assert.equal(r1.reservation.status, 'active');

  assert.throws(
    () =>
      store.createReservation({
        fullname: 'Selin Arslan',
        phone: nextPhone(),
        location: t.locationId,
        category: t.category,
        model: t.modelId,
        pickup: p,
        dropoff: d,
        payment_method: 'pay_at_pickup'
      }),
    (err) => err.status === 409
  );
});

test('Double Booking 2: Kısmi çakışmalar (başlangıç, bitiş, ara gün ve kapsayan aralık) eksiksiz engellenir', () => {
  const boot = store.bootstrap();
  const izmir = boot.locations.find((l) => l.name === 'İzmir Adnan Menderes');
  const suvModel = boot.models.find((m) => m.category === 'suv');

  // Ana rezervasyon: [D+30, D+35) -> 5 gün
  const start = addDays(baseMon, 30);
  const end = addDays(baseMon, 35);
  store.createReservation({
    fullname: 'Burak Özkan',
    phone: nextPhone(),
    location: izmir.id,
    category: 'suv',
    model: suvModel.id,
    pickup: iso(start),
    dropoff: iso(end),
    payment_method: 'pay_at_pickup'
  });

  const overlappingRanges = [
    [addDays(baseMon, 28), addDays(baseMon, 31)], // Başlangıç günü çakışması [28, 31) ∩ [30, 35)
    [addDays(baseMon, 34), addDays(baseMon, 38)], // Bitiş günü öncesi çakışma [34, 38) ∩ [30, 35)
    [addDays(baseMon, 31), addDays(baseMon, 34)], // Tamamen içeride (ara günler) [31, 34) ⊂ [30, 35)
    [addDays(baseMon, 27), addDays(baseMon, 40)]  // Dıştan tamamen kapsayan aralık [27, 40) ⊃ [30, 35)
  ];

  for (const [pDate, dDate] of overlappingRanges) {
    assert.throws(
      () =>
        store.createReservation({
          fullname: 'Deniz Korkmaz',
          phone: nextPhone(),
          location: izmir.id,
          category: 'suv',
          model: suvModel.id,
          pickup: iso(pDate),
          dropoff: iso(dDate),
          payment_method: 'pay_at_pickup'
        }),
      (err) => err.status === 409,
      `Çakışan aralık reddedilmeliydi: ${iso(pDate)} -> ${iso(dDate)}`
    );
  }

  // Sınır komşuluğu (Turnaround): Bitiş günü sabah 10:00 teslim, aynı gün 10:00 yeni alış -> İZİN VERİLMELİ
  const beforeOk = store.createReservation({
    fullname: 'Önceki Müşteri',
    phone: nextPhone(),
    location: izmir.id,
    category: 'suv',
    model: suvModel.id,
    pickup: iso(addDays(baseMon, 27)),
    dropoff: iso(start),
    payment_method: 'pay_at_pickup'
  });
  assert.equal(beforeOk.reservation.status, 'active');

  const afterOk = store.createReservation({
    fullname: 'Sonraki Müşteri',
    phone: nextPhone(),
    location: izmir.id,
    category: 'suv',
    model: suvModel.id,
    pickup: iso(end),
    dropoff: iso(addDays(baseMon, 38)),
    payment_method: 'pay_at_pickup'
  });
  assert.equal(afterOk.reservation.status, 'active');
});

test('Double Booking 3: Çoklu araç bulunan şubede tüm araçlar dolduğunda (N+1). müşteri engellenir', () => {
  const boot = store.bootstrap();
  const bodrum = boot.locations.find((l) => l.name === 'Bodrum Milas');
  const p = iso(addDays(baseMon, 45));
  const d = iso(addDays(baseMon, 48));

  const initAvail = store.availability({ location: bodrum.id, pickup: p, dropoff: d });
  const totalMinivan = initAvail.categories.find((c) => c.slug === 'minivan').available;
  assert.equal(totalMinivan, 2, 'Bodrum şubesinde 2 adet minivan bulunmalı');

  const assignedPlates = new Set();
  for (let i = 0; i < totalMinivan; i++) {
    const res = store.createReservation({
      fullname: 'Grup Yolcu ' + (i + 1),
      phone: nextPhone(),
      location: bodrum.id,
      category: 'minivan',
      pickup: p,
      dropoff: d,
      payment_method: 'pay_at_pickup'
    });
    assignedPlates.add(res.reservation.plate);
  }
  assert.equal(assignedPlates.size, totalMinivan, 'Her müşteriye farklı plakalı araç atanmalı');

  // 3. müşteri aynı sınıftan araç istediğinde 409 dönmeli
  assert.throws(
    () =>
      store.createReservation({
        fullname: 'Açıkta Kalan Müşteri',
        phone: nextPhone(),
        location: bodrum.id,
        category: 'minivan',
        pickup: p,
        dropoff: d,
        payment_method: 'pay_at_pickup'
      }),
    (err) => err.status === 409
  );
});

test('Double Booking 4: Eşzamanlı (Concurrent HTTP) 6 rezervasyon isteğinde yalnızca 1 istek başarılı olur, veritabanında çifte kayıt oluşmaz', async () => {
  const client = await createTestHttpClient();
  try {
    const boot = store.bootstrap();
    const bodrum = boot.locations.find((l) => l.name === 'Bodrum Milas');
    const cabrio = boot.models.find((m) => m.category === 'luks');
    const p = iso(addDays(baseMon, 52));
    const d = iso(addDays(baseMon, 55));

    const requests = Array.from({ length: 6 }, (_, idx) =>
      client.post('/api/reservations', {
        fullname: `Eşzamanlı Testçi ${idx + 1}`,
        phone: nextPhone(),
        location: bodrum.id,
        category: 'luks',
        model: cabrio.id,
        pickup: p,
        dropoff: d,
        payment_method: 'pay_at_pickup'
      })
    );

    const responses = await Promise.all(requests);
    const created = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    assert.equal(created.length, 1, 'Tam olarak 1 rezervasyon oluşturulmalı');
    assert.equal(conflicts.length, 5, 'Diğer 5 eşzamanlı istek 409 Conflict almalı');

    // SQLite tablosunda gerçekten tek kayıt olduğunu doğrula
    const dbCount = db
      .prepare(
        `SELECT COUNT(*) AS n FROM reservations
         WHERE pickup_date = ? AND dropoff_date = ? AND status = 'active'`
      )
      .get(p, d).n;
    assert.equal(dbCount, 1);
  } finally {
    await client.close();
  }
});

