/* Lu avant tout le reste : sur l'accueil (adresse sans # ou #/), on passe tout de suite en mode « accueil plein écran »,
   pour ne pas voir d'abord la page avec le menu le temps que les données du site se chargent. */
if (!location.hash || location.hash === '#/' || location.hash === '#') document.body.classList.add('landing');
