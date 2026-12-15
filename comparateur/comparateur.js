// Comparateur gratuit (comparateur/index.html, page fabriquée par outils/pages_seo.py).
// Données : <script type="application/json" id="cmp-data">. Lien partageable : ?a=<id>&b=<id>&t=<thème>.
(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('cmp-data').textContent);
  var byId = {};
  D.cands.forEach(function (c) { byId[c.id] = c; });
  var $a = document.getElementById('cmp-a'), $b = document.getElementById('cmp-b'), $t = document.getElementById('cmp-t');
  var $out = document.getElementById('cmp-out'), $share = document.getElementById('cmp-share');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function cell(c, tid) {
    var p = c.pos[tid];
    if (!p) return '<p class="nodoc">' + esc(D.nodoc) + '</p>';
    var srcs = (c.src[tid] || []).map(function (x) {
      return '<li><a href="' + esc(x.url) + '" rel="noopener nofollow" target="_blank">' + esc(x.t) + '</a> (' + esc(x.src) +
        (x.date ? ', ' + esc(x.date) : '') + ') · <em>' + esc(x.kind) + '</em>' +
        (x.old ? ' <strong>⚠️ source ancienne : la position a pu évoluer</strong>' : '') + '</li>';
    }).join('');
    return '<p>' + esc(p) + '</p>' + (srcs ? '<ul class="small muted">' + srcs + '</ul>' : '');
  }

  function render(push) {
    var a = byId[$a.value], b = byId[$b.value], tid = $t.value;
    if (!a || !b) return;
    var themes = D.themes.filter(function (t) { return !tid || t.id === tid; });
    var head = function (c) {
      return '<a href="../candidats/' + c.id + '.html">' + esc(c.name) + '</a><br><span class="small muted">' + esc(c.party) +
        '</span><br><span class="st-badge">' + esc(c.status) + '</span>';
    };
    var rows = themes.map(function (t) {
      var more = t.slug ? ' <a class="small" href="../programmes/' + t.slug + '.html">tous les candidats sur ce thème →</a>' : '';
      return '<tr><th colspan="2" class="cmp-th">' + esc(t.title) + more + '</th></tr><tr><td data-who="' + esc(a.name) + '">' + cell(a, t.id) +
        '</td><td data-who="' + esc(b.name) + '">' + cell(b, t.id) + '</td></tr>';
    }).join('');
    $out.innerHTML = (a.id === b.id ? '<p class="small muted">Choisis deux candidats différents.</p>' : '') +
      '<table class="cmp-table"><thead><tr><th>' + head(a) + '</th><th>' + head(b) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="small muted">Situation au ' + esc(D.updated) + '. Les candidats sont présentés dans l’ordre que tu as choisi ; aucun score n’est calculé.</p>';
    var q = '?a=' + encodeURIComponent(a.id) + '&b=' + encodeURIComponent(b.id) + (tid ? '&t=' + encodeURIComponent(tid) : '');
    if (push) history.replaceState(null, '', q);
    var url = location.origin + location.pathname + q;
    $share.innerHTML = '🔗 Lien à partager : <a href="' + esc(url) + '">' + esc(url) + '</a> <button type="button" class="btn secondary" id="cmp-copy">Copier</button>';
    var btn = document.getElementById('cmp-copy');
    btn.onclick = function () {
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { btn.textContent = 'Copié ✓'; });
    };
    document.title = a.name + ' ou ' + b.name + ' : comparer les programmes 2027 · Choisir 1 candidat';
  }

  // Valeurs de départ : lien partagé, sinon ?c= (venu d'une page candidat), sinon les deux premiers candidats.
  var q = new URLSearchParams(location.search);
  var first = q.get('a') || q.get('c'), ids = D.cands.map(function (c) { return c.id; });
  $a.value = byId[first] ? first : ids[0];
  $b.value = byId[q.get('b')] ? q.get('b') : ids.filter(function (x) { return x !== $a.value; })[0];
  if (q.get('t') && D.themes.some(function (t) { return t.id === q.get('t'); })) $t.value = q.get('t');
  document.getElementById('cmp-form').onsubmit = function (e) { e.preventDefault(); render(true); };
  [$a, $b, $t].forEach(function (el) { el.onchange = function () { render(true); }; });
  render(false);
})();
