/* Vellora - arayüz mantığı: veritabanından gelen veriyle çalışır */
(function () {
  'use strict';

  const V = window.Vellora;
  const I = window.VelloraI18n;
  const t = (k, v) => (I ? I.t(k, v) : k);
  const cName = (c) => (I ? I.catName(c) : (c ? c.name : ''));
  const cDesc = (c) => (I ? I.catDesc(c) : (c ? c.description : ''));
  const mColor = (col) => (I ? I.color(col) : col);
  const cTrans = (tr) => (I ? I.trans(tr) : tr);
  const cFuel = (fl) => (I ? I.fuel(fl) : fl);
  const exName = (e) => (I ? I.extraName(e) : e.name);
  const lName = (nm) => (I ? I.locName(nm) : nm);
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ---------- Küçük DOM yardımcısı (kullanıcı verisi hep textContent ile yazılır) ---------- */
  function el(tag, cls, text, attrs) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (attrs) Object.keys(attrs).forEach((k) => n.setAttribute(k, attrs[k]));
    return n;
  }
  function carImg(rawSrc, cls, alt, extraAttrs) {
    const attrs = Object.assign({ src: rawSrc || '', alt: alt != null ? alt : '' }, extraAttrs || {});
    return el('img', cls, null, attrs);
  }
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const debounce = (fn, ms) => { let t; return function () { clearTimeout(t); const a = arguments; t = setTimeout(() => fn.apply(null, a), ms); }; };

  /* ---------- Navbar ---------- */
  const nav = $('#navbar');
  window.addEventListener('scroll', () => nav.classList.toggle('scrolled', window.scrollY > 10), { passive: true });

  /* ---------- Hero: hafif GPU fare derinlik paralaksı (ana iş parçacığını yormaz) ---------- */
  const heroSec = $('#filo');
  const heroBg = $('.hero-stage') || $('.hero-bg');
  if (heroSec && heroBg && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let rafId = 0, tx = 0, ty = 0;
    heroSec.addEventListener('pointermove', (e) => {
      const r = heroSec.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * -10;
      ty = ((e.clientY - r.top) / r.height - 0.5) * -6;
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          heroBg.style.setProperty('--hx', tx.toFixed(1) + 'px');
          heroBg.style.setProperty('--hy', ty.toFixed(1) + 'px');
          rafId = 0;
        });
      }
    }, { passive: true });
    heroSec.addEventListener('pointerleave', () => {
      heroBg.style.setProperty('--hx', '0px');
      heroBg.style.setProperty('--hy', '0px');
    }, { passive: true });
  }
  const toggle = $('#menu-toggle');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  $$('.navlink').forEach((a) => a.addEventListener('click', () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }));

  /* ---------- Scroll reveal ---------- */
  const revealTargets = $$('.featured-wrap, .promo, .pk-header, .pk-track-wrap, .srv-track-wrap, .pblog-hero-slider, .pblog-showcase-wrap, .feature, .booking-form, .support-form, .support-info, .faq-list, .faq-cta, .section-title, .section-sub');
  revealTargets.forEach((n) => n.classList.add('reveal'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
    }), { threshold: 0.05 });
    revealTargets.forEach((n) => io.observe(n));
  } else {
    revealTargets.forEach((n) => n.classList.add('visible'));
  }

  /* ---------- Ortak pencere (modal) ---------- */
  const modal = $('#modal');
  const modalBody = $('#modal-body');
  let lastFocus = null;

  function openModal(node, wide) {
    if (modal.hidden) lastFocus = document.activeElement;
    modalBody.innerHTML = '';
    modalBody.appendChild(node);
    modal.classList.toggle('wide', !!wide);
    modal.hidden = false;
    document.body.classList.add('no-scroll');
    const first = modal.querySelector('input, textarea, button:not(.modal-x), a');
    (first || $('#modal-close')).focus();
  }
  function closeModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('no-scroll');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  V.closeModal = closeModal;
  $('#modal-close').addEventListener('click', closeModal);
  $('.modal-backdrop', modal).addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  function modalTitle(text) { const h = el('h2', 'modal-title', text, { id: 'modal-title' }); return h; }

  /* ---------- Veri yüklenemezse ---------- */
  function offline() {
    $('#offline-banner').hidden = false;
    $$('button[type=submit]').forEach((b) => { b.disabled = true; });
  }

  /* ---------- Rezervasyon formu: seçici ve alanlar ---------- */
  const form = $('#booking-form');
  const carSel = $('#car');
  const modelSel = $('#model');
  const locSel = $('#location');
  const pickup = $('#pickup');
  const dropoff = $('#dropoff');
  const msg = $('#form-msg');
  const MINE = 'vellora_mine';

  const today = new Date();
  pickup.min = iso(today);
  dropoff.min = iso(today);

  function carLabel(c, avail) {
    return cName(c) + ' · ' + V.fmt(c.daily_price) + t('perDayShort') + (avail === 0 ? t('notAvail') : '');
  }

  function renderLocationOptions() {
    const cur = locSel.value;
    locSel.innerHTML = '';
    locSel.appendChild(el('option', null, t('optChoose'), { value: '' }));
    V.locations.forEach((l) => locSel.appendChild(el('option', null, lName(l.name), { value: l.id })));
    locSel.value = cur;
  }

  function renderExtraCheckboxes() {
    const prevChecked = new Set(selectedExtras());
    const box = $('#extras');
    box.innerHTML = '';
    V.extras.forEach((e) => {
      const lab = el('label', 'check');
      const inp = el('input', null, null, { type: 'checkbox', id: 'extra-' + e.key, 'data-key': e.key });
      inp.checked = prevChecked.has(e.key);
      lab.appendChild(inp);
      lab.appendChild(document.createTextNode(' ' + exName(e) + ' '));
      lab.appendChild(el('em', null, '+' + V.fmt(e.price) + (e.per === 'day' ? t('perDayShort') : t('onceFee'))));
      inp.addEventListener('change', () => {
        if (e.key === 'delivery') $('#address-field').hidden = !inp.checked;
        if (syncServicesHook) syncServicesHook();
        refreshQuote();
      });
      box.appendChild(lab);
    });
    $('#address-field').hidden = !prevChecked.has('delivery');
  }

  function fillPrices() {
    $$('[data-price]').forEach((n) => { const c = V.cat(n.dataset.price); if (c) n.textContent = V.fmt(c.daily_price); });
    $$('[data-extra-price]').forEach((n) => {
      const e = V.extras.filter((x) => x.key === n.dataset.extraPrice)[0];
      if (e) n.textContent = V.fmt(e.price);
    });
  }

  function fillStatic() {
    renderLocationOptions();
    V.categories.forEach((c) => carSel.appendChild(el('option', null, carLabel(c), { value: c.slug })));
    renderExtraCheckboxes();
    fillPrices();

    // İstatistikler ve sayaç animasyonu
    $$('[data-stat]').forEach((n) => { n.dataset.count = V.stats[n.dataset.stat] || 0; });
    const counters = $$('.feature-num');
    const run = (n) => {
      const end = +n.dataset.count; let start = null;
      const step = (ts) => {
        if (start === null) start = ts;
        const p = Math.min((ts - start) / 1200, 1);
        n.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    $$('.feature-num').forEach((n) => {
      if (n.dataset.stat === 'vehicles') n.nextElementSibling.textContent = '+';
    });
    if ('IntersectionObserver' in window) {
      const co = new IntersectionObserver((entries) => entries.forEach((e) => {
        if (e.isIntersecting) { run(e.target); co.unobserve(e.target); }
      }), { threshold: 0.6 });
      counters.forEach((c) => co.observe(c));
    } else {
      counters.forEach((c) => { c.textContent = c.dataset.count; });
    }
  }

  function selectedExtras() { return $$('#extras input:checked').map((i) => i.dataset.key); }
  function datesOk() { return pickup.value && dropoff.value && dropoff.value > pickup.value; }
  const isValidTrPhone = (v) => /^(905|05|5)\d{9}$/.test(String(v || '').replace(/\D/g, ''));
  const phoneLooksValid = () => isValidTrPhone($('#phone').value);

  /* Müsaitlik (sınıf ve model bazında) */
  let availSeq = 0;
  let avail = null; // { cats: {slug: adet}, models: {id: adet} } - tarih/nokta seçilmediyse null
  const soldOut = (n) => avail !== null && n === 0;

  function renderCarOptions() {
    V.categories.forEach((c, i) => {
      const o = carSel.options[i + 1];
      const a = avail ? avail.cats[c.slug] : undefined;
      o.textContent = carLabel(c, a);
      o.disabled = soldOut(a);
    });
  }

  function renderModelOptions(keep) {
    const slug = carSel.value;
    const cur = keep !== undefined ? String(keep) : modelSel.value;
    modelSel.innerHTML = '';
    if (!slug) {
      modelSel.appendChild(el('option', null, t('optPickClassFirst'), { value: '' }));
      modelSel.disabled = true;
      showPreview();
      return;
    }
    modelSel.disabled = false;
    modelSel.appendChild(el('option', null, t('optAnyModel'), { value: '' }));
    const list = V.modelsOf(slug);
    list.forEach((m) => {
      const a = avail ? avail.models[m.id] : undefined;
      const o = el('option', null, m.name + ' · ' + mColor(m.color) + (soldOut(a) ? t('notAvail') : ''), { value: m.id });
      o.disabled = soldOut(a);
      modelSel.appendChild(o);
    });
    const ok = list.some((m) => String(m.id) === cur && !soldOut(avail ? avail.models[m.id] : undefined));
    modelSel.value = ok ? cur : '';
    showPreview();
  }

  function showPreview() {
    const box = $('#model-preview');
    box.innerHTML = '';
    const c = V.cat(carSel.value);
    if (!c) { box.hidden = true; return; }
    const m = V.model(modelSel.value);
    box.appendChild(carImg((m || c).image, null, m ? m.name : cName(c)));
    const tx = el('div', 'mp-info');
    tx.appendChild(el('strong', null, m ? m.name : t('classSuffix', { name: cName(c) })));
    tx.appendChild(el('span', null, m ? cName(c) + ' · ' + mColor(m.color) + ' · ' + V.fmt(c.daily_price) + t('perDayShort') : t('previewAnyNote', { p: V.fmt(c.daily_price) })));
    tx.appendChild(el('span', null, t('seatsUnit', { n: c.seats }) + ' · ' + t('bagsUnit', { n: c.bags }) + ' · ' + cTrans(c.transmission) + ' · ' + cFuel(c.fuel)));
    box.appendChild(tx);
    box.hidden = false;
  }

  function updateHint() {
    const hint = $('#avail-hint');
    if (!avail) { hint.className = 'hint hint-wide'; hint.textContent = t('hintDefault'); return; }
    const mid = modelSel.value;
    if (mid) {
      hint.className = 'hint hint-wide ok';
      hint.textContent = t('hintModelAvail', { n: avail.models[mid] });
    } else if (carSel.value) {
      hint.className = 'hint hint-wide ok';
      hint.textContent = t('hintClassAvail', { n: avail.cats[carSel.value] });
    } else {
      const n = Object.keys(avail.cats).filter((k) => avail.cats[k] > 0).length;
      hint.className = 'hint hint-wide';
      hint.textContent = n ? t('hintManyAvail', { n: n }) : t('hintNoneAvail');
    }
  }

  function chosenLocObj() {
    return V.locations.filter((l) => String(l.id) === String(locSel.value))[0] || null;
  }
  function backendLocationId() {
    const l = chosenLocObj();
    return l && l.proxyId ? l.proxyId : locSel.value;
  }

  function refreshAvailability() {
    if (!locSel.value || !datesOk()) {
      avail = null;
      renderCarOptions(); renderModelOptions(); updateHint();
      return;
    }
    const seq = ++availSeq;
    V.get('/api/availability?location=' + encodeURIComponent(backendLocationId()) + '&pickup=' + pickup.value + '&dropoff=' + dropoff.value)
      .then((res) => {
        if (seq !== availSeq) return;
        avail = { cats: {}, models: {} };
        res.categories.forEach((r) => { avail.cats[r.slug] = r.available; });
        res.models.forEach((r) => { avail.models[r.id] = r.available; });
        if (soldOut(avail.cats[carSel.value])) carSel.value = '';
        renderCarOptions(); renderModelOptions(); updateHint();
        refreshQuote();
      })
      .catch((e) => { if (seq === availSeq) { const h = $('#avail-hint'); h.className = 'hint hint-wide err'; h.textContent = errStr(e); } });
  }

  /* Fiyat teklifi */
  let quoteSeq = 0;
  function showQuote(q, note, noteErr) {
    $('#sum-days').textContent = q ? t('daysUnit', { n: q.days }) : '–';
    $('#sum-daily').textContent = q ? V.fmt(q.daily_total) : '–';
    $('#sum-total').textContent = q ? V.fmt(q.total) : '–';
    $('#sum-discount-box').hidden = !(q && q.discount > 0);
    if (q && q.discount > 0) $('#sum-discount').textContent = '−' + V.fmt(q.discount);
    const n = $('#sum-note');
    n.textContent = note || '';
    n.className = 'sum-note' + (noteErr ? ' err' : '');
  }
  function refreshQuote() {
    if (!carSel.value || !datesOk()) { showQuote(null, ''); return; }
    const seq = ++quoteSeq;
    V.post('/api/quote', { category: carSel.value, model: modelSel.value, pickup: pickup.value, dropoff: dropoff.value, extras: selectedExtras(), phone: phoneLooksValid() ? $('#phone').value : '' })
      .then((q) => {
        if (seq !== quoteSeq) return;
        const notes = [];
        if (q.first_free) notes.push(t('noteFirstFree'));
        else if (selectedExtras().indexOf('driver') > -1 && !phoneLooksValid()) notes.push(t('noteEnterPhone'));
        if (q.weekend) notes.push(t('noteWeekendApplied'));
        if (q.lines.some((l) => l.key === 'delivery')) notes.push(t('noteDeliveryIncluded'));
        showQuote(q, notes.join(' '));
      })
      .catch((e) => { if (seq === quoteSeq) showQuote(null, errStr(e), true); });
  }

  pickup.addEventListener('change', () => {
    if (pickup.value) {
      const next = new Date(pickup.value + 'T00:00:00');
      next.setDate(next.getDate() + 1);
      dropoff.min = iso(next);
      if (dropoff.value && dropoff.value < dropoff.min) dropoff.value = '';
    }
    refreshAvailability(); refreshQuote();
  });
  dropoff.addEventListener('change', () => { refreshAvailability(); refreshQuote(); });
  locSel.addEventListener('change', refreshAvailability);
  carSel.addEventListener('change', () => { renderModelOptions(''); updateHint(); refreshQuote(); });
  modelSel.addEventListener('change', () => { showPreview(); updateHint(); refreshQuote(); });
  $('#phone').addEventListener('input', debounce(refreshQuote, 400));

  // Sınıf (ve istenirse model) seçer; rezervasyon formuna hazırlar
  function selectCar(slug, modelId) {
    if (!V.cat(slug)) return;
    const o = Array.from(carSel.options).filter((x) => x.value === slug)[0];
    if (o && o.disabled) o.disabled = false;
    carSel.value = slug;
    setError('car', '');
    renderModelOptions(modelId || '');
    refreshAvailability(); refreshQuote();
  }
  V.selectCar = selectCar;
  $$('[data-book]').forEach((a) => a.addEventListener('click', () => selectCar(a.dataset.book)));

  /* ---------- Ödeme Yöntemi & Canlı Kart Görseli ---------- */
  const payMethodInput = $('#payment-method');
  const payMethod = () => (payMethodInput ? payMethodInput.value : 'online_card');
  const errStr = (e) => (I && I.errMsg ? I.errMsg(e && e.message) : (e && e.message) || '');

  function detectBrand(digits) {
    if (/^4/.test(digits)) return 'VISA';
    if (/^(5[1-5]|2[2-7])/.test(digits)) return 'MASTERCARD';
    if (/^(9792|65)/.test(digits)) return 'TROY';
    if (/^3[47]/.test(digits)) return 'AMEX';
    return 'VELLORA PAY';
  }

  function resetCardPreview() {
    if ($('#card-preview-num')) $('#card-preview-num').textContent = '•••• •••• •••• ••••';
    if ($('#card-preview-holder')) $('#card-preview-holder').textContent = t('cardVisHolderDef');
    if ($('#card-preview-exp')) $('#card-preview-exp').textContent = t('cardVisExpDef');
    if ($('#card-brand-badge')) $('#card-brand-badge').textContent = 'VELLORA PAY';
  }

  function setPaymentMode(mode) {
    if (!payMethodInput) return;
    payMethodInput.value = mode === 'pay_at_pickup' ? 'pay_at_pickup' : 'online_card';
    const isOnline = payMethodInput.value === 'online_card';
    $$('.pay-method-btn').forEach((b) => {
      const on = b.dataset.pay === payMethodInput.value;
      b.classList.toggle('active', on);
      b.setAttribute('aria-checked', String(on));
    });
    if ($('#online-card-panel')) $('#online-card-panel').hidden = !isOnline;
    if ($('#pickup-pos-panel')) $('#pickup-pos-panel').hidden = isOnline;
    if (!isOnline) {
      ['card-holder', 'card-number', 'card-expiry', 'card-cvv'].forEach((k) => setError(k, ''));
    }
  }

  $$('.pay-method-btn').forEach((b) => b.addEventListener('click', () => setPaymentMode(b.dataset.pay)));

  const cardNumInput = $('#card-number');
  if (cardNumInput) {
    cardNumInput.addEventListener('input', () => {
      const d = cardNumInput.value.replace(/\D/g, '').slice(0, 16);
      const grouped = d.replace(/(\d{4})(?=\d)/g, '$1 ');
      cardNumInput.value = grouped;
      if ($('#card-brand-badge')) $('#card-brand-badge').textContent = detectBrand(d);
      if ($('#card-preview-num')) {
        const padded = (d + '••••••••••••••••').slice(0, 16);
        $('#card-preview-num').textContent = padded.replace(/(.{4})(?=.)/g, '$1 ');
      }
    });
  }

  const cardHolderInput = $('#card-holder');
  if (cardHolderInput) {
    cardHolderInput.addEventListener('input', () => {
      const v = cardHolderInput.value.trim();
      if ($('#card-preview-holder')) $('#card-preview-holder').textContent = (v || t('cardVisHolderDef')).toUpperCase();
    });
  }

  $('#fullname').addEventListener('input', () => {
    if (cardHolderInput && !cardHolderInput.value.trim() && $('#card-preview-holder')) {
      const v = $('#fullname').value.trim();
      $('#card-preview-holder').textContent = (v || t('cardVisHolderDef')).toUpperCase();
    }
  });

  const cardExpInput = $('#card-expiry');
  if (cardExpInput) {
    cardExpInput.addEventListener('input', () => {
      let d = cardExpInput.value.replace(/\D/g, '').slice(0, 4);
      if (d.length >= 3) d = d.slice(0, 2) + '/' + d.slice(2);
      cardExpInput.value = d;
      if ($('#card-preview-exp')) $('#card-preview-exp').textContent = d || t('cardVisExpDef');
    });
  }

  function validateExpiry(v) {
    const m = v.trim().match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
    if (!m) return t('errCardExpiry');
    const mm = Number(m[1]), yy = 2000 + Number(m[2]);
    const now = new Date();
    if (yy < now.getFullYear() || (yy === now.getFullYear() && mm < (now.getMonth() + 1))) return t('errCardExpired');
    return '';
  }

  /* ---------- Doğrulama ---------- */
  const rules = {
    fullname: (v) => (v.trim().split(/\s+/).length >= 2 && v.trim().length >= 5 ? '' : t('errFullname')),
    phone: (v) => (isValidTrPhone(v) ? '' : t('errPhone')),
    email: (v) => (!v.trim() || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) ? '' : t('errEmail')),
    location: (v) => (v ? '' : t('errLocation')),
    car: (v) => (v ? '' : t('errCar')),
    pickup: (v) => (v ? '' : t('errPickup')),
    dropoff: (v) => (!v ? t('errDropoff') : (datesOk() ? '' : t('errDropoffOrder'))),
    address: (v) => (selectedExtras().indexOf('delivery') > -1 && v.trim().length < 8 ? t('errAddress') : ''),
    'card-holder': (v) => (payMethod() !== 'online_card' || (v.trim().split(/\s+/).length >= 2 && v.trim().length >= 5) ? '' : t('errCardHolder')),
    'card-number': (v) => (payMethod() !== 'online_card' || /^\d{16}$/.test(v.replace(/\D/g, '')) ? '' : t('errCardNumber')),
    'card-expiry': (v) => (payMethod() !== 'online_card' ? '' : validateExpiry(v)),
    'card-cvv': (v) => (payMethod() !== 'online_card' || /^\d{3,4}$/.test(v.replace(/\D/g, '')) ? '' : t('errCardCvv'))
  };
  function setError(name, err) {
    const input = document.getElementById(name);
    if (input && input.closest('.field')) input.closest('.field').classList.toggle('invalid', !!err);
    const small = document.querySelector('.error[data-for="' + name + '"]');
    if (small) small.textContent = err;
  }
  function validateField(name) {
    const node = document.getElementById(name);
    if (!node) return true;
    const err = rules[name](node.value);
    setError(name, err);
    return !err;
  }
  Object.keys(rules).forEach((name) => {
    const n = document.getElementById(name);
    if (!n) return;
    n.addEventListener('blur', () => validateField(name));
    if (n.tagName === 'SELECT' || n.type === 'date') {
      n.addEventListener('change', () => { if (n.closest('.field').classList.contains('invalid')) validateField(name); });
    }
  });

  /* ---------- Rezervasyon kartları & soft seri tipografisi ---------- */
  let syncServicesHook = null;
  function plateBadge(text) {
    const h = el('span', 'plate-soft');
    h.appendChild(el('i', 'plate-dot'));
    h.appendChild(el('span', 'plate-code', text || '23 VLR'));
    return h;
  }

  function row(label, value) {
    const d = el('div', 'res-row');
    d.appendChild(el('span', null, label));
    if (value && value.nodeType === 1) d.appendChild(value);
    else d.appendChild(el('strong', null, value));
    return d;
  }

  function resCard(r, opts) {
    opts = opts || {};
    const c = el('div', 'res-card' + (r.status === 'cancelled' ? ' is-cancelled' : ''));
    const head = el('div', 'res-head');
    head.appendChild(el('span', 'res-code', r.code));
    head.appendChild(el('span', 'res-badge ' + r.status, r.status === 'active' ? t('statusActive') : t('statusCancelled')));
    c.appendChild(head);
    if (r.image) c.appendChild(carImg(r.image, 'res-img', r.model));
    if (r.customer) c.appendChild(row(t('rowCustomer'), r.customer));
    const catObj = V.catByName ? V.catByName(r.category) : null;
    c.appendChild(row(t('rowVehicle'), (catObj ? cName(catObj) : r.category) + ' · ' + r.model + ' (' + mColor(r.color) + ', ' + r.year + ')'));
    c.appendChild(row(t('rowPlate'), plateBadge(r.plate)));
    c.appendChild(row(t('rowLocation'), lName(r.location)));
    c.appendChild(row(t('rowDate'), V.fmtDate(r.pickup) + ' 10:00 → ' + V.fmtDate(r.dropoff) + ' (' + t('daysUnit', { n: r.days }) + ')'));
    if (r.extras.length) c.appendChild(row(t('rowExtras'), r.extras.map((e) => exName(e) + (e.price === 0 ? t('freeTag') : '')).join(', ')));
    if (r.delivery_address) c.appendChild(row(t('rowAddress'), r.delivery_address));
    if (r.discount > 0) c.appendChild(row(t('rowDiscount'), '−' + V.fmt(r.discount)));
    c.appendChild(row(t('rowPayment'), I && I.payBadge ? I.payBadge(r) : t('payPaidOnline')));
    c.appendChild(row(t('rowTotal'), V.fmt(r.total)));
    if (opts.cancel && r.status === 'active') {
      const b = el('button', 'btn-cancel', t('cancelBtn'), { type: 'button' });
      if (!r.cancellable) {
        b.disabled = true;
        b.title = t('cancelExpiredNote');
        c.appendChild(b);
        c.appendChild(el('small', 'res-note', t('cancelExpiredNote')));
      } else {
        b.addEventListener('click', () => opts.cancel(r, b));
        c.appendChild(b);
        const locTag = I && I.lang() === 'en' ? 'en-GB' : (I && I.lang() === 'de' ? 'de-DE' : 'tr-TR');
        c.appendChild(el('small', 'res-note', t('cancelUntilNote', { d: new Date(r.cancel_deadline).toLocaleString(locTag, { dateStyle: 'medium', timeStyle: 'short' }) })));
      }
    }
    return c;
  }

  /* ---------- Kayıtlı rezervasyonlar (veritabanından okunur) ---------- */
  const loadMine = () => { try { return JSON.parse(localStorage.getItem(MINE)) || []; } catch (e) { return []; } };
  const saveMine = (l) => localStorage.setItem(MINE, JSON.stringify(l));
  function remember(code, phone) {
    const l = loadMine().filter((x) => x.code !== code);
    l.unshift({ code: code, phone: phone });
    saveMine(l.slice(0, 20));
  }

  function doCancel(r, btn, phone, done) {
    if (!window.confirm(t('cancelConfirm', { code: r.code }))) return;
    btn.disabled = true;
    V.post('/api/reservations/' + encodeURIComponent(r.code) + '/cancel', { phone: phone })
      .then(() => { done(); refreshAvailability(); })
      .catch((e) => { btn.disabled = false; window.alert(errStr(e)); });
  }

  function renderMine() {
    const items = loadMine();
    const box = $('#rezervasyonlarim');
    if (!items.length) { box.hidden = true; return Promise.resolve(); }
    return V.post('/api/reservations/mine', { items: items }).then((list) => {
      const found = {};
      list.forEach((r) => { found[r.code] = true; });
      const kept = items.filter((i) => found[i.code.toUpperCase()]);
      if (kept.length !== items.length) saveMine(kept);
      const ul = $('#booking-list');
      ul.innerHTML = '';
      box.hidden = list.length === 0;
      if (!box.hidden) $$('.reveal', box).forEach((n) => n.classList.add('visible'));
      list.forEach((r) => {
        const phone = (items.filter((i) => i.code.toUpperCase() === r.code)[0] || {}).phone;
        const li = el('li');
        li.appendChild(resCard(r, { cancel: (rr, b) => doCancel(rr, b, phone, renderMine) }));
        ul.appendChild(li);
      });
    }).catch(() => {});
  }

  /* ---------- Rezervasyon gönderimi ---------- */
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ok = Object.keys(rules).map(validateField).every(Boolean);
    msg.className = 'form-msg';
    $('#booking-result').hidden = true;
    if (!ok) { msg.textContent = t('errFixFields'); msg.classList.add('err'); return; }
    const btn = $('#submit-booking');
    btn.disabled = true; msg.textContent = t('savingBooking');
    const chosenLoc = chosenLocObj();
    V.post('/api/reservations', {
      fullname: $('#fullname').value, phone: $('#phone').value, email: $('#email').value,
      location: backendLocationId(), category: carSel.value, model: modelSel.value, pickup: pickup.value, dropoff: dropoff.value,
      extras: selectedExtras(), address: $('#address').value,
      payment_method: payMethod(),
      card_holder: cardHolderInput ? cardHolderInput.value : '',
      card_number: cardNumInput ? cardNumInput.value : '',
      card_expiry: cardExpInput ? cardExpInput.value : '',
      card_cvv: $('#card-cvv') ? $('#card-cvv').value : ''
    }).then((res) => {
      if (chosenLoc && chosenLoc.proxyId) res.reservation.location = chosenLoc.name;
      remember(res.reservation.code, $('#phone').value);
      msg.textContent = '';
      showResult(res);
      form.reset();
      setPaymentMode('online_card');
      resetCardPreview();
      dropoff.min = iso(today);
      $('#address-field').hidden = true;
      $$('.field').forEach((f) => f.classList.remove('invalid'));
      pickedCustomAcc.clear();
      renderModelOptions('');
      if (syncServicesHook) syncServicesHook();
      showQuote(null, '');
      refreshAvailability();
      renderMine();
      V.get('/api/bootstrap').then((d) => { V.stats = d.stats; }).catch(() => {});
    }).catch((err) => {
      msg.textContent = errStr(err); msg.classList.add('err');
      if (err.status === 409) refreshAvailability();
    }).then(() => { btn.disabled = false; });
  });

  let lastBookingRes = null;
  function showResult(res, scroll) {
    lastBookingRes = res;
    const box = $('#booking-result');
    box.innerHTML = '';
    box.appendChild(el('h3', null, t('resConfirmed')));
    box.appendChild(el('p', 'res-sub', t('resConfirmedSub')));
    box.appendChild(resCard(res.reservation));
    const notes = [];
    if (res.quote.first_free) notes.push(t('noteFirstFree'));
    if (res.quote.weekend) notes.push(t('noteWeekendApplied'));
    if (notes.length) box.appendChild(el('p', 'res-sub', notes.join(' ')));
    const copy = el('button', 'btn-ghost', t('copyCode'), { type: 'button' });
    copy.addEventListener('click', () => {
      const done = () => { copy.textContent = t('copiedCode'); };
      if (navigator.clipboard) navigator.clipboard.writeText(res.reservation.code).then(done, () => { copy.textContent = res.reservation.code; });
      else copy.textContent = res.reservation.code;
    });
    box.appendChild(copy);
    box.hidden = false;
    if (scroll !== false) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- Filo kataloğu (sınıflara göre sekmeler, model kartları) ---------- */
  let catTab = 'all';
  function goBook(slug, modelId) {
    selectCar(slug, modelId);
    document.getElementById('rezervasyon').scrollIntoView({ behavior: 'smooth' });
  }

  function renderCatalog() {
    const tabs = $('#catalog-tabs');
    tabs.innerHTML = '';
    [{ slug: 'all', name: t('allTab') }].concat(V.categories).forEach((c) => {
      const on = c.slug === catTab;
      const count = c.slug === 'all' ? V.models.length : V.modelsOf(c.slug).length;
      const b = el('button', 'tab' + (on ? ' active' : ''), null, { type: 'button', role: 'tab', id: 'tab-' + c.slug, 'aria-selected': String(on) });
      b.appendChild(document.createTextNode(c.slug === 'all' ? c.name : cName(c)));
      b.appendChild(el('span', 'tab-count', String(count)));
      b.addEventListener('click', () => { catTab = c.slug; renderCatalog(); });
      tabs.appendChild(b);
    });

    const grid = $('#catalog-grid');
    grid.innerHTML = '';
    V.models.filter((m) => catTab === 'all' || m.category === catTab).forEach((m) => {
      const c = V.cat(m.category);
      const card = el('article', 'car-card', null, { id: 'car-' + m.id });
      const pic = el('button', 'car-pic', null, { type: 'button', 'aria-label': m.name + ' ' + t('detailShort') });
      pic.appendChild(carImg(m.image, null, m.name, { loading: 'lazy' }));
      pic.addEventListener('click', () => openDetail(m.category, m.id));
      card.appendChild(pic);
      const body = el('div', 'car-body');
      const topRow = el('div', 'car-plate-row');
      topRow.appendChild(el('span', 'car-cat', cName(c)));
      topRow.appendChild(plateBadge('23 VLR ' + String(100 + m.id)));
      body.appendChild(topRow);
      body.appendChild(el('h3', 'car-name', m.name));
      body.appendChild(el('p', 'car-sub', mColor(m.color) + ' · ' + t('seatsUnit', { n: c.seats }) + ' · ' + cTrans(c.transmission) + ' · ' + cFuel(c.fuel)));
      const foot = el('div', 'car-foot');
      const price = el('div', 'car-price');
      price.appendChild(el('strong', null, V.fmt(c.daily_price)));
      price.appendChild(el('small', null, t('perDay')));
      foot.appendChild(price);
      const acts = el('div', 'car-actions');
      const d = el('button', 'btn-ghost btn-sm', t('detailShort'), { type: 'button', id: 'car-detail-' + m.id });
      d.addEventListener('click', () => openDetail(m.category, m.id));
      const k = el('button', 'btn-primary btn-sm', t('rentShort'), { type: 'button', id: 'car-book-' + m.id });
      k.addEventListener('click', () => goBook(m.category, m.id));
      acts.appendChild(d); acts.appendChild(k);
      foot.appendChild(acts);
      body.appendChild(foot);
      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  /* ---------- Araç detayı (sınıf veya belirli model) ---------- */
  function openDetail(slug, modelId) {
    const c = V.cat(slug);
    if (!c) return;
    const ms = V.modelsOf(slug);
    const m = modelId ? V.model(modelId) : (ms[0] || null);
    const title = m ? m.name : cName(c);
    const w = el('div', 'detail');
    w.appendChild(carImg((m || c).image, 'detail-img', title));
    const side = el('div', 'detail-side');
    side.appendChild(modalTitle(title));
    if (m) side.appendChild(el('p', 'detail-cat', t('classSuffix', { name: cName(c) }) + ' · ' + mColor(m.color)));
    const dp = el('div', 'detail-plate');
    dp.appendChild(plateBadge(m ? '23 VLR ' + String(100 + m.id) : '23 VELLORA'));
    side.appendChild(dp);
    side.appendChild(el('p', 'detail-price', V.fmt(c.daily_price) + t('perDay')));
    side.appendChild(el('p', 'detail-desc', cDesc(c)));
    const chips = el('div', 'chips');
    [t('seatsCapUnit', { n: c.seats }), t('bagsUnit', { n: c.bags }), cTrans(c.transmission), cFuel(c.fuel), t('fleetCountChip', { n: m ? m.fleet : c.fleet })].forEach((tx) => chips.appendChild(el('span', 'chip', tx)));
    side.appendChild(chips);

    if (ms.length > 1) {
      side.appendChild(el('p', 'detail-sub', t('modelsInClass', { name: cName(c) })));
      const th = el('div', 'thumbs');
      ms.forEach((x) => {
        const tb = el('button', 'thumb' + (m && m.id === x.id ? ' active' : ''), null, { type: 'button', title: x.name, 'aria-label': x.name });
        tb.appendChild(carImg(x.image, null, ''));
        tb.appendChild(el('span', null, x.name));
        tb.addEventListener('click', () => openDetail(slug, x.id));
        th.appendChild(tb);
      });
      side.appendChild(th);
    }
    side.appendChild(el('p', 'detail-note', t('detailNote')));
    const b = el('button', 'btn-primary', m ? t('bookThisModel') : t('bookThisClass'), { type: 'button', id: 'detail-book' });
    b.addEventListener('click', () => { closeModal(); goBook(slug, m ? m.id : ''); });
    side.appendChild(b);
    w.appendChild(side);
    openModal(w, true);
  }
  $$('[data-detail]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openDetail(a.dataset.detail); }));

  /* ---------- Arama ---------- */
  function openSearch() {
    const w = el('div', 'search');
    w.appendChild(modalTitle(t('searchTitle')));
    const inp = el('input', 'search-input', null, { type: 'search', id: 'search-input', placeholder: t('searchPh'), autocomplete: 'off', 'aria-label': t('searchTitle') });
    const list = el('div', 'search-list');
    w.appendChild(inp); w.appendChild(list);

    function render() {
      const q = inp.value.trim().toLocaleLowerCase('tr');
      list.innerHTML = '';
      const found = V.models.filter((m) => {
        const c = V.cat(m.category);
        const hay = (m.name + ' ' + m.color + ' ' + mColor(m.color) + ' ' + c.name + ' ' + cName(c) + ' ' + c.slug + ' ' + c.description + ' ' + cDesc(c) + ' ' + c.fuel + ' ' + cFuel(c.fuel) + ' ' + c.transmission + ' ' + cTrans(c.transmission) + ' ' + c.seats + ' ' + c.daily_price).toLocaleLowerCase('tr');
        return q.split(/\s+/).every((tk) => hay.indexOf(tk) > -1);
      });
      if (!found.length) { list.appendChild(el('p', 'search-empty', t('searchEmpty'))); return; }
      found.forEach((m) => {
        const c = V.cat(m.category);
        const b = el('button', 'search-row', null, { type: 'button', id: 'search-' + m.id });
        b.appendChild(carImg(m.image, null, ''));
        const tx = el('span', 'search-text');
        tx.appendChild(el('strong', null, m.name));
        tx.appendChild(el('small', null, cName(c) + ' · ' + mColor(m.color) + ' · ' + t('seatsUnit', { n: c.seats }) + ' · ' + cTrans(c.transmission) + ' · ' + cFuel(c.fuel)));
        b.appendChild(tx);
        b.appendChild(el('b', null, V.fmt(c.daily_price) + t('perDayShort')));
        b.addEventListener('click', () => { closeModal(); openDetail(m.category, m.id); });
        list.appendChild(b);
      });
    }
    inp.addEventListener('input', render);
    render();
    openModal(w);
    inp.focus();
  }
  $('#nav-search').addEventListener('click', openSearch);

  /* ---------- Rezervasyon sorgula ---------- */
  function openLookup() {
    const w = el('div', 'lookup');
    w.appendChild(modalTitle(t('lookupTitle')));
    w.appendChild(el('p', 'detail-desc', t('lookupDesc')));
    const f = el('form', 'lookup-form', null, { novalidate: '' });
    const f1 = el('div', 'field'); f1.appendChild(el('label', null, t('lookupCodeLbl'), { for: 'l-code' }));
    f1.appendChild(el('input', null, null, { id: 'l-code', type: 'text', placeholder: 'VL-XXXXXX', autocomplete: 'off', maxlength: '12' }));
    const f2 = el('div', 'field'); f2.appendChild(el('label', null, t('lblPhone'), { for: 'l-phone' }));
    f2.appendChild(el('input', null, null, { id: 'l-phone', type: 'tel', placeholder: t('phPhone'), autocomplete: 'tel' }));
    const btn = el('button', 'btn-primary', t('lookupBtn'), { type: 'submit', id: 'lookup-submit' });
    const m = el('p', 'form-msg', '', { role: 'status' });
    const out = el('div', 'lookup-out');
    [f1, f2, btn, m].forEach((n) => f.appendChild(n));
    w.appendChild(f); w.appendChild(out);

    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = $('#l-code', f).value, phone = $('#l-phone', f).value;
      m.className = 'form-msg'; m.textContent = ''; out.innerHTML = '';
      if (!code.trim() || !phone.trim()) { m.textContent = t('lookupErr'); m.classList.add('err'); return; }
      btn.disabled = true;
      V.post('/api/reservations/lookup', { code: code, phone: phone }).then((r) => {
        remember(r.code, phone);
        const show = (rr) => {
          out.innerHTML = '';
          out.appendChild(resCard(rr, { cancel: (x, b) => doCancel(x, b, phone, () => {
            V.post('/api/reservations/lookup', { code: x.code, phone: phone }).then(show);
            renderMine();
          }) }));
        };
        show(r);
        renderMine();
      }).catch((err) => { m.textContent = errStr(err); m.classList.add('err'); })
        .then(() => { btn.disabled = false; });
    });
    openModal(w);
  }
  $('#nav-account').addEventListener('click', openLookup);
  $('#support-lookup').addEventListener('click', openLookup);

  /* ---------- Bilgi pencereleri ---------- */
  const INFO = {
    delivery: () => {
      const e = V.extras.filter((x) => x.key === 'delivery')[0];
      const fee = V.fmt(e ? e.price : 300);
      const lg = I ? I.lang() : 'tr';
      const goFn = () => { const c = document.getElementById('extra-delivery'); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('change')); } document.getElementById('rezervasyon').scrollIntoView({ behavior: 'smooth' }); };
      if (lg === 'en') return {
        title: 'Doorstep Delivery',
        paras: ['Skip the pickup counter: simply select "Doorstep delivery" in the booking form and enter your address.', 'A flat one-time fee of ' + fee + ' is added automatically.', 'Your vehicle arrives at 10:00 AM on pickup day and is returned to your chosen hub.'],
        action: { label: 'Go to Booking', fn: goFn }
      };
      if (lg === 'de') return {
        title: 'Zustellung an Wunschadresse',
        paras: ['Kein Warten am Schalter: Wählen Sie im Buchungsformular „Zustellung an Wunschadresse“ und geben Sie Ihre Adresse an.', 'Die einmalige Gebühr von ' + fee + ' wird automatisch berechnet.', 'Das Fahrzeug wird am Abholtag um 10:00 Uhr geliefert.'],
        action: { label: 'Zur Buchung', fn: goFn }
      };
      return {
        title: 'Adrese teslimat',
        paras: ['Aracı teslim noktasında beklemek zorunda değilsiniz. Rezervasyon formunda “Adrese teslimat” seçeneğini işaretleyip açık adresinizi yazmanız yeterli.',
          'Ücret tek sefer ' + fee + ' olup toplam tutara otomatik eklenir.',
          'Araç alış gününde saat 10:00\'da adresinize getirilir, iade seçtiğiniz teslim noktasına yapılır.'],
        action: { label: 'Rezervasyona git', fn: goFn }
      };
    },
    roadside: () => {
      const lg = I ? I.lang() : 'tr';
      if (lg === 'en') return {
        title: '24/7 Roadside Assistance',
        paras: ['Comprehensive insurance and 24/7 roadside assistance are included in every rental.', 'Call 0850 000 00 00 anytime with your license plate and location for immediate support.'],
        action: { label: 'Call 0850 000 00 00', href: 'tel:08500000000' }
      };
      if (lg === 'de') return {
        title: '24/7 Pannenhilfe',
        paras: ['Vollkasko und Pannenhilfe sind bei jeder Miete inklusive.', 'Rufen Sie jederzeit 0850 000 00 00 an und nennen Sie Kennzeichen sowie Standort.'],
        action: { label: '0850 000 00 00 anrufen', href: 'tel:08500000000' }
      };
      return {
        title: '7/24 Yol yardımı',
        paras: ['Tüm kiralamalara kasko ve yol yardımı dahildir. Arıza, lastik patlaması, akü ve yakıt bitmesi gibi durumlarda 7/24 destek alırsınız.',
          'Yol yardımı için 0850 000 00 00 numaralı hattı arayın; aracın plakasını ve konumunuzu söylemeniz yeterli.'],
        action: { label: '0850 000 00 00 numarasını ara', href: 'tel:08500000000' }
      };
    },
    about: () => {
      const lg = I ? I.lang() : 'tr';
      if (lg === 'en') return {
        title: 'About Us',
        paras: ['Vellora offers ' + (V.stats.models || 15) + ' models across ' + (V.stats.categories || 7) + ' segments, with ' + (V.stats.vehicles || 32) + ' fleet vehicles across ' + (V.stats.locations || 9) + ' pickup hubs.', 'Developed as an Object-Oriented Programming term project prototype.']
      };
      if (lg === 'de') return {
        title: 'Über uns',
        paras: ['Vellora bietet ' + (V.stats.models || 15) + ' Modelle in ' + (V.stats.categories || 7) + ' Klassen mit ' + (V.stats.vehicles || 32) + ' Fahrzeugen an ' + (V.stats.locations || 9) + ' Stationen.', 'Entwickelt als Semesterprojekt im Fach Objektorientierte Programmierung.']
      };
      return {
        title: 'Hakkımızda',
        paras: ['Vellora, ekonomik şehir araçlarından lüks cabrio modellere kadar ' + (V.stats.categories || 0) + ' farklı sınıfta ' + (V.stats.models || 0) + ' model, toplam ' + (V.stats.vehicles || 0) + ' araçlık filo ve ' + (V.stats.locations || 0) + ' teslim noktası sunan bir araç kiralama platformudur.',
          'Bu site, Nesne Tabanlı Programlama dönem projesi kapsamında hazırlanmış bir prototiptir. Marka, fiyat ve iletişim bilgileri örnektir.']
      };
    },
    terms: () => {
      const lg = I ? I.lang() : 'tr';
      const maxD = V.policy.maxDays || 60;
      if (lg === 'en') return {
        title: 'Rental Terms',
        list: ['Minimum driver age is 21 with at least 2 years of valid license.', 'Valid ID and credit card required at handover.', 'Standard pickup time is 10:00 AM.', 'Free cancellation up to 24 hours prior to pickup.', '15% discount applies automatically to Saturday/Sunday pickups.', 'Free additional driver on your first booking.', 'Maximum single rental duration is ' + maxD + ' days.']
      };
      if (lg === 'de') return {
        title: 'Mietbedingungen',
        list: ['Mindestalter 21 Jahre, Führerschein seit mindestens 2 Jahren.', 'Ausweis und Kreditkarte bei Fahrzeugübergabe erforderlich.', 'Abholzeit 10:00 Uhr.', 'Kostenlose Stornierung bis 24 Std. vor Abholung.', '15 % Rabatt bei Abholung am Wochenende (Sa/So).', 'Kostenloser Zusatzfahrer bei Erstbuchung.', 'Maximale Mietdauer: ' + maxD + ' Tage.']
      };
      return {
        title: 'Kiralama koşulları',
        list: ['Minimum sürücü yaşı 21, ehliyet süresi en az 2 yıl olmalıdır.',
          'Teslim alırken kimlik ve kredi kartı gerekir.',
          'Alış saati 10:00\'dır. Araç, alındığı teslim noktasına iade edilir.',
          'Alıştan 24 saat öncesine kadar iptal ücretsizdir. Sonrasında iptal için destek hattı aranır.',
          'Hafta sonu (Cumartesi/Pazar) başlayan kiralamalarda %15 indirim uygulanır.',
          'Yeni müşterilerde ilk rezervasyonda ek sürücü ücretsizdir.',
          'Kasko ve 7/24 yol yardımı tüm kiralamalara dahildir.',
          'Bir rezervasyon en fazla ' + maxD + ' gün sürebilir.']
      };
    },
    privacy: () => {
      const lg = I ? I.lang() : 'tr';
      if (lg === 'en') return {
        title: 'Privacy Policy',
        paras: ['Name, phone number, and optional email entered during booking are stored solely to manage your reservation.', 'Reservations can only be accessed with both your booking code and phone number.', 'This is an academic prototype; please avoid entering real sensitive personal data.']
      };
      if (lg === 'de') return {
        title: 'Datenschutz',
        paras: ['Name, Telefonnummer und optionale E-Mail werden ausschließlich zur Verwaltung Ihrer Buchung gespeichert.', 'Zugriff auf Buchungen erfolgt nur mit Buchungscode und Telefonnummer.', 'Dies ist ein Studienprototyp; bitte keine echten sensiblen Daten eingeben.']
      };
      return {
        title: 'Gizlilik',
        paras: ['Rezervasyon sırasında girdiğiniz ad, telefon ve (varsa) e-posta bilgileri yalnızca rezervasyonunuzu yönetmek ve sizinle iletişim kurmak için veritabanında saklanır.',
          'Rezervasyonunuza yalnızca rezervasyon kodu ve telefon numarasıyla erişilebilir. Bilgileriniz üçüncü kişilerle paylaşılmaz.',
          'Bu bir okul projesi prototipidir; gerçek kişisel veri girmeniz önerilmez.']
      };
    }
  };

  function openInfo(key) {
    const d = INFO[key]();
    const w = el('div', 'info');
    w.appendChild(modalTitle(d.title));
    (d.paras || []).forEach((p) => w.appendChild(el('p', 'detail-desc', p)));
    if (d.list) { const ul = el('ul', 'info-list'); d.list.forEach((t) => ul.appendChild(el('li', null, t))); w.appendChild(ul); }
    if (d.action) {
      if (d.action.href) { const a = el('a', 'btn-primary btn-link', d.action.label, { href: d.action.href }); w.appendChild(a); }
      else { const b = el('button', 'btn-primary', d.action.label, { type: 'button' }); b.addEventListener('click', () => { closeModal(); d.action.fn(); }); w.appendChild(b); }
    }
    openModal(w);
  }
  $$('[data-info]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openInfo(a.dataset.info); }));

  /* ---------- Destek formu ---------- */
  const sf = $('#support-form');
  sf.addEventListener('submit', (e) => {
    e.preventDefault();
    const m = $('#support-msg');
    m.className = 'form-msg';
    const checks = {
      's-name': $('#s-name').value.trim().length >= 2 ? '' : t('errSupportName'),
      's-phone': rules.phone($('#s-phone').value),
      's-message': $('#s-message').value.trim().length >= 5 ? '' : t('errSupportMsg')
    };
    Object.keys(checks).forEach((k) => setError(k, checks[k]));
    if (Object.keys(checks).some((k) => checks[k])) { m.textContent = t('errFixFields'); m.classList.add('err'); return; }
    const btn = $('#support-submit'); btn.disabled = true;
    V.post('/api/messages', { name: $('#s-name').value, phone: $('#s-phone').value, message: $('#s-message').value })
      .then(() => { m.textContent = t('supportSent'); m.classList.add('ok'); sf.reset(); })
      .catch((err) => { m.textContent = errStr(err); m.classList.add('err'); })
      .then(() => { btn.disabled = false; });
  });

  /* ---------- Öne Çıkanlar (Sürekli otomatik değişen vitrin) ---------- */
  let featTimer = 0;
  let featIdx = 0;
  let refreshFeaturedHook = null;

  function renderFeatured() {
    const stage = $('#featured-card');
    const strip = $('#featured-strip');
    const wrap = $('#featured-wrap');
    if (!stage || !strip || !V.models.length) return;

    const seen = {};
    const picks = [];
    const prefOrder = ['sedan', 'suv', 'elektrikli', 'luks', 'hibrit', 'minivan', 'ekonomik'];
    prefOrder.forEach((slug) => {
      const ms = V.modelsOf(slug);
      if (ms.length && picks.length < 6) {
        picks.push(ms[0]);
        seen[ms[0].id] = true;
      }
    });
    V.models.forEach((m) => {
      if (!seen[m.id] && picks.length < 6) picks.push(m);
    });
    if (!picks.length) return;

    let paused = false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function showSlide(nextIdx, animate) {
      featIdx = (nextIdx + picks.length) % picks.length;
      const m = picks[featIdx];
      const c = V.cat(m.category);
      if (!c) return;

      const applyContent = () => {
        const featImg = $('#feat-img');
        featImg.src = m.image;
        featImg.alt = m.name;
        $('#feat-badge').textContent = cName(c);
        $('#feat-counter').textContent = '0' + (featIdx + 1) + ' / 0' + picks.length;
        $('#feat-cat').textContent = t('classSuffix', { name: cName(c) }) + ' · ' + mColor(m.color);
        const plateSlot = $('#feat-plate');
        plateSlot.innerHTML = '';
        plateSlot.appendChild(plateBadge('23 VLR ' + String(100 + m.id)));
        $('#feat-title').textContent = m.name;
        $('#feat-desc').textContent = cDesc(c);
        const specs = $('#feat-specs');
        specs.innerHTML = '';
        [t('seatsCapUnit', { n: c.seats }), t('bagsUnit', { n: c.bags }), cTrans(c.transmission), cFuel(c.fuel), t('insuranceBadge')].forEach((s) => {
          specs.appendChild(el('span', 'featured-spec', s));
        });
        $('#feat-price').textContent = V.fmt(c.daily_price);
        $('#feat-weekend').textContent = t('weekendWithPrice', { p: V.fmt(Math.round(c.daily_price * 0.85)) });
        $('#feat-detail-btn').onclick = () => openDetail(m.category, m.id);
        $('#feat-book-btn').onclick = () => goBook(m.category, m.id);
      };

      if (animate && !reduced) {
        stage.classList.add('is-switching');
        setTimeout(() => {
          applyContent();
          stage.classList.remove('is-switching');
        }, 180);
      } else {
        applyContent();
      }

      $$('.featured-pill', strip).forEach((btn, i) => {
        const active = i === featIdx;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
        if (active) {
          const bar = $('.featured-progress', btn);
          if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
        }
      });
    }

    function scheduleNext() {
      clearInterval(featTimer);
      if (reduced) return;
      featTimer = setInterval(() => {
        if (!paused && !document.hidden) showSlide(featIdx + 1, true);
      }, 3600);
    }

    function buildStrip() {
      strip.innerHTML = '';
      picks.forEach((m, i) => {
        const c = V.cat(m.category);
        const pill = el('button', 'featured-pill' + (i === featIdx ? ' active' : ''), null, { type: 'button', 'aria-label': m.name });
        pill.appendChild(carImg(m.image, null, ''));
        const txt = el('span', 'featured-pill-txt');
        txt.appendChild(el('strong', null, m.name));
        txt.appendChild(el('small', null, V.fmt(c.daily_price) + t('perDayShort')));
        pill.appendChild(txt);
        pill.appendChild(el('span', 'featured-progress'));
        pill.addEventListener('click', () => { showSlide(i, true); scheduleNext(); });
        strip.appendChild(pill);
      });
    }

    $('#feat-prev').onclick = () => { showSlide(featIdx - 1, true); scheduleNext(); };
    $('#feat-next').onclick = () => { showSlide(featIdx + 1, true); scheduleNext(); };

    wrap.addEventListener('mouseenter', () => { paused = true; wrap.classList.add('is-paused'); });
    wrap.addEventListener('mouseleave', () => { paused = false; wrap.classList.remove('is-paused'); });

    refreshFeaturedHook = () => { buildStrip(); showSlide(featIdx, false); };
    buildStrip();
    showSlide(0, false);
    scheduleNext();
  }

  /* ---------- Kampanyalarımız (Premium Kiralama tarzı model kartları, filtre & slider) ---------- */
  function nextWeekendDates() {
    const d = new Date();
    const day = d.getDay();
    const addToSat = day === 6 ? 7 : ((6 - day + 7) % 7 || 7);
    const sat = new Date(d.getFullYear(), d.getMonth(), d.getDate() + addToSat);
    const mon = new Date(sat.getFullYear(), sat.getMonth(), sat.getDate() + 2);
    return { p: iso(sat), d: iso(mon) };
  }

  const CAMPAIGNS = [
    {
      id: 'pk-sedan', group: 'weekend', badge: '%15 İndirim', segment: 'Prestige Sedan',
      models: 'Mercedes-Benz S 400d · Passat · Superb', slug: 'sedan', image: 'images/models/sedan-silver.png',
      title: 'Prestige Sedan Serisinde Hafta Sonu Ayrıcalığı',
      desc: 'Cumartesi ve Pazar başlayan kiralamalarda iş ve uzun yol sedan modellerinde sepette otomatik %15 indirim avantajı.',
      perks: ['Tam Kasko Dahil', 'Otomatik Şanzıman', 'Ücretsiz İptal'], discountRate: 0.85, action: 'weekend'
    },
    {
      id: 'pk-suv', group: 'vip', badge: 'Ücretsiz Ek Sürücü', segment: 'Premium SUV',
      models: 'Range Rover Velar D200 · Volvo XC60', slug: 'suv', image: 'images/suv.png',
      title: 'Premium SUV Filosunda İlk Kiralamaya Ek Sürücü Hediye',
      desc: 'Geniş bagaj ve yüksek sürüş konforuyla aile rotalarında direksiyonu paylaşın; ilk rezervasyonunuzda ek sürücü 0 ₺.',
      perks: ['0 ₺ Ek Sürücü', '4 Büyük Bavul', '7/24 Yol Yardımı'], discountRate: 1, action: 'first-driver'
    },
    {
      id: 'pk-ev', group: 'long', badge: 'Uzun Dönem Fırsatı', segment: 'Elektrikli GT',
      models: 'Audi e-tron GT · Togg T10X V2', slug: 'elektrikli', image: 'images/electric.png',
      title: 'Elektrikli Modellerde 7+ Gün Esnek Kiralama Paketi',
      desc: 'Sıfır emisyonlu yeni nesil elektrikli araçlarımızda haftalık ve aylık kiralamalara özel hızlı şarj kablo kiti ve tam güvence.',
      perks: ['Hızlı Şarj Kiti', '7–60 Gün Esnek', 'Yetkili Servis Bakımlı'], discountRate: 1, action: 'long-term'
    },
    {
      id: 'pk-hybrid', group: 'long', badge: 'Yakıt Ekonomisi', segment: 'Hibrit Konfor',
      models: 'Toyota Corolla Hybrid · Toyota C-HR', slug: 'hibrit', image: 'images/models/hybrid-sedan.png',
      title: 'Hibrit Konfor Sınıfında Bireysel & Kurumsal Avantaj',
      desc: 'Şehir içinde sessiz elektrik desteği ve düşük yakıt tüketimiyle hem kısa hem uzun dönem kiralamalarda akıllı bütçe dostu.',
      perks: ['Düşük Tüketim', 'Otomatik Vites', 'Anında Onay'], discountRate: 0.85, action: 'weekend'
    },
    {
      id: 'pk-luxury', group: 'vip', badge: 'VIP Kapıda Teslim', segment: 'Lüks Cabrio',
      models: 'Aston Martin DBS Volante · BMW Z4', slug: 'luks', image: 'images/luxury.png',
      title: 'Lüks & Cabrio Serisinde Adrese Özel Teslimat Deneyimi',
      desc: 'Özel günler, davetler ve sahil rotaları için seçtiğiniz üstü açılabilir spor aracınız saat 10:00\'da kapınıza getirilir.',
      perks: ['Adrese Teslim', 'Özel Hazırlık', '24 Saat Ücretsiz İptal'], discountRate: 1, action: 'vip-delivery'
    },
    {
      id: 'pk-van', group: 'long', badge: '8 Kişilik Aile', segment: 'Aile & Minivan',
      models: 'Mercedes-Benz V-Serisi · VW Multivan', slug: 'minivan', image: 'images/models/minivan-grey.png',
      title: 'V-Serisi & Multivan Grup Yolculuklarında Ekipman Desteği',
      desc: 'Kalabalık aile ve grup transferlerinde 8 kişilik VIP kabin, geniş bagaj alanı ve çocuk koltuğu / port bagaj uyumu bir arada.',
      perks: ['8 Yolcu + 5 Bavul', 'Aksesuar Uyumlu', 'Tam Güvence'], discountRate: 1, action: 'long-term'
    }
  ];

  function applyCampaign(c) {
    if (!locSel.value && V.locations.length) locSel.value = String(V.locations[0].id);
    if (c.action === 'weekend') {
      const w = nextWeekendDates();
      const minD = new Date(w.p + 'T00:00:00'); minD.setDate(minD.getDate() + 1);
      pickup.value = w.p; dropoff.min = iso(minD); dropoff.value = w.d;
    } else if (c.action === 'long-term') {
      const p = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
      const minD = new Date(p.getFullYear(), p.getMonth(), p.getDate() + 1);
      const dp = new Date(p.getFullYear(), p.getMonth(), p.getDate() + 7);
      pickup.value = iso(p); dropoff.min = iso(minD); dropoff.value = iso(dp);
    } else {
      if (!datesOk()) {
        const p = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
        const minD = new Date(p.getFullYear(), p.getMonth(), p.getDate() + 1);
        const dp = new Date(p.getFullYear(), p.getMonth(), p.getDate() + 3);
        pickup.value = iso(p); dropoff.min = iso(minD); dropoff.value = iso(dp);
      }
      if (c.action === 'first-driver') {
        const drv = document.getElementById('extra-driver');
        if (drv && !drv.checked) { drv.checked = true; drv.dispatchEvent(new Event('change')); }
      } else if (c.action === 'vip-delivery') {
        const del = document.getElementById('extra-delivery');
        if (del && !del.checked) { del.checked = true; del.dispatchEvent(new Event('change')); }
      }
    }
    ['location', 'car', 'pickup', 'dropoff'].forEach((k) => setError(k, ''));
    selectCar(c.slug, '');
    document.getElementById('rezervasyon').scrollIntoView({ behavior: 'smooth' });
  }

  function openCampaignDetail(rawC) {
    const c = I ? I.campaign(rawC) : rawC;
    const cat = V.cat(c.slug);
    const w = el('div', 'info');
    w.appendChild(modalTitle(c.title));
    w.appendChild(carImg(c.image, 'detail-img', c.segment));
    w.appendChild(el('p', 'detail-cat', c.models));
    w.appendChild(el('p', 'detail-desc', c.desc));
    const ul = el('ul', 'info-list');
    [
      (cat ? cName(cat) + ' (' + V.fmt(cat.daily_price) + t('perDayShort') + ')' : c.segment),
      t('detailNote')
    ].forEach((tx) => ul.appendChild(el('li', null, tx)));
    w.appendChild(ul);
    const btn = el('button', 'btn-primary', t('pkExploreBtn'), { type: 'button' });
    btn.addEventListener('click', () => { closeModal(); applyCampaign(rawC); });
    w.appendChild(btn);
    openModal(w);
  }

  /* ---------- Ortak kaydırıcı (Carousel) motoru: tüm yön okları %100 çalışır ve başa/sona sarar ---------- */
  function createCarousel(opts) {
    let idx = 0;
    const viewport = opts.viewport;
    const track = opts.track;
    const dotsBox = opts.dots;
    const gap = 20;

    function metrics() {
      const cards = Array.from(track.children);
      if (!cards.length) return { count: 0, perView: 1, maxIdx: 0, stepPx: 0 };
      const cw = cards[0].getBoundingClientRect().width || cards[0].offsetWidth || 300;
      const vw = viewport.getBoundingClientRect().width || viewport.offsetWidth || cw;
      const perView = Math.max(1, Math.round((vw + gap) / (cw + gap)));
      const maxIdx = Math.max(0, cards.length - perView);
      return { count: cards.length, perView, maxIdx, stepPx: cw + gap };
    }

    function apply(keepIdx) {
      const m = metrics();
      if (!keepIdx) idx = 0;
      if (idx > m.maxIdx) idx = m.maxIdx;
      if (idx < 0) idx = 0;
      track.style.transform = 'translate3d(' + (-Math.round(idx * m.stepPx)) + 'px, 0, 0)';
      if (dotsBox) {
        dotsBox.innerHTML = '';
        const pages = m.maxIdx + 1;
        if (pages > 1) {
          for (let i = 0; i < pages; i++) {
            const d = el('button', 'slider-dot' + (i === idx ? ' active' : ''), null, { type: 'button', 'aria-label': (i + 1) + '. grup' });
            d.addEventListener('click', () => { idx = i; apply(true); });
            dotsBox.appendChild(d);
          }
        }
      }
    }

    function step(dir) {
      const m = metrics();
      if (m.maxIdx === 0) {
        if (opts.onCycleTab) opts.onCycleTab(dir);
        return;
      }
      if (dir > 0) idx = idx >= m.maxIdx ? 0 : idx + 1;
      else idx = idx <= 0 ? m.maxIdx : idx - 1;
      apply(true);
    }

    (opts.prevBtns || []).forEach((b) => { if (b) b.onclick = () => step(-1); });
    (opts.nextBtns || []).forEach((b) => { if (b) b.onclick = () => step(1); });

    // Dokunmatik / fare sürükleme desteği
    let startX = null;
    if (viewport) {
      viewport.addEventListener('pointerdown', (e) => { startX = e.clientX; }, { passive: true });
      viewport.addEventListener('pointerup', (e) => {
        if (startX === null) return;
        const dx = e.clientX - startX;
        startX = null;
        if (Math.abs(dx) > 42) step(dx < 0 ? 1 : -1);
      }, { passive: true });
    }
    if (viewport && 'ResizeObserver' in window) {
      new ResizeObserver(() => apply(true)).observe(viewport);
    } else {
      window.addEventListener('resize', debounce(() => apply(true), 120), { passive: true });
    }

    return { refresh: apply };
  }

  let refreshCampaignsHook = null;

  function renderCampaigns() {
    const track = $('#pk-track');
    const viewport = $('#pk-viewport');
    const tabsBox = $('#pk-tabs');
    if (!track || !viewport || !tabsBox) return;

    let curGroup = 'all';
    const getGroups = () => [
      { key: 'all', label: t('allTab') },
      { key: 'weekend', label: t('pkTabWeekend') },
      { key: 'long', label: t('pkTabLong') },
      { key: 'vip', label: t('pkTabVip') }
    ];

    const slider = createCarousel({
      viewport: viewport,
      track: track,
      dots: $('#pk-dots'),
      prevBtns: [$('#pk-prev'), $('#pk-side-prev')],
      nextBtns: [$('#pk-next'), $('#pk-side-next')],
      onCycleTab: (dir) => {
        const groups = getGroups();
        const ci = groups.findIndex((g) => g.key === curGroup);
        curGroup = groups[(ci + dir + groups.length) % groups.length].key;
        draw(false);
      }
    });

    function draw(keepIdx) {
      tabsBox.innerHTML = '';
      getGroups().forEach((g) => {
        const b = el('button', 'pk-tab' + (curGroup === g.key ? ' active' : ''), g.label, { type: 'button' });
        b.addEventListener('click', () => { curGroup = g.key; draw(false); });
        tabsBox.appendChild(b);
      });

      track.innerHTML = '';
      CAMPAIGNS.filter((raw) => curGroup === 'all' || raw.group === curGroup).forEach((raw) => {
        const c = I ? I.campaign(raw) : raw;
        const cat = V.cat(c.slug);
        const basePrice = cat ? cat.daily_price : 1200;
        const shownPrice = Math.round(basePrice * c.discountRate);

        const card = el('article', 'pk-card');
        const media = el('div', 'pk-media');
        media.appendChild(carImg(c.image, null, c.title, { loading: 'lazy' }));
        media.appendChild(el('span', 'pk-pill-left', c.badge));
        media.appendChild(el('span', 'pk-pill-right', cat ? cName(cat) : c.segment));
        media.appendChild(el('span', 'pk-model-line', c.models));
        card.appendChild(media);

        const body = el('div', 'pk-body');
        body.appendChild(el('h3', null, c.title));
        body.appendChild(el('p', null, c.desc));
        const perks = el('div', 'pk-perks');
        c.perks.forEach((p) => perks.appendChild(el('span', null, '✓ ' + p)));
        body.appendChild(perks);

        const foot = el('div', 'pk-foot');
        const pr = el('div', 'pk-price');
        if (c.discountRate < 1) pr.appendChild(el('del', null, V.fmt(basePrice) + t('perDayShort')));
        const st = el('strong', null, V.fmt(shownPrice));
        st.appendChild(el('small', null, t('perDayFrom')));
        pr.appendChild(st);
        foot.appendChild(pr);

        const btns = el('div', 'pk-btns');
        const infoBtn = el('button', 'btn-ghost btn-sm', t('detailShort'), { type: 'button' });
        infoBtn.addEventListener('click', () => openCampaignDetail(raw));
        const goBtn = el('button', 'campaign-btn', t('pkExploreBtn'), { type: 'button' });
        goBtn.addEventListener('click', () => applyCampaign(raw));
        btns.appendChild(infoBtn);
        btns.appendChild(goBtn);
        foot.appendChild(btns);

        body.appendChild(foot);
        card.appendChild(body);
        track.appendChild(card);
      });

      requestAnimationFrame(() => slider.refresh(!!keepIdx));
    }

    refreshCampaignsHook = () => draw(true);
    draw(false);
  }

  /* ---------- Hizmetlerimiz & Araç Aksesuar / Ekipman Paketleri ---------- */
  const SERVICES = [
    {
      key: 'bike', cat: 'sport', name: 'Arka Bagaj Bisiklet Taşıyıcı', price: 180, per: 'day',
      compat: 'SUV, Sedan & Hatchback', meta: '2–3 Bisiklet Kapasiteli · Kilitli Aparat',
      desc: 'Çizilmez kauçuk destekli arka bagaj taşıyıcı ile bisikletlerinizi sahil ve doğa rotalarına güvenle götürün.',
      svg: '<path d="M5.5 17a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7zm13 0a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7zM5.5 13.5l4-6h4l3 6h-6l-2-3.5M12 5h3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      key: 'roofbox', cat: 'sport', name: 'Aerodinamik Tavan Port Bagaj', price: 220, per: 'day',
      compat: 'SUV & Minivan Uyumlu', meta: '420 Litre Hacim · +3 Büyük Bavul',
      desc: 'Kabin içi ferahlığından ödün vermeden su geçirmez, çift taraflı kilitli tavan bagajıyla ekstra yük kapasitesi.',
      svg: '<path d="M3 13c2-4 7-5 11-5h5a2 2 0 0 1 2 2v3H3zm2 4h14M7 13v4m10-4v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      key: 'ski', cat: 'sport', name: 'Kayak Taşıyıcı & Kar Zinciri Kiti', price: 190, per: 'day',
      compat: 'Kış & Dağ Rotaları', meta: '4 Çift Kayak / 2 Snowboard + Zincir',
      desc: 'Kış tatillerinde kayak takımlarınız için tavan sabitleyici aparat ve pratik tak-çıkar kar zinciri seti bir arada.',
      svg: '<path d="M12 2v20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1M2 12h20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
    },
    {
      key: 'seat', cat: 'family', name: 'ISOFIX Bebek & Çocuk Koltuğu', price: 80, per: 'day',
      compat: 'Tüm Araçlarla Uyumlu', meta: '0–36 kg Ayarlanabilir · Hijyenik Paket',
      desc: 'Avrupa güvenlik standartlarına (i-Size) uygun, her teslimat öncesi buharlı dezenfekte edilen çocuk güvenlik koltuğu.',
      svg: '<path d="M8 4a2 2 0 0 1 4 0v5h4a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H8a3 3 0 0 1-3-3V6a2 2 0 0 1 3-2zm1 12v4m6-4v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      key: 'wifi', cat: 'tech', name: 'Araç İçi Sınırsız 5G Wi-Fi & Şarj', price: 95, per: 'day',
      compat: '8 Cihaza Kadar Bağlantı', meta: 'Taşınabilir Modem + Çoklu Type-C/MagSafe',
      desc: 'Yolculuk boyunca kesintisiz yüksek hızlı internet, manyetik telefon tutucu ve tüm yolcular için hızlı şarj kiti.',
      svg: '<path d="M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>'
    },
    {
      key: 'cooler', cat: 'tech', name: '12V Araç İçi Mini Soğutucu Dolap', price: 85, per: 'day',
      compat: 'Bagaj & Arka Koltuk 12V', meta: '24 Litre Termoelektrik Soğutma',
      desc: 'Uzun yaz yolculukları ve kamp rotalarında içeceklerinizi ve gıdalarınızı yol boyu soğuk tutan sessiz mini dolap.',
      svg: '<path d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 6h14M9 6h.01M9 13h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      key: 'pet', cat: 'family', name: 'Pati Dostu Seyahat & Koruma Kiti', price: 110, per: 'once',
      compat: 'Evcil Hayvan Dostu', meta: 'Su Geçirmez Arka Koltuk Hamak + Kemer',
      desc: 'Evcil dostlarınızla rahat yolculuk için su geçirmez koltuk koruma örtüsü, emniyet kemeri aparatı ve seyahat su kabı.',
      svg: '<path d="M12 14c-2.5 0-4.5 1.7-4.5 3.6 0 1.4 1.2 2.4 2.7 2.4h3.6c1.5 0 2.7-1 2.7-2.4C16.5 15.7 14.5 14 12 14zm-5.5-3a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6zm11 0a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6zM9.2 7.8a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6zm5.6 0a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6z" fill="currentColor"/>'
    },
    {
      key: 'delivery', cat: 'vip', name: 'Kapınıza & Otele VIP Teslimat', price: 300, per: 'once',
      compat: 'Elazığ & Tüm Şubeler', meta: 'Alış Günü 10:00 Adrese Teslim',
      desc: 'Ofise uğramanıza gerek kalmadan seçtiğiniz araç evinize, otelinize veya kampüs/iş adresinize tam saatinde getirilir.',
      svg: '<path d="M12 21s-7-5.4-7-11a7 7 0 1 1 14 0c0 5.6-7 11-7 11zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      key: 'full', cat: 'vip', name: 'Muafiyetsiz Tam Kasko Paketi', price: 250, per: 'day',
      compat: 'Sıfır Risk Güvencesi', meta: 'Cam · Far · Lastik · Mini Hasar Dahil',
      desc: 'Standart kaskoya ek olarak cam, far, ayna ve lastik hasarlarını da güvence altına alan tam koruma kalkanı.',
      svg: '<path d="M12 3l7 3v6c0 5-3.5 8.5-7 9.8C8.5 20.5 5 17 5 12V6l7-3zm-2.5 9l2 2 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      key: 'hgs', cat: 'vip', name: 'Hızlı Geçiş HGS & Otoyol Paketi', price: 140, per: 'once',
      compat: 'Köprü & Otoyol Hazır', meta: 'Ön Yüklü HGS Etiketi · Beklemesiz Geçiş',
      desc: 'Şehirlerarası yolculuklarda gişe ve bakiye takibiyle uğraşmadan tüm ücretli otoyol ve köprülerden kesintisiz geçiş.',
      svg: '<path d="M4 19L8 5m12 14L16 5M9 14h6m-5-5h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
    }
  ];

  const pickedCustomAcc = new Set();

  function renderServices() {
    const track = $('#srv-track');
    const viewport = $('#srv-viewport');
    const tabs = $('#srv-tabs');
    const bar = $('#srv-bar');
    if (!track || !viewport || !tabs) return;

    let curCat = 'all';
    const getCatsList = () => [
      { key: 'all', label: t('allTab') },
      { key: 'sport', label: t('srvTabSport') },
      { key: 'family', label: t('srvTabFamily') },
      { key: 'tech', label: t('srvTabTech') },
      { key: 'vip', label: t('srvTabVip') }
    ];

    const slider = createCarousel({
      viewport: viewport,
      track: track,
      dots: $('#srv-dots'),
      prevBtns: [$('#srv-prev'), $('#srv-side-prev')],
      nextBtns: [$('#srv-next'), $('#srv-side-next')],
      onCycleTab: (dir) => {
        const cats = getCatsList();
        const ci = cats.findIndex((c) => c.key === curCat);
        curCat = cats[(ci + dir + cats.length) % cats.length].key;
        drawTabs();
        drawCards(false);
      }
    });

    let formAccBox = $('#picked-acc-box');
    if (!formAccBox && $('#extras')) {
      formAccBox = el('div', 'picked-acc-box', null, { id: 'picked-acc-box', hidden: '' });
      $('#extras').insertAdjacentElement('afterend', formAccBox);
    }

    function isSelected(s) {
      const cb = document.getElementById('extra-' + s.key);
      return cb ? cb.checked : pickedCustomAcc.has(s.key);
    }

    function syncSummary() {
      const activeList = SERVICES.filter(isSelected).map((x) => (I ? I.service(x) : x));
      if (bar) {
        bar.hidden = activeList.length === 0;
        if (activeList.length) {
          $('#srv-bar-title').textContent = t('srvPickedCount', { n: activeList.length });
          $('#srv-bar-list').textContent = activeList.map((x) => x.name).join(' · ');
        }
      }
      if (formAccBox) {
        const customOnly = activeList.filter((x) => !document.getElementById('extra-' + x.key));
        formAccBox.hidden = customOnly.length === 0;
        formAccBox.innerHTML = '';
        if (customOnly.length) {
          const left = el('span', null, t('srvFormPicked') + customOnly.map((x) => x.name + ' (+' + V.fmt(x.price) + (x.per === 'day' ? t('perDayShort') : t('onceFee')) + ')').join(', '));
          const clr = el('button', 'btn-ghost btn-sm', t('clearBtn'), { type: 'button' });
          clr.addEventListener('click', () => { pickedCustomAcc.clear(); syncSummary(); drawCards(true); });
          formAccBox.appendChild(left);
          formAccBox.appendChild(clr);
        }
      }
    }

    function toggleService(s) {
      const cb = document.getElementById('extra-' + s.key);
      if (cb) {
        cb.checked = !cb.checked;
        cb.dispatchEvent(new Event('change'));
      } else {
        if (pickedCustomAcc.has(s.key)) pickedCustomAcc.delete(s.key);
        else pickedCustomAcc.add(s.key);
      }
      syncSummary();
      drawCards(true);
    }

    function drawTabs() {
      tabs.innerHTML = '';
      getCatsList().forEach((c) => {
        const b = el('button', 'pk-tab' + (curCat === c.key ? ' active' : ''), c.label, { type: 'button' });
        b.addEventListener('click', () => { curCat = c.key; drawTabs(); drawCards(false); });
        tabs.appendChild(b);
      });
    }

    function drawCards(keepIdx) {
      track.innerHTML = '';
      SERVICES.filter((raw) => curCat === 'all' || raw.cat === curCat).forEach((raw) => {
        const s = I ? I.service(raw) : raw;
        const dbExtra = V.extras.filter((x) => x.key === s.key)[0];
        const unitPrice = dbExtra ? dbExtra.price : s.price;
        const per = dbExtra ? dbExtra.per : s.per;
        const added = isSelected(raw);

        const card = el('article', 'srv-card' + (added ? ' is-added' : ''));
        const head = el('div', 'srv-head');
        const ic = el('span', 'srv-icon');
        ic.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">' + s.svg + '</svg>';
        head.appendChild(ic);
        head.appendChild(el('span', 'srv-compat', s.compat));
        card.appendChild(head);

        card.appendChild(el('h3', null, s.name));
        card.appendChild(el('p', null, s.desc));
        card.appendChild(el('div', 'srv-meta', s.meta));

        const foot = el('div', 'srv-foot');
        const pr = el('div', 'srv-price');
        pr.appendChild(el('strong', null, '+' + V.fmt(unitPrice)));
        pr.appendChild(el('small', null, per === 'day' ? t('perDay') : t('onceFee')));
        foot.appendChild(pr);

        const btn = el('button', 'srv-add-btn', added ? t('srvAdded') : t('srvAdd'), { type: 'button' });
        btn.addEventListener('click', () => toggleService(raw));
        foot.appendChild(btn);
        card.appendChild(foot);
        track.appendChild(card);
      });

      requestAnimationFrame(() => slider.refresh(!!keepIdx));
    }

    const goBtn = $('#srv-go-book');
    if (goBtn) goBtn.onclick = () => document.getElementById('rezervasyon').scrollIntoView({ behavior: 'smooth' });
    const clrAllBtn = $('#srv-clear-all');
    if (clrAllBtn) {
      clrAllBtn.onclick = () => {
        pickedCustomAcc.clear();
        SERVICES.forEach((s) => {
          const cb = document.getElementById('extra-' + s.key);
          if (cb && cb.checked) {
            cb.checked = false;
            if (s.key === 'delivery') $('#address-field').hidden = true;
          }
        });
        syncSummary();
        drawCards(true);
        refreshQuote();
      };
    }

    syncServicesHook = () => { drawTabs(); syncSummary(); drawCards(true); };
    drawTabs();
    drawCards(false);
    syncSummary();
  }

  /* ---------- Blog & Yol Rehberi (#blog) ---------- */
  const BLOG_POSTS = [
    {
      id: 'blog-harput', cat: 'travel', catLabel: 'Rota & Seyahat', readTime: '4 dk okuma', date: '24 Kasım 2026',
      slug: 'suv', image: 'images/blog/harput-kalesi.jpg',
      title: 'Elazığ’dan Harput Kalesi ve Hazar Gölü’ne Hafta Sonu Sürüş Rotası',
      excerpt: 'Elazığ Havalimanı veya Fırat Üniversitesi teslim noktalarımızdan yola çıkarak tarihi Harput sokaklarından Hazar Gölü gün batımına uzanan keyifli sürüş rehberi.',
      tags: ['Elazığ & Harput', 'SUV Rotaları', 'Hafta Sonu'],
      paras: [
        'Sabah saat 10:00’da Elazığ Havalimanı, Terminal veya Fırat Üniversitesi teslim noktamızdan aracınızı teslim aldıktan sonra yalnızca 15 dakikalık panoramik bir tırmanışla binlerce yıllık Harput Kalesi ve tarihi taş konaklara ulaşabilirsiniz.',
        'Öğleden sonra D885 karayolu üzerinden yaklaşık 30 dakikalık akıcı bir sürüşle Hazar Gölü kıyı şeridine inebilirsiniz. Yüksek sürüş pozisyonu ve geniş bagaj hacmiyle Range Rover Velar D200 ile Volvo XC60 D4, virajlı göl manzaralı rotalarda hem konfor hem de üstün yol tutuşu sunar.'
      ],
      tips: [
        'Cumartesi veya Pazar günü başlayan kiralamalarda sepette otomatik %15 hafta sonu indirimi uygulanır.',
        'Göl kenarı kamp veya bisiklet planınız için Hizmetler bölümünden arka bisiklet taşıyıcı ya da 420 Lt port bagaj ekleyebilirsiniz.',
        'İlk Vellora rezervasyonunuzda direksiyonu paylaşmak için ek sürücü 0 ₺ olarak tanımlanır.'
      ]
    },
    {
      id: 'blog-ev', cat: 'ev', catLabel: 'Elektrikli & Hibrit', readTime: '5 dk okuma', date: '18 Kasım 2026',
      slug: 'elektrikli', image: 'images/electric.png',
      title: 'Elektrikli Araçla Uzun Yol: Togg T10X ve Audi e-tron GT Şarj Rehberi',
      excerpt: 'DC hızlı şarj istasyonlarında 25 dakikada %80 doluluk, rejeneratif frenleme ipuçları ve şehirlerarası sıfır emisyonlu sürüş planlaması.',
      tags: ['Elektrikli GT', 'DC Hızlı Şarj', 'Sıfır Emisyon'],
      paras: [
        'Yeni nesil elektrikli GT ve SUV modelleri şehirlerarası yolculuk alışkanlıklarını tamamen değiştirdi. Filomuzda yer alan Togg T10X V2 Uzun Menzil ve Audi e-tron GT, yüksek hızlı DC şarj desteği ve bagajda hazır sunulan hızlı şarj kablo kitiyle teslim edilir.',
        'Uzun yolda batarya seviyesini %20 ile %80 aralığında tutarak yapılan kısa kahve molaları en yüksek şarj hızını sağlar; üstelik sessiz kabin izolasyonu sürüş yorgunluğunu minimuma indirir.'
      ],
      tips: [
        'Tüm elektrikli araçlarımızda hızlı şarj kablo kiti ücretsiz olarak bagajda yer alır.',
        'İnişli rotalarda rejeneratif frenleme kademesini artırarak menzili %12’ye kadar uzatabilirsiniz.',
        '7 gün ve üzeri esnek kiralama paketleriyle şehir içi ve şehirlerarası maliyet avantajı yakalayın.'
      ]
    },
    {
      id: 'blog-insurance', cat: 'guide', catLabel: 'Kiralama & Güvenlik', readTime: '3 dk okuma', date: '12 Kasım 2026',
      slug: 'sedan', image: 'images/hero-sedan.png',
      title: 'Araç Kiralamada Kasko, Muafiyet ve Güvenli Teslim Alma Rehberi',
      excerpt: 'Standart kasko ile muafiyetsiz tam kasko arasındaki farklar, teslim anında dikkat edilmesi gereken belgeler ve 7/24 yol yardımı sürecimiz.',
      tags: ['Tam Kasko', '7/24 Yol Yardımı', 'Güvenli Sürüş'],
      paras: [
        'Vellora’da gördüğünüz tüm günlük kiralama fiyatlarına standart kasko güvencesi ve Türkiye genelinde 7/24 yol yardımı dahildir; şubede sürpriz zorunlu ücretlerle karşılaşmazsınız.',
        'Uzun otoyol sürüşlerinde taş sıçraması kaynaklı cam, far, ayna ve lastik hasarlarını da sıfır riskle güvence altına almak isterseniz rezervasyon sırasında Muafiyetsiz Tam Kasko paketini tek tıkla ekleyebilirsiniz.'
      ],
      tips: [
        'Teslimat sırasında geçerli kimlik, en az 2 yıllık ehliyet (minimum 21 yaş) ve kredi kartı ibraz edilir.',
        'Alış saatinden (10:00) 24 saat öncesine kadar rezervasyon kodunuzla ücretsiz iptal hakkınız vardır.',
        'Her türlü yol yardımı ihtiyacında 0850 000 00 00 hattımız 7/24 kesintisiz hizmet verir.'
      ]
    },
    {
      id: 'blog-winter', cat: 'guide', catLabel: 'Kiralama & Güvenlik', readTime: '4 dk okuma', date: '05 Kasım 2026',
      slug: 'suv', image: 'images/blog/kis-dag-rotasi.jpg',
      title: 'Kış ve Dağ Rotalarında Güvenli Sürüş: Ekipman ve SUV Seçimi',
      excerpt: 'Soğuk hava koşullarında takip mesafesi, kış hazırlığı ve kayak taşıyıcı / kar zinciri paketiyle sorunsuz kış tatili planlaması.',
      tags: ['Kış Sürüşü', 'Kayak & Kar Zinciri', 'Volvo XC60'],
      paras: [
        'Hazarbaba, Erciyes veya Uludağ gibi kış rotalarına çıkarken güçlü çekiş karakteri, yüksek gövde yapısı ve ısıtmalı kabin konforu sürüş güvenliğini doğrudan belirler.',
        'Premium SUV sınıfımızdaki Volvo XC60 D4 ve Range Rover Velar modellerini Kayak Taşıyıcı & Kar Zinciri Kiti ile birleştirerek ekipmanlarınızı kabin dışında güvenle taşıyabilirsiniz.'
      ],
      tips: [
        'Hizmetler bölümünden 4 çift kayak / 2 snowboard kapasiteli tavan taşıyıcı ve kar zinciri kitini ekleyebilirsiniz.',
        'Sabah erken saatlerdeki gizli buzlanmaya karşı takip mesafesini iki katına çıkarın.',
        'Uzun kış yolculukları için araç içi 5G Wi-Fi ve çoklu hızlı şarj kitini tercih edebilirsiniz.'
      ]
    },
    {
      id: 'blog-hybrid', cat: 'ev', catLabel: 'Elektrikli & Hibrit', readTime: '3 dk okuma', date: '29 Ekim 2026',
      slug: 'hibrit', image: 'images/models/hybrid-sedan.png',
      title: 'Şehir İçinde Yakıt Tasarrufu: Neden Hibrit Konfor Sınıfı Tercih Edilmeli?',
      excerpt: 'Şarj kablosuna ihtiyaç duymadan kendi kendini şarj eden hibrit motor teknolojisiyle dur-kalk trafikte %40’a varan yakıt avantajı.',
      tags: ['Hibrit Konfor', 'Yakıt Ekonomisi', 'Şehir İçi'],
      paras: [
        'Yoğun şehir içi trafiğinde frenleme sırasında açığa çıkan enerjiyi bataryasında depolayan hibrit araçlar, kalkışlarda ve düşük hızlarda tamamen sessiz elektrik motoruyla ilerler.',
        'Toyota Corolla Hybrid ve Toyota C-HR Hybrid modellerimiz, harici şarj istasyonu aramaya gerek kalmadan hem şehir içinde hem de uzun yolda otomatik vites konforu ve üstün yakıt ekonomisi sunar.'
      ],
      tips: [
        'Dışarıdan şarj gerektirmez; standart benzin istasyonlarından saniyeler içinde yakıt alır.',
        'Tüm Hibrit Konfor modellerimiz tam otomatik şanzımanlıdır.',
        'İş seyahatleri ve kampüs/şehir içi ulaşım için en dengeli bütçe dostu seçenektir.'
      ]
    },
    {
      id: 'blog-family', cat: 'travel', catLabel: 'Rota & Seyahat', readTime: '4 dk okuma', date: '20 Ekim 2026',
      slug: 'minivan', image: 'images/models/minivan-grey.png',
      title: 'Kalabalık Aile ve Grup Seyahatlerinde 8 Kişilik VIP Minivan Konforu',
      excerpt: 'İki ayrı araç kiralamak yerine tek VIP kabinde 8 yolcu, 5 büyük bavul ve ISOFIX çocuk koltuğu uyumuyla grup yolculuklarını keyfe dönüştürün.',
      tags: ['8 Kişilik VIP', 'Aile Tatili', 'V-Serisi & Multivan'],
      paras: [
        'Geniş aile tatillerinde veya arkadaş grubu transferlerinde iki ayrı otomobil kiralamak hem yakıt ve otoyol geçiş maliyetini ikiye katlar hem de yol boyu iletişimi böler.',
        'Mercedes-Benz V-Serisi 250d ve Volkswagen Multivan 2.0 TDI modellerimiz 8 kişilik ferah VIP koltuk düzeni, 5 büyük bavul kapasitesi ve çocuk koltuğu / tavan bagajı uyumuyla tek araçta birinci sınıf yolculuk sağlar.'
      ],
      tips: [
        'Bebek ve çocuk yolcular için buharla dezenfekte edilmiş ISOFIX koltuk ekleyebilirsiniz.',
        'Ön yüklü HGS & Otoyol Paketi ile köprü ve gişelerden beklemeden geçebilirsiniz.',
        'Adrese teslimat seçeneğiyle VIP minivanınız sabah 10:00’da kapınıza getirilir.'
      ]
    }
  ];

  let refreshBlogHook = null;

  function openBlogReader(rawPost) {
    const p = I && I.blogPost ? I.blogPost(rawPost) : rawPost;
    const cat = V.cat(rawPost.slug);
    const w = el('article', 'blog-reader');
    w.appendChild(modalTitle(p.title));
    const meta = el('div', 'blog-reader-meta');
    meta.appendChild(el('span', 'chip', p.catLabel));
    meta.appendChild(el('span', null, p.date + ' · ' + p.readTime + ' · ' + t('blogAuthor')));
    w.appendChild(meta);
    w.appendChild(carImg(rawPost.image, 'blog-reader-hero', p.title));
    const body = el('div', 'blog-reader-body');
    (p.paras || []).forEach((txt) => body.appendChild(el('p', null, txt)));
    w.appendChild(body);
    if (p.tips && p.tips.length) {
      const tipsBox = el('div', 'blog-tips-box');
      tipsBox.appendChild(el('h4', null, t('blogTipsHeading')));
      const ul = el('ul');
      p.tips.forEach((tip) => ul.appendChild(el('li', null, tip)));
      tipsBox.appendChild(ul);
      w.appendChild(tipsBox);
    }
    const ctaName = cat ? cName(cat) : p.catLabel;
    const cta = el('button', 'btn-primary', t('blogBookCta', { name: ctaName }), { type: 'button' });
    cta.addEventListener('click', () => { closeModal(); goBook(rawPost.slug, ''); });
    w.appendChild(cta);
    openModal(w, true);
  }

  function makeChevronBtn(label, onClick) {
    const btn = el('button', 'pblog-btn-solid', null, { type: 'button' });
    btn.appendChild(el('span', null, label));
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'M9 5L16 12L9 19');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2.1');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    btn.appendChild(svg);
    btn.addEventListener('click', onClick);
    return btn;
  }

  function renderBlog() {
    const sliderBox = $('#pblog-slider');
    const slidesWrap = $('#pblog-slides');
    const dotsBox = $('#pblog-dots');
    const prevBtn = $('#pblog-prev');
    const nextBtn = $('#pblog-next');
    const archiveBox = $('#pblog-archive');
    const tabsBox = $('#blog-tabs');
    const grid = $('#blog-grid');
    const toggleAllBtn = $('#pblog-toggle-all');
    if (!slidesWrap || !tabsBox || !grid) return;

    let slideIdx = 0;
    let slideTimer = 0;
    let sliderPaused = false;
    let curCat = 'all';
    let showAll = false;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function isStudioImage(src) {
      return /electric\.png|models\//.test(src || '');
    }

    function getGroups() {
      return [
        { key: 'all', label: t('allTab') },
        { key: 'travel', label: t('blogTabTravel') },
        { key: 'ev', label: t('blogTabEv') },
        { key: 'guide', label: t('blogTabGuide') }
      ];
    }

    function setActiveSlide(next) {
      slideIdx = (next + BLOG_POSTS.length) % BLOG_POSTS.length;
      $$('.pblog-slide', slidesWrap).forEach((s, i) => {
        s.classList.toggle('active', i === slideIdx);
        s.setAttribute('aria-hidden', String(i !== slideIdx));
      });
      if (dotsBox) {
        $$('.pblog-dot', dotsBox).forEach((d, i) => {
          const on = i === slideIdx;
          d.classList.toggle('active', on);
          d.setAttribute('aria-selected', String(on));
        });
      }
    }

    function scheduleSlide() {
      clearInterval(slideTimer);
      if (reduced) return;
      slideTimer = setInterval(() => {
        if (!sliderPaused && !document.hidden) setActiveSlide(slideIdx + 1);
      }, 5600);
    }

    function drawSlider() {
      slidesWrap.innerHTML = '';
      if (dotsBox) dotsBox.innerHTML = '';

      BLOG_POSTS.forEach((raw, idx) => {
        const p = I && I.blogPost ? I.blogPost(raw) : raw;
        const slide = el(
          'article',
          'pblog-slide' + (idx === slideIdx ? ' active' : '') + (isStudioImage(raw.image) ? ' is-studio' : ''),
          null,
          { 'aria-hidden': String(idx !== slideIdx) }
        );
        slide.appendChild(carImg(raw.image, 'pblog-slide-bg', p.title, { loading: idx === 0 ? 'eager' : 'lazy' }));

        const inner = el('div', 'pblog-slide-inner');
        inner.appendChild(el('p', 'pblog-date', p.date));

        const kicker = el('h6', 'pblog-kicker');
        kicker.appendChild(el('span', null, t('blogKicker')));
        kicker.appendChild(el('span', 'pblog-kicker-sep', '·'));
        kicker.appendChild(el('span', 'pblog-kicker-cat', p.catLabel));
        inner.appendChild(kicker);

        const h2 = el('h2', 'pblog-title', p.title);
        h2.addEventListener('click', () => openBlogReader(raw));
        inner.appendChild(h2);

        inner.appendChild(el('p', 'pblog-excerpt', p.excerpt));

        const actions = el('div', 'pblog-actions');
        actions.appendChild(makeChevronBtn(t('blogReadBtn'), () => openBlogReader(raw)));

        const goBlogBtn = el('button', 'pblog-btn-outline', t('blogGoBtn'), { type: 'button' });
        goBlogBtn.addEventListener('click', () => {
          curCat = 'all';
          showAll = true;
          drawArchive();
          if (archiveBox) archiveBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        actions.appendChild(goBlogBtn);

        inner.appendChild(actions);
        slide.appendChild(inner);
        slidesWrap.appendChild(slide);

        if (dotsBox) {
          const dot = el('button', 'pblog-dot' + (idx === slideIdx ? ' active' : ''), null, {
            type: 'button',
            role: 'tab',
            'aria-selected': String(idx === slideIdx),
            'aria-label': (idx + 1) + '. blog'
          });
          dot.addEventListener('click', () => { setActiveSlide(idx); scheduleSlide(); });
          dotsBox.appendChild(dot);
        }
      });
    }

    function drawArchive() {
      const notchTitle = $('#pblog-notch-title');
      if (notchTitle) notchTitle.textContent = t('blogTitle');

      tabsBox.innerHTML = '';
      getGroups().forEach((g) => {
        const b = el('button', 'pk-tab' + (curCat === g.key ? ' active' : ''), g.label, {
          type: 'button',
          role: 'tab',
          'aria-selected': String(curCat === g.key)
        });
        b.addEventListener('click', () => {
          curCat = g.key;
          if (curCat !== 'all') showAll = true;
          drawArchive();
        });
        tabsBox.appendChild(b);
      });

      const filtered = BLOG_POSTS.filter((raw) => curCat === 'all' || raw.cat === curCat);
      const visibleList = (curCat === 'all' && !showAll) ? filtered.slice(0, 3) : filtered;

      grid.innerHTML = '';
      visibleList.forEach((raw) => {
        const p = I && I.blogPost ? I.blogPost(raw) : raw;
        const card = el('article', 'pblog-banner-card' + (isStudioImage(raw.image) ? ' is-studio' : ''));
        card.appendChild(carImg(raw.image, 'pblog-banner-img', p.title, { loading: 'lazy' }));

        const content = el('div', 'pblog-banner-content');
        const meta = el('div', 'pblog-banner-meta');
        meta.appendChild(el('span', null, p.date));
        meta.appendChild(el('span', 'pblog-banner-badge', p.catLabel));
        meta.appendChild(el('span', null, p.readTime));
        content.appendChild(meta);

        const h3 = el('h3', null, p.title);
        h3.addEventListener('click', () => openBlogReader(raw));
        content.appendChild(h3);

        content.appendChild(el('p', null, p.excerpt));
        content.appendChild(makeChevronBtn(t('blogReadBtn'), () => openBlogReader(raw)));

        card.appendChild(content);
        grid.appendChild(card);
      });

      if (toggleAllBtn && toggleAllBtn.parentElement) {
        if (curCat === 'all' && filtered.length > 3) {
          toggleAllBtn.parentElement.hidden = false;
          toggleAllBtn.textContent = showAll
            ? t('blogShowLess')
            : t('blogShowAll', { n: filtered.length });
        } else {
          toggleAllBtn.parentElement.hidden = true;
        }
      }
    }

    if (prevBtn) prevBtn.onclick = () => { setActiveSlide(slideIdx - 1); scheduleSlide(); };
    if (nextBtn) nextBtn.onclick = () => { setActiveSlide(slideIdx + 1); scheduleSlide(); };
    if (toggleAllBtn) {
      toggleAllBtn.onclick = () => {
        showAll = !showAll;
        drawArchive();
        if (!showAll && archiveBox) archiveBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    }

    if (sliderBox) {
      sliderBox.addEventListener('mouseenter', () => { sliderPaused = true; });
      sliderBox.addEventListener('mouseleave', () => { sliderPaused = false; });
      let dragX = null;
      sliderBox.addEventListener('pointerdown', (e) => { dragX = e.clientX; }, { passive: true });
      sliderBox.addEventListener('pointerup', (e) => {
        if (dragX === null) return;
        const dx = e.clientX - dragX;
        dragX = null;
        if (Math.abs(dx) > 44) {
          setActiveSlide(slideIdx + (dx < 0 ? 1 : -1));
          scheduleSlide();
        }
      }, { passive: true });
    }

    function drawAll() {
      drawSlider();
      drawArchive();
    }

    refreshBlogHook = drawAll;
    drawAll();
    scheduleSlide();
  }

  /* ---------- Merak Edilen Sorular (SSS Akordeon) ---------- */
  $$('.faq-q').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const isOpen = item.classList.contains('open');
      $$('.faq-item').forEach((it) => {
        it.classList.remove('open');
        const q = $('.faq-q', it);
        if (q) q.setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  const askVellaBtn = $('#faq-ask-vella');
  if (askVellaBtn) {
    askVellaBtn.addEventListener('click', () => {
      const fab = document.getElementById('vella-toggle');
      const panel = document.getElementById('vella-panel');
      if (fab && panel && panel.hidden) fab.click();
      const inp = document.getElementById('vella-input');
      if (inp) inp.focus();
    });
  }

  /* ---------- Dil değiştiğinde tüm dinamik bileşenleri anında güncelle ---------- */
  window.addEventListener('vellora:lang', () => {
    if (!V.categories.length) return;
    fillPrices();
    if (I && I.applyStaticDOM) I.applyStaticDOM();
    renderLocationOptions();
    renderCarOptions();
    renderModelOptions();
    renderExtraCheckboxes();
    updateHint();
    refreshQuote();
    renderCatalog();
    if (refreshFeaturedHook) refreshFeaturedHook();
    if (refreshCampaignsHook) refreshCampaignsHook();
    if (syncServicesHook) syncServicesHook();
    if (refreshBlogHook) refreshBlogHook();
    Object.keys(rules).forEach((name) => {
      const n = document.getElementById(name);
      if (n && n.closest('.field') && n.closest('.field').classList.contains('invalid')) validateField(name);
    });
    if (!$('#booking-result').hidden && lastBookingRes) showResult(lastBookingRes, false);
    renderMine();
  });

  /* ---------- Başlat ---------- */
  V.ready.then(() => { fillStatic(); renderFeatured(); renderCatalog(); renderCampaigns(); renderServices(); renderBlog(); renderModelOptions(); updateHint(); renderMine(); }).catch(offline);
})();

