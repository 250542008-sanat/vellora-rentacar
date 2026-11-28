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
  const revealTargets = $$('.promo, .feature, .booking-form, .support-form, .support-info, .section-title, .section-sub');
  revealTargets.forEach((n) => n.classList.add('reveal'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
    }), { threshold: 0.12 });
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

  function refreshAvailability() {
    if (!locSel.value || !datesOk()) {
      avail = null;
      renderCarOptions(); renderModelOptions(); updateHint();
      return;
    }
    const seq = ++availSeq;
    V.get('/api/availability?location=' + encodeURIComponent(locSel.value) + '&pickup=' + pickup.value + '&dropoff=' + dropoff.value)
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
    V.post('/api/reservations', {
      fullname: $('#fullname').value, phone: $('#phone').value, email: $('#email').value,
      location: locSel.value, category: carSel.value, model: modelSel.value, pickup: pickup.value, dropoff: dropoff.value,
      extras: selectedExtras(), address: $('#address').value
    }).then((res) => {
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

  /* ---------- Başlat ---------- */
  V.ready.then(() => { fillStatic(); renderCatalog(); renderModelOptions(); renderMine(); }).catch(offline);
})();
