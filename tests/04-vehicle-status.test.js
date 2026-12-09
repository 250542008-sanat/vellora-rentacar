'use strict';
/**
 * AŞAMA 2.4 — Araç Durum Yönetimi ("Bakımda", "Kirada", "Pasif" ve "Müsait" Geçişleri)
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

const baseMon = futureMonday(25);

test('Araç Durumu 1: "Bakımda" (maintenance) ve "Pasif" (passive) durumundaki araçlar kiralanamaz, aktifleştirilince kiralanabilir', () => {
  const ov = store.adminOverview();
  const ankara = ov.locations.find((l) => l.name === 'Ankara Esenboğa');
  // Ankara'da Togg T10X veya Audi e-tron GT (tek araçlık model)
  const targetVeh = ov.vehicles.find(
    (v) => v.location_id === ankara.id && v.category === 'Elektrikli GT' && v.status === 'active'
  );
  assert.ok(targetVeh, 'Test için aktif elektrikli araç bulunmalı');
  const modelObj = ov.models.find((m) => m.name === targetVeh.model);

  const p = iso(addDays(baseMon, 2));
  const d = iso(addDays(baseMon, 5));

  // 1) "Bakımda" durumuna al -> müsaitlik 0 olmalı ve kiralama 409 fırlatmalı
  store.setVehicleStatus(targetVeh.id, 'maintenance');
  let av = store.availability({ location: ankara.id, pickup: p, dropoff: d });
  assert.equal(av.models.find((m) => m.id === modelObj.id).available, 0);
  assert.throws(
    () =>
      store.createReservation({
        fullname: 'Bakım Testi',
        phone: nextPhone(),
        location: ankara.id,
        category: 'elektrikli',
        model: modelObj.id,
        pickup: p,
        dropoff: d,
        payment_method: 'pay_at_pickup'
      }),
    (err) => err.status === 409
  );

  // 2) "Pasif" (passive) durumuna al -> müsaitlik yine 0 olmalı ve kiralama 409 fırlatmalı
  store.setVehicleStatus(targetVeh.id, 'passive');
  av = store.availability({ location: ankara.id, pickup: p, dropoff: d });
  assert.equal(av.models.find((m) => m.id === modelObj.id).available, 0);
  assert.throws(
    () =>
      store.createReservation({
        fullname: 'Pasif Testi',
        phone: nextPhone(),
        location: ankara.id,
        category: 'elektrikli',
        model: modelObj.id,
        pickup: p,
        dropoff: d,
        payment_method: 'pay_at_pickup'
      }),
    (err) => err.status === 409
  );

  // 3) Tekrar "Müsait" (active) durumuna döndür -> kiralama başarılı olmalı
  store.setVehicleStatus(targetVeh.id, 'active');
  av = store.availability({ location: ankara.id, pickup: p, dropoff: d });
  assert.equal(av.models.find((m) => m.id === modelObj.id).available, 1);

  const res = store.createReservation({
    fullname: 'Aktif Müşteri',
    phone: nextPhone(),
    location: ankara.id,
    category: 'elektrikli',
    model: modelObj.id,
    pickup: p,
    dropoff: d,
    payment_method: 'pay_at_pickup'
  });
  assert.equal(res.reservation.plate, targetVeh.plate);
  store.cancel({ code: res.reservation.code }, true);
});

test('Araç Durumu 2: Bugün "Kirada" (aktif kiralaması devam eden) araç başka müşteriye verilemez ve kiradayken bakıma/pasife alınamaz', () => {
  const today = new Date();
  const p = iso(today);
  const d = iso(addDays(today, 3));

  const ov = store.adminOverview();
  const izmir = ov.locations.find((l) => l.name === 'İzmir Adnan Menderes');
  const luksModel = ov.models.find((m) => m.category === 'luks');

  const activeRental = store.createReservation({
    fullname: 'Kiradaki Sürücü',
    phone: nextPhone(),
    location: izmir.id,
    category: 'luks',
    model: luksModel.id,
    pickup: p,
    dropoff: d,
    payment_method: 'pay_at_pickup'
  });

  // Admin özetinde araç "Bugün Kirada" (rented_today == 1) görünmeli
  const ovDuring = store.adminOverview();
  const rentedVeh = ovDuring.vehicles.find((v) => v.plate === activeRental.reservation.plate);
  assert.ok(rentedVeh.rented_today, 'Araç bugün kirada olarak işaretlenmeli');

  // Kiradaki aracı aynı tarihlerde başka müşteri kiralayamaz
  assert.throws(
    () =>
      store.createReservation({
        fullname: 'İkinci Sürücü',
        phone: nextPhone(),
        location: izmir.id,
        category: 'luks',
        model: luksModel.id,
        pickup: p,
        dropoff: d,
        payment_method: 'pay_at_pickup'
      }),
    (err) => err.status === 409
  );

  // Halihazırda müşteride (kirada) olan araç bakıma veya pasife alınmaya çalışılırsa 409 ile engellenmeli
  assert.throws(
    () => store.setVehicleStatus(rentedVeh.id, 'maintenance'),
    (err) => err.status === 409,
    'Bugün kirada olan araç müşterideyken bakıma alınamamalı'
  );
  assert.throws(
    () => store.setVehicleStatus(rentedVeh.id, 'passive'),
    (err) => err.status === 409,
    'Bugün kirada olan araç müşterideyken pasife alınamamalı'
  );

  // Kiralama iptal edildiğinde araç anında tekrar "Müsait" durumuna dönmeli
  store.cancel({ code: activeRental.reservation.code }, true);
  const ovAfterCancel = store.adminOverview();
  const freedVeh = ovAfterCancel.vehicles.find((v) => v.id === rentedVeh.id);
  assert.ok(!freedVeh.rented_today, 'İptal sonrası araç bugün kirada görünmemeli');
  assert.equal(freedVeh.status, 'active');
});

test('Araç Durumu 3: Kiralama tamamlandığında (completeReservation) araç anında "Müsait" durumuna döner ve yeniden kiralanabilir', () => {
  const today = new Date();
  const p = iso(today);
  const d = iso(addDays(today, 4));

  const ov = store.adminOverview();
  const sabiha = ov.locations.find((l) => l.name === 'Sabiha Gökçen Havalimanı');
  const cabrioModel = ov.models.find((m) => m.category === 'luks');

  const r1 = store.createReservation({
    fullname: 'Erken Teslim Müşterisi',
    phone: nextPhone(),
    location: sabiha.id,
    category: 'luks',
    model: cabrioModel.id,
    pickup: p,
    dropoff: d,
    payment_method: 'pay_at_pickup'
  });

  // Tamamlanmadan önce müsaitlik 0
  assert.equal(
    store.availability({ location: sabiha.id, pickup: p, dropoff: d }).models.find((m) => m.id === cabrioModel.id).available,
    0
  );

  // Kiralama tamamlandı olarak işaretlenir
  const completed = store.completeReservation(r1.reservation.code);
  assert.equal(completed.status, 'completed');

  // Araç tekrar "Müsait" durumuna dönmeli (hem rented_today == 0 hem aynı tarihlere yeni kiralama açık)
  const ovAfter = store.adminOverview();
  const veh = ovAfter.vehicles.find((v) => v.plate === r1.reservation.plate);
  assert.ok(!veh.rented_today, 'Tamamlanan kiralama sonrası araç kirada görünmemeli');

  const avAfter = store.availability({ location: sabiha.id, pickup: p, dropoff: d });
  assert.equal(avAfter.models.find((m) => m.id === cabrioModel.id).available, 1);

  const r2 = store.createReservation({
    fullname: 'Yeni Müşteri',
    phone: nextPhone(),
    location: sabiha.id,
    category: 'luks',
    model: cabrioModel.id,
    pickup: p,
    dropoff: d,
    payment_method: 'pay_at_pickup'
  });
  assert.equal(r2.reservation.plate, r1.reservation.plate);
});

