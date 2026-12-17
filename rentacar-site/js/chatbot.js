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

  /* ---------- Gelişmiş Çok Dilli Yerleşik Bilgi & Hesaplama Motoru ---------- */
  function tl(n) { return Number(n).toLocaleString('tr-TR') + ' ₺'; }
  function catObj(slug) { return getCats().filter(function (x) { return x.slug === slug; })[0] || null; }
  function catPrice(slug, def) {
    var c = catObj(slug);
    return tl(c ? c.daily_price : def);
  }
  function liveLocList() {
    var locs = (V && V.locations && V.locations.length) ? V.locations : [];
    if (!locs.length) return 'Elazığ Havalimanı, Elazığ Terminal, Elazığ Fırat Üniversitesi, İstanbul Havalimanı, Sabiha Gökçen, Ankara Esenboğa, İzmir Adnan Menderes, Antalya Havalimanı ve Bodrum Milas';
    return locs.map(function (l) { return I ? I.locName(l.name) : l.name; }).join(', ');
  }
  function detectCategoryFromQuery(t) {
    if (/(minivan|v-serisi|v serisi|multivan|v-class|v-klasse|8 kişi|7 kişi|6 kişi)/.test(t)) return catObj('minivan');
    if (/(elektrik|e-tron|etron|togg|t10x|\bev\b|elektro)/.test(t)) return catObj('elektrikli');
    if (/(hibrit|hybrid|corolla|c-hr|chr)/.test(t)) return catObj('hibrit');
    if (/(lüks|luks|luxury|luxus|cabrio|convertible|aston|z4|volante)/.test(t)) return catObj('luks');
    if (/(suv|velar|range rover|xc60|volvo|arazi|jee?p)/.test(t)) return catObj('suv');
    if (/(sedan|limousine|s 400|s400|passat|superb|prestige)/.test(t)) return catObj('sedan');
    if (/(ekonomik|economy|ucuz|uygun|hatchback|civic|honda|clio|renault)/.test(t)) return catObj('ekonomik');
    return null;
  }

  function localReply(text) {
    var lang = curLang();
    var t = text.toLocaleLowerCase('tr');
    var has = function () { return Array.prototype.some.call(arguments, function (k) { return t.indexOf(k) > -1; }); };

    // 1) Çok günlü canlı fiyat hesaplama ("3 günlük SUV ne kadar?", "How much is 4 days sedan?", "3 Tage SUV")
    var dayMatch = t.match(/(\d{1,2})\s*(gün|gun|günlük|gunluk|day|days|tag|tage)/i);
    var matchedCat = detectCategoryFromQuery(t);
    if (dayMatch && matchedCat) {
      var days = Math.min(60, Math.max(1, parseInt(dayMatch[1], 10)));
      var base = days * matchedCat.daily_price;
      var isWknd = has('hafta sonu', 'cumartesi', 'pazar', 'weekend', 'saturday', 'sunday', 'wochenend', 'samstag', 'sonntag');
      var isLong = !isWknd && days >= 7;
      var disc = isWknd ? Math.round(base * 0.15) : (isLong ? Math.round(base * 0.10) : 0);
      var finalTotal = base - disc;
      var wkndAlt = tl(base - Math.round(base * 0.15));
      var cLabel = I ? I.catName(matchedCat) : matchedCat.name;
      if (lang === 'en') {
        var enNote = isWknd
          ? ' (including 15% weekend discount of −' + tl(disc) + ')'
          : (isLong
            ? ' (including 10% 7+ day discount of −' + tl(disc) + '; or ' + wkndAlt + ' if picked up on Sat/Sun with 15% off)'
            : ' (or ' + wkndAlt + ' if picked up on Sat/Sun with 15% off)');
        return days + '-day rental for ' + cLabel + ' (' + tl(matchedCat.daily_price) + '/day) totals ' + tl(finalTotal) +
          enNote + ', including standard insurance & 24/7 roadside assistance. [[SEC:' + matchedCat.name + ']]';
      }
      if (lang === 'de') {
        var deNote = isWknd
          ? ' (inkl. 15 % Wochenendrabatt)'
          : (isLong
            ? ' (inkl. 10 % Langzeitrabatt von −' + tl(disc) + '; bzw. ' + wkndAlt + ' bei Abholung am Sa/So)'
            : ' (bzw. ' + wkndAlt + ' bei Abholung am Sa/So mit 15 % Rabatt)');
        return 'Für ' + days + ' Tage in der Klasse ' + cLabel + ' (' + tl(matchedCat.daily_price) + '/Tag) beträgt der Gesamtpreis ' + tl(finalTotal) +
          deNote + ' inklusive Vollkasko und 24/7-Pannenhilfe. [[SEC:' + matchedCat.name + ']]';
      }
      var trNote = isWknd
        ? ' (%15 hafta sonu indirimi olan −' + tl(disc) + ' düşülmüş hali)'
        : (isLong
          ? ' (%10 uzun dönem indirimi olan −' + tl(disc) + ' düşülmüş hali; Cumartesi/Pazar alış seçerseniz %15 indirimle ' + wkndAlt + ')'
          : ' (Cumartesi/Pazar alış seçerseniz %15 indirimle ' + wkndAlt + ')');
      return cLabel + ' sınıfında (' + tl(matchedCat.daily_price) + '/gün) ' + days + ' günlük kiralama toplamı ' + tl(finalTotal) +
        trNote + ' tutar. Standart kasko ve 7/24 yol yardımı fiyata dahildir. [[SEC:' + matchedCat.name + ']]';
    }

    /* ---------- İNGİLİZCE (EN) KAPSAMLI YANITLAR ---------- */
    if (lang === 'en') {
      if (has('hello', 'hi ', 'hey', 'good morning', 'good evening')) return 'Hello! Welcome to Vellora. You can ask me about multi-day pricing, age & license rules, payment/POS options, EV charging, Elazığ routes, accessories, or vehicle recommendations!';
      if (has('pay', 'card', 'pos', 'cash', 'deposit', '3d secure', 'installment')) return 'We offer two flexible payment options: 1) Instant Online Credit/Debit Card with 256-bit SSL & 3D Secure (full card numbers are never stored), or 2) Pay at Pickup via POS terminal at our branch or doorstep delivery. Cash is not accepted.';
      if (has('age', 'license', 'licence', 'young', 'document', 'passport', 'id ', 'requirement')) return 'Drivers must be at least 21 years old with a valid driver’s license held for at least 2 years. At pickup, simply present your ID/passport, license, and a credit card in the driver’s name.';
      if (has('charge', 'charging', 'range', 'battery', 'miles', 'km ')) {
        if (has('ev', 'electric', 'togg', 'e-tron', 'charge', 'battery')) return 'Our Togg T10X V2 (~523 km WLTP range) and Audi e-tron GT (~488 km range) include a complimentary fast-charging cable kit in the trunk and charge from 20% to 80% in ~25 minutes at DC stations. [[SEC:Elektrikli GT]]';
        return 'Rentals can span 1 to 60 days with generous mileage and nationwide 24/7 roadside support. Ask if you’d like a custom multi-day quote!';
      }
      if (has('pet', 'dog', 'cat', 'animal')) return 'Pets are welcome at Vellora! You can add our Pet-Friendly Seat Hammock & Harness Kit (110 ₺ one-time) in the Services section to keep your companion comfortable and safe.';
      if (has('winter', 'snow', 'ski', 'chain', 'mountain', 'tire')) return 'For winter and ski trips, we recommend our Premium SUVs paired with the Ski Carrier & Snow Chain Kit (190 ₺/day). [[SEC:Premium SUV]]';
      if (has('delivery', 'doorstep', 'hotel', 'address', 'home')) return 'With our Doorstep Delivery option (300 ₺ flat one-time fee), we bring your car directly to your home, hotel, or campus at 10:00 AM on pickup day.';
      if (has('insurance', 'coverage', 'damage', 'accident', 'roadside', 'breakdown', 'glass')) return 'Standard comprehensive insurance and 24/7 roadside assistance (0850 000 00 00) are included free in every rental. For windshield, headlight, and tire protection with zero deductible, add Full Coverage (+250 ₺/day).';
      if (has('location', 'airport', 'hub', 'branch', 'where', 'elazig', 'elazığ', 'harput')) return 'Our active pickup hubs: ' + liveLocList() + '. Planning an Elazığ–Harput–Lake Hazar trip? Check out our Blog & Road Guide section on the page!';
      if (has('blog', 'route', 'guide', 'trip')) return 'Our new Blog & Road Guide section features scenic Elazığ–Harput–Lake Hazar routes, EV fast-charging tips, winter driving advice, and family travel guides!';
      if (has('6', '7', '8', 'group', 'van', 'multivan')) return 'For 6–8 passengers and 5 large bags, our Family & VIP Van class (Mercedes V-Class & VW Multivan) is ideal at ' + catPrice('minivan', 1600) + '/day. [[SEC:Aile & Minivan]]';
      if (has('ev', 'electric', 'hybrid', 'togg', 'corolla')) return 'We offer Hybrid Comfort (' + catPrice('hibrit', 900) + '/day: Corolla & C-HR Hybrid, automatic) and Electric GT (' + catPrice('elektrikli', 1750) + '/day: Audi e-tron GT & Togg T10X V2). [[SEC:Elektrikli GT]]';
      if (has('suv', 'volvo', 'velar', 'family')) return 'Our Premium SUV class (Range Rover Velar & Volvo XC60 D4) offers 5 seats and 4 bags at ' + catPrice('suv', 1450) + '/day. [[SEC:Premium SUV]]';
      if (has('sedan', 'business', 'passat', 'superb', 'mercedes')) return 'Our Prestige Sedan class (Mercedes-Benz S 400d, VW Passat, Škoda Superb) is ' + catPrice('sedan', 1100) + '/day with automatic transmission. [[SEC:Prestige Sedan]]';
      if (has('cheap', 'economy', 'budget', 'civic', 'clio')) return 'Our most affordable class is Economy Hatchback (Honda Civic & Renault Clio) at ' + catPrice('ekonomik', 650) + '/day. [[SEC:Ekonomik Hatchback]]';
      if (has('luxury', 'convertible', 'cabrio', 'aston', 'z4')) return 'For special occasions, our Luxury Convertible class (Aston Martin DBS Volante & BMW Z4) is ' + catPrice('luks', 3200) + '/day. [[SEC:Lüks Cabrio]]';
      if (has('cancel', 'refund', 'change', 'code', 'lookup')) return 'Free cancellation is available up to 24 hours before pickup (10:00 AM). Click the top-right account icon and enter your VL-XXXXXX code and phone number.';
      if (has('extra', 'accessory', 'accessories', 'bike', 'roof', 'box', 'child seat', 'wifi', 'cooler', 'hgs')) return 'Optional extras & gear: Child Seat (80 ₺/day), 12V Cooler (85 ₺/day), 5G Wi-Fi & Charger (95 ₺/day), Extra Driver (120 ₺/day, 0 ₺ on 1st booking), Bike Carrier (180 ₺/day), Ski & Chains (190 ₺/day), 420L Roof Box (220 ₺/day), Full Coverage (250 ₺/day), Pet Kit (110 ₺ once), and Doorstep Delivery (300 ₺ once).';
      if (has('weekend', 'discount', '15%', '10%', 'deal', 'offer', 'campaign', 'extra driver', 'long')) return 'Active campaigns: Saturday/Sunday pickups get 15% off automatically, weekday rentals of 7+ days get 10% off, and first-time customers receive a free additional driver (0 ₺)!';
      if (has('price', 'cost', 'rate', 'how much')) return 'Daily rates: ' + getCats().map(function (c) { return (I ? I.catName(c) : c.name) + ' ' + tl(c.daily_price); }).join(', ') + '. Ask e.g. "3 days SUV" for an instant total!';
      return 'We offer 7 vehicle classes from ' + catPrice('ekonomik', 650) + '/day across ' + ((V && V.locations && V.locations.length) || 9) + ' hubs (' + liveLocList() + '). Ask me about multi-day quotes, payment/POS, age/license rules, EV charging, or vehicle advice!';
    }

    /* ---------- ALMANCA (DE) KAPSAMLI YANITLAR ---------- */
    if (lang === 'de') {
      if (has('hallo', 'guten tag', 'hi ', 'moin')) return 'Hallo und herzlich willkommen bei Vellora! Fragen Sie mich gern nach Mehrtagestarifen, Zahlungsarten (Online / POS), Mindestalter, Elektro-Reichweite, Zubehör oder Abholstationen.';
      if (has('zahl', 'kreditkarte', 'pos', 'bar', 'kaution', '3d secure')) return 'Sie können bequem online per Kredit-/Debitkarte (256-Bit-SSL & 3D Secure) oder bei Fahrzeugübergabe per POS-Terminal mit Kreditkarte bezahlen. Barzahlung ist nicht möglich.';
      if (has('alter', 'führerschein', 'fuhrerschein', 'ausweis', 'reisepass', 'bedingung')) return 'Das Mindestalter beträgt 21 Jahre bei mindestens 2 Jahren Führerscheinbesitz. Bei Abholung benötigen Sie Ausweis/Reisepass, Führerschein und eine Kreditkarte auf den Fahrernamen.';
      if (has('laden', 'reichweite', 'batterie', 'akku')) return 'Unsere Elektro-Modelle Togg T10X V2 (~523 km WLTP) und Audi e-tron GT (~488 km) werden inklusive Schnellladekabel-Set geliefert und laden am DC-Schnelllader in ca. 25 Min. auf 80 %. [[SEC:Elektrikli GT]]';
      if (has('haustier', 'hund', 'katze', 'tier')) return 'Haustiere sind willkommen! Buchen Sie einfach unser wasserfestes Haustier-Schutzpaket (110 ₺ einmalig) im Bereich Extras hinzu.';
      if (has('winter', 'schnee', 'ski', 'kette', 'berg')) return 'Für Winter- und Skireisen empfehlen wir unsere Premium-SUVs zusammen mit dem Skiträger- & Schneeketten-Set (190 ₺/Tag). [[SEC:Premium SUV]]';
      if (has('zustell', 'liefer', 'hotel', 'adresse', 'haus')) return 'Mit unserer VIP-Zustellung (300 ₺ einmalig) bringen wir Ihr Fahrzeug am Abholtag um 10:00 Uhr direkt zu Ihrem Hotel, nach Hause oder zum Campus.';
      if (has('kasko', 'versicherung', 'unfall', 'panne', 'glas', 'reifen')) return 'Basiskasko und 24/7-Pannenhilfe (0850 000 00 00) sind immer inklusive. Für Glas-, Scheinwerfer- und Reifenschutz ohne Selbstbeteiligung wählen Sie Vollkasko (+250 ₺/Tag).';
      if (has('station', 'flughafen', 'wo ', 'standort', 'elazig', 'elazığ', 'harput')) return 'Unsere Stationen: ' + liveLocList() + '. Routentipps finden Sie auch in unserem neuen Bereich „Blog & Reiseführer“!';
      if (has('blog', 'route', 'reiseführer')) return 'In unserem Bereich „Blog & Reiseführer“ finden Sie Tourentipps für Elazığ, Harput und den Hazarsee sowie Tipps zu Elektroautos und Winterfahrten!';
      if (has('zubehör', 'zubehor', 'extra', 'kindersitz', 'fahrrad', 'dachbox', 'wlan', 'kühlbox', 'wifi')) return 'Extras & Zubehör: Kindersitz (80 ₺/Tag), Kühlbox (85 ₺/Tag), 5G-WLAN (95 ₺/Tag), Zusatzfahrer (120 ₺/Tag, 1. Buchung gratis), Fahrradträger (180 ₺/Tag), Ski & Ketten (190 ₺/Tag), 420L-Dachbox (220 ₺/Tag), Vollkasko (250 ₺/Tag) und Haustier-Kit (110 ₺).';
      if (has('6', '7', '8', 'person', 'van', 'multivan')) return 'Für 6–8 Personen empfehlen wir unseren Familien & VIP Van (Mercedes V-Klasse & VW Multivan) für ' + catPrice('minivan', 1600) + '/Tag. [[SEC:Aile & Minivan]]';
      if (has('elektro', 'hybrid', 'togg')) return 'Wir bieten Hybrid Komfort (' + catPrice('hibrit', 900) + '/Tag) sowie Elektro GT (' + catPrice('elektrikli', 1750) + '/Tag: Audi e-tron GT & Togg T10X V2). [[SEC:Elektrikli GT]]';
      if (has('suv', 'velar', 'volvo', 'familie')) return 'Unsere Premium-SUVs (Range Rover Velar & Volvo XC60 D4) bieten 5 Sitze und 4 Koffer ab ' + catPrice('suv', 1450) + '/Tag. [[SEC:Premium SUV]]';
      if (has('sedan', 'limousine', 'business', 'passat', 'superb', 'mercedes')) return 'Unsere Prestige Limousine (Mercedes S 400d, VW Passat, Škoda Superb) kostet ' + catPrice('sedan', 1100) + '/Tag mit Automatik. [[SEC:Prestige Sedan]]';
      if (has('günstig', 'gunstig', 'economy', 'kompakt', 'civic', 'clio')) return 'Unsere günstigste Klasse ist Economy Kompakt (Honda Civic & Renault Clio) ab ' + catPrice('ekonomik', 650) + '/Tag. [[SEC:Ekonomik Hatchback]]';
      if (has('luxus', 'cabrio', 'aston', 'z4')) return 'Für besondere Anlässe bieten wir Luxus Cabrio (Aston Martin DBS Volante & BMW Z4) ab ' + catPrice('luks', 3200) + '/Tag. [[SEC:Lüks Cabrio]]';
      if (has('storn', 'kündig', 'code')) return 'Bis 24 Stunden vor Abholung (10:00 Uhr) stornieren Sie kostenlos über das Kontosymbol oben rechts mit Buchungscode (VL-XXXXXX) und Telefonnummer.';
      if (has('wochenend', '15', '10', 'rabatt', 'aktion', 'zusatzfahrer', 'langzeit')) return 'Aktive Aktionen: 15 % Wochenendrabatt bei Abholung Sa/So, 10 % Langzeitrabatt ab 7 Tagen Werktagsmiete und kostenloser Zusatzfahrer bei Ihrer ersten Buchung!';
      if (has('preis', 'kosten', 'tarif')) return 'Unsere Tagestarife: ' + getCats().map(function (c) { return (I ? I.catName(c) : c.name) + ' ' + tl(c.daily_price); }).join(', ') + '.';
      return 'Wir bieten 7 Fahrzeugklassen ab ' + catPrice('ekonomik', 650) + '/Tag an ' + ((V && V.locations && V.locations.length) || 9) + ' Stationen inkl. Vollkasko und 24/7-Pannenhilfe. Fragen Sie nach Mehrtagestarifen, Zahlung, Führerscheinregeln oder Elektroautos!';
    }

    /* ---------- TÜRKÇE (TR) GENİŞLETİLMİŞ BİLGİ TABANI (40+ SENARYO) ---------- */
    if (has('merhaba', 'selam', 'hey', 'iyi günler', 'iyi akşamlar', 'günaydın')) {
      return 'Merhaba! Ben Vella. Bana kişi/bütçe bazlı araç önerisi, çok günlü fiyat hesabı (örn. "4 günlük SUV ne kadar?"), ödeme/POS seçenekleri, yaş ve ehliyet şartları, elektrikli şarj menzili, aksesuarlar veya teslim noktalarımız hakkında her şeyi sorabilirsiniz.';
    }
    if (has('nasılsın', 'kimsin', 'ne iş yaparsın', 'adın ne')) {
      return 'Teşekkür ederim, harikayım! Vellora Rent A Car\'ın yapay zeka asistanıyım; 7 araç sınıfımız, kampanyalar, şubeler ve kiralama süreçlerinde size anında yardımcı olmak için buradayım.';
    }
    if (has('teşekkür', 'tesekkur', 'sağ ol', 'sag ol', 'eyvallah', 'harika')) {
      return 'Rica ederim, keyifli ve güvenli yolculuklar dilerim! Başka bir sorunuz olursa her zaman buradayım.';
    }

    // Kişi sayısı ve/veya bütçeye göre akıllı araç eşleştirme
    if (/\d+\s*(kişi|kisi)/.test(t) || has('bütçe', 'butce', 'öner', 'oner', 'hangi araç', 'tavsiye', 'uygun araç')) {
      var people = +((t.match(/(\d+)\s*(kişi|kisi)/i) || [])[1] || 0);
      var budget = +((t.replace(/\./g, '').match(/(\d{3,5})\s*(₺|tl|lira)?/i) || [])[1] || 0);
      var list = getCats().filter(function (c) { return (!people || c.seats >= people) && (!budget || c.daily_price <= budget); });
      if (!list.length) return 'Bu kriterlere uyan bir araç bulamadım (filomuzda tek araçta en fazla 8 kişilik Aile & Minivan mevcut, en ekonomik sınıfımız ise günlük ' + catPrice('ekonomik', 650) + '). Bütçeyi güncelleyebilir veya 0850 000 00 00 hattımızı arayabilirsiniz.';
      var best = budget ? list[list.length - 1] : (people >= 6 ? (catObj('minivan') || list[0]) : list[0]);
      return 'Kriterlerinize en uygun seçenek ' + best.name + ' (' + best.seats + ' kişilik, günlük ' + tl(best.daily_price) + '). Dilerseniz hemen rezervasyon formuna aktarabilirim! [[SEC:' + best.name + ']]';
    }

    // Yaş sınırı, ehliyet süresi, kimlik/belgeler
    if (has('yaş', 'yas ', 'yaşım', 'ehliyet', 'belge', 'kimlik', 'pasaport', 'stajyer', 'şart', 'sart', 'koşul', 'kosul')) {
      return 'Vellora\'dan araç kiralayabilmek için sürücünün en az 21 yaşında olması ve minimum 2 yıllık geçerli sürücü belgesine sahip olması gerekir. Teslimatta kimlik/pasaport, ehliyet ve sürücü adına kredi kartı ibraz edilmesi yeterlidir.';
    }

    // Ödeme, POS, kredi kartı, nakit, depozito, fatura
    if (has('ödeme', 'odeme', 'kredi kart', 'banka kart', 'pos', 'kapıda ödeme', 'teslimatta ödeme', 'nakit', 'senet', 'havale', 'taksit', 'depozito', 'provizyon', '3d secure', 'fatura', 'kurumsal')) {
      return 'İki güvenli ödeme seçeneğimiz var: 1) Online 256-bit SSL & 3D Secure ile kredi/banka kartı (kart numaranız asla saklanmaz), 2) Teslimatta Ödeme (POS) ile aracınızı şubeden veya kapıda teslim alırken kredi kartıyla ödeme. Nakit kiralama yapılmamaktadır; kurumsal kiralamalarda şirket adına fatura düzenlenir.';
    }

    // Elektrikli menzil, şarj süresi, kablo
    if (has('şarj', 'sarj', 'menzil', 'batarya', 'pil ', 'kaç km gider', 'istasyon')) {
      return 'Elektrikli GT filomuzdaki Togg T10X V2 (~523 km WLTP menzil) ve Audi e-tron GT (~488 km menzil) bagajda ücretsiz hızlı şarj kablo kitiyle teslim edilir. DC hızlı şarj istasyonlarında yaklaşık 25 dakikada %20\'den %80 doluluğa ulaşır. [[SEC:Elektrikli GT]]';
    }

    // Yakıt politikası, dizel, benzin, otomatik/manuel vites
    if (has('otomatik', 'manuel', ' düz vites', 'vites')) {
      return 'Ekonomik Hatchback dışındaki tüm sınıflarımız (Hibrit Konfor, Prestige Sedan, Premium SUV, Aile & Minivan, Elektrikli GT ve Lüks Cabrio) tam otomatik şanzımanlıdır. En uygun fiyatlı otomatik seçeneğimiz günlük ' + catPrice('hibrit', 900) + ' ile Hibrit Konfor sınıfıdır. [[SEC:Hibrit Konfor]]';
    }
    if (has('dizel', 'benzin', 'yakıt', 'yakit', 'depo', 'az yakan', 'tüketim')) {
      return 'Yakıt seçeneklerimiz: Prestige Sedan, Premium SUV ve Minivan modellerimiz Dizel; Corolla & C-HR modellerimiz kendi kendini şarj eden Hibrit; Togg & e-tron GT %100 Elektrikli; Ekonomik ve Lüks Cabrio ise Benzinlidir. Araç teslim alındığı yakıt/şarj seviyesinde iade edilir.';
    }

    // Kasko, sigorta, kaza, arıza, lastik, cam, yol yardımı
    if (has('kasko', 'sigorta', 'muafiyet', 'cam ', 'far ', 'lastik', 'kaza', 'arıza', 'ariza', 'çekici', 'cekici', 'yol yardım', 'akü')) {
      return 'Tüm günlük fiyatlarımıza standart kasko ve Türkiye genelinde 7/24 yol yardımı (0850 000 00 00) dahildir. Cam, far, ayna ve lastik hasarlarını da sıfır muafiyetle kapsamak isterseniz rezervasyonda Muafiyetsiz Tam Kasko (+250 ₺/gün) ekleyebilirsiniz.';
    }

    // Evcil hayvan / kedi / köpek
    if (has('evcil', 'köpek', 'kopek', 'kedi', 'pati', 'hayvan')) {
      return 'Evcil dostlarınızla seyahat edebilirsiniz! Hizmetler bölümümüzden su geçirmez arka koltuk hamak örtüsü ve emniyet kemeri aparatı içeren Pati Dostu Seyahat Kitini (110 ₺ tek sefer) paketinize ekleyebilirsiniz.';
    }

    // Kış, kar, kayak, dağ rotaları
    if (has('kış', 'kis ', 'kar ', 'zincir', 'kayak', 'snowboard', 'uludağ', 'erciyes', 'hazarbaba')) {
      return 'Kış ve kayak rotaları için yüksek yol tutuşlu Premium SUV modellerimizi ve Hizmetler bölümündeki Kayak Taşıyıcı & Kar Zinciri Kitimizi (+190 ₺/gün) öneriyoruz. [[SEC:Premium SUV]]';
    }

    // Kilometre, uzun dönem, aylık, maksimum gün
    if (has('km ', 'kilometre', 'sınır', 'sinir', 'uzun dönem', 'aylık', 'aylik', 'haftalık', 'kaç gün')) {
      return 'Tek rezervasyonda 1 günden 60 güne kadar esnek kiralama yapabilirsiniz. 7 gün ve üzeri uzun dönem kiralamalarda elektrikli, hibrit ve sedan filomuz yüksek maliyet avantajı sağlar.';
    }

    // Alış/teslim saati, rötar, farklı şube
    if (has('saat', 'kaçta', 'rötar', 'rotar', 'uçak', 'ucak', 'geç teslim', 'farklı şube', 'başka şehir')) {
      return 'Standart araç alış saatimiz 10:00\'dır ve araç teslim alındığı noktaya iade edilir. Uçuş rötarı veya özel saat taleplerinizde 0850 000 00 00 hattımızdan 7/24 şubemize bilgi verebilirsiniz.';
    }

    // Adrese / otele / kampüse teslimat
    if (has('adrese', 'kapıya', 'kapiya', 'otele', 'eve ', 'iş yerine', 'kampüse')) {
      return 'Rezervasyon formunda "Adrese teslimat" (300 ₺ tek sefer) seçeneğini işaretleyip açık adresinizi yazmanız yeterli; aracınız alış günü saat 10:00\'da evinize, otelinize veya kampüse getirilir.';
    }

    // Blog, Harput, Hazar Gölü, gezi rotası
    if (has('harput', 'hazar gölü', 'hazar golu', 'rota', 'gezi', 'blog', 'rehber')) {
      return 'Elazığ Havalimanı veya Fırat Üniversitesi\'nden başlayıp Harput Kalesi ve Hazar Gölü\'ne uzanan rota önerilerimizi sayfadaki yeni "Blog & Yol Rehberi" bölümünde okuyabilirsiniz! Bu rota için en popüler tercihimiz Premium SUV sınıfıdır. [[SEC:Premium SUV]]';
    }

    // Plaka / 23 VLR
    if (has('plaka', '23 vlr')) {
      return 'Filomuzdaki tüm araçlar özel "23 VLR" serisi plakalıdır. Rezervasyon sırasında belirli bir model seçtiğinizde o modele ait müsait plakalı araç doğrudan sizin adınıza ayrılır.';
    }

    // Araç sınıfları & spesifik modeller
    if (has('hibrit', 'hybrid', 'corolla', 'c-hr')) return 'Hibrit Konfor sınıfımız günlük ' + catPrice('hibrit', 900) + '. Toyota Corolla Hybrid ve Toyota C-HR Hybrid modelleriyle dışarıdan şarj gerektirmeden düşük yakıt tüketimi ve otomatik vites konforu sunar. [[SEC:Hibrit Konfor]]';
    if (has('minivan', 'v-serisi', 'multivan', 'kalabalık', 'grup', '7 kişi', '8 kişi')) return 'Kalabalık aileler ve gruplar için Aile & Minivan (8 kişilik, 5 büyük bavul) günlük ' + catPrice('minivan', 1600) + '. Mercedes-Benz V-Serisi 250d ve VW Multivan seçeneklerimiz mevcuttur. [[SEC:Aile & Minivan]]';
    if (has('elektrik', 'togg', 'e-tron')) return 'Elektrikli GT sınıfımız günlük ' + catPrice('elektrikli', 1750) + '. Audi e-tron GT ve Togg T10X V2 modelleriyle sıfır emisyonlu, sessiz sürüş ve ücretsiz hızlı şarj kablo kiti sunar. [[SEC:Elektrikli GT]]';
    if (has('suv', 'aile', 'bagaj', 'velar', 'range rover', 'xc60', 'volvo')) return 'Aile ve tatil için Premium SUV ideal: Range Rover Velar D200 ve Volvo XC60 D4 modelleriyle 4 büyük bavul ve yüksek sürüş konforu, günlük ' + catPrice('suv', 1450) + '. [[SEC:Premium SUV]]';
    if (has('lüks', 'luks', 'cabrio', 'özel gün', 'düğün', 'aston', 'z4')) return 'Özel günler ve sahil rotaları için Lüks Cabrio günlük ' + catPrice('luks', 3200) + ' (Aston Martin DBS Volante ve BMW Z4 sDrive30i, 2 kişilik). [[SEC:Lüks Cabrio]]';
    if (has('ekonomik', 'ucuz', 'hatchback', 'civic', 'honda', 'clio', 'renault')) return 'En ekonomik sınıfımız Ekonomik Hatchback: Honda Civic 1.5 Hatchback ve Renault Clio 1.0 TCe, günlük ' + catPrice('ekonomik', 650) + '. [[SEC:Ekonomik Hatchback]]';
    if (has('sedan', 'prestige', 's 400', 'mercedes', 'passat', 'superb', 'iş seyahat')) return 'Prestige Sedan günlük ' + catPrice('sedan', 1100) + '. Mercedes-Benz S 400d, VW Passat ve Škoda Superb seçenekleriyle iş ve uzun yol için idealdir. [[SEC:Prestige Sedan]]';

    // Genel fiyat listesi, kampanya, iptal/sorgu, ekstralar, şubeler, iletişim
    if (has('fiyat', 'ücret', 'ucret', 'kaç', 'ne kadar', 'tl', 'liste')) {
      return 'Günlük kiralama fiyatlarımız: ' + getCats().map(function (c) { return c.name + ' ' + tl(c.daily_price); }).join(', ') + '. İpucu: "3 günlük SUV ne kadar?" yazarak çok günlü net tutarı hesaplatabilirsiniz!';
    }
    if (has('indirim', 'kampanya', 'hafta sonu', 'fırsat', 'firsat', 'uzun dönem')) {
      return 'Aktif kampanyalarımız: Cumartesi veya Pazar başlayan kiralamalarda %15 hafta sonu indirimi, hafta içi 7+ günlük kiralamalarda %10 uzun dönem indirimi ve ilk kiralamanızda ek sürücü (120 ₺/gün) tamamen ücretsiz!';
    }
    if (has('iptal', 'iade', 'sorgu', 'kod', 'değişik', 'degisik')) {
      return 'Alış saatinden (10:00) en az 24 saat öncesine kadar iptal tamamen ücretsizdir. Üst menüdeki kullanıcı simgesine tıklayıp rezervasyon kodunuz (VL-XXXXXX) ve telefon numaranızla sorgulama veya iptal yapabilirsiniz.';
    }
    if (has('ek sürücü', 'bebek', 'çocuk koltuğu', 'koltuk', 'ekstra', 'bisiklet', 'port bagaj', 'aksesuar', 'wifi', 'soğutucu', 'hgs', 'otoyol')) {
      return 'Ek hizmet ve aksesuarlarımız: ISOFIX bebek koltuğu (80 ₺/gün), 12V mini soğutucu (85 ₺/gün), araç içi 5G Wi-Fi & şarj (95 ₺/gün), ek sürücü (120 ₺/gün, ilk kiralamada 0 ₺), bisiklet taşıyıcı (180 ₺/gün), kayak & kar zinciri (190 ₺/gün), 420 Lt port bagaj (220 ₺/gün), tam kasko (250 ₺/gün), HGS paketi (140 ₺) ve adrese teslimat (300 ₺).';
    }
    if (has('teslim', 'nokta', 'havalimanı', 'havalimani', 'şube', 'sube', 'nerede', 'elazığ', 'elazig', 'fırat', 'firat', 'terminal', 'istanbul', 'ankara', 'izmir', 'antalya', 'bodrum')) {
      return 'Aktif teslim noktalarımız (' + ((V && V.locations && V.locations.length) || 9) + ' şube): ' + liveLocList() + '. Ayrıca seçtiğiniz aracı sabah 10:00\'da adresinize de teslim edebiliyoruz.';
    }
    if (has('iletisim', 'iletişim', 'telefon', 'numara', 'destek', 'mail', 'e-posta', 'çağrı')) {
      return '7/24 rezervasyon ve yol yardımı hattımız: 0850 000 00 00 · E-posta: destek@vellora.example. Ayrıca sayfanın altındaki Destek formundan mesaj bırakabilirsiniz.';
    }

    return 'Bana kişi ve bütçenize göre araç önerisi, çok günlü fiyat hesabı (örn. "3 günlük SUV ne kadar?"), ödeme/POS seçenekleri, yaş & ehliyet şartları, elektrikli şarj menzili, aksesuarlar veya ' + ((V && V.locations && V.locations.length) || 9) + ' teslim noktamız hakkında soru sorabilirsiniz!';
  }
})();

