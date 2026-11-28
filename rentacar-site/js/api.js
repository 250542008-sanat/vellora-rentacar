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
    fmt: function (n) { return Number(n).toLocaleString('tr-TR') + ' ₺'; },
    cat: function (slug) { return V.categories.filter(function (c) { return c.slug === slug; })[0] || null; },
    catById: function (id) { return V.categories.filter(function (c) { return c.id === id; })[0] || null; },
    model: function (id) { return V.models.filter(function (m) { return m.id === Number(id); })[0] || null; },
    modelsOf: function (slug) { return V.models.filter(function (m) { return m.category === slug; }); },
    catByName: function (name) {
      return V.categories.filter(function (c) { return c.name.toLowerCase() === String(name).toLowerCase(); })[0] || null;
    },
    fmtDate: function (iso) {
      var p = String(iso).split('-');
      return p[2] + '.' + p[1] + '.' + p[0];
    }
  };

  // Veriler veritabanından yüklenir. Sunucu yoksa hata verir (site bu durumda uyarı gösterir).
  V.ready = V.get('/api/bootstrap').then(function (d) {
    V.categories = d.categories;
    V.models = d.models;
    V.locations = d.locations;
    V.extras = d.extras;
    V.stats = d.stats;
    V.policy = d.policy;
    return V;
  });

  return V;
})();
