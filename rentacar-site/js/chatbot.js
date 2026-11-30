/* Vellora - "Vella" çok dilli yapay zeka asistanı arayüzü */
(function () {
  'use strict';

  var V = window.Vellora;
  var I = window.VelloraI18n;

  var FALLBACK_CATS = [
    { slug: 'ekonomik', name: 'Ekonomik Hatchback', daily_price: 650, seats: 5 },
    { slug: 'hibrit', name: 'Hibrit Konfor', daily_price: 900, seats: 5 },
    { slug: 'sedan', name: 'Prestige Sedan', daily_price: 1100, seats: 5 },
    { slug: 'suv', name: 'Premium SUV', daily_price: 1450, seats: 5 },
    { slug: 'minivan', name: 'Aile & Minivan', daily_price: 1600, seats: 8 },
    { slug: 'elektrikli', name: 'Elektrikli GT', daily_price: 1750, seats: 5 },
    { slug: 'luks', name: 'Lüks Cabrio', daily_price: 3200, seats: 2 }
  ];

  var history = [];
  var busy = false;
  var aiOnline = null;
  var welcomeEl = null;

  function curLang() { return I ? I.lang() : 'tr'; }
  function tr(k, vars) { return I ? I.t(k, vars) : k; }
  function getCats() { return (V && V.categories && V.categories.length) ? V.categories : FALLBACK_CATS; }
  function getModels() { return (V && V.models && V.models.length) ? V.models : []; }

  /* ---------- Arayüz ---------- */
  var root = document.createElement('div');
  root.id = 'vella';
  root.innerHTML =
    '<button id="vella-toggle" class="vella-fab" aria-label="Vella AI" aria-expanded="false">' +
      '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M12 2a9 9 0 0 0-9 9c0 2.4.9 4.5 2.5 6.1L4.7 21.3a.8.8 0 0 0 1 1l4.1-1.7c.7.2 1.4.3 2.2.3a9 9 0 0 0 0-18zm-3.5 9.8a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6zm3.5 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6zm3.5 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6z"/></svg>' +
      '<span class="vella-pulse"></span></button>' +
    '<section id="vella-panel" class="vella-panel" aria-label="Vella AI" hidden>' +
      '<header class="vella-head">' +
        '<div class="vella-avatar">V</div>' +
        '<div class="vella-title"><strong>Vella</strong><span id="vella-status"><i class="dot"></i> ' + tr('vellaRole') + '</span></div>' +
        '<button id="vella-close" class="vella-close" aria-label="Close">&times;</button>' +
      '</header>' +
      '<div id="vella-msgs" class="vella-msgs" role="log" aria-live="polite"></div>' +
      '<div id="vella-chips" class="vella-chips"></div>' +
      '<form id="vella-form" class="vella-form" autocomplete="off">' +
        '<input id="vella-input" type="text" maxlength="400" placeholder="' + tr('vellaPh') + '" aria-label="Message">' +
        '<button id="vella-send" type="submit" aria-label="Send"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M3.4 20.4l17.5-8a.5.5 0 0 0 0-.9L3.4 3.6a.5.5 0 0 0-.7.6l2.4 6.8 9.4 1-9.4 1-2.4 6.8a.5.5 0 0 0 .7.6z"/></svg></button>' +
      '</form>' +
    '</section>';
  document.body.appendChild(root);

  var $ = function (id) { return document.getElementById(id); };
  var panel = $('vella-panel'), msgs = $('vella-msgs'), input = $('vella-input'), chips = $('vella-chips');

  function renderChips() {
    chips.innerHTML = '';
    var list = I ? I.t('vellaChips') : [];
    (Array.isArray(list) ? list : []).forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = s;
      b.addEventListener('click', function () { send(s); });
      chips.appendChild(b);
    });
  }
  renderChips();

  function open(state) {
    panel.hidden = !state;
    $('vella-toggle').setAttribute('aria-expanded', String(state));
    root.classList.toggle('is-open', state);
    if (state) {
      input.focus();
      if (!msgs.children.length) welcomeEl = addBotNode(tr('vellaWelcome'));
      checkStatus();
    }
  }
  $('vella-toggle').addEventListener('click', function () { open(panel.hidden); });
  $('vella-close').addEventListener('click', function () { open(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) open(false); });

  function scrollDown() { msgs.scrollTop = msgs.scrollHeight; }

  function addUser(text) {
    var d = document.createElement('div');
    d.className = 'vella-msg user';
    d.textContent = text;
    msgs.appendChild(d); scrollDown();
  }

  function resolvePick(label) {
    var q = label.toLocaleLowerCase('tr');
    var cat = getCats().filter(function (c) {
      var localName = I ? I.catName(c).toLowerCase() : '';
      return c.name.toLocaleLowerCase('tr') === q || c.slug === q || localName === q;
    })[0];
    if (cat) return { label: I ? I.catName(cat) : cat.name, slug: cat.slug, modelId: '' };

    var mod = getModels().filter(function (m) {
      return m.name.toLocaleLowerCase('tr') === q || m.name.toLocaleLowerCase('tr').indexOf(q) > -1;
    })[0];
    if (mod) return { label: mod.name, slug: mod.category, modelId: mod.id };

    cat = getCats().filter(function (c) {
      return c.name.toLocaleLowerCase('tr').indexOf(q) > -1 || q.indexOf(c.slug) > -1;
    })[0];
    return cat ? { label: I ? I.catName(cat) : cat.name, slug: cat.slug, modelId: '' } : null;
  }

  function addBotNode(text) {
    var m = text.match(/\[\[SEC:([^\]]+)\]\]/);
    var clean = text.replace(/\[\[SEC:[^\]]+\]\]/g, '').trim();
    var d = document.createElement('div');
    d.className = 'vella-msg bot';
    var p = document.createElement('span');
    p.textContent = clean;
    d.appendChild(p);
    if (m) {
      var pick = resolvePick(m[1].trim());
      if (pick) {
        var a = document.createElement('button');
        a.type = 'button'; a.className = 'vella-action';
        a.textContent = tr('vellaGoBook', { name: pick.label });
        a.addEventListener('click', function () { pickCar(pick.slug, pick.modelId); });
        d.appendChild(a);
      }
    }
    msgs.appendChild(d); scrollDown();
    return { el: d, span: p, clean: clean };
  }

  function pickCar(slug, modelId) {
    if (V && typeof V.closeModal === 'function') V.closeModal();
    if (V && typeof V.selectCar === 'function') {
      V.selectCar(slug, modelId);
    } else {
      var sel = document.getElementById('car');
      if (sel) { sel.value = slug; sel.dispatchEvent(new Event('change')); }
    }
    var sec = document.getElementById('rezervasyon');
    if (sec) sec.scrollIntoView({ behavior: 'smooth' });
    if (window.matchMedia('(max-width: 600px)').matches) open(false);
  }

  function typing(on) {
    var t = document.getElementById('vella-typing');
    if (on && !t) {
      t = document.createElement('div');
      t.id = 'vella-typing'; t.className = 'vella-msg bot typing';
      t.innerHTML = '<i></i><i></i><i></i>';
      msgs.appendChild(t); scrollDown();
    } else if (!on && t) { t.remove(); }
  }

  function setStatus(online) {
    aiOnline = online;
    $('vella-status').innerHTML = '<i class="dot ' + (online ? 'on' : 'off') + '"></i> ' +
      (online ? tr('vellaOnline') : tr('vellaLocal'));
  }

  function checkStatus() {
    if (aiOnline !== null) { setStatus(aiOnline); return; }
    fetch('/api/status').then(function (r) { return r.json(); })
      .then(function (j) { setStatus(!!j.ai); })
      .catch(function () { setStatus(false); });
  }

  window.addEventListener('vellora:lang', function () {
    input.placeholder = tr('vellaPh');
    renderChips();
    if (aiOnline === null) $('vella-status').innerHTML = '<i class="dot"></i> ' + tr('vellaRole');
    else setStatus(aiOnline);
    if (welcomeEl && history.length === 0) welcomeEl.span.textContent = tr('vellaWelcome');
  });

  /* ---------- Gönderim ---------- */
  function send(text) {
    text = (text || '').trim();
    if (!text || busy) return;
    busy = true;
    chips.hidden = true;
    addUser(text);
    history.push({ role: 'user', text: text });
    input.value = '';
    typing(true);

    askServer().then(function (reply) {
      setStatus(true);
      return reply;
    }).catch(function () {
      setStatus(false);
      return localReply(text);
    }).then(function (reply) {
      return new Promise(function (r) { setTimeout(function () { r(reply); }, 350); });
    }).then(function (reply) {
      typing(false);
      var shown = addBotNode(reply).clean;
      history.push({ role: 'bot', text: shown });
      fetch('/api/chat-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: text, reply: shown, mode: aiOnline ? 'gemini' : 'local' })
      }).catch(function () {});
      busy = false; input.focus();
    });
  }

  function askServer() {
    return fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lang: curLang(), messages: history.slice(-10) })
    }).then(function (r) {
      if (!r.ok) throw new Error('ai');
      return r.json();
    }).then(function (j) {
      if (!j.reply) throw new Error('empty');
      return j.reply;
    });
  }

  $('vella-form').addEventListener('submit', function (e) { e.preventDefault(); send(input.value); });

  /* ---------- Yedek (kural tabanlı çok dilli) asistan ---------- */
  function tl(n) { return Number(n).toLocaleString('tr-TR') + ' ₺'; }
  function catPrice(slug, def) {
    var c = getCats().filter(function (x) { return x.slug === slug; })[0];
    return tl(c ? c.daily_price : def);
  }

  function localReply(text) {
    var lang = curLang();
    var t = text.toLocaleLowerCase('tr');
    var has = function () { return Array.prototype.some.call(arguments, function (k) { return t.indexOf(k) > -1; }); };

    if (lang === 'en') {
      if (has('6', '7', '8', 'group', 'van', 'multivan')) return 'For 6–8 passengers, our Family & VIP Van class (Mercedes V-Class & VW Multivan) is ideal at ' + catPrice('minivan', 1600) + '/day. [[SEC:Aile & Minivan]]';
      if (has('ev', 'electric', 'hybrid', 'togg', 'corolla')) return 'We offer Hybrid Comfort (' + catPrice('hibrit', 900) + '/day: Corolla & C-HR Hybrid) and Electric GT (' + catPrice('elektrikli', 1750) + '/day: Audi e-tron GT & Togg T10X V2). [[SEC:Elektrikli GT]]';
      if (has('suv', 'volvo', 'velar', 'family')) return 'Our Premium SUV class (Range Rover Velar & Volvo XC60 D4) offers 5 seats and 4 bags at ' + catPrice('suv', 1450) + '/day. [[SEC:Premium SUV]]';
      if (has('cancel', 'refund')) return 'All reservations include free cancellation up to 24 hours before pickup (10:00 AM) using your booking code and phone number.';
      if (has('weekend', 'discount', '15%', 'deal', 'offer')) return 'Saturday and Sunday pickups automatically receive 15% off, plus a free additional driver on your first booking!';
      return 'We offer 7 vehicle classes starting from ' + catPrice('ekonomik', 650) + '/day across 9 hubs including Elazığ Airport & Fırat University. Ask about SUVs, EVs, prices, or free cancellation!';
    }
    if (lang === 'de') {
      if (has('6', '7', '8', 'person', 'van', 'multivan')) return 'Für 6–8 Personen empfehlen wir unseren Familien & VIP Van (Mercedes V-Klasse & VW Multivan) für ' + catPrice('minivan', 1600) + '/Tag. [[SEC:Aile & Minivan]]';
      if (has('elektro', 'hybrid', 'togg')) return 'Wir bieten Hybrid Komfort (' + catPrice('hibrit', 900) + '/Tag) sowie Elektro GT (' + catPrice('elektrikli', 1750) + '/Tag: Audi e-tron GT & Togg T10X V2). [[SEC:Elektrikli GT]]';
      if (has('storn', 'kündig')) return 'Bis 24 Stunden vor Abholung (10:00 Uhr) können Sie kostenlos mit Ihrem Buchungscode stornieren.';
      if (has('wochenend', '15', 'rabatt')) return 'Bei Abholung am Samstag oder Sonntag erhalten Sie automatisch 15 % Wochenendrabatt sowie einen kostenlosen Zusatzfahrer bei Erstbuchung.';
      return 'Wir bieten 7 Fahrzeugklassen ab ' + catPrice('ekonomik', 650) + '/Tag inklusive Vollkasko und 24/7-Pannenhilfe. Fragen Sie gern nach SUVs, Elektroautos oder Preisen!';
    }

    if (has('merhaba', 'selam', 'hey', 'iyi günler')) return 'Merhaba! Size nasıl yardımcı olabilirim? 7 araç sınıfımız, modeller, fiyatlar veya rezervasyon hakkında soru sorabilirsiniz.';
    if (/\d+\s*(kişi|kisi)/.test(t) || has('bütçe', 'butce', 'öner', 'oner', 'hangi araç', 'tavsiye')) {
      var people = +((t.match(/(\d+)\s*(kişi|kisi)/i) || [])[1] || 0);
      var budget = +((t.replace(/\./g, '').match(/(\d{3,5})\s*(₺|tl|lira)?/i) || [])[1] || 0);
      var list = getCats().filter(function (c) { return (!people || c.seats >= people) && (!budget || c.daily_price <= budget); });
      if (!list.length) return 'Bu kriterlere uyan bir araç bulamadım (en fazla 8 kişilik Aile & Minivan mevcut). Bütçeyi biraz artırmayı deneyebilir veya 0850 000 00 00 numaralı hattımızı arayabilirsiniz.';
      var best = budget ? list[list.length - 1] : list[0];
      return 'Kriterlerinize en uygun seçenek ' + best.name + ' (' + tl(best.daily_price) + '/gün). [[SEC:' + best.name + ']]';
    }
    if (has('hibrit', 'hybrid', 'corolla', 'c-hr')) return 'Hibrit Konfor sınıfımız günlük ' + catPrice('hibrit', 900) + '. Toyota Corolla Hybrid ve Toyota C-HR Hybrid modelleriyle düşük yakıt tüketimi sunar. [[SEC:Hibrit Konfor]]';
    if (has('minivan', 'v-serisi', 'multivan', 'kalabalık', 'grup', '7 kişi', '8 kişi')) return 'Kalabalık aileler ve gruplar için Aile & Minivan (8 kişilik, 5 bavul) günlük ' + catPrice('minivan', 1600) + '. Mercedes-Benz V-Serisi ve VW Multivan seçeneklerimiz var. [[SEC:Aile & Minivan]]';
    if (has('elektrik', 'togg', 'e-tron')) return 'Elektrikli GT sınıfımız günlük ' + catPrice('elektrikli', 1750) + '. Audi e-tron GT ve Togg T10X V2 modelleriyle sıfır emisyonlu ve sessiz sürüş sunar. [[SEC:Elektrikli GT]]';
    if (has('suv', 'aile', 'bagaj', 'velar', 'range rover', 'xc60', 'volvo')) return 'Aile ve tatil için Premium SUV ideal: Range Rover Velar ve Volvo XC60 modelleriyle geniş bagaj ve 5 kişilik konfor, günlük ' + catPrice('suv', 1450) + '. [[SEC:Premium SUV]]';
    if (has('lüks', 'luks', 'cabrio', 'özel gün', 'aston', 'z4')) return 'Özel günler için Lüks Cabrio günlük ' + catPrice('luks', 3200) + ' (Aston Martin DBS Volante ve BMW Z4 sDrive30i, 2 kişilik). [[SEC:Lüks Cabrio]]';
    if (has('ekonomik', 'ucuz', 'hatchback', 'civic', 'honda', 'clio', 'renault')) return 'En uygun fiyatlı sınıfımız Ekonomik Hatchback: Honda Civic 1.5 Hatchback ve Renault Clio 1.0 TCe, günlük ' + catPrice('ekonomik', 650) + '. [[SEC:Ekonomik Hatchback]]';
    if (has('sedan', 'prestige', 's 400', 'mercedes', 'passat', 'superb')) return 'Prestige Sedan günlük ' + catPrice('sedan', 1100) + '. Mercedes-Benz S 400d, VW Passat ve Škoda Superb seçenekleriyle iş ve uzun yol için ideal. [[SEC:Prestige Sedan]]';
    if (has('fiyat', 'ücret', 'ucret', 'kaç', 'ne kadar', 'tl')) return 'Günlük fiyatlarımız: ' + getCats().map(function (c) { return c.name + ' ' + tl(c.daily_price); }).join(', ') + '. Hafta sonu başlayan kiralamalarda %15 indirim var.';
    if (has('indirim', 'kampanya', 'hafta sonu')) return 'Cumartesi veya Pazar başlayan kiralamalarda %15 indirim uygulanıyor. İlk rezervasyonda ek sürücü de ücretsiz.';
    if (has('iptal', 'iade')) return 'Alış tarihinden 24 saat öncesine kadar iptal ücretsizdir. Üstteki hesap simgesinden kodla iptal edebilirsiniz.';
    if (has('ek sürücü', 'bebek', 'koltuk', 'kasko', 'ekstra', 'adrese', 'bisiklet', 'port bagaj', 'aksesuar', 'kayak', 'wifi', 'soğutucu', 'hgs')) return 'Hizmet ve aksesuarlarımız: arka bagaj bisiklet taşıyıcı (180 ₺/gün), tavan port bagaj (220 ₺/gün), kayak taşıyıcı & kar zinciri (190 ₺/gün), 5G Wi-Fi (95 ₺/gün), bebek koltuğu (80 ₺/gün), ek sürücü (120 ₺/gün), tam kasko (250 ₺/gün) ve adrese teslimat (300 ₺).';
    if (has('teslim', 'nokta', 'havalimanı', 'havalimani', 'şube', 'nerede', 'elazığ', 'elazig', 'fırat', 'firat', 'terminal')) return 'Teslim noktalarımız: Elazığ Havalimanı, Elazığ Terminal, Elazığ Fırat Üniversitesi, İstanbul Havalimanı, Sabiha Gökçen, Ankara Esenboğa, İzmir Adnan Menderes, Antalya Havalimanı ve Bodrum Milas.';
    return 'Araç önerisi, 7 farklı sınıfımızdaki fiyatlar, iptal koşulları veya teslim noktaları hakkında sorabilirsiniz. Ya da 0850 000 00 00 hattımızı arayın.';
  }
})();
