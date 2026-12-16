/* Pages fabriquées par outils/pages_seo.py avec l'habillage de l'appli (Voter en 2027, comparateur) :
   dessine le personnage de l'en-tête (persos.js). Écrit à la main. */
(function () {
  'use strict';
  if (!window.PERSO) return;
  document.querySelectorAll('.pg-perso[data-perso]').forEach(function (el) {
    try { el.innerHTML = window.PERSO.svg(el.getAttribute('data-perso'), { tel: el.hasAttribute('data-tel') }); } catch (e) { /* personnage indisponible : en-tête sans dessin */ }
  });
})();
/* Sur téléphone, le menu défile à l'horizontale : on montre la rubrique en cours. */
(function () {
  var a = document.querySelector('#nav a.active');
  if (a && a.scrollIntoView && window.innerWidth <= 760) a.scrollIntoView({ block: 'nearest', inline: 'center' });
})();
