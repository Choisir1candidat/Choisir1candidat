# Choisir 1 candidat (choisir1candidat.fr) : notes techniques

Répondre en **français**, simplement : l'utilisateur est débutant. Être économe (peu de captures, pas de recherches inutiles).
Ce dépôt est **public** : n'y écrire aucune information personnelle, fiscale ou commerciale, ni le nom ou l'identifiant de l'éditeur. Identité git du dépôt : « Choisir 1 candidat <contact@choisir1candidat.fr> » (git config locale), jamais le nom de l'utilisateur. Les notes complètes (historique,
stratégie, décisions, idées en attente) sont dans le dépôt **privé** des notes (son adresse est dans la mémoire locale de Claude, jamais ici) : l'ajouter à la
session (outil add_repo) et lire son CLAUDE.md avant tout travail important.

## Le site
- Site statique (HTML/CSS/JS sans framework), **GitHub Pages** depuis `main`, domaine `choisir1candidat.fr` (fichier `CNAME`).
- Fichiers : `index.html` (menu, scripts, CSP), `boot.js` (lu en premier), `app.js` (toutes les vues, routage `#/…`), `styles.css`
  (couches successives : les règles les plus récentes sont en fin de fichier), `data.js` (fiches + candidats : ligne `window.CURRICULUM`),
  `audio.js` (textes oraux des fiches), `glossary.js` (mots ajoutés, citations, schémas), `personnalites.js`, `diagrams.js`,
  `details.js`, `sources.js`, `update.json` (mise à jour quotidienne), `img/`, `lib/supabase.js`, `supabase/` (SQL + fonctions serveur).
