/* Page des vidéos (videos/, fabriquée par outils/pages_seo.py ; ce fichier est écrit à la main) :
   on cache les vidéos pas encore publiées et on met la plus récente en haut. Sans ce script, toutes s'affichent dans l'ordre. */
(function () {
  'use strict';
  var list = document.querySelector('.vd-list');
  if (!list) return;
  var d = new Date(), today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  var items = Array.prototype.slice.call(list.querySelectorAll('li[data-from]'));
  items.forEach(function (li) { if (li.getAttribute('data-from') > today) li.remove(); });
  items.filter(function (li) { return li.getAttribute('data-from') <= today; }).reverse().forEach(function (li) { list.appendChild(li); });
})();
