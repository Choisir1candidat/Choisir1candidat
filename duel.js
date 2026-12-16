/* Comparateur « face à face » (16/12/2026) : module commun à l’appli (Candidats et programmes › Comparateur)
   et à la page lue par Google (comparateur/index.html). Un seul design, défini dans styles.css (section « Comparateur »).
   Duel.mount(el, { cands, themes, updated, base, candHref, themeHref, icons, state: { a, b, t }, onState }) */
(function () {
  'use strict';
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var NODOC = 'Position non documentée : aucune source fiable trouvée pour l’instant.';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function plain(s) { return String(s || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\b2nd(e?)\b/g, 'second$1'); }
  function fmtDate(d) {
    d = String(d || '');
    if (d.length >= 10) return (+d.slice(8, 10) === 1 ? '1er' : +d.slice(8, 10)) + ' ' + MOIS[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
    if (d.length === 7) return MOIS[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
    return '';
  }
  function dom(u) { return String(u || '').split('//').pop().split('/')[0].replace(/^www\./, ''); }
  // Mêmes règles que outils/pages_seo.py (proof_kind, is_old) et methodologie.html#positions.
  function kind(c, x) {
    var own = c.programUrl && dom(x.url) === dom(c.programUrl), t = String(x.t || '').toLowerCase();
    if (own && t.indexOf('programme') >= 0) return 'Programme du candidat';
    if (own) return 'Document du candidat ou de son parti';
    if (t.indexOf('programme') >= 0) return 'Programme, rapporté par la presse';
    return 'Déclaration rapportée par la presse';
  }
  function isOld(x) {
    var d = String(x.date || x.seen || ''), lim = new Date(); lim.setFullYear(lim.getFullYear() - 1);
    var l = lim.getFullYear() + '-' + String(lim.getMonth() + 1).padStart(2, '0');
    return String(x.t || '').indexOf('2022') >= 0 || (d.length >= 7 && d.slice(0, 7) < l);
  }
  function srcs(c, tid) {
    return ((c.positionSources || {})[tid] || []).filter(function (x) { return x && x.url && x.src; });
  }
  function initials(n) { return n.split(' ').map(function (w) { return w[0]; }).filter(function (x) { return x && x === x.toUpperCase(); }).slice(0, 2).join(''); }

  function mount(el, cfg) {
    var base = cfg.base || '', icons = cfg.icons || {};
    var famOrder = []; cfg.cands.forEach(function (c) { if (famOrder.indexOf(c.family) < 0) famOrder.push(c.family); }); // ordre des données : de la gauche à la droite
    var cands = cfg.cands.slice().sort(function (a, b) { return a.name.split(' ').pop().localeCompare(b.name.split(' ').pop(), 'fr'); });
    var byId = {}; cands.forEach(function (c) { byId[c.id] = c; });
    var themes = cfg.themes;
    var st = { a: byId[(cfg.state || {}).a] ? cfg.state.a : null, b: byId[(cfg.state || {}).b] ? cfg.state.b : null, t: (cfg.state || {}).t || '' };
    if (st.a === st.b) st.b = null;
    if (st.t && !themes.some(function (t) { return t.id === st.t; })) st.t = '';
    var picking = !st.a ? 'a' : (!st.b ? 'b' : null);

    function photo(c, size) {
      var im = ((window.IMAGE_CREDITS || {}).candidates || {})[c.id];
      var ph = '<span class="dl-ph" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size / 2.7) + 'px">' + esc(initials(c.name)) + '</span>';
      return '<span class="dl-av" style="width:' + size + 'px;height:' + size + 'px">' + ph +
        (im ? '<img src="' + esc(base + im.file) + '" alt="" loading="lazy">' : '') + '</span>';
    }
    function slot(k) {
      var c = byId[st[k]], n = k === 'a' ? 1 : 2, on = picking === k;
      if (!c) return '<button type="button" class="dl-slot dl-' + k + ' is-empty' + (on ? ' is-on' : '') + '" data-slot="' + k + '">' +
        '<span class="dl-plus" aria-hidden="true">+</span><span class="dl-sk">Candidat ' + n + '</span><strong>Choisir</strong></button>';
      return '<button type="button" class="dl-slot dl-' + k + (on ? ' is-on' : '') + '" data-slot="' + k + '" aria-label="Changer le candidat ' + n + ' (' + esc(c.name) + ')">' +
        photo(c, 72) + '<span class="dl-sk">Candidat ' + n + '</span><strong>' + esc(c.name) + '</strong><small>' + esc(c.party) + '</small>' +
        '<span class="dl-change">Changer</span></button>';
    }
    function picker() {
      var k = picking, other = st[k === 'a' ? 'b' : 'a'], fams = famOrder;
      return '<div class="dl-picker" role="dialog" aria-label="Choisir le candidat ' + (k === 'a' ? 1 : 2) + '">' +
        '<p class="dl-step"><span class="dl-num dl-' + k + '">' + (k === 'a' ? 1 : 2) + '</span>Choisis le ' + (k === 'a' ? 'premier' : 'second') + ' candidat' +
        (st.a && st.b ? ' <button type="button" class="dl-close">Annuler</button>' : '') + '</p>' +
        fams.map(function (f) {
          return '<div class="dl-fam"><h4>' + esc(f) + '</h4><div class="dl-grid">' + cands.filter(function (c) { return c.family === f; }).map(function (c) {
            var dis = c.id === other;
            return '<button type="button" class="dl-pick' + (c.id === st[k] ? ' is-cur' : '') + '" data-pick="' + c.id + '"' + (dis ? ' disabled title="Déjà choisi"' : '') + '>' +
              photo(c, 40) + '<span><strong>' + esc(c.name) + '</strong><small>' + esc(c.party) + '</small></span></button>';
          }).join('') + '</div></div>';
        }).join('') + '</div>';
    }
    function cell(c, k, tid) {
      var p = plain((c.positions || {})[tid]);
      var head = '<span class="dl-who"><span class="dl-dot dl-' + k + '"></span>' + esc(c.name) + '</span>';
      if (!p) return '<div class="dl-cell dl-' + k + ' is-nodoc">' + head + '<p class="dl-txt">' + NODOC + '</p></div>';
      var xs = srcs(c, tid).map(function (x) {
        var d = fmtDate(x.date) || (x.seen ? 'consulté le ' + fmtDate(x.seen) : '');
        return '<li><a href="' + esc(x.url) + '" target="_blank" rel="noopener nofollow"><span class="dl-kind">' + esc(kind(c, x)) + '</span>' +
          '<span class="dl-st">' + esc(x.t || x.src) + '</span><span class="dl-meta">' + esc(x.src) + (d ? ' · ' + esc(d) : '') + ' ↗</span></a>' +
          (isOld(x) ? '<span class="dl-old">Source ancienne : la position a pu évoluer</span>' : '') + '</li>';
      });
      var src = xs.length ? (xs.length === 1 ? '<ul class="dl-src">' + xs[0] + '</ul>'
        : '<ul class="dl-src">' + xs[0] + '</ul><details class="dl-more"><summary>' + (xs.length - 1) + ' autre' + (xs.length > 2 ? 's' : '') + ' source' + (xs.length > 2 ? 's' : '') + '</summary><ul class="dl-src">' + xs.slice(1).join('') + '</ul></details>') : '';
      return '<div class="dl-cell dl-' + k + '">' + head + '<p class="dl-txt">' + esc(p) + '</p>' + src + '</div>';
    }
    function board() {
      var A = byId[st.a], B = byId[st.b];
      var list = themes.filter(function (t) { return !st.t || t.id === st.t; });
      var count = function (c) { return themes.filter(function (t) { return (c.positions || {})[t.id]; }).length; };
      return '<nav class="dl-themes" aria-label="Thèmes">' +
        '<button type="button" class="dl-tp' + (!st.t ? ' is-on' : '') + '" data-t="">Tous les thèmes</button>' +
        themes.map(function (t) { return '<button type="button" class="dl-tp' + (st.t === t.id ? ' is-on' : '') + '" data-t="' + t.id + '">' + (icons[t.id] ? '<span aria-hidden="true">' + icons[t.id] + '</span> ' : '') + esc(t.title) + '</button>'; }).join('') +
        '</nav><p class="dl-sum">Positions documentées : <b>' + esc(A.name) + '</b> ' + count(A) + ' / ' + themes.length + ' thèmes · <b>' + esc(B.name) + '</b> ' + count(B) + ' / ' + themes.length + ' thèmes</p>' +
        list.map(function (t) {
          var all = cfg.themeHref ? cfg.themeHref(t.id) : '';
          return '<section class="dl-row"><header class="dl-rh">' + (icons[t.id] ? '<span class="dl-ic" aria-hidden="true">' + icons[t.id] + '</span>' : '') +
            '<h3>' + esc(t.title) + '</h3>' + (all ? '<a class="dl-all" href="' + esc(all) + '">Voir tous les candidats</a>' : '') + '</header>' +
            '<div class="dl-pair">' + cell(A, 'a', t.id) + cell(B, 'b', t.id) + '</div></section>';
        }).join('') +
        '<div class="dl-foot"><button type="button" class="dl-share">Copier le lien de cette comparaison</button><span class="dl-copied" aria-live="polite"></span>' +
        '<p>Les positions résument des programmes et des déclarations publiques ; elles ne sont pas validées par les candidats. Chaque position renvoie à sa source et à sa date. ' +
        'Aucun score n’est calculé. Situation au ' + esc(cfg.updated) + '.</p></div>';
    }
    function intro() {
      return '<div class="dl-hint"><p>Choisis deux candidats : leurs propositions s’affichent face à face, thème par thème, chacune avec sa source.</p></div>';
    }

    function render() {
      var both = st.a && st.b;
      el.innerHTML = '<div class="duel">' +
        '<div class="dl-stage">' + slot('a') +
        '<div class="dl-mid"><span class="dl-vs">face à</span>' + (both ? '<button type="button" class="dl-swap" aria-label="Inverser les deux candidats" title="Inverser">⇄</button>' : '') + '</div>' +
        slot('b') + '</div>' +
        (picking ? picker() : '') + (both && !picking ? board() : (!both && !picking ? intro() : '')) + '</div>';
      el.querySelectorAll('[data-slot]').forEach(function (b) {
        b.onclick = function () { picking = picking === b.dataset.slot && st.a && st.b ? null : b.dataset.slot; render(); };
      });
      el.querySelectorAll('[data-pick]').forEach(function (b) {
        b.onclick = function () {
          st[picking] = b.dataset.pick;
          picking = !st.a ? 'a' : (!st.b ? 'b' : null);
          save(); render();
          if (!picking) { var s = el.querySelector('.dl-themes'); if (s && s.scrollIntoView && window.innerWidth < 760) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        };
      });
      var cl = el.querySelector('.dl-close'); if (cl) cl.onclick = function () { picking = null; render(); };
      var sw = el.querySelector('.dl-swap'); if (sw) sw.onclick = function () { var x = st.a; st.a = st.b; st.b = x; save(); render(); };
      el.querySelectorAll('[data-t]').forEach(function (b) {
        b.onclick = function () { st.t = b.dataset.t; save(); render(); var n = el.querySelector('.dl-tp.is-on'); if (n && n.scrollIntoView) n.scrollIntoView({ block: 'nearest', inline: 'center' }); };
      });
      var sh = el.querySelector('.dl-share');
      if (sh) sh.onclick = function () {
        var url = cfg.shareUrl(st), done = el.querySelector('.dl-copied');
        var ok = function () { done.textContent = 'Lien copié ✓'; setTimeout(function () { done.textContent = ''; }, 2500); };
        if (navigator.share && /Mobi|Android|iPhone/.test(navigator.userAgent)) navigator.share({ title: document.title, url: url }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(url).then(ok);
        else window.prompt('Lien à copier :', url);
      };
    }
    // Photo indisponible : on garde les initiales (pas de onerror dans le HTML : interdit par la politique de sécurité du site).
    el.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'IMG' && e.target.closest('.dl-av')) e.target.remove(); }, true);
    function save() { if (cfg.onState) cfg.onState({ a: st.a, b: st.b, t: st.t }); }
    render();
  }
  window.Duel = { mount: mount };
})();
