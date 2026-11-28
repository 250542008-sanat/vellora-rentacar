/* Vellora - arayüz mantığı: veritabanından gelen veriyle çalışır */
(function () {
  'use strict';

  const V = window.Vellora;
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
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const debounce = (fn, ms) => { let t; return function () { clearTimeout(t); const a = arguments; t = setTimeout(() => fn.apply(null, a), ms); }; };

  /* ---------- Navbar ---------- */
  const nav = $('#navbar');
  window.addEventListener('scroll', () => nav.classList.toggle('scrolled', window.scrollY > 10), { passive: true });

  /* ---------- Hero: pürüzsüz dikişsiz bulut/sis/dalga dokusu + fare paralaksı ---------- */
  const heroSec = $('#filo');
  const heroParallax = $('.hero-parallax');
  if (heroSec) {
    // 1 kez açılışta dikişsiz, kare/köşe izi bırakmayan organik bulut-sis-dalga PNG dokusu üretir (60/120 FPS GPU)
    const makeSeamlessLayer = (w, h, gxBase, gyBase, rgb, alphaScale, bias, seed) => {
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d');
      const img = ctx.createImageData(w, h);
      const d = img.data;
      const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
      const hash = (x, y, s) => {
        let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
        n = Math.imul(n ^ (n >>> 13), 1274126177);
        return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
      };
      const octs = [
        { gx: gxBase, gy: gyBase, amp: 0.56, s: seed },
        { gx: gxBase * 2, gy: gyBase * 2, amp: 0.29, s: seed + 17 },
        { gx: gxBase * 4, gy: gyBase * 4, amp: 0.15, s: seed + 43 }
      ];
      const xTab = octs.map((o) => {
        const i0 = new Int16Array(w), i1 = new Int16Array(w), fx = new Float32Array(w);
        for (let x = 0; x < w; x++) {
          const p = (x / w) * o.gx;
          const k = p | 0;
          i0[x] = k % o.gx;
          i1[x] = (k + 1) % o.gx;
          fx[x] = fade(p - k);
        }
        return { i0, i1, fx, gx: o.gx, gy: o.gy, amp: o.amp, s: o.s };
      });
      for (let y = 0; y < h; y++) {
        const envY = Math.pow(Math.sin((Math.PI * (y + 0.5)) / h), 1.45);
        const yInfo = xTab.map((o) => {
          const p = (y / h) * o.gy;
          const k = p | 0;
          return { j0: k, j1: k + 1, fy: fade(p - k) };
        });
        let idx = y * w * 4;
        for (let x = 0; x < w; x++) {
          let v = 0;
          for (let k = 0; k < 3; k++) {
            const o = xTab[k], yi = yInfo[k];
            const n00 = hash(o.i0[x], yi.j0, o.s);
            const n10 = hash(o.i1[x], yi.j0, o.s);
            const n01 = hash(o.i0[x], yi.j1, o.s);
            const n11 = hash(o.i1[x], yi.j1, o.s);
            const nx0 = n00 + (n10 - n00) * o.fx[x];
            const nx1 = n01 + (n11 - n01) * o.fx[x];
            v += (nx0 + (nx1 - nx0) * yi.fy) * o.amp;
          }
          const a = Math.max(0, Math.min(1, (v - bias) * alphaScale)) * envY;
          d[idx] = rgb[0];
          d[idx + 1] = rgb[1];
          d[idx + 2] = rgb[2];
          d[idx + 3] = (a * 255) | 0;
          idx += 4;
        }
      }
      ctx.putImageData(img, 0, 0);
      return 'url("' + cv.toDataURL('image/png') + '")';
    };

    heroSec.style.setProperty('--cloud-tex-1', makeSeamlessLayer(384, 160, 4, 3, [196, 224, 246], 1.15, 0.36, 11));
    heroSec.style.setProperty('--cloud-tex-2', makeSeamlessLayer(384, 160, 6, 4, [216, 236, 250], 1.20, 0.39, 29));
    heroSec.style.setProperty('--fog-tex', makeSeamlessLayer(384, 144, 5, 3, [208, 226, 240], 1.18, 0.37, 53));
    heroSec.style.setProperty('--wave-tex', makeSeamlessLayer(320, 112, 6, 24, [196, 234, 252], 1.45, 0.46, 79));

    if (heroParallax && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let rafId = 0, tx = 0, ty = 0;
      heroSec.addEventListener('pointermove', (e) => {
        const r = heroSec.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width - 0.5) * -12;
        ty = ((e.clientY - r.top) / r.height - 0.5) * -7;
        if (!rafId) {
          rafId = requestAnimationFrame(() => {
            heroParallax.style.setProperty('--hx', tx.toFixed(1) + 'px');
            heroParallax.style.setProperty('--hy', ty.toFixed(1) + 'px');
            rafId = 0;
          });
        }
      }, { passive: true });
      heroSec.addEventListener('pointerleave', () => {
        heroParallax.style.setProperty('--hx', '0px');
        heroParallax.style.setProperty('--hy', '0px');
      }, { passive: true });
    }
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
  const revealTargets = $$('.featured-wrap, .promo, .pk-header, .pk-track-wrap, .srv-track-wrap, .feature, .booking-form, .support-form, .support-info, .faq-list, .faq-cta, .section-title, .section-sub');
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
    return c.name + ' · ' + V.fmt(c.daily_price) + '/gün' + (avail === 0 ? ' · müsait değil' : '');
  }

  function fillStatic() {
    V.locations.forEach((l) => locSel.appendChild(el('option', null, l.name, { value: l.id })));
    V.categories.forEach((c) => carSel.appendChild(el('option', null, carLabel(c), { value: c.slug })));

    const box = $('#extras');
    V.extras.forEach((e) => {
      const lab = el('label', 'check');
      const inp = el('input', null, null, { type: 'checkbox', id: 'extra-' + e.key, 'data-key': e.key });
      lab.appendChild(inp);
      lab.appendChild(document.createTextNode(' ' + e.name + ' '));
      lab.appendChild(el('em', null, '+' + V.fmt(e.price) + (e.per === 'day' ? '/gün' : ' tek sefer')));
      inp.addEventListener('change', () => {
        if (e.key === 'delivery') $('#address-field').hidden = !inp.checked;
        refreshQuote();
      });
      box.appendChild(lab);
    });

    // Fiyat metinleri
    $$('[data-price]').forEach((n) => { const c = V.cat(n.dataset.price); if (c) n.textContent = V.fmt(c.daily_price); });
    $$('[data-extra-price]').forEach((n) => {
      const e = V.extras.filter((x) => x.key === n.dataset.extraPrice)[0];
      if (e) n.textContent = V.fmt(e.price);
    });

    // İstatistikler ve sayaç animasyonu
    $$('[data-stat]').forEach((n) => { n.dataset.count = V.stats[n.dataset.stat] || 0; });
    const counters = $$('.feature-num');
    const run = (n) => {
      const end = +n.dataset.count; let start = null;
      const step = (t) => {
        if (start === null) start = t;
        const p = Math.min((t - start) / 1200, 1);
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
  const phoneLooksValid = () => /^(\+?90|0)?5\d{9}$/.test($('#phone').value.replace(/[\s()-]/g, ''));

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
      modelSel.appendChild(el('option', null, 'Önce araç sınıfı seçin', { value: '' }));
      modelSel.disabled = true;
      showPreview();
      return;
    }
    modelSel.disabled = false;
    modelSel.appendChild(el('option', null, 'Fark etmez (sınıftan herhangi bir model)', { value: '' }));
    const list = V.modelsOf(slug);
    list.forEach((m) => {
      const a = avail ? avail.models[m.id] : undefined;
      const o = el('option', null, m.name + ' · ' + m.color + (soldOut(a) ? ' · müsait değil' : ''), { value: m.id });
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
    box.appendChild(el('img', null, null, { src: (m || c).image, alt: m ? m.name : c.name }));
    const t = el('div', 'mp-info');
    t.appendChild(el('strong', null, m ? m.name : c.name + ' sınıfı'));
    t.appendChild(el('span', null, m ? c.name + ' · ' + m.color + ' · ' + V.fmt(c.daily_price) + '/gün' : 'Model seçmezseniz sınıftaki müsait bir araç atanır. ' + V.fmt(c.daily_price) + '/gün'));
    t.appendChild(el('span', null, c.seats + ' kişi · ' + c.bags + ' bavul · ' + c.transmission + ' · ' + c.fuel));
    box.appendChild(t);
    box.hidden = false;
  }

  function updateHint() {
    const hint = $('#avail-hint');
    if (!avail) { hint.className = 'hint hint-wide'; hint.textContent = 'Müsaitliği görmek için nokta ve tarihleri seçin.'; return; }
    const mid = modelSel.value;
    if (mid) {
      hint.className = 'hint hint-wide ok';
      hint.textContent = 'Seçtiğiniz tarihlerde bu noktada bu modelden ' + avail.models[mid] + ' araç müsait.';
    } else if (carSel.value) {
      hint.className = 'hint hint-wide ok';
      hint.textContent = 'Seçtiğiniz tarihlerde bu noktada bu sınıfta ' + avail.cats[carSel.value] + ' araç müsait.';
    } else {
      const n = Object.keys(avail.cats).filter((k) => avail.cats[k] > 0).length;
      hint.className = 'hint hint-wide';
      hint.textContent = n ? 'Bu tarihlerde ' + n + ' araç sınıfı müsait. Müsait olmayanlar listede pasif görünür.' : 'Bu tarihlerde bu noktada müsait araç yok. Başka bir tarih veya nokta deneyin.';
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
      .catch((e) => { if (seq === availSeq) { const h = $('#avail-hint'); h.className = 'hint hint-wide err'; h.textContent = e.message; } });
  }

  /* Fiyat teklifi */
  let quoteSeq = 0;
  function showQuote(q, note, noteErr) {
    $('#sum-days').textContent = q ? q.days + ' gün' : '–';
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
        if (q.first_free) notes.push('İlk rezervasyonunuza özel: ek sürücü ücretsiz.');
        else if (selectedExtras().indexOf('driver') > -1 && !phoneLooksValid()) notes.push('Telefon numaranızı girince ilk rezervasyon avantajı uygulanır.');
        if (q.weekend) notes.push('Hafta sonu alış indirimi uygulandı.');
        if (q.lines.some((l) => l.key === 'delivery')) notes.push('Adrese teslimat tek sefer ücreti toplama dahildir.');
        showQuote(q, notes.join(' '));
      })
      .catch((e) => { if (seq === quoteSeq) showQuote(null, e.message, true); });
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

  /* ---------- Doğrulama ---------- */
  const rules = {
    fullname: (v) => (v.trim().split(/\s+/).length >= 2 && v.trim().length >= 5 ? '' : 'Lütfen ad ve soyadınızı girin.'),
    phone: (v) => (/^(\+?90|0)?5\d{9}$/.test(v.replace(/[\s()-]/g, '')) ? '' : 'Geçerli bir cep telefonu girin (05xx xxx xx xx).'),
    email: (v) => (!v.trim() || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) ? '' : 'E-posta adresi geçersiz.'),
    location: (v) => (v ? '' : 'Teslim noktası seçin.'),
    car: (v) => (v ? '' : 'Araç sınıfı seçin.'),
    pickup: (v) => (v ? '' : 'Alış tarihi seçin.'),
    dropoff: (v) => (!v ? 'Teslim tarihi seçin.' : (datesOk() ? '' : 'Teslim tarihi alış tarihinden sonra olmalı.')),
    address: (v) => (selectedExtras().indexOf('delivery') > -1 && v.trim().length < 8 ? 'Teslimat için açık adresinizi yazın.' : '')
  };
  function setError(name, err) {
    const input = document.getElementById(name);
    if (input && input.closest('.field')) input.closest('.field').classList.toggle('invalid', !!err);
    const small = document.querySelector('.error[data-for="' + name + '"]');
    if (small) small.textContent = err;
  }
  function validateField(name) {
    const err = rules[name](document.getElementById(name).value);
    setError(name, err);
    return !err;
  }
  Object.keys(rules).forEach((name) => {
    const n = document.getElementById(name);
    n.addEventListener('blur', () => validateField(name));
    if (n.tagName === 'SELECT' || n.type === 'date') {
      n.addEventListener('change', () => { if (n.closest('.field').classList.contains('invalid')) validateField(name); });
    }
  });

  /* ---------- Rezervasyon kartları ---------- */
  function plateBadge(text) {
    const h = el('span', 'plate-holder');
    const inner = el('span', 'plate-inner');
    inner.appendChild(el('span', 'plate-tr', 'TR'));
    inner.appendChild(el('span', 'plate-num', text || '23 VELLORA'));
    h.appendChild(inner);
    h.appendChild(el('span', 'plate-rim', 'VELLORA · YOLUN TADINI ÇIKARIN'));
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
    head.appendChild(el('span', 'res-badge ' + r.status, r.status === 'active' ? 'Aktif' : 'İptal edildi'));
    c.appendChild(head);
    if (r.image) c.appendChild(el('img', 'res-img', null, { src: r.image, alt: r.model }));
    c.appendChild(row('Araç', r.category + ' · ' + r.model + ' (' + r.color + ', ' + r.year + ')'));
    c.appendChild(row('Plaka', plateBadge(r.plate)));
    c.appendChild(row('Teslim noktası', r.location));
    c.appendChild(row('Tarih', V.fmtDate(r.pickup) + ' 10:00 → ' + V.fmtDate(r.dropoff) + ' (' + r.days + ' gün)'));
    if (r.extras.length) c.appendChild(row('Ek hizmetler', r.extras.map((e) => e.name + (e.price === 0 ? ' (ücretsiz)' : '')).join(', ')));
    if (r.delivery_address) c.appendChild(row('Teslimat adresi', r.delivery_address));
    if (r.discount > 0) c.appendChild(row('İndirim', '−' + V.fmt(r.discount)));
    c.appendChild(row('Toplam', V.fmt(r.total)));
    if (opts.cancel && r.status === 'active') {
      const b = el('button', 'btn-cancel', 'Rezervasyonu iptal et', { type: 'button' });
      if (!r.cancellable) {
        b.disabled = true;
        b.title = 'Ücretsiz iptal süresi geçti. 0850 000 00 00';
        c.appendChild(b);
        c.appendChild(el('small', 'res-note', 'Ücretsiz iptal süresi (alıştan 24 saat önce) geçti. İptal için 0850 000 00 00 numaralı hattı arayın.'));
      } else {
        b.addEventListener('click', () => opts.cancel(r, b));
        c.appendChild(b);
        c.appendChild(el('small', 'res-note', 'Ücretsiz iptal: ' + new Date(r.cancel_deadline).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) + ' tarihine kadar.'));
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
    if (!window.confirm(r.code + ' kodlu rezervasyonu iptal etmek istiyor musunuz?')) return;
    btn.disabled = true;
    V.post('/api/reservations/' + encodeURIComponent(r.code) + '/cancel', { phone: phone })
      .then(() => { done(); refreshAvailability(); })
      .catch((e) => { btn.disabled = false; window.alert(e.message); });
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
    if (!ok) { msg.textContent = 'Lütfen işaretli alanları düzeltin.'; msg.classList.add('err'); return; }
    const btn = $('#submit-booking');
    btn.disabled = true; msg.textContent = 'Rezervasyon kaydediliyor…';
    const chosenLoc = chosenLocObj();
    V.post('/api/reservations', {
      fullname: $('#fullname').value, phone: $('#phone').value, email: $('#email').value,
      location: backendLocationId(), category: carSel.value, model: modelSel.value, pickup: pickup.value, dropoff: dropoff.value,
      extras: selectedExtras(), address: $('#address').value
    }).then((res) => {
      if (chosenLoc && chosenLoc.proxyId) res.reservation.location = chosenLoc.name;
      remember(res.reservation.code, $('#phone').value);
      msg.textContent = '';
      showResult(res);
      form.reset();
      dropoff.min = iso(today);
      $('#address-field').hidden = true;
      $$('.field').forEach((f) => f.classList.remove('invalid'));
      showQuote(null, '');
      refreshAvailability();
      renderMine();
      V.get('/api/bootstrap').then((d) => { V.stats = d.stats; }).catch(() => {});
    }).catch((err) => {
      msg.textContent = err.message; msg.classList.add('err');
      if (err.status === 409) refreshAvailability();
    }).then(() => { btn.disabled = false; });
  });

  function showResult(res) {
    const box = $('#booking-result');
    box.innerHTML = '';
    box.appendChild(el('h3', null, 'Rezervasyonunuz onaylandı'));
    box.appendChild(el('p', 'res-sub', 'Aşağıdaki kodu ve telefon numaranızı saklayın. Rezervasyonu bunlarla sorgulayabilir veya iptal edebilirsiniz.'));
    box.appendChild(resCard(res.reservation));
    const notes = [];
    if (res.quote.first_free) notes.push('İlk rezervasyon avantajı: ek sürücü ücretsiz uygulandı.');
    if (res.quote.weekend) notes.push('Hafta sonu indirimi uygulandı.');
    if (notes.length) box.appendChild(el('p', 'res-sub', notes.join(' ')));
    const copy = el('button', 'btn-ghost', 'Kodu kopyala', { type: 'button' });
    copy.addEventListener('click', () => {
      const done = () => { copy.textContent = 'Kopyalandı'; };
      if (navigator.clipboard) navigator.clipboard.writeText(res.reservation.code).then(done, () => { copy.textContent = res.reservation.code; });
      else copy.textContent = res.reservation.code;
    });
    box.appendChild(copy);
    box.hidden = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
    [{ slug: 'all', name: 'Tümü' }].concat(V.categories).forEach((c) => {
      const on = c.slug === catTab;
      const count = c.slug === 'all' ? V.models.length : V.modelsOf(c.slug).length;
      const b = el('button', 'tab' + (on ? ' active' : ''), null, { type: 'button', role: 'tab', id: 'tab-' + c.slug, 'aria-selected': String(on) });
      b.appendChild(document.createTextNode(c.name));
      b.appendChild(el('span', 'tab-count', String(count)));
      b.addEventListener('click', () => { catTab = c.slug; renderCatalog(); });
      tabs.appendChild(b);
    });

    const grid = $('#catalog-grid');
    grid.innerHTML = '';
    V.models.filter((m) => catTab === 'all' || m.category === catTab).forEach((m) => {
      const c = V.cat(m.category);
      const card = el('article', 'car-card', null, { id: 'car-' + m.id });
      const pic = el('button', 'car-pic', null, { type: 'button', 'aria-label': m.name + ' detayları' });
      pic.appendChild(el('img', null, null, { src: m.image, alt: m.name, loading: 'lazy' }));
      pic.addEventListener('click', () => openDetail(m.category, m.id));
      card.appendChild(pic);
      const body = el('div', 'car-body');
      const topRow = el('div', 'car-plate-row');
      topRow.appendChild(el('span', 'car-cat', c.name));
      topRow.appendChild(plateBadge('23 VLR ' + String(100 + m.id)));
      body.appendChild(topRow);
      body.appendChild(el('h3', 'car-name', m.name));
      body.appendChild(el('p', 'car-sub', m.color + ' · ' + c.seats + ' kişi · ' + c.transmission + ' · ' + c.fuel));
      const foot = el('div', 'car-foot');
      const price = el('div', 'car-price');
      price.appendChild(el('strong', null, V.fmt(c.daily_price)));
      price.appendChild(el('small', null, ' / gün'));
      foot.appendChild(price);
      const acts = el('div', 'car-actions');
      const d = el('button', 'btn-ghost btn-sm', 'Detay', { type: 'button', id: 'car-detail-' + m.id });
      d.addEventListener('click', () => openDetail(m.category, m.id));
      const k = el('button', 'btn-primary btn-sm', 'Kirala', { type: 'button', id: 'car-book-' + m.id });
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
    const title = m ? m.name : c.name;
    const w = el('div', 'detail');
    w.appendChild(el('img', 'detail-img', null, { src: (m || c).image, alt: title }));
    const side = el('div', 'detail-side');
    side.appendChild(modalTitle(title));
    if (m) side.appendChild(el('p', 'detail-cat', c.name + ' sınıfı · ' + m.color));
    const dp = el('div', 'detail-plate');
    dp.appendChild(plateBadge(m ? '23 VLR ' + String(100 + m.id) : '23 VELLORA'));
    side.appendChild(dp);
    side.appendChild(el('p', 'detail-price', V.fmt(c.daily_price) + ' / gün'));
    side.appendChild(el('p', 'detail-desc', c.description));
    const chips = el('div', 'chips');
    [c.seats + ' kişilik', c.bags + ' bavul', c.transmission, c.fuel, 'Filoda ' + (m ? m.fleet : c.fleet) + ' araç'].forEach((t) => chips.appendChild(el('span', 'chip', t)));
    side.appendChild(chips);

    if (ms.length > 1) {
      side.appendChild(el('p', 'detail-sub', c.name + ' sınıfındaki modeller'));
      const th = el('div', 'thumbs');
      ms.forEach((x) => {
        const t = el('button', 'thumb' + (m && m.id === x.id ? ' active' : ''), null, { type: 'button', title: x.name, 'aria-label': x.name });
        t.appendChild(el('img', null, null, { src: x.image, alt: '' }));
        t.appendChild(el('span', null, x.name));
        t.addEventListener('click', () => openDetail(slug, x.id));
        th.appendChild(t);
      });
      side.appendChild(th);
    }
    side.appendChild(el('p', 'detail-note', 'Kasko ve 7/24 yol yardımı dahildir. Modeller "veya benzeri" olarak sunulur. Müsaitlik için rezervasyon formunda nokta ve tarih seçin.'));
    const b = el('button', 'btn-primary', m ? 'Bu modeli kirala' : 'Bu sınıfı kirala', { type: 'button', id: 'detail-book' });
    b.addEventListener('click', () => { closeModal(); goBook(slug, m ? m.id : ''); });
    side.appendChild(b);
    w.appendChild(side);
    openModal(w, true);
  }
  $$('[data-detail]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openDetail(a.dataset.detail); }));

  /* ---------- Arama ---------- */
  function openSearch() {
    const w = el('div', 'search');
    w.appendChild(modalTitle('Araç ara'));
    const inp = el('input', 'search-input', null, { type: 'search', id: 'search-input', placeholder: 'Örn. elektrikli, SUV, otomatik, 5 kişi…', autocomplete: 'off', 'aria-label': 'Araç ara' });
    const list = el('div', 'search-list');
    w.appendChild(inp); w.appendChild(list);

    function render() {
      const q = inp.value.trim().toLocaleLowerCase('tr');
      list.innerHTML = '';
      const found = V.models.filter((m) => {
        const c = V.cat(m.category);
        const hay = (m.name + ' ' + m.color + ' ' + c.name + ' ' + c.slug + ' ' + c.description + ' ' + c.fuel + ' ' + c.transmission + ' ' + c.seats + ' kişi ' + c.daily_price).toLocaleLowerCase('tr');
        return q.split(/\s+/).every((t) => hay.indexOf(t) > -1);
      });
      if (!found.length) { list.appendChild(el('p', 'search-empty', 'Sonuç bulunamadı. Başka bir arama deneyin.')); return; }
      found.forEach((m) => {
        const c = V.cat(m.category);
        const b = el('button', 'search-row', null, { type: 'button', id: 'search-' + m.id });
        b.appendChild(el('img', null, null, { src: m.image, alt: '' }));
        const t = el('span', 'search-text');
        t.appendChild(el('strong', null, m.name));
        t.appendChild(el('small', null, c.name + ' · ' + m.color + ' · ' + c.seats + ' kişi · ' + c.transmission + ' · ' + c.fuel));
        b.appendChild(t);
        b.appendChild(el('b', null, V.fmt(c.daily_price) + '/gün'));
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
    w.appendChild(modalTitle('Rezervasyonumu sorgula'));
    w.appendChild(el('p', 'detail-desc', 'Rezervasyon kodunuzu ve rezervasyonda kullandığınız telefon numarasını girin.'));
    const f = el('form', 'lookup-form', null, { novalidate: '' });
    const f1 = el('div', 'field'); f1.appendChild(el('label', null, 'Rezervasyon kodu', { for: 'l-code' }));
    f1.appendChild(el('input', null, null, { id: 'l-code', type: 'text', placeholder: 'VL-XXXXXX', autocomplete: 'off', maxlength: '12' }));
    const f2 = el('div', 'field'); f2.appendChild(el('label', null, 'Telefon', { for: 'l-phone' }));
    f2.appendChild(el('input', null, null, { id: 'l-phone', type: 'tel', placeholder: '05xx xxx xx xx', autocomplete: 'tel' }));
    const btn = el('button', 'btn-primary', 'Sorgula', { type: 'submit', id: 'lookup-submit' });
    const m = el('p', 'form-msg', '', { role: 'status' });
    const out = el('div', 'lookup-out');
    [f1, f2, btn, m].forEach((n) => f.appendChild(n));
    w.appendChild(f); w.appendChild(out);

    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = $('#l-code', f).value, phone = $('#l-phone', f).value;
      m.className = 'form-msg'; m.textContent = ''; out.innerHTML = '';
      if (!code.trim() || !phone.trim()) { m.textContent = 'Kod ve telefon numarasını girin.'; m.classList.add('err'); return; }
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
      }).catch((err) => { m.textContent = err.message; m.classList.add('err'); })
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
      return {
        title: 'Adrese teslimat',
        paras: ['Aracı teslim noktasında beklemek zorunda değilsiniz. Rezervasyon formunda “Adrese teslimat” seçeneğini işaretleyip açık adresinizi yazmanız yeterli.',
          'Ücret tek sefer ' + V.fmt(e ? e.price : 0) + ' olup toplam tutara otomatik eklenir.',
          'Araç alış gününde saat 10:00\'da adresinize getirilir, iade seçtiğiniz teslim noktasına yapılır.'],
        action: { label: 'Rezervasyona git', fn: () => { const c = document.getElementById('extra-delivery'); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('change')); } document.getElementById('rezervasyon').scrollIntoView({ behavior: 'smooth' }); } }
      };
    },
    roadside: () => ({
      title: '7/24 Yol yardımı',
      paras: ['Tüm kiralamalara kasko ve yol yardımı dahildir. Arıza, lastik patlaması, akü ve yakıt bitmesi gibi durumlarda 7/24 destek alırsınız.',
        'Yol yardımı için 0850 000 00 00 numaralı hattı arayın; aracın plakasını ve konumunuzu söylemeniz yeterli.'],
      action: { label: '0850 000 00 00 numarasını ara', href: 'tel:08500000000' }
    }),
    about: () => ({
      title: 'Hakkımızda',
      paras: ['Vellora, ekonomik şehir araçlarından lüks cabrio modellere kadar ' + (V.stats.categories || 0) + ' farklı sınıfta ' + (V.stats.models || 0) + ' model, toplam ' + (V.stats.vehicles || 0) + ' araçlık filo ve ' + (V.stats.locations || 0) + ' teslim noktası sunan bir araç kiralama platformudur.',
        'Bu site, Nesne Tabanlı Programlama dönem projesi kapsamında hazırlanmış bir prototiptir. Marka, fiyat ve iletişim bilgileri örnektir.']
    }),
    terms: () => ({
      title: 'Kiralama koşulları',
      list: ['Minimum sürücü yaşı 21, ehliyet süresi en az 2 yıl olmalıdır.',
        'Teslim alırken kimlik ve kredi kartı gerekir.',
        'Alış saati 10:00\'dır. Araç, alındığı teslim noktasına iade edilir.',
        'Alıştan 24 saat öncesine kadar iptal ücretsizdir. Sonrasında iptal için destek hattı aranır.',
        'Hafta sonu (Cumartesi/Pazar) başlayan kiralamalarda %15 indirim uygulanır.',
        'Yeni müşterilerde ilk rezervasyonda ek sürücü ücretsizdir.',
        'Kasko ve 7/24 yol yardımı tüm kiralamalara dahildir.',
        'Bir rezervasyon en fazla ' + (V.policy.maxDays || 60) + ' gün sürebilir.']
    }),
    privacy: () => ({
      title: 'Gizlilik',
      paras: ['Rezervasyon sırasında girdiğiniz ad, telefon ve (varsa) e-posta bilgileri yalnızca rezervasyonunuzu yönetmek ve sizinle iletişim kurmak için veritabanında saklanır.',
        'Rezervasyonunuza yalnızca rezervasyon kodu ve telefon numarasıyla erişilebilir. Bilgileriniz üçüncü kişilerle paylaşılmaz.',
        'Bu bir okul projesi prototipidir; gerçek kişisel veri girmeniz önerilmez.']
    })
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
      's-name': $('#s-name').value.trim().length >= 2 ? '' : 'Adınızı yazın.',
      's-phone': rules.phone($('#s-phone').value),
      's-message': $('#s-message').value.trim().length >= 5 ? '' : 'Mesajınız en az 5 karakter olmalı.'
    };
    Object.keys(checks).forEach((k) => setError(k, checks[k]));
    if (Object.keys(checks).some((k) => checks[k])) { m.textContent = 'Lütfen işaretli alanları düzeltin.'; m.classList.add('err'); return; }
    const btn = $('#support-submit'); btn.disabled = true;
    V.post('/api/messages', { name: $('#s-name').value, phone: $('#s-phone').value, message: $('#s-message').value })
      .then(() => { m.textContent = 'Mesajınız alındı. En kısa sürede sizi arayacağız.'; m.classList.add('ok'); sf.reset(); })
      .catch((err) => { m.textContent = err.message; m.classList.add('err'); })
      .then(() => { btn.disabled = false; });
  });

  /* ---------- Öne Çıkanlar (Sürekli otomatik değişen vitrin) ---------- */
  let featTimer = 0;
  let featIdx = 0;

  function renderFeatured() {
    const stage = $('#featured-card');
    const strip = $('#featured-strip');
    const wrap = $('#featured-wrap');
    if (!stage || !strip || !V.models.length) return;

    // Her sınıftan öne çıkan 1 amiral gemisi model seç (en fazla 6 vitrin aracı)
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
        $('#feat-img').src = m.image;
        $('#feat-img').alt = m.name;
        $('#feat-badge').textContent = 'Öne Çıkan · ' + c.name;
        $('#feat-counter').textContent = (featIdx + 1) + ' / ' + picks.length;
        $('#feat-cat').textContent = c.name + ' Sınıfı · ' + m.color;
        const plateSlot = $('#feat-plate');
        plateSlot.innerHTML = '';
        plateSlot.appendChild(plateBadge('23 VLR ' + String(100 + m.id)));
        $('#feat-title').textContent = m.name;
        $('#feat-desc').textContent = c.description;
        const specs = $('#feat-specs');
        specs.innerHTML = '';
        [c.seats + ' Kişilik', c.bags + ' Bavul', c.transmission, c.fuel, 'Kasko & 7/24 Yardım'].forEach((s) => {
          specs.appendChild(el('span', 'featured-spec', s));
        });
        $('#feat-price').textContent = V.fmt(c.daily_price);
        $('#feat-weekend').textContent = 'Hafta sonu %15 indirimle: ' + V.fmt(Math.round(c.daily_price * 0.85)) + '/gün';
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

      // Alt şerit aktiflik ve ilerleme çubuğunu sıfırla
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

    strip.innerHTML = '';
    picks.forEach((m, i) => {
      const c = V.cat(m.category);
      const pill = el('button', 'featured-pill' + (i === 0 ? ' active' : ''), null, { type: 'button', 'aria-label': m.name });
      pill.appendChild(el('img', null, null, { src: m.image, alt: '' }));
      const txt = el('span', 'featured-pill-txt');
      txt.appendChild(el('strong', null, m.name));
      txt.appendChild(el('small', null, V.fmt(c.daily_price) + '/gün'));
      pill.appendChild(txt);
      pill.appendChild(el('span', 'featured-progress'));
      pill.addEventListener('click', () => { showSlide(i, true); scheduleNext(); });
      strip.appendChild(pill);
    });

    $('#feat-prev').onclick = () => { showSlide(featIdx - 1, true); scheduleNext(); };
    $('#feat-next').onclick = () => { showSlide(featIdx + 1, true); scheduleNext(); };

    wrap.addEventListener('mouseenter', () => { paused = true; wrap.classList.add('is-paused'); });
    wrap.addEventListener('mouseleave', () => { paused = false; wrap.classList.remove('is-paused'); });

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
    selectCar(c.slug, '');
    if (c.action === 'weekend') {
      const w = nextWeekendDates();
      pickup.value = w.p; dropoff.min = w.p; dropoff.value = w.d;
    } else if (c.action === 'first-driver') {
      const drv = document.getElementById('extra-driver');
      if (drv && !drv.checked) { drv.checked = true; drv.dispatchEvent(new Event('change')); }
    } else if (c.action === 'long-term') {
      const p = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
      const dp = new Date(p.getFullYear(), p.getMonth(), p.getDate() + 7);
      pickup.value = iso(p); dropoff.min = iso(p); dropoff.value = iso(dp);
    } else if (c.action === 'vip-delivery') {
      const del = document.getElementById('extra-delivery');
      if (del && !del.checked) { del.checked = true; del.dispatchEvent(new Event('change')); }
    }
    refreshAvailability();
    refreshQuote();
    document.getElementById('rezervasyon').scrollIntoView({ behavior: 'smooth' });
  }

  function openCampaignDetail(c) {
    const cat = V.cat(c.slug);
    const w = el('div', 'info');
    w.appendChild(modalTitle(c.title));
    w.appendChild(el('img', 'detail-img', null, { src: c.image, alt: c.segment }));
    w.appendChild(el('p', 'detail-cat', c.models));
    w.appendChild(el('p', 'detail-desc', c.desc));
    const ul = el('ul', 'info-list');
    [
      'Kapsanan sınıf: ' + (cat ? cat.name + ' (' + V.fmt(cat.daily_price) + '/gün)' : c.segment),
      'Standart kasko, periyodik yetkili servis bakımı ve 7/24 yol yardımı fiyata dahildir.',
      'Alış saatinden (10:00) 24 saat öncesine kadar ücretsiz iptal hakkı geçerlidir.',
      'Kampanya koşulları rezervasyon formuna aktarıldığında otomatik hesaplanır.'
    ].forEach((t) => ul.appendChild(el('li', null, t)));
    w.appendChild(ul);
    const btn = el('button', 'btn-primary', 'Keşfet ve Kirala', { type: 'button' });
    btn.addEventListener('click', () => { closeModal(); applyCampaign(c); });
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
    window.addEventListener('resize', debounce(() => apply(true), 120), { passive: true });

    return { refresh: apply };
  }

  function renderCampaigns() {
    const track = $('#pk-track');
    const viewport = $('#pk-viewport');
    const tabsBox = $('#pk-tabs');
    if (!track || !viewport || !tabsBox) return;

    let curGroup = 'all';
    const groups = [
      { key: 'all', label: 'Tümü' },
      { key: 'weekend', label: 'Hafta Sonu %15' },
      { key: 'long', label: 'Uzun Dönem' },
      { key: 'vip', label: 'VIP & Ek Sürücü' }
    ];

    const slider = createCarousel({
      viewport: viewport,
      track: track,
      dots: $('#pk-dots'),
      prevBtns: [$('#pk-prev'), $('#pk-side-prev')],
      nextBtns: [$('#pk-next'), $('#pk-side-next')],
      onCycleTab: (dir) => {
        const ci = groups.findIndex((g) => g.key === curGroup);
        curGroup = groups[(ci + dir + groups.length) % groups.length].key;
        draw(false);
      }
    });

    function draw(keepIdx) {
      tabsBox.innerHTML = '';
      groups.forEach((g) => {
        const b = el('button', 'pk-tab' + (curGroup === g.key ? ' active' : ''), g.label, { type: 'button' });
        b.addEventListener('click', () => { curGroup = g.key; draw(false); });
        tabsBox.appendChild(b);
      });

      track.innerHTML = '';
      CAMPAIGNS.filter((c) => curGroup === 'all' || c.group === curGroup).forEach((c) => {
        const cat = V.cat(c.slug);
        const basePrice = cat ? cat.daily_price : 1200;
        const shownPrice = Math.round(basePrice * c.discountRate);

        const card = el('article', 'pk-card');
        const media = el('div', 'pk-media');
        media.appendChild(el('img', null, null, { src: c.image, alt: c.title, loading: 'lazy' }));
        media.appendChild(el('span', 'pk-pill-left', c.badge));
        media.appendChild(el('span', 'pk-pill-right', c.segment));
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
        if (c.discountRate < 1) pr.appendChild(el('del', null, V.fmt(basePrice) + '/gün'));
        const st = el('strong', null, V.fmt(shownPrice));
        st.appendChild(el('small', null, ' / gün\'den'));
        pr.appendChild(st);
        foot.appendChild(pr);

        const btns = el('div', 'pk-btns');
        const infoBtn = el('button', 'btn-ghost btn-sm', 'Detay', { type: 'button' });
        infoBtn.addEventListener('click', () => openCampaignDetail(c));
        const goBtn = el('button', 'campaign-btn', 'Keşfet ve Kirala', { type: 'button' });
        goBtn.addEventListener('click', () => applyCampaign(c));
        btns.appendChild(infoBtn);
        btns.appendChild(goBtn);
        foot.appendChild(btns);

        body.appendChild(foot);
        card.appendChild(body);
        track.appendChild(card);
      });

      requestAnimationFrame(() => slider.refresh(!!keepIdx));
    }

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
    const cats = [
      { key: 'all', label: 'Tümü' },
      { key: 'sport', label: 'Bisiklet & Port Bagaj' },
      { key: 'family', label: 'Aile & Pati Dostu' },
      { key: 'tech', label: 'Teknoloji & Soğutucu' },
      { key: 'vip', label: 'VIP Teslimat & Kasko' }
    ];

    const slider = createCarousel({
      viewport: viewport,
      track: track,
      dots: $('#srv-dots'),
      prevBtns: [$('#srv-prev'), $('#srv-side-prev')],
      nextBtns: [$('#srv-next'), $('#srv-side-next')],
      onCycleTab: (dir) => {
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
      const activeList = SERVICES.filter(isSelected);
      if (bar) {
        bar.hidden = activeList.length === 0;
        if (activeList.length) {
          $('#srv-bar-title').textContent = activeList.length + ' adet hizmet / aksesuar seçildi';
          $('#srv-bar-list').textContent = activeList.map((x) => x.name).join(' · ');
        }
      }
      if (formAccBox) {
        const customOnly = activeList.filter((x) => !document.getElementById('extra-' + x.key));
        formAccBox.hidden = customOnly.length === 0;
        formAccBox.innerHTML = '';
        if (customOnly.length) {
          const left = el('span', null, 'Seçilen Ek Aksesuarlar: ' + customOnly.map((x) => x.name + ' (+' + V.fmt(x.price) + (x.per === 'day' ? '/gün' : ' tek sefer') + ')').join(', '));
          const clr = el('button', 'btn-ghost btn-sm', 'Temizle', { type: 'button' });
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
      cats.forEach((c) => {
        const b = el('button', 'pk-tab' + (curCat === c.key ? ' active' : ''), c.label, { type: 'button' });
        b.addEventListener('click', () => { curCat = c.key; drawTabs(); drawCards(false); });
        tabs.appendChild(b);
      });
    }

    function drawCards(keepIdx) {
      track.innerHTML = '';
      SERVICES.filter((s) => curCat === 'all' || s.cat === curCat).forEach((s) => {
        const dbExtra = V.extras.filter((x) => x.key === s.key)[0];
        const unitPrice = dbExtra ? dbExtra.price : s.price;
        const per = dbExtra ? dbExtra.per : s.per;
        const added = isSelected(s);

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
        pr.appendChild(el('small', null, per === 'day' ? ' / gün' : ' tek sefer'));
        foot.appendChild(pr);

        const btn = el('button', 'srv-add-btn', added ? '✓ Pakete Eklendi' : '+ Pakete Ekle', { type: 'button' });
        btn.addEventListener('click', () => toggleService(s));
        foot.appendChild(btn);
        card.appendChild(foot);
        track.appendChild(card);
      });

      requestAnimationFrame(() => slider.refresh(!!keepIdx));
    }

    $$('#extras input[type=checkbox]').forEach((cb) => cb.addEventListener('change', () => { syncSummary(); drawCards(true); }));
    const goBtn = $('#srv-go-book');
    if (goBtn) goBtn.onclick = () => document.getElementById('rezervasyon').scrollIntoView({ behavior: 'smooth' });

    drawTabs();
    drawCards(false);
    syncSummary();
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

  /* ---------- Başlat ---------- */
  V.ready.then(() => { fillStatic(); renderFeatured(); renderCatalog(); renderCampaigns(); renderServices(); renderModelOptions(); renderMine(); }).catch(offline);
})();
