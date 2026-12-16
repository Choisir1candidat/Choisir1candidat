// Comparateur (comparateur/index.html, page fabriquée par outils/pages_seo.py) : branche le module commun ../duel.js.
// Données : <script type="application/json" id="cmp-data">. Lien partageable : ?a=<id>&b=<id>&t=<thème>.
(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('cmp-data').textContent);
  var q = new URLSearchParams(location.search);
  function query(s) { return '?a=' + encodeURIComponent(s.a || '') + '&b=' + encodeURIComponent(s.b || '') + (s.t ? '&t=' + encodeURIComponent(s.t) : ''); }
  window.Duel.mount(document.getElementById('cmp-out'), {
    cands: D.cands, themes: D.themes, updated: D.updated, base: '../', icons: D.icons,
    state: { a: q.get('a') || q.get('c'), b: q.get('b'), t: q.get('t') || '' },
    themeHref: function (tid) { var t = D.themes.filter(function (x) { return x.id === tid; })[0]; return t && t.slug ? '../programmes/' + t.slug + '.html' : ''; },
    shareUrl: function (s) { return location.origin + location.pathname + query(s); },
    onState: function (s) {
      if (s.a && s.b) history.replaceState(null, '', query(s));
      var A = D.cands.filter(function (c) { return c.id === s.a; })[0], B = D.cands.filter(function (c) { return c.id === s.b; })[0];
      if (A && B) document.title = A.name + ' face à ' + B.name + ' : comparer les programmes 2027 · Choisir 1 candidat';
    }
  });
})();
