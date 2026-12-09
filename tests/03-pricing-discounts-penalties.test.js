'use strict';
/**
 * AŞAMA 2.3 — Fiyat, İndirim, Geç Teslim Cezası, KDV ve Sınır Değer Testleri
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  store,
  iso,
  addDays,
  futureMonday,
  futureSaturday,
  nextPhone
} = require('./helpers/test-env');

const mon = futureMonday(18);
const sat = futureSaturday(18);

test('Fiyat 1: Günlük ücret çarpımı, günlük ekstralar ve tek seferlik ekstralar doğru toplanır; mükerrer ekstralar tekilleştirilir', () => {
  // hafta içi 4 gün SUV (1450/gün) + full kasko (250/gün) + seat (80/gün) + delivery (300 tek sefer)
  const q = store.quote({
    category: 'suv',
    pickup: iso(mon),
    dropoff: iso(addDays(mon, 4)),
    extras: ['full', 'seat', 'delivery', 'full'] // 'full' iki kez gönderildi, 1 kez sayılmalı
  });

  assert.equal(q.days, 4);
  assert.equal(q.daily_rate, 1450);
  assert.equal(q.daily_total, 1450 + 250 + 80);
  assert.equal(q.extras_total, 4 * (250 + 80) + 300);
  assert.equal(q.discount, 0);
  assert.equal(q.total, 4 * 1450 + 4 * 330 + 300);
});

test('Fiyat 2: Hafta sonu (%15) indirimi yalnızca günlük kiralama tabanına uygulanır, tek seferlik teslimat ücretini indirmez', () => {
  // Cumartesi başlayan 2 günlük ekonomik (650/gün) + bebek koltuğu (80/gün) + teslimat (300 tek sefer)
  const q = store.quote({
    category: 'ekonomik',
    pickup: iso(sat),
    dropoff: iso(addDays(sat, 2)),
    extras: ['seat', 'delivery']
  });

  const expectedRentalBase = 2 * (650 + 80); // 1460
  const expectedDiscount = Math.round(expectedRentalBase * 0.15); // 219
  assert.equal(q.weekend, true);
  assert.equal(q.discount, expectedDiscount);
  assert.equal(q.total, expectedRentalBase + 300 - expectedDiscount);
});

test('Fiyat 3: 7+ gün hafta içi uzun dönem kiralamalarda %10 indirim uygulanır (C# PricingEngine ile tam tutarlılık)', () => {
  // Pazartesi başlayan 7 günlük Prestige Sedan (1100/gün) -> 7 * 1100 = 7700, %10 uzun dönem indirimi = 770, net = 6930
  const q = store.quote({
    category: 'sedan',
    pickup: iso(mon),
    dropoff: iso(addDays(mon, 7)),
    extras: []
  });

  assert.equal(q.days, 7);
  assert.equal(q.weekend, false);
  assert.equal(q.discount, Math.round(7 * 1100 * 0.10), '7+ gün hafta içi kiralamada %10 uzun dönem indirimi uygulanmalı');
  assert.equal(q.total, 7 * 1100 - Math.round(7 * 1100 * 0.10));

  // Hafta sonu başlayan 7+ günde %15 hafta sonu indirimi geçerli olmalı, %15 + %10 üst üste binmemeli
  const qSatLong = store.quote({
    category: 'sedan',
    pickup: iso(sat),
    dropoff: iso(addDays(sat, 7)),
    extras: []
  });
  assert.equal(qSatLong.discount, Math.round(7 * 1100 * 0.15));
});

test('Fiyat 4: İlk rezervasyonu iptal edilen müşteri, yeni rezervasyonunda ücretsiz ek sürücü hakkını kaybetmez', () => {
  const phone = nextPhone();
  const r1 = store.createReservation({
    fullname: 'Elif Şahin',
    phone,
    location: 1,
    category: 'hibrit',
    pickup: iso(addDays(mon, 10)),
    dropoff: iso(addDays(mon, 12)),
    extras: ['driver'],
    payment_method: 'pay_at_pickup'
  });
  assert.equal(r1.quote.first_free, true);

  // Müşteri rezervasyonunu alıştan günler önce iptal etti (hiç araç kiralamadı)
  store.cancel({ code: r1.reservation.code, phone }, false);

  // Yeniden rezervasyon yaptığında ilk aktif kiralama hakkı korunmalı
  const qRetry = store.quote({
    category: 'hibrit',
    pickup: iso(addDays(mon, 14)),
    dropoff: iso(addDays(mon, 16)),
    extras: ['driver'],
    phone
  });
  assert.equal(qRetry.first_free, true, 'İptal edilmiş rezervasyon ilk kiralama hakkını yakmamalı');
});

test('Fiyat 5: KDV (%20) kırılımı ve geç teslim cezası (late_days) hesaplaması doğru çalışır', () => {
  const q = store.quote({
    category: 'sedan', // 1100 ₺/gün
    pickup: iso(mon),
    dropoff: iso(addDays(mon, 3)), // 3300 ₺ KDV dahil toplam
    extras: [],
    late_days: 2 // Günlük ücretin %150'si oranında geç teslim cezası: 2 * (1100 * 1.5) = 3300 ₺
  });

  // KDV (%20) iç yüzde hesabı: net + vat === total_with_penalty (veya kiralama toplamı)
  assert.equal(q.vat_rate, 0.20, 'KDV oranı %20 olarak raporlanmalı');
  assert.ok(Number.isInteger(q.vat_amount) && q.vat_amount > 0, 'KDV tutarı tam sayı ve pozitif olmalı');
  assert.equal(q.subtotal_excl_vat + q.vat_amount, q.total, 'KDV hariç tutar + KDV = Toplam tutar olmalı');

  assert.equal(q.late_days, 2);
  assert.equal(q.late_penalty, 2 * Math.round(1100 * 1.5), 'Geç teslim cezası günlük bedelin 1.5 katı üzerinden hesaplanmalı');
  assert.equal(q.total, 3 * 1100 + 2 * Math.round(1100 * 1.5));
});

test('Fiyat 6: Negatif fiyat, sıfır fiyat, dizi/boolean tip zorlaması ve %100 üstü veya negatif indirim girişleri reddedilir', () => {
  const catId = store.bootstrap().categories[0].id;

  // Negatif, sıfır, aşırı yüksek ve tip zorlamalı (Array/Boolean/Object/NaN) günlük fiyat girişleri
  const invalidPrices = [-500, -1, 0, 99, 50001, NaN, Infinity, '', null, true, false, [500], { value: 500 }, '500tl'];
  for (const badPrice of invalidPrices) {
    assert.throws(
      () => store.updateCategoryPrice(catId, badPrice),
      (err) => err.status === 400,
      `Geçersiz günlük fiyat reddedilmeliydi: ${JSON.stringify(badPrice)}`
    );
  }

  // Negatif veya %100'den büyük manuel indirim oranı / sabit indirim ve negatif geç teslim günü
  assert.throws(
    () =>
      store.quote({
        category: 'suv',
        pickup: iso(mon),
        dropoff: iso(addDays(mon, 2)),
        discount_percent: -15
      }),
    (err) => err.status === 400,
    'Negatif yüzde indirim reddedilmeli'
  );

  assert.throws(
    () =>
      store.quote({
        category: 'suv',
        pickup: iso(mon),
        dropoff: iso(addDays(mon, 2)),
        discount_percent: 120
      }),
    (err) => err.status === 400,
    '%100 üzeri yüzde indirim reddedilmeli'
  );

  assert.throws(
    () =>
      store.quote({
        category: 'suv',
        pickup: iso(mon),
        dropoff: iso(addDays(mon, 2)),
        discount_amount: -200
      }),
    (err) => err.status === 400,
    'Negatif sabit indirim reddedilmeli'
  );

  assert.throws(
    () =>
      store.quote({
        category: 'suv',
        pickup: iso(mon),
        dropoff: iso(addDays(mon, 2)), // 2 * 1450 = 2900 ₺
        discount_amount: 5000 // > toplam tutar (%100'den büyük sabit indirim!)
      }),
    (err) => err.status === 400,
    'Toplam tutarı aşan sabit indirim reddedilmeli'
  );

  assert.throws(
    () =>
      store.quote({
        category: 'suv',
        pickup: iso(mon),
        dropoff: iso(addDays(mon, 2)),
        late_days: -1
      }),
    (err) => err.status === 400,
    'Negatif geç teslim günü reddedilmeli'
  );
});

