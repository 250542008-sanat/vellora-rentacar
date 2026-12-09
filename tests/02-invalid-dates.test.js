'use strict';
/**
 * AŞAMA 2.2 — Geçersiz Tarihler ve Takvim Sınır Durumu Testleri
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  store,
  iso,
  addDays,
  futureMonday,
  nextPhone
} = require('./helpers/test-env');

const validStart = futureMonday(15);

test('Geçersiz Tarihler 1: Bitiş tarihi başlangıç tarihinden önce olan (negatif gün) kiralamalar reddedilir', () => {
  const pickup = iso(addDays(validStart, 5));
  const dropoff = iso(addDays(validStart, 2)); // -3 gün

  assert.throws(
    () => store.quote({ category: 'sedan', pickup, dropoff, extras: [] }),
    (err) => err.status === 400
  );

  assert.throws(
    () =>
      store.createReservation({
        fullname: 'Ahmet Yılmaz',
        phone: nextPhone(),
        location: 1,
        category: 'sedan',
        pickup,
        dropoff,
        payment_method: 'pay_at_pickup'
      }),
    (err) => err.status === 400
  );
});

test('Geçersiz Tarihler 2: 0 günlük (alış ve teslim aynı gün) kiralamalar reddedilir', () => {
  const sameDay = iso(validStart);

  assert.throws(
    () => store.quote({ category: 'ekonomik', pickup: sameDay, dropoff: sameDay }),
    (err) => err.status === 400
  );

  assert.throws(
    () => store.availability({ location: 1, pickup: sameDay, dropoff: sameDay }),
    (err) => err.status === 400
  );
});

test('Geçersiz Tarihler 3: Geçmiş tarihlere (dün ve eski yıllar) rezervasyon yapılamaz', () => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  assert.throws(
    () =>
      store.quote({
        category: 'suv',
        pickup: iso(yesterday),
        dropoff: iso(addDays(yesterday, 3))
      }),
    (err) => err.status === 400 && /geçmiş/i.test(err.message)
  );

  assert.throws(
    () =>
      store.createReservation({
        fullname: 'Geçmiş Yolcu',
        phone: nextPhone(),
        location: 1,
        category: 'suv',
        pickup: '2022-06-10',
        dropoff: '2022-06-15',
        payment_method: 'pay_at_pickup'
      }),
    (err) => err.status === 400
  );
});

test('Geçersiz Tarihler 4: Takvimde var olmayan imkansız tarihler (2027-02-29, 2027-02-31, 2027-04-31, 2027-11-31) kesinlikle reddedilir', () => {
  // V8 Date.parse('2027-02-31T00:00:00Z') sessizce 2027-03-03 tarihine yuvarlanmamalı!
  const impossiblePairs = [
    ['2027-02-29', '2027-03-02'], // 2027 artık yıl değildir
    ['2027-02-28', '2027-02-31'], // Şubat 31 olamaz (SQLite string karşılaştırmasını bozar!)
    ['2027-04-31', '2027-05-03'], // Nisan 30 gündür
    ['2027-06-30', '2027-06-31'], // Haziran 30 gündür
    ['2027-09-31', '2027-10-04'], // Eylül 30 gündür
    ['2027-11-29', '2027-11-31'], // Kasım 30 gündür
    ['2028-02-30', '2028-03-02']  // Artık yılda bile 30 Şubat olamaz
  ];

  for (const [pickup, dropoff] of impossiblePairs) {
    assert.throws(
      () => store.quote({ category: 'suv', pickup, dropoff, extras: [] }),
      (err) => err.status === 400,
      `Var olmayan takvim tarihi kabul edilmemeliydi: ${pickup} -> ${dropoff}`
    );

    assert.throws(
      () => store.availability({ location: 1, pickup, dropoff }),
      (err) => err.status === 400,
      `Availability var olmayan tarihi reddetmeliydi: ${pickup} -> ${dropoff}`
    );
  }
});

test('Geçersiz Tarihler 5: Maksimum kiralama süresini (60 gün) aşan ve bozuk formatlı tarihler reddedilir', () => {
  // Tam 60 gün geçerli olmalı
  const ok60 = store.quote({
    category: 'ekonomik',
    pickup: iso(validStart),
    dropoff: iso(addDays(validStart, 60))
  });
  assert.equal(ok60.days, 60);

  // 61 gün reddedilmeli
  assert.throws(
    () =>
      store.quote({
        category: 'ekonomik',
        pickup: iso(validStart),
        dropoff: iso(addDays(validStart, 61))
      }),
    (err) => err.status === 400
  );

  // Bozuk tipler ve formatlar
  for (const bad of ['', null, undefined, 12345, '15-05-2027', '2027/05/15', {}]) {
    assert.throws(
      () => store.quote({ category: 'ekonomik', pickup: bad, dropoff: iso(addDays(validStart, 2)) }),
      (err) => err.status === 400
    );
  }
});

