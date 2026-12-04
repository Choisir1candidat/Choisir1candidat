/* Lu avant tout le reste : sur l'accueil (adresse sans # ou #/), on passe tout de suite en mode « accueil plein écran »,
   pour ne pas voir d'abord la page avec le menu le temps que les données du site se chargent. */
if (!location.hash || location.hash === '#/' || location.hash === '#') document.body.classList.add('landing');
/* Comptes premium (05/12) : on remet tout de suite la couleur du compte (or ou bleu) gardée au dernier passage,
   pour ne pas voir le site en bleu une fraction de seconde au rechargement. Le vrai statut est revérifié ensuite. */
try {
  var c1cAuth = JSON.parse(localStorage.getItem('c1c-auth') || 'null'), c1cPrefs = JSON.parse(localStorage.getItem('c1c-prefs') || '{}') || {};
  if (c1cAuth && c1cAuth.refresh_token && localStorage.getItem('c1c-prem') === '1') {
    document.documentElement.classList.add('is-premium');
    var c1cSkin = { blue: '', violet: 'skin-violet', green: 'skin-green' }[c1cPrefs.premiumTheme];
    if (c1cSkin !== '') document.documentElement.classList.add('has-skin', c1cSkin || 'skin-gold');
  }
} catch (e) {}
