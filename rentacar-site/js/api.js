/* Vellora - ortak istemci katmanı: API çağrıları ve veritabanından gelen veriler */
window.Vellora = (function () {
  'use strict';

  function request(method, url, body) {
    return fetch(url, {
      method: method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) {
          var err = new Error((j && j.error) || 'İstek başarısız oldu.');
          err.status = r.status;
          throw err;
        }
        return j;
      });
    });
  }

  var V = {
    categories: [],
    models: [],
    locations: [],
    extras: [],
    stats: {},
    policy: {},
    get: function (u) { return request('GET', u); },
    post: function (u, b) { return request('POST', u, b || {}); },
    fmt: function (n) {
      var lg = (window.VelloraI18n && window.VelloraI18n.lang) ? window.VelloraI18n.lang() : 'tr';
      var loc = lg === 'en' ? 'en-US' : (lg === 'de' ? 'de-DE' : 'tr-TR');
      return Number(n).toLocaleString(loc) + ' ₺';
    },
    cat: function (slug) { return V.categories.filter(function (c) { return c.slug === slug; })[0] || null; },
    catById: function (id) { return V.categories.filter(function (c) { return c.id === id; })[0] || null; },
    model: function (id) { return V.models.filter(function (m) { return m.id === Number(id); })[0] || null; },
    modelsOf: function (slug) { return V.models.filter(function (m) { return m.category === slug; }); },
    catByName: function (name) {
      return V.categories.filter(function (c) { return c.name.toLocaleLowerCase('tr') === String(name).toLocaleLowerCase('tr'); })[0] || null;
    },
    carImg: function (src) {
      if (!src) return src;
      var isLight = document.documentElement.getAttribute('data-theme') === 'light';
      if (!isLight || src.indexOf('custom-') > -1 || src.indexOf('data:') === 0 || src.indexOf('images/light/') === 0) {
        return src;
      }
      if (src.indexOf('images/') === 0) {
        return 'images/light/' + src.slice(7).replace(/\.(png|webp|jpeg)$/i, '.jpg');
      }
      return src;
    },
    fmtDate: function (iso) {
      var p = String(iso).split('-');
      var lg = (window.VelloraI18n && window.VelloraI18n.lang) ? window.VelloraI18n.lang() : 'tr';
      if (lg === 'en') return p[1] + '/' + p[2] + '/' + p[0];
      return p[2] + '.' + p[1] + '.' + p[0];
    }
  };

  // Veriler veritabanından yüklenir. Sunucu yeniden başlatılmamış olsa bile Elazığ noktaları anında listede yer alır.
  V.ready = V.get('/api/bootstrap').then(function (d) {
    V.categories = d.categories;
    V.models = d.models;
    var locs = (d.locations || []).slice();
    var fallbackId = locs[0] ? locs[0].id : 1;
    var requiredElazig = [
      { id: 'elz-havalimani', proxyId: fallbackId, name: 'Elazığ Havalimanı', city: 'Elazığ' },
      { id: 'elz-terminal', proxyId: fallbackId, name: 'Elazığ Terminal', city: 'Elazığ' },
      { id: 'elz-firat-uni', proxyId: fallbackId, name: 'Elazığ Fırat Üniversitesi', city: 'Elazığ' }
    ];
    requiredElazig.slice().reverse().forEach(function (req) {
      var exists = locs.some(function (l) { return l.name.toLocaleLowerCase('tr') === req.name.toLocaleLowerCase('tr'); });
      if (!exists) locs.unshift(req);
    });
    // Elazığ teslim noktalarını her zaman listenin en üstünde sırala
    locs.sort(function (a, b) {
      var ae = a.city === 'Elazığ' ? 0 : 1;
      var be = b.city === 'Elazığ' ? 0 : 1;
      return ae - be;
    });
    V.locations = locs;
    V.extras = d.extras;
    V.stats = Object.assign({}, d.stats, { locations: locs.length });
    V.policy = d.policy;
    return V;
  });

  return V;
})();
