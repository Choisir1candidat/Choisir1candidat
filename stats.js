/* Mesure d'audience anonyme, sans cookie ni identifiant (15/12/2026) : jour, page, site d'origine (domaine seul), type d'appareil.
   Rien n'est envoyé hors du vrai site, ni si le navigateur demande à ne pas être suivi. Table Supabase page_views (supabase/stats.sql). */
(function () {
  try {
    var host = location.hostname;
    if (host !== 'choisir1candidat.fr' || navigator.webdriver || navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    var URL_ = 'https://vlemqipgcpdqvjkdtrpl.supabase.co/rest/v1/page_views', KEY = 'sb_publishable_9nInwoCxjK4QDbvin5dEmg_SgKCTiyV';
    var ref = '', first = true, last = '';
    try { if (document.referrer) { var u = new URL(document.referrer); if (u.hostname !== host) ref = u.hostname.replace(/^www\./, '').slice(0, 80); } } catch (e) {}
    var entree = !document.referrer || !!ref; // première page de la visite : on arrive d'un autre site ou directement
    function send() {
      var p = location.pathname.replace(/index\.html$/, ''), m = (location.hash.match(/^#\/[a-z-]*/) || [''])[0];
      if (m === '#/') m = '';
      p = (p + m).slice(0, 120);
      if (p === last) return; last = p;
      var body = { path: p, ref: first ? ref || null : null, device: matchMedia('(max-width: 760px)').matches ? 'mobile' : 'ordinateur', entree: first && entree };
      first = false;
      fetch(URL_, { method: 'POST', keepalive: true, headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(body) }).catch(function () {});
    }
    send();
    addEventListener('hashchange', send);
  } catch (e) {}
})();
