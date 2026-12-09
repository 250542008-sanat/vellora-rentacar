'use strict';
/**
 * AŞAMA 2.5 — Doğrulama (Validation), Kimlik/Ehliyet/Plaka Formatları ve Yetkilendirme (Auth) Testleri
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  store,
  iso,
  addDays,
  futureMonday,
  generateValidTc,
  nextPhone,
  createTestHttpClient,
  ADMIN_USER,
  ADMIN_PASS
} = require('./helpers/test-env');

const baseMon = futureMonday(35);

function validPayload(overrides = {}) {
  return Object.assign(
    {
      fullname: 'Zeynep Karahan',
      phone: nextPhone(),
      email: 'zeynep.karahan@example.com',
      location: 1,
      category: 'ekonomik',
      pickup: iso(baseMon),
      dropoff: iso(addDays(baseMon, 2)),
      payment_method: 'pay_at_pickup'
    },
    overrides
  );
}

test('Doğrulama 1: Eksik zorunlu alanlar ve geçersiz müşteri ad/telefon/e-posta formatları 400 ile reddedilir', () => {
  // Zorunlu alanların eksikliği
  for (const field of ['fullname', 'phone', 'location', 'category', 'pickup', 'dropoff']) {
    const p = validPayload();
    delete p[field];
    assert.throws(
      () => store.createReservation(p),
      (err) => err.status === 400,
      `Zorunlu alan eksikliği reddedilmeliydi: ${field}`
    );
  }

  // Rakam veya sembollerden oluşan sahte isimler reddedilmeli
  for (const badName of ['Tekİsim', 'A B', '123 456', '$$$ @@@', '<script> alert(1)</script>']) {
    assert.throws(
      () => store.createReservation(validPayload({ fullname: badName })),
      (err) => err.status === 400,
      `Geçersiz ad soyad reddedilmeliydi: ${badName}`
    );
  }

  // Geçersiz telefon numaraları (sabit hat, eksik hane, harf)
  for (const badPhone of ['0212 333 44 55', '0532 111 22', '0532111223344', 'telefon_yok', '00000000000']) {
    assert.throws(
      () => store.createReservation(validPayload({ phone: badPhone })),
      (err) => err.status === 400,
      `Geçersiz telefon reddedilmeliydi: ${badPhone}`
    );
  }

  // Geçersiz e-posta formatları ('a@...' dahil!)
  for (const badMail of ['a@...', 'test@..com', 'sadece_metin', '@domain.com', 'user@domain.', 'user name@test.com']) {
    assert.throws(
      () => store.createReservation(validPayload({ email: badMail })),
      (err) => err.status === 400,
      `Geçersiz e-posta reddedilmeliydi: ${badMail}`
    );
  }
});

test('Doğrulama 2: TC Kimlik No, Ehliyet No ve Sürücü Yaş/Deneyim sınırları doğru denetlenir', () => {
  // Geçersiz TC Kimlik numaraları (0 ile başlayan, 11 haneden kısa/uzun, algoritma/checksum hatalı)
  for (const badTc of ['12345', '01234567890', '12345678901', '11111111111', 'ABCDEFGHIJK']) {
    assert.throws(
      () => store.createReservation(validPayload({ tc_no: badTc })),
      (err) => err.status === 400,
      `Geçersiz TC Kimlik No reddedilmeliydi: ${badTc}`
    );
  }

  // Geçersiz ehliyet numarası / 21 yaş altı sürücü / 2 yıldan az ehliyet süresi
  assert.throws(
    () => store.createReservation(validPayload({ license_no: 'A!' })),
    (err) => err.status === 400,
    'Geçersiz ehliyet numarası reddedilmeli'
  );
  assert.throws(
    () => store.createReservation(validPayload({ driver_age: 19 })),
    (err) => err.status === 400,
    '21 yaş altı sürücü reddedilmeli'
  );
  assert.throws(
    () => store.createReservation(validPayload({ license_years: 1 })),
    (err) => err.status === 400,
    '2 yıldan az ehliyet süresi reddedilmeli'
  );

  // Geçerli TC Kimlik + Ehliyet + Yaş ile başarılı olmalı
  const ok = store.createReservation(
    validPayload({
      tc_no: generateValidTc('250542008'),
      license_no: 'TR-23-984512',
      driver_age: 26,
      license_years: 5
    })
  );
  assert.equal(ok.reservation.status, 'active');
});

test('Doğrulama 3: Geçersiz Türkiye il kodlu veya sıfır seri numaralı plakalar (00 AAA 00, 99 ZZZ 999) reddedilir', () => {
  const modelId = store.bootstrap().models[0].id;
  const invalidPlates = ['00 VLR 101', '82 ABC 123', '99 ZZZ 999', '23 VLR 00', '34 AB 0000', 'GECERSIZ'];

  for (const badPlate of invalidPlates) {
    assert.throws(
      () => store.addVehicle({ model_id: modelId, location_id: 1, plate: badPlate, year: 2025 }),
      (err) => err.status === 400,
      `Geçersiz Türkiye plakası reddedilmeliydi: ${badPlate}`
    );
  }
});

test('Doğrulama 4: Kartsız online ödeme istismarı engellenir (payment_method boşken "paid" online_card olamaz)', () => {
  // payment_method: 'online_card' gönderilip kart bilgileri verilmezse 400 dönmeli
  assert.throws(
    () =>
      store.createReservation(
        validPayload({
          payment_method: 'online_card'
        })
      ),
    (err) => err.status === 400
  );

  // payment_method hiç gönderilmediğinde rezervasyon kartsız şekilde 'paid' online_card olarak işaretlenmemeli!
  const p = validPayload();
  delete p.payment_method;
  const res = store.createReservation(p);
  assert.notEqual(
    res.reservation.payment_status,
    'paid',
    'Kart bilgisi olmadan oluşturulan rezervasyon ödenmiş (paid) sayılmamalı'
  );
});

test('Yetkilendirme & Güvenlik (HTTP API): Yetkisiz admin erişimleri 401 döner; bozuk JSON/null/cookie girdileri sunucuyu 500 ile çökertmez', async () => {
  const client = await createTestHttpClient();
  try {
    // 1) Tüm admin okuma/yazma/silme/güncelleme endpoint'leri oturumsuz istekte 401 dönmeli
    const protectedCalls = [
      ['GET', '/api/admin/me', undefined],
      ['GET', '/api/admin/overview', undefined],
      ['POST', '/api/admin/vehicles', { model_id: 1, location_id: 1, plate: '23 VLR 777', year: 2025 }],
      ['POST', '/api/admin/vehicles/1/status', { status: 'maintenance' }],
      ['POST', '/api/admin/vehicles/1/delete', {}],
      ['POST', '/api/admin/locations', { name: 'Yetkisiz Şube', city: 'Elazığ' }],
      ['POST', '/api/admin/locations/1/delete', {}],
      ['POST', '/api/admin/categories/1/price', { daily_price: 999 }],
      ['POST', '/api/admin/messages/1/delete', {}],
      ['POST', '/api/admin/reservations/VL-TEST01/pay', {}],
      ['POST', '/api/admin/reservations/VL-TEST01/cancel', {}]
    ];

    for (const [method, urlPath, payload] of protectedCalls) {
      const res = await client.request(method, urlPath, payload, {
        Cookie: 'vellora_admin=sahte_token_123456'
      });
      assert.equal(res.status, 401, `${method} ${urlPath} yetkisiz erişimde 401 dönmeliydi, dönen: ${res.status}`);
    }

    // 2) Bozuk yüzdeli Cookie (%E0%A4%A) URIError ile 500 vermemeli, 401 dönmeli!
    const badCookieRes = await client.get('/api/admin/overview', {
      Cookie: 'vellora_admin=%E0%A4%A'
    });
    assert.equal(badCookieRes.status, 401, 'Bozuk kodlanmış çerez sunucuyu 500 ile çökertmemeli');

    // 3) JSON gövdesi olarak "null", "123" veya { toString: 1 } gönderildiğinde 500 yerine 400/401 dönmeli!
    for (const rawBody of ['null', '123', '"string"', '{"fullname":{"toString":1}}']) {
      const rQuote = await client.request('POST', '/api/quote', rawBody);
      assert.equal(rQuote.status, 400, `POST /api/quote (${rawBody}) 500 vermemeli, 400 dönmeli (dönen: ${rQuote.status})`);

      const rRes = await client.request('POST', '/api/reservations', rawBody);
      assert.equal(rRes.status, 400, `POST /api/reservations (${rawBody}) 500 vermemeli, 400 dönmeli (dönen: ${rRes.status})`);
    }

    const badLoginObj = await client.post('/api/admin/login', { username: { toString: 1 }, password: 'x' });
    assert.ok([400, 401].includes(badLoginObj.status), 'Bozuk nesneli login isteği 500 vermemeli');

    // 4) Hatalı şifre 401, doğru şifre 200 + HttpOnly cookie, çıkış sonrası tekrar 401
    const wrongLogin = await client.post('/api/admin/login', { username: ADMIN_USER, password: 'yanlis_sifre' });
    assert.equal(wrongLogin.status, 401);

    const okLogin = await client.post('/api/admin/login', { username: ADMIN_USER, password: ADMIN_PASS });
    assert.equal(okLogin.status, 200);
    const setCookie = okLogin.headers['set-cookie'] && okLogin.headers['set-cookie'][0];
    assert.ok(setCookie && setCookie.includes('HttpOnly'), 'Oturum çerezi HttpOnly olmalı');
    const cookieHeader = setCookie.split(';')[0];

    const ovOk = await client.get('/api/admin/overview', { Cookie: cookieHeader });
    assert.equal(ovOk.status, 200);
    assert.ok(ovOk.json.stats.vehicles >= 100);

    const logoutRes = await client.post('/api/admin/logout', {}, { Cookie: cookieHeader });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await client.get('/api/admin/overview', { Cookie: cookieHeader });
    assert.equal(afterLogout.status, 401, 'Logout sonrası eski token geçersiz olmalı');
  } finally {
    await client.close();
  }
});