- Pages SEO statiques, **fabriquées par `python3 outils/pages_seo.py`** (ne pas les modifier à la main : relancer le programme
  après tout changement de data.js ou de update.json) : `fiches/*.html` (résumé, points clés, vocabulaire, 3 questions de quizz,
  sources ; texte complet seulement pour la fiche libre m1-02), `candidats/*.html`, `programmes/` (9 pages thème + accueil :
  tous les candidats par ordre alphabétique), 5 pages pratiques à la racine (`presidentielle-2027-date-calendrier.html`,
  `candidats-presidentielle-2027.html`, `inscription-listes-electorales-2027.html`, `vote-procuration-2027.html`,
  `parrainages-presidentielle-2027.html` : textes et sources officielles dans le programme), `sondages-presidentielle-2027.html`
  (dernier sondage de update.json › poll ou poll.json : relancer le programme après chaque nouveau sondage), `test-presidentielle-2027-quel-candidat.html`
  (présentation du questionnaire, un exemple par thème, sans les positions), `glossaire/` (accueil A-Z + 8 pages par catégorie, lit glossary.js,
  glossary-more.js et personnalites.js avec node ou osascript ; Institutions et Économie : mots sans définition, comme le verrou de l'appli),
  bloc de liens de l'accueil (`<!-- home-seo -->` dans index.html, replacé sous le tampon par viewHome), `plan-du-site.html`, `sitemap.xml`
  `llms.txt` (résumé Markdown du site pour les assistants IA : ChatGPT, Claude, Perplexity ; fabriqué par build_llms, ne pas l'écrire à la main),
  `methodologie.html` (règles éditoriales réellement appliquées : n'y écrire que ce qui est vrai ; liée en pied de toutes les pages),
  statut daté sur chaque page candidat (« pas encore validée » jusqu'au 1er mars 2027 : à revoir quand le Conseil constitutionnel publie la liste).
  Dates 2027 : annoncées au Conseil des ministres du 1er juillet 2026 (service-public A15053), décret de convocation pas encore publié.
  `dateModified` et `lastmod` ne changent que si le contenu change vraiment.
  (avec `lastmod`, changé seulement si la page a changé). Écrites à la main : `soutenir.html`, `mentions-legales.html`, `confidentialite.html`.
- **Après chaque modif CSS/JS : changer le `?v=` du fichier dans `index.html`** (anti-cache).
- CSP : scripts uniquement depuis le site ; images seulement `self`, `data:` et `upload.wikimedia.org`.

## Méthode de travail
- Vérifier la syntaxe avant chaque mise en ligne : `node -e "new Function(require('fs').readFileSync('app.js','utf8'))"`.
  Sur le Mac de l'utilisateur (pas de node) : `osascript -l JavaScript -e 'ObjC.import("Foundation"); const s=$.NSString.stringWithContentsOfFileEncodingError("app.js",4,null).js; try{ new Function(s); "OK" }catch(e){ "ERREUR: "+e }'`.
  Dans les chaînes JS entre apostrophes, écrire ’ (une apostrophe droite a déjà cassé tout le site).
- Test local : `python3 -m http.server 8766 --bind 127.0.0.1` en arrière-plan, puis Playwright à 1920×1040, 1440×780/900,
  1366×650, 1100×700 et iPhone 390 px (rien ne déborde, Aujourd'hui tient sans défiler sur ordinateur).
- **Publication automatique (souhait de l'utilisateur, 03/12/2026)** : après tests (syntaxe + Playwright), publier sans redemander,
  puis dire ce qui est en ligne ; demander seulement avant une action risquée ou irréversible. Autorisation : règle `Bash(git push *)`
  dans `.claude/settings.json` (à ajouter par l'utilisateur ; lue seulement si la session n'a qu'un dépôt). Publier : pousser la branche de travail, puis
  `git fetch origin main && git merge origin/main` (la tâche quotidienne publie sur main), puis `git push origin <branche>:main`.
- L'utilisateur voit souvent une ancienne version : lui rappeler Cmd + Maj + R.
- Sources : uniquement des sources fiables et vérifiées (Légifrance, Conseil constitutionnel, vie-publique.fr — lisible seulement
  via Playwright —, service-public.gouv.fr, INSEE, Assemblée, Sénat, Cour des comptes, Banque de France, Larousse). Neutralité politique.

## Rubriques
- **Accueil** `#/` : plein écran, écrit aussi dans index.html (section `data-static`, vitesse : titre visible avant les scripts ; viewHome le complète ;
  modifier les deux ensemble), petite image du livre `img/livre-mini.png` pour la carte et la barre ;, tampon « Présidentielle 2027 » animé (startHero, sons Web Audio après un clic), décor SVG
  (`img/elysee.svg` = `img/elysee-accueil.svg` hors `<style>`), du 1er déc. au 6 janv. Père Noël (runSanta) et carte du livre qui se retourne.
- **Aujourd'hui** `#/today` (sur téléphone et tablette ≤ 1050 px : Mon parcours d'abord, puis Chiffres clés, puis Ma progression — visiteurs venus de TikTok/Instagram) : 🚀 Mon parcours (bandeau : Commencer / Continuer / « Fiche en cours » si une séance S.runs ou une fiche
  S.reading est entamée / « Fiche suivante » en avance), 📈 Ma progression (jauge à 5 paliers régulièrement espacés, PALIERS /
  parcoursGauge, bulle au survol ; 8 tuiles parcoursStats qui remplissent le cadre), 📊 Chiffres clés (liens officiels ; intentions de vote (libres pour tous depuis le 19/12/2026)
  = POLL, remplacé par update.json › poll (tâche hebdomadaire du lundi : dernier sondage Ifop ou Ipsos) ou poll.json (réserve), le plus récent selon checkedAt). Source affichée et lien : uniquement la Commission des sondages (autorité indépendante), page des notices « 2027 - Présidentielle » (POLL_OFFICIAL), jamais un PDF ni le site d’un institut, bandeau livre, fil des 20 dernières actualités (update.json › news, aucun sondage).
- **Mes fiches** `#/program` : fiches par thème ; « Continuer mon parcours » → `#/parcours` (goParcours : reprend la bonne séance).
- **Séances** `#/session/<date>` : étapes Rappel · Leçon · Vocabulaire · Quizz · Réflexion · Terminé, état sauvegardé dans S.runs.
  **Rappel du jour** (recallPick) : seulement des fiches déjà validées, jamais les questions des quizz (vocabulaire termItems seulement ;
  plus de questions « points clés » depuis le 19/12/2026 : elles portaient sur la fiche et non sur le sujet), erreurs à revoir d'abord, puis la dernière fiche lue, puis au hasard, sans répétition (S.recallSeen),
  triées dans l'ordre du programme. Bilan hebdomadaire `#/weekly/<date>`.
- **Candidats et programmes** `#/candidates` (familles en colonnes, positions sourcées `#/position/<cand>/<thème>`). Jamais de lien « source » dans cette page : les sources (candidatures, retraits) sont réunies dans `#/sources/candidats` (Réglages › Sources). Écrire « second tour », jamais « 2nd ».
- **Institutions** `#/institutions` : schéma « Qui fait quoi en France ? » (verrouillé sans premium). Depuis le 21/12/2026 (l'utilisateur ne veut pas d'onglets) : un schéma d'ensemble qui montre tout l'essentiel d'un coup d'œil (`data-it="schema"`, classes `it-m-*`), chaque bloc s'ouvre sur sa partie détaillée (`#/institutions/<partie>`) ; le HTML du serveur est découpé en `<section class="it-panel" data-it>`, les boutons « ← Retour au schéma » sont fabriqués par instTabs (app.js), styles `it-*` en fin de styles.css. Copie de travail du contenu, hors dépôt public : dossier voisin `choisir1candidat - contenu premium/` (fichier HTML + SQL à coller dans Supabase › SQL Editor).
- **Glossaire** `#/glossaire` : mots des fiches + ajouts de glossary.js (bloc « AJOUTS SOURCÉS », champ source non affiché, sources
  citées une fois dans l'en-tête), personnalités (personnalites.js, photos Wikimedia avec auteur et licence), schémas
  (glossary.js › diagrams), images de certains mots (img/credit). `nolink` : mots trop courants exclus des liens automatiques.
  Catégories : GL_CATS (Candidats et Méthode retirées, GL_MOVE). Verrouillées sans premium : Institutions et Économie.
- **Questionnaires** `#/quiz` : De quel candidat suis-je proche ? (complet verrouillé sans premium ; **test express gratuit** `#/match/express` depuis le 19/12/2026 :
  une affirmation par thème, expressList choisit celle qui couvre le plus de candidats en lice puis les sépare le plus ; bouton « Partager le test » sans le résultat, shareExpress). Positions du questionnaire : `candidates.statements[].stances` ; depuis le 19/12/2026,
  chaque position ajoutée a sa source dans `statements[].sources[candidat]` = `{ t, src, url, date | seen }`, affichée sous la réponse (matchSrc). Batho : aucune position sourcée trouvée (site officiel sans mesures précises le 19/12/2026) · Révision (répétition espacée, ne jamais
  écrire « Anki ») · Défi chrono. Clavier A/Z/E et Espace.
- **Liste Premium** (PREM_FEATS, cadre « Accès premium » de Mon compte, sans liens) : tout ce que débloque le premium, en 6 catégories ; à tenir à jour si un nouveau verrou est ajouté.
- **Réseaux sociaux (19/12/2026)** : YouTube, TikTok, Instagram (@choisir1candidat). Logos en couleur seuls (sans fond, sans texte) `.sb-social`, en bas du menu
  sous « Soutenir le site » (index.html `.side-foot` ; pages_seo.py : SOCIAL, à changer avec index.html). Goûts de l'utilisateur : jamais dans le bandeau du haut,
  jamais au milieu des catégories du menu, pas de « Suis-nous », pas de ronds de couleur. Téléphone : en bas d'Aujourd'hui (sbs-foot) et carte « Suivre le site »
  de Contact (sbs-big) ; copies avec l'id du dégradé Instagram renommé (igGc, igGf). SOCIAL_URLS pour le `sameAs` du JSON-LD.
- Contact `#/contact` (table Supabase contact_messages), Mon compte `#/account`, Réglages `#/settings`.
- En-tête commun des pages : h1 = nom du menu + ligne grise `.page-lead` (ⓘ …).

## Fiches, parcours et verrous
- 19 semaines de 6 fiches (la 19e en a 7). Calendrier buildPlan depuis S.startDate. Ne **jamais changer l'ordre des questions
  existantes** d'une fiche (la progression y est liée) : corriger ou ajouter à la fin. Semaines 1 à 9 refaites, 10 à 19 à refaire.
- Fiche libre pour tous : m1-02 (FREE_LESSONS). canRead = premium, ou fiche validée, ou fiche libre, ou fiche suivante du programme
  (nextLesson) une fois la précédente validée (prevDone) et tant que le quota n'est pas atteint (5 fiches nouvelles par semaine, lundi-dimanche, S.doneAt, quotaReached).
  Bouton « J'ai lu cette fiche : la valider » sur une fiche ouverte non validée.
- Premium : PREMIUM (refreshPremium lit la table premium_accounts ; compte de l'éditeur reconnu par OWNER_HASHES = empreinte SHA-256
  de son adresse, calcul sha256Hex en JS pur). Verrou unique premiumLock(titre) / premiumLock(titre, true) (compact). Écoute audio (wavePlayer, startPlaylist) réservée au premium.
  **Vrai verrou en place (03/12/2026)** : le texte (body, debate) des fiches réservées, leur audio et le schéma des Institutions ne sont
  plus dans data.js / audio.js / app.js mais dans la table Supabase premium_content, servis par la fonction `content` (ensureLesson,
  contentGet, INST_HTML) aux comptes premium ou dans la limite de 5 fiches nouvelles par semaine. Restent publics : titres, résumés,
  points clés, vocabulaire, quizz (nécessaires à la Révision), glossaire, intentions de vote, questionnaire candidat. Corrections
  de texte via update.json › lessonPatches : appliquées seulement après chargement depuis le serveur (PATCHED). Pour modifier le
  texte d'une fiche réservée : mettre à jour premium_content (API Supabase), plus data.js.

## Compte et données
- Supabase (UE), clé publique dans `app.js` (SUPA). Connexion par lien magique ; progression dans sessionStorage
  (`civis-state-v2`, effacée à la fermeture), réglages dans localStorage (`c1c-prefs`), session `c1c-auth`.
  Connecté : progression synchronisée dans la table `progress` (pullAndMerge / pushProgress).
- **Statistiques de visite (15/12/2026)** : `stats.js` (chargé sur toutes les pages, y compris celles de pages_seo.py ; rien en local ni si Do Not Track)
  ajoute une ligne anonyme dans la table `page_views` (`supabase/stats.sql`, exécuté le 15/12/2026 : ajout seul, date du jour imposée, effacement après 13 mois).
  Totaux lus par la fonction `stats_summary` réservée au compte de l'éditeur (même empreinte que OWNER_HASHES) : cadre « Statistiques de visite » dans Mon compte.
  Sans cookie ni identifiant ni IP : pas de bandeau de consentement (exemption CNIL) ; décrit dans confidentialite.html.
- `supabase/premium.sql` exécuté et fonctions `content` et `redeem-code` déployées le 03/12/2026 (secrets IP_SALT et SITE_URL en place).

## Mise à jour quotidienne
Une tâche planifiée Claude modifie seulement `update.json` chaque matin (candidats, positions sourcées, actualités, `quizAdds` /
`quizFixes` sans jamais remplacer la liste `quizzes`). Aucun sondage dans les actualités ; garder les 20 dernières.
Quand les candidats changent, relancer ensuite `python3 outils/pages_seo.py` pour que les pages lues par Google suivent.
- **Sources des positions (15/12/2026)** : chaque position `candidates.candidates[].positions[thème]` a sa ou ses sources dans
  `positionSources[thème]` = liste de `{ t (titre), src (média), url, date (AAAA-MM-JJ ou AAAA-MM) }` ou `seen` (date de consultation
  si la page n'est pas datée). Toute position ajoutée ou modifiée doit avoir une source fiable lue et datée ; sans source, ne pas l'afficher.
  Mentionner « (programme 2022) » dans le titre quand la source date de la campagne précédente. Affichage : nom du média et date sans lien
  dans la page Candidats (cartes), liens dans la page `#/position/…` et dans les pages statiques. Recopier aussi `candidates` dans `data.js`
  (ligne `window.CANDIDATES`, secours hors ligne) quand on change les positions à la main.
- **Retraits de candidature (à surveiller chaque jour)** : quand un candidat renonce (source fiable), le signaler. Candidat avec fiche
  (`candidates.candidates`) : le garder et ajouter `withdrawn` (texte court, ex. « a renoncé le 12 déc. 2026 et soutient X »),
  `withdrawnDate` (AAAA-MM-JJ) et `withdrawnUrl` (source). Autre candidat : le retirer de `others` et l'ajouter à `candidates.withdrawn`
  (`name`, `party`, `note`, `date` AAAA-MM-JJ, `url`). Le site affiche alors l'étiquette « A renoncé », la rubrique « Ils ont renoncé » et,
  pendant 45 jours, un bandeau « Dernier retrait » ; le candidat sort du questionnaire et du nombre de candidats. Ajouter aussi une actualité.

## Style
Skill `apple-design` ; typographie unifiée (variables --fs-* en fin de styles.css) ; encarts bleutés (--card, --card-line) ;
sélection = bordure bleue + fond bleuté ; écrire « quizz » ; pleine largeur, rien qui déborde ; pas de ludification (sauf la jauge à
paliers, demandée) ; pastille du compte : contour vert connecté, rouge déconnecté.

## Ajouts du 02-03/12/2026 (session Mac)
- **Glossaire** : recherche sans accents et classée par pertinence (glNorm : « 49-3 », « 49,3 » → « 49.3 » ; glScore : nom exact 100,
  début du nom 80, mot du nom 70, nom qui contient 50, texte 20/10). Entrées `data-term` / `data-text` normalisées, réordonnées dans `.gl-list`.
  Mot « 49.3 (article 49, alinéa 3) » ajouté dans glossary.js (citation exacte vérifiée sur le site du Conseil constitutionnel, schéma art493).
- **Accueil** : tous ses sons (fxCtx : tampon, oiseaux, Père Noël, carillon) sont coupés dans route() dès qu'on quitte `#/`
  (fxCtx.close()) ; audioCtx() renvoie null hors de l'accueil (body.landing).
- **Bandeau de Noël** (xmasCard) : sans prix unitaires ni émojis Père Noël / cadeaux ; petit sapin SVG `xmasDeco` entre le texte et le prix ;
  prix doré agrandi et animé doucement (`xmPrice`, coupé si prefers-reduced-motion). Pas de « −58 % » ni de prix barré (règle des 30 jours).
- **soutenir.html** : un seul écran sur ordinateur. Offres à gauche (cartes `.s-card`), module Tipeee à droite (640 px, iframe remontée de
  150 px pour masquer son bandeau, réduite au plus à 80 % si l'écran est bas) ; empilé sur téléphone. Pendant Noël : fond bleu nuit,
  neige légère et guirlande (CSS `html:not(.after-xmas)`). Le module Tipeee ne s'affiche que sur le vrai site (pas en local).
- **Images des offres** (Tipeee) : `img/offre-premium.png`, `img/offre-noel.png`, `img/offre-livre.png` (1040×1040), générées depuis
  `tools-img/offres.html` (#noel, #premium, #livre). Brave sans écran ne marche pas ici : capture par un petit programme Swift (WKWebView
  takeSnapshot) compilé dans le dossier temporaire. Tipeee montre surtout la bande centrale de l'image.
- **Connexion** : message clair selon la limite atteinte (limitMsg : 60 s par adresse, ou plafond horaire du site). E-mails envoyés par
  le SMTP de Brevo (smtp-relay.brevo.com:587, expéditeur contact@choisir1candidat.fr), limite Supabase passée à 30 e-mails/heure.
- **Mentions légales anonymes** : éditeur non professionnel non nommé (LCEN), contact `contact@choisir1candidat.fr` partout,
  « © 2026 Choisir 1 candidat ». Ne plus jamais écrire le nom de l'éditeur ni d'adresse personnelle dans le site.

## Univers des vidéos (15/12/2026)
- `persos.js` : les personnages des vidéos (Léa, Moussa, Jeanne, Sacha, Karim, Awa, Bernard, Linh, Inès, Thomas, Fatima), dessin repris
  de l'outil vidéo (`personnes.mjs`). `PERSO.svg(nom, {tel})` = personnage entier, `PERSO.tete(nom)` = visage en pastille.
- En-têtes de rubrique (HERO + decorateHero dans app.js, observateur sur #view) : fond de couleur vive à rayons, étiquette, personnage
  qui cligne, respire et fait coucou à l'arrivée. Couleurs : corail, jaune, menthe, violet, bleu, nuit (jamais une couleur de parti).
  Pas d'en-tête pendant les séances ni les questionnaires. Léa dans le bandeau « Mon parcours », Léa bras levés en fin de séance,
  Moussa sur la page introuvable ; verrou premium = visage du personnage de la page (lockPerso, couleur de la rubrique).
  Bannière du haut : toute la bande réunie (`.sb-crew`, deux rangs, à 300 px du bord droit pour laisser la place à la pastille du compte ouverte « Se connecter », masquée sous 1250 px).
  soutenir.html : les 11 sous le module Tipeee (rien en haut : guirlandes) ; cachés sur ordinateur s'ils feraient défiler. Animations coupées si prefers-reduced-motion.

## Nouvel audit du 15/12/2026 (comparateur, statuts, journal)
- Le site était bien accessible (http/www → https 200, certificat valide, robots et sitemap OK) : l'outil de l'auditeur était bloqué. Reste à suivre l'indexation dans Google Search Console (à faire par l'utilisateur).
- `comparateur/` : comparateur gratuit 2 candidats × 1 thème (ou tous), fabriqué par pages_seo.py (données JSON dans la page) + `comparateur/comparateur.js` (écrit à la main, ?v= dans pages_seo.py). Lien partageable `?a=&b=&t=` ; `?c=` depuis une page candidat ; `?t=` depuis une page thème. Sans score.
- `comprendre/` : toutes les fiches par module avec résumé. `comment-fonctionne-election-presidentielle.html` : 6e guide pratique (PRATIQUES[5]).
- Statuts normalisés (status_kind / STATUTS) : envisagée, déclarée, investi(e)/désigné(e), a renoncé, validée (`validated: true` dans update.json quand le Conseil constitutionnel publie la liste).
- Chaque source de position affiche son type (proof_kind) et ⚠️ si ancienne (is_old : « 2022 » dans le titre ou plus d'un an). Case vide = « Position non documentée » (NODOC).
- `historique.html` : journal public daté, calculé par comparaison avec l'instantané `outils/positions_historique.json` à chaque lancement de pages_seo.py (ne pas effacer ce fichier).
- **Sources des guides « Voter en 2027 » (16/12/2026)** : dans pages_seo.py, dictionnaire `GS` (titre, site, adresse, date affichée par la page) et `GUIDE_CHECKED`.
  Chaque partie d'un guide a sa ligne `gsrc(...)`, chaque ligne de calendrier sa source (`cal_table`), et `src_list([...])` en bas de page. Une information
  non confirmée par une source relue n'est pas écrite. Légifrance bloque la lecture automatique : citer vie-publique.fr ou le Conseil constitutionnel.
  Cartes de `#/voter` (viewVoter) : 5e élément = source courte affichée sous la carte. Quand le décret de convocation paraît, mettre à jour `GS` et les dates.
- **Habillage de l'appli pour les pages statiques (16/12/2026)** : les 6 guides pratiques, sondages, historique (`shell=SHELL_VOTER`) et le comparateur
  (`shell=SHELL_CMP`) sont fabriqués avec le menu de gauche de l'appli (copié d'index.html à chaque lancement : changer le menu dans index.html puis relancer
  pages_seo.py), l'en-tête coloré à personnage (pg-hero, `shell.js` + `persos.js`) et des encarts `.card` découpés aux `<h2>` du premier niveau.
  Depuis le 16/12/2026, **toutes** les pages de pages_seo.py sont habillées : sans `shell=`, `auto_shell(path)` choisit selon l'adresse (SHELL_AUTO :
  fiches/comprendre/plan = corail Léa, candidats/programmes = jaune Sacha, glossaire = violet Moussa, test = bleu Awa, méthodologie = nuit Fatima, sinon Voter).
  Le premier `<h1>` (avec la ligne grise juste avant et le chapeau `p.lead`) monte dans l'en-tête ; encarts coupés aux `<h2>` du premier niveau seulement (split_top_h2).
  Restent écrites à la main, sans cet habillage : mentions-legales.html, confidentialite.html, soutenir.html.
## Page des vidéos (19/12/2026)
- `videos/` (adresse à mettre dans la bio TikTok et Instagram : choisir1candidat.fr/videos/) : une ligne par vidéo publiée, qui mène à sa fiche
  (page statique `fiches/…`) ou à un guide. Liste `VIDEOS` dans pages_seo.py (n°, date de publication, accroche, fiche) : **ajouter chaque nouvelle
  vidéo** puis relancer le programme. les vidéos à venir sont en `hidden` dès la fabrication, `videos/videos.js` (écrit à la main) montre celles dont la date est arrivée et met la plus récente en haut. Page en noindex, hors sitemap.

## Plus de page d'accueil (16/12/2026, demande de l'utilisateur : promo en double et trop de liens)
- L'adresse du site (`#/` ou sans `#`) ouvre directement « Aujourd'hui » (route() : nav = name || 'today'). viewHome supprimée ; le tampon, le Père Noël et la carte du livre animée ne s'affichent plus (fonctions startHero, runSanta… restées dans app.js mais inutilisées).
- index.html : seul le bloc `<!-- home-seo -->` (liens lisibles par Google, écrit par pages_seo.py) reste dans #view avant le chargement des scripts ; « Aujourd'hui » le remplace.
- Menu : « ⚖️ Comparateur » retiré du menu de gauche le 16/12/2026 (demande de l'utilisateur ; reste accessible par l'onglet de Candidats et programmes et par Voter en 2027). Ajout de « 🗓️ Voter en 2027 » (`#/voter`, viewVoter : guides pratiques en cartes). Onglet « ⚖️ Comparateur (gratuit) » dans Candidats et programmes.


## Comparateur face à face (16/12/2026)
- Plus dans le menu de gauche : c'est le 3e onglet de « Candidats et programmes » (route `#/candidates/comparateur/<a>/<b>/<thème>`), sans cadenas.
- Un seul module commun, `duel.js` (`window.Duel.mount`), utilisé par l'appli (`viewCandidates` dans app.js) et par la page lue par Google `comparateur/` (fabriquée par `build_comparateur`, branchée par `comparateur/comparateur.js`). Le design est dans styles.css, section « Comparateur face à face » (classes `dl-*`).
- Candidat 1 = bleu du site, candidat 2 = vert-bleu : jamais une couleur de parti. Familles dans l'ordre des données (de la gauche à la droite).
- Pas de `onerror` ni de script dans le HTML (politique de sécurité) : la photo manquante est gérée dans duel.js.
- Changer duel.js : monter `?v=` dans index.html et `CSS_V` dans pages_seo.py, puis refabriquer les pages.

## Guides « Voter en 2027 » lisibles en quelques secondes (16/12/2026)
- Les 6 guides et la page Sondages utilisent des briques visuelles fabriquées par `outils/pages_seo.py` : `gd_kf` (« L'essentiel en 10 secondes », chiffres clés), `gd_tl` (frise de dates, `hl` = date limite, `top` = jour de vote), `gd_path` (étapes reliées), `gd_flow_tours` (schéma des deux tours), `gd_band` (les 18 ans), `gd_opts`, `gd_checks`, `gd_action` (lien officiel mis en avant). Style : styles.css, section « Guides Voter en 2027 » (classes `gd-*`).
- Sources : `gsrc` les replie derrière une ligne qui garde le nom des sites ; FAQ (`faq_block`) en accordéon. Barres des sondages : une seule couleur, jamais celle d'un parti ; largeur par classes `gd-w5…gd-w100` (pas de style dans le HTML).
- Chaque chiffre mis en avant doit venir du texte sourcé de la page (pas de fait nouveau dans les schémas).

## Agenda de campagne (16/12/2026)
- Rubrique `#/agenda` (viewAgenda, en-tête corail Bernard ; plus dans le menu de gauche depuis le 19/12/2026 : carte « Agenda de campagne » dans Voter en 2027, à la place de « La liste des candidats » ; le menu surligne Voter en 2027) : prochains débats télévisés, prochains meetings, débats déjà diffusés. Styles `ag-*` (fin de styles.css).
- Données : `update.json › agenda` = `{ checkedAt, note, meetings: [{ date AAAA-MM-JJ, time HH:MM?, name, with?, kind, city, place?, src, url, pub? | seen? }], debates: [{ date, time?, title, names[], channel ('' = pas encore annoncée), status?, src, url, pub }] }`.
  Les événements passés disparaissent seuls (meetings) ou passent dans « Débats déjà diffusés ».
- **Tâche quotidienne** : ajouter les meetings et débats annoncés, seulement avec une source lue (site de campagne du candidat ou média) ; ne jamais écrire un agrégateur (votons-2027.fr, polradar…) comme source, s'en servir comme piste. Mettre à jour `checkedAt`. Ne garder que les meetings du candidat lui-même (pas les réunions de ses soutiens).
