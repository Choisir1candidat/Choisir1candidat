# Choisir 1 candidat (choisir1candidat.fr) : notes techniques

Répondre en **français**, simplement : l'utilisateur est débutant. Être économe (peu de captures, pas de recherches inutiles).
Ce dépôt est **public** : n'y écrire aucune information personnelle, fiscale ou commerciale. Les notes complètes (historique,
stratégie, décisions, idées en attente) sont dans le dépôt **privé** `choisir1candidat/choisir1candidat-notes` : l'ajouter à la
session (outil add_repo) et lire son CLAUDE.md avant tout travail important.

## Le site
- Site statique (HTML/CSS/JS sans framework), **GitHub Pages** depuis `main`, domaine `choisir1candidat.fr` (fichier `CNAME`).
- Fichiers : `index.html` (menu, scripts, CSP), `boot.js` (lu en premier), `app.js` (toutes les vues, routage `#/…`), `styles.css`
  (couches successives : les règles les plus récentes sont en fin de fichier), `data.js` (fiches + candidats : ligne `window.CURRICULUM`),
  `audio.js` (textes oraux des fiches), `glossary.js` (mots ajoutés, citations, schémas), `personnalites.js`, `diagrams.js`,
  `details.js`, `sources.js`, `update.json` (mise à jour quotidienne), `img/`, `lib/supabase.js`, `supabase/` (SQL + fonctions serveur).
- Pages SEO statiques : `fiches/*.html` (titre + résumé seulement, sauf la fiche libre m1-02), `candidats/`, `soutenir.html`,
  `mentions-legales.html`, `confidentialite.html`, `plan-du-site.html`, `sitemap.xml`.
- **Après chaque modif CSS/JS : changer le `?v=` du fichier dans `index.html`** (anti-cache).
- CSP : scripts uniquement depuis le site ; images seulement `self`, `data:` et `upload.wikimedia.org`.

## Méthode de travail
- Vérifier la syntaxe avant chaque mise en ligne : `node -e "new Function(require('fs').readFileSync('app.js','utf8'))"`.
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
- **Accueil** `#/` : plein écran, tampon « Présidentielle 2027 » animé (startHero, sons Web Audio après un clic), décor SVG
  (`img/elysee.svg` = `img/elysee-accueil.svg` hors `<style>`), du 1er déc. au 6 janv. Père Noël (runSanta) et carte du livre qui se retourne.
- **Aujourd'hui** `#/today` : 🚀 Mon parcours (bandeau : Commencer / Continuer / « Fiche en cours » si une séance S.runs ou une fiche
  S.reading est entamée / « Fiche suivante » en avance), 📈 Ma progression (jauge à 5 paliers régulièrement espacés, PALIERS /
  parcoursGauge, bulle au survol ; 8 tuiles parcoursStats qui remplissent le cadre), 📊 Chiffres clés (liens officiels ; intentions de vote
  = POLL, remplacé par update.json › poll (tâche hebdomadaire du lundi : dernier sondage Ifop ou Ipsos) ou poll.json (réserve), le plus récent selon checkedAt), bandeau livre, fil des 20 dernières actualités (update.json › news, aucun sondage).
- **Mes fiches** `#/program` : fiches par thème ; « Continuer mon parcours » → `#/parcours` (goParcours : reprend la bonne séance).
- **Séances** `#/session/<date>` : étapes Rappel · Leçon · Vocabulaire · Quizz · Réflexion · Terminé, état sauvegardé dans S.runs.
  **Rappel du jour** (recallPick) : seulement des fiches déjà validées, jamais les questions des quizz (vocabulaire termItems et
  points clés pointItems), erreurs à revoir d'abord, puis la dernière fiche lue, puis au hasard, sans répétition (S.recallSeen),
  triées dans l'ordre du programme. Bilan hebdomadaire `#/weekly/<date>`.
- **Candidats et programmes** `#/candidates` (familles en colonnes, positions sourcées `#/position/<cand>/<thème>`).
- **Institutions** `#/institutions` : schéma « Qui fait quoi en France ? » (verrouillé sans premium).
- **Glossaire** `#/glossaire` : mots des fiches + ajouts de glossary.js (bloc « AJOUTS SOURCÉS », champ source non affiché, sources
  citées une fois dans l'en-tête), personnalités (personnalites.js, photos Wikimedia avec auteur et licence), schémas
  (glossary.js › diagrams), images de certains mots (img/credit). `nolink` : mots trop courants exclus des liens automatiques.
  Catégories : GL_CATS (Candidats et Méthode retirées, GL_MOVE). Verrouillées sans premium : Institutions et Économie.
- **Questionnaires** `#/quiz` : De quel candidat suis-je proche ? (verrouillé sans premium) · Révision (répétition espacée, ne jamais
  écrire « Anki ») · Défi chrono. Clavier A/Z/E et Espace.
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
- `supabase/premium.sql` exécuté et fonctions `content` et `redeem-code` déployées le 03/12/2026 (secrets IP_SALT et SITE_URL en place).

## Mise à jour quotidienne
Une tâche planifiée Claude modifie seulement `update.json` chaque matin (candidats, positions sourcées, actualités, `quizAdds` /
`quizFixes` sans jamais remplacer la liste `quizzes`). Aucun sondage dans les actualités ; garder les 20 dernières.

## Style
Skill `apple-design` ; typographie unifiée (variables --fs-* en fin de styles.css) ; encarts bleutés (--card, --card-line) ;
sélection = bordure bleue + fond bleuté ; écrire « quizz » ; pleine largeur, rien qui déborde ; pas de ludification (sauf la jauge à
paliers, demandée) ; pastille du compte : contour vert connecté, rouge déconnecté.
