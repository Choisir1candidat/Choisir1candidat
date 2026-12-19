/* Page des vidéos (videos/, fabriquée par outils/pages_seo.py ; ce fichier est écrit à la main) :
   on cache les vidéos pas encore publiées et on met la plus récente en haut. Les vidéos à venir sont déjà cachées (hidden) au moment de la fabrication : ce script montre celles dont la date est arrivée depuis. */
(function () {
  'use strict';
  var list = document.querySelector('.vd-list');
  if (!list) return;
  var d = new Date(), today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  var items = Array.prototype.slice.call(list.querySelectorAll('li[data-from]'));
  items.forEach(function (li) { if (li.getAttribute('data-from') > today) li.remove(); else li.hidden = false; });
  items.filter(function (li) { return li.getAttribute('data-from') <= today; }).reverse().forEach(function (li) { list.appendChild(li); });
})();
