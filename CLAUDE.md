# Choisir 1 candidat (choisir1candidat.fr) : notes de reprise

Répondre en **français**, simplement : l'utilisateur est débutant. Être économe : peu de captures d'écran, pas de recherches inutiles.

## Le site
- Site statique (HTML/CSS/JS sans framework), hébergé par **GitHub Pages** depuis la branche `main` de ce dépôt. Domaine `choisir1candidat.fr` (OVH, fichier `CNAME`). HTTPS : « Enforce HTTPS » à cocher dans Settings › Pages quand GitHub l'autorise.
- Fichiers : `index.html` (menu, bannière, scripts), `app.js` (toutes les vues, routage par `#/…`), `styles.css`, `data.js` (fiches + candidats, généré), `details.js` (positions sourcées par candidat × thème), `diagrams.js`, `sources.js`, `update.json` (mise à jour quotidienne), `img/` (elysee.svg, livre.png, photos), `lib/supabase.js`.
- Pages statiques SEO (`fiches/`, `candidats/`, `soutenir.html`, `mentions-legales.html`, `confidentialite.html`, `plan-du-site.html`, `sitemap.xml`) générées par `/home/user/Civis2027/tools/build_site_pages.py <site> https://choisir1candidat.fr/` (hors dépôt, peut manquer dans une nouvelle session : modifier alors les .html directement).
- Après chaque modif CSS/JS : changer le `?v=` des fichiers dans `index.html` (anti-cache), puis commit + `git push origin main`.

## Rubriques (menu)
Aujourd'hui (lecteur audio en haut qui enchaîne les audios non écoutés ; s'il y a du retard, le bouton enchaîne les séances manquées puis celle du jour, et chaque fin de séance propose « Séance suivante » jusqu'à être à jour ; tient dans la fenêtre sans défiler sur ordinateur : tailles réduites selon la hauteur, media max-height 860 / 700 ; 2 colonnes : Jour N + séances à rattraper | décompte J-xx avec urne animée + infos clés ; bandeau livre) · Apprendre (sélecteur à onglets style iOS : Calendrier = jours regroupés par semaine, toutes repliées / Par thème = thèmes repliés avec chevron) · Candidats et programmes (onglets « Fiches des candidats » en colonnes par famille / « Programmes » par thème ; fiche candidat et page détaillée `#/position/<cand>/<thème>` affichées dans la page) · Questionnaires (3 colonnes : De quel candidat suis-je proche ? / Révision Anki sur toutes les fiches (questions des fiches + questions de vocabulaire générées depuis les définitions, pastilles de couleur par discipline / module / Vocabulaire), sans limite jusqu'à tout réussir / Défi chrono ; questions aléatoires, correction vert/rouge, score permanent) · Réglages (6 cartes compactes en grille, lignes « intitulé · réglage » : Apparence, Lecture audio, Calendrier, Sources et sites utiles, Ma progression, À propos). « Mon carnet », « Transférer » et « Récapitulatif audios » ont été retirés (la lecture audio reste dans chaque fiche ; voix et vitesse dans Réglages).

## Éléments transverses
- Fiches : lecteur audio intégré à forme d'onde (style SoundCloud, `wavePlayer` dans app.js) ; voix de synthèse de l'appareil, onde dessinée d'après le texte, clic/glisser = reprise au mot près (player.off), temps affiché au dixième.
- Bannière « Choisir 1 candidat » + tampon rouge « Présidentielle 2027 » en haut de toutes les pages (empreinte fixe dans la bannière ; animation seulement sur l'accueil : « coup de tampon » sans outil dessiné — ombre qui se resserre, frappe sèche avec écrasement et rebond, auréole d'encre, secousse de la page ; au choc, arbres, orangers et drapeaux oscillent (img/elysee-accueil.svg = elysee.svg + animations internes ; garder les deux fichiers identiques hors <style>) ; les versions avec un tampon dessiné ont été refusées) ; page d'accueil plein écran (`#/`) avec tampon animé et encart livre en bas à droite.
- Compte (facultatif) : **Supabase** (UE, projet `vlemqipgcpdqvjkdtrpl`, clé publique dans `app.js`), connexion par code e-mail, sauvegarde/fusion de la progression, page `#/account` (connecté / Mon calendrier / suppression). Pastille fixe en haut à droite : « Se connecter / Créer un compte » ou « Connecté » (vert) ; « Connexion » sur petit écran.
- Revenus : Tipeee `https://fr.tipeee.com/choisir1candidat` (page `soutenir.html` avec module intégré) ; livre PDF « Élection Présidentielle 2027 » dès 3 € (contrepartie Tipeee, **livre pas encore rédigé**). Sur smartphone : barre fixe « livre » fermable (sessionStorage).
- Mentions légales : éditeur non professionnel Choisir 1 candidat, contact contact@choisir1candidat.fr.

## Mise à jour quotidienne
Tâche planifiée Claude chaque jour à 5 h 41 (Paris), session `session_0146dBi5om7kEuMJRgmiff4V` : modifie seulement `update.json` (candidats, statements, lessonPatches, `details` sourcés, `officialCount` en mars, `quizAdds` / `quizFixes` pour la Révision : ajouter ou corriger des questions sans jamais remplacer la liste `quizzes`, car la progression est liée à la position de chaque question). Neutralité, sources vérifiables, aucun sondage.

## Règles de style demandées par l'utilisateur
Design : suivre le skill `apple-design` ; couleurs uniformes : tous les encarts en fond bleuté (--card, --card-line en fin de styles.css), écrire « quiz » (un seul z) (`.claude/skills/`, couche « Finitions Apple » en fin de `styles.css`). Pleine largeur ; encarts côte à côte de même hauteur ; tout visible sans trop défiler ; bouton Retour seulement dans les sous-pages ; rien qui déborde ou se chevauche (vérifier iPhone 390 px) ; pas de ludification ; neutralité politique.

## À faire / idées en attente
Rédiger le livre PDF ; HTTPS ; e-mails de connexion via Brevo avant le lancement public ; publicité (AdSense + bandeau cookies) plus tard.
