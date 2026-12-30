/* Choisir 1 candidat — interface (JavaScript sans dépendance). Données : window.CURRICULUM, window.CANDIDATES (data.js). */
'use strict';
// iPhone/iPad : active l'effet « appui » (:active) dès que le doigt touche l'écran.
document.addEventListener('touchstart', function () {}, { passive: true });

const C = window.CURRICULUM;
const K = window.CANDIDATES;
const $view = document.getElementById('view');
// Liens lisibles par Google (écrits dans index.html par outils/pages_seo.py) : affichés avant le chargement des scripts, puis remplacés par « Aujourd’hui ».
const DAY = 86400000;

/* ---------- Utilitaires ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const daysBetween = (a, b) => Math.round((b - a) / DAY);
const fmtLong = (d) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const lessonById = Object.fromEntries(C.lessons.map((l) => [l.id, l]));
const moduleById = Object.fromEntries(C.modules.map((m) => [m.id, m]));
const weekByNum = Object.fromEntries(C.weeks.map((w) => [w.number, w]));
const FIRST_ROUND = parseKey(C.firstRound);

/* ---------- État : progression (onglet + compte) et réglages (appareil) ---------- */
const STORE = 'civis-state-v2';
const S_DEFAULTS = () => ({
  startDate: keyOf(today()), completed: [], sessions: [], memory: {}, answers: {}, journal: {},
  weights: {}, scores: {}, notes: {}, notifEnabled: true, notifTime: '08:00',
  listened: [], bestChrono: 0, matchAnswers: {}, sideWidth: 230, audioRate: 0.95, voiceName: '', theme: 'light',
});
// Réglages de l'appareil, gardés à la déconnexion (tout le reste est la progression liée au compte).
const S_PREFS = ['sideWidth', 'audioRate', 'voiceName', 'theme', 'notifEnabled', 'notifTime', 'premiumTheme', 'premiumThemeAt'];
// Progression : gardée seulement le temps de l'onglet (sessionStorage), effacée quand on ferme le site ;
// avec un compte connecté, elle est enregistrée dans le compte (Supabase) et revient à la connexion.
// Réglages d'affichage (S_PREFS) : gardés sur l'appareil (localStorage, clé c1c-prefs).
const PREFS_KEY = 'c1c-prefs';
const readJSON = (st, k) => { try { return JSON.parse(st.getItem(k) || 'null'); } catch (_) { return null; } };
const S = Object.assign(S_DEFAULTS(), readJSON(localStorage, PREFS_KEY) || {}, readJSON(sessionStorage, STORE) || {});
const persist = () => {
  try { sessionStorage.setItem(STORE, JSON.stringify(S)); } catch (_) {}
  const p = {}; S_PREFS.forEach((k) => { if (k in S) p[k] = S[k]; });
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch (_) {}
};
// Ancienne version : la progression était gardée dans le navigateur (localStorage). On récupère les réglages,
// et la progression est mise de côté (civis-state-untagged) pour être fusionnée dans le compte à la prochaine connexion.
(() => {
  const old = readJSON(localStorage, STORE); if (!old) return;
  S_PREFS.forEach((k) => { if (k in old && !readJSON(localStorage, PREFS_KEY)) S[k] = old[k]; });
  const has = (old.completed || []).length || (old.sessions || []).length || Object.keys(old.memory || {}).length || old.started;
  try { if (has && !localStorage.getItem('civis-state-untagged')) localStorage.setItem('civis-state-untagged', JSON.stringify(old)); localStorage.removeItem(STORE); } catch (_) {}
})();
// Progression d'un compte dans l'onglet alors qu'aucune session n'est enregistrée : on ne l'affiche pas.
(() => {
  const auth = readJSON(localStorage, 'c1c-auth');
  if (auth && auth.refresh_token) return;
  if (!S.owner) return;
  const keep = {}; S_PREFS.forEach((k) => { if (k in S) keep[k] = S[k]; });
  Object.keys(S).forEach((k) => delete S[k]); Object.assign(S, S_DEFAULTS(), keep);
})();
persist();
const save = () => { persist(); scheduleNotifications(); renderSide(); if (window.queueSync) window.queueSync(); };
const IMG = window.IMAGE_CREDITS || { candidates: {}, lessons: {} };
// Adresse du fichier de mise à jour publié chaque jour (modifiable dans Réglages).
const DEFAULT_UPDATE_URL = window.UPDATE_URL || '';
// Page de dons Tipeee : le bouton « Soutenir le site » reste caché tant que l'adresse est vide.
const SUPPORT_URL = 'https://fr.tipeee.com/choisir1candidat-fr';
/** Grand encart visuel : le livre PDF + soutien sur Tipeee. */
/* ---------- Offres (03/12/2026) : accès premium 7 € (mis en avant), livre PDF seul 5 € ; offre spéciale Noël : accès premium + livre pour 5 €,
   jusqu'au 31 décembre 2026 minuit (Paris). Le Récapitulatif hebdomadaire a été retiré. ----------
   Tous les encarts passent en version Noël pendant l'offre, puis reviennent seuls à la version normale. */
const XMAS_END = new Date('2027-01-01T00:00:00+01:00');
const xmasOn = () => Date.now() < XMAS_END.getTime();
const xmasLeft = () => { const d = Math.ceil((XMAS_END - Date.now()) / 86400000); return d <= 1 ? 'dernier jour !' : `plus que ${d} jours`; };
const xmasPrice = '<span class="xm-price"><b>5 €</b></span>';
const PRICE_PREMIUM = '7 €', PRICE_BOOK = '5 €';
/** Prix de l'accès premium à afficher (offre de Noël comprise). */
const premiumPriceTxt = () => xmasOn() ? '5 € avec le livre (offre de Noël)' : PRICE_PREMIUM;
const xmasDeco = `<span class="xm-deco" aria-hidden="true"><svg viewBox="0 0 80 96" width="80" height="96">
  <path d="M40 4 l3.2 6.6 7.2 1 -5.2 5 1.3 7.2 -6.5-3.4 -6.5 3.4 1.3-7.2 -5.2-5 7.2-1z" fill="#f6d77a"/>
  <path d="M40 20 L58 46 H49 L66 68 H55 L72 86 H8 L25 68 H14 L31 46 H22 Z" fill="#2f7d4f"/>
  <path d="M40 20 L58 46 H49 L66 68 H55 L72 86 H40 Z" fill="#256b42"/>
  <path d="M27 44 Q40 52 53 42 M20 66 Q40 76 60 64" stroke="#f6d77a" stroke-width="1.6" fill="none" opacity=".85"/>
  <rect x="35" y="86" width="10" height="8" rx="1.5" fill="#7a4a2a"/>
  <circle cx="33" cy="38" r="3" fill="#e2483d"/><circle cx="48" cy="56" r="3.2" fill="#f6d77a"/><circle cx="30" cy="60" r="3" fill="#ffffff"/>
  <circle cx="52" cy="76" r="3.4" fill="#e2483d"/><circle cx="24" cy="80" r="3" fill="#f6d77a"/><circle cx="41" cy="70" r="2.6" fill="#ffffff"/>
</svg></span>`;
function xmasCard(compact) {
  const wide = compact === 'wide';
  return `<a class="promo promo-link xmas${wide ? ' wide' : ''}${compact && !wide ? ' compact' : ''}" href="soutenir.html">
    <span class="xm-visual" aria-hidden="true"><span class="xm-fiche"><i></i>⭐<br>Premium</span><img src="img/livre.png?v=2" alt="" class="promo-book"></span>
    <div class="promo-text"><span class="promo-badge xm-badge">🎄 OFFRE SPÉCIALE NOËL</span>
      <h2>Tout le site en illimité + le livre officiel</h2>
      <p>L'accès premium à vie et le livre PDF réunis, à s'offrir ou à offrir. <strong>Jusqu'au 31 décembre à minuit</strong> · ${xmasLeft()}</p>
      ${wide ? '' : `<span class="xm-buy">${xmasDeco}${xmasPrice}<span class="promo-cta">J'en profite <i aria-hidden="true">→</i></span></span>`}</div>
    ${wide ? `${xmasDeco}<span class="xm-buy">${xmasPrice}<span class="promo-cta">J'en profite <i aria-hidden="true">→</i></span></span>` : ''}</a>`;
}
function promoCard(compact) {
  if (!SUPPORT_URL || premLook()) return ''; // Comptes premium : plus d’offre à leur proposer.
  if (xmasOn()) return xmasCard(compact);
  // Tout le bandeau est un seul lien vers la page du livre ; « Je veux le livre » reste en mention, sans bouton.
  const cta = `<span class="promo-cta">Débloquer tout le site · ${PRICE_PREMIUM} <i aria-hidden="true">→</i></span>`;
  if (compact === 'wide') return `<a class="promo wide promo-link" href="soutenir.html"><span class="promo-book promo-star" aria-hidden="true">⭐</span>
    <div class="promo-text"><span class="promo-badge">⭐ ACCÈS PREMIUM · ${PRICE_PREMIUM}</span><h2>Débloque tout le site, sans limite</h2>
      <p>Toutes les fiches tout de suite, les institutions, le glossaire complet et le questionnaire candidat. Le livre PDF seul : ${PRICE_BOOK}.</p></div>
    ${cta}</a>`;
  return `<a class="promo promo-link${compact ? ' compact' : ''}" href="soutenir.html"><span class="promo-book promo-star" aria-hidden="true">⭐</span>
    <div class="promo-text"><span class="promo-badge">⭐ ACCÈS PREMIUM · ${PRICE_PREMIUM}</span>
      <h2>Débloque tout le site, sans limite</h2>
      <p>Toutes les fiches tout de suite, les institutions, le glossaire complet et le questionnaire candidat. Le livre PDF seul : ${PRICE_BOOK}.</p>
      ${cta}
      <p class="promo-note">Ton soutien sur Tipeee finance le temps passé à écrire, vérifier et mettre à jour les fiches chaque jour.</p></div></a>`;
}
const supportBtn = (cls = '') => SUPPORT_URL ? `<a class="btn support ${cls}" href="soutenir.html">❤️ Soutenir le site</a>` : '';

const isDone = (l) => S.completed.includes(l.id);
/* ---------- Accès premium (soutien Tipeee de 5 € + code d'activation) ----------
   PREMIUM vient du compte (table premium_accounts, lisible seulement par son propriétaire). Les contenus réservés sont
   visibles mais verrouillés ; le vrai verrou (contenu servi par le serveur) arrive avec l'étape Supabase. */
let PREMIUM = false;
// Apparence seulement (bandeaux, couleurs) : tant que le statut n’est pas revérifié, on garde celle du dernier passage. Les contenus réservés, eux, dépendent de PREMIUM.
let premChecked = false;
const premLook = () => PREMIUM || (!premChecked && document.documentElement.classList.contains('is-premium'));
const GL_LOCKED = new Set(['Institutions', 'Économie']);
const glLocked = (g) => !PREMIUM && GL_LOCKED.has(g.disc);
// Verrou unique du site (2e bouton : « Se connecter » si déconnecté, « J’ai un code » si connecté sans premium) : grand (page entière) ou compact (une ligne dans un cadre). Même icône, même texte, mêmes liens partout.
const LOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.6" fill="currentColor"/><path d="M8 10.5V7.6a4 4 0 0 1 8 0v2.9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="15.2" r="1.5" fill="#fff"/></svg>';
// Même carte centrée partout (04/12/2026) : icône cadenas, titre, ligne grise, deux boutons. « small » = version compacte (dans un cadre).
// Verrou : le visage du personnage de la page où l’on est (celui de son en-tête), sur la couleur de la rubrique.
const HERO_BG = { corail: '#ff6b4a', jaune: '#ffd23f', menthe: '#3ecf9a', violet: '#6c5ce7', bleu: '#2f6fd6', nuit: '#1d1b2e' };
function lockPerso() {
  const name = (location.hash || '').split('/')[1] || 'today';
  const alias = { match: 'quiz', chrono: 'quiz', candidate: 'candidates', position: 'candidates', session: 'program', weekly: 'program', today: 'program' };
  let cfg; try { cfg = HERO[name] || HERO[alias[name]]; } catch (_) {}
  return cfg ? [cfg[1], HERO_BG[cfg[0]]] : ['jeanne', '#3ecf9a'];
}
const premiumLock = (what, small) => `<div class="prem-lock${small ? ' small' : ''}">${!small && window.PERSO ? `<span class="pl-ic pl-pz" style="background:${lockPerso()[1]}">${PERSO.tete(lockPerso()[0])}<span class="pl-badge">${LOCK_SVG}</span></span>` : `<span class="pl-ic">${LOCK_SVG}</span>`}
  <span class="pl-txt"><strong>${what}</strong><span>${small ? 'Réservé aux membres premium' : 'Réservé aux membres premium : l’accès premium débloque tout le site, à vie.'}</span></span>
  <span class="pl-btns"><a class="btn" href="soutenir.html">Devenir premium</a><a class="btn secondary" href="#/account">${user ? 'J’ai un code' : 'Se connecter'}</a></span></div>`;
// Fiche en accès libre pour tous (sans compte ni parcours) : la première du programme (02/12/2026).
const FREE_LESSONS = new Set([(C.lessons[0] || {}).id]);
/** Fiche suivante du programme (la première non validée) : elle se débloque d'elle-même dès que la précédente est validée,
    dans la limite de 5 fiches par semaine sans premium. Premium : aucune fiche verrouillée. */
const nextLesson = () => C.lessons.find((l) => !isDone(l) && !FREE_LESSONS.has(l.id));
// La fiche suivante ne s'ouvre qu'une fois la précédente du programme validée (au départ : seule la fiche libre est ouverte).
const prevDone = (l) => { const i = C.lessons.indexOf(l); return i > 0 && isDone(C.lessons[i - 1]); };
const canRead = (l) => PREMIUM || isDone(l) || FREE_LESSONS.has(l.id) || (l === nextLesson() && prevDone(l) && !quotaReached());
const markDone = (ls) => { ls.forEach((l) => { if (S.reading === l.id) delete S.reading; if (!S.completed.includes(l.id)) { S.completed.push(l.id); (S.doneAt = S.doneAt || {})[l.id] = keyOf(today()); } }); save(); };
/** Sans premium : 5 fiches nouvelles au plus par semaine (du lundi au dimanche), la fiche en accès libre non comptée. */
const FREE_PER_WEEK = 5;
const weekStartKey = () => { const d = today(); const w = (d.getDay() + 6) % 7; return keyOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - w)); };
const doneThisWeek = () => { const k = weekStartKey(); return Object.entries(S.doneAt || {}).filter(([id, d]) => d >= k && !FREE_LESSONS.has(id)).length; };
const quotaReached = () => !PREMIUM && doneThisWeek() >= FREE_PER_WEEK;
const sessionDone = (day) => S.sessions.includes(day.key);
function completeSession(day) {
  if (!S.sessions.includes(day.key)) S.sessions.push(day.key);
  recapIdsOf(day).forEach((x) => { if (!S.listened.includes(x)) S.listened.push(x); });
  if (day.kind === 'session') markDone(day.lessons); else save();
}

function toast(msg, big) {
  const t = document.createElement('div'); t.className = 'toast' + (big ? ' big' : ''); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, big ? 3200 : 1800);
}
function streak() {
  let d = today(); if (!S.sessions.includes(keyOf(d))) d = addDays(d, -1);
  let n = 0; while (S.sessions.includes(keyOf(d))) { n++; d = addDays(d, -1); } return n;
}

/* Répétition espacée (boîtes de Leitner) */
// Méthode Anki simplifiée : une erreur revient le lendemain ; chaque bonne réponse espace davantage la question.
const INTERVALS = { 1: 1, 2: 3, 3: 7, 4: 16, 5: 35, 6: 80 };
const qid = (l, i) => `${l.id}#${i}`;
function record(item, ok) {
  const old = S.memory[item.id]?.box || 0;
  const box = ok ? Math.min(old + 1, 6) : 1;
  S.memory[item.id] = { box, due: keyOf(addDays(today(), INTERVALS[box])) };
  S.answers[item.id] = ok;
  save();
}
const itemsOf = (l) => l.quizzes.map((q, i) => ({ id: qid(l, i), lesson: l, quiz: q }));
/* Questions de vocabulaire tirées des définitions des fiches : « Que désigne … ? », la bonne définition et deux définitions
   d'autres termes (du même module si possible). Choix fixes (graine stable) pour que la progression reste cohérente. */
let TERMS_ALL = null;
const seedOf = (str) => str.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
function termItems(l) {
  if (!TERMS_ALL) TERMS_ALL = C.lessons.flatMap((x) => (x.terms || []).map((t) => ({ l: x, t })));
  return (l.terms || []).map((t, k) => {
    const others = TERMS_ALL.filter((o) => o.t.definition !== t.definition && o.t.term !== t.term);
    const same = others.filter((o) => o.l.module === l.module), src = same.length >= 4 ? same : others;
    let sd = seedOf(l.id + '#' + k); const pick = [];
    while (pick.length < 2 && src.length > pick.length) { sd = (sd * 1103515245 + 12345) >>> 0; const o = src[sd % src.length]; if (!pick.includes(o)) pick.push(o); }
    return { id: `${l.id}#t${k}`, lesson: l, kind: 'term',
      quiz: { question: `Que désigne « ${t.term} » ?`, choices: [t.definition].concat(pick.map((o) => o.t.definition)), answer: 0, explanation: `**${t.term}** : ${t.definition}` } };
  });
}
/* Plus de questions « points clés » (19/12/2026) : « Laquelle de ces idées correspond à la fiche … ? » portait sur la fiche et non sur le sujet. */
const allItemsOf = (l) => itemsOf(l).concat(termItems(l));
/* Rappel du jour : seulement des fiches DÉJÀ LUES (avant la séance), jamais les questions des quizz déjà faits
   (questions de vocabulaire à la place), tirées au hasard en privilégiant : erreurs passées à revoir, fiche lue la veille,
   puis les plus anciennes ; jamais deux fois la même tant qu'il en reste de nouvelles ; présentées dans l'ordre du parcours. */
function recallPick(lessons, n) {
  if (!lessons.length) return [];
  const order = new Map(C.lessons.map((l, i) => [l.id, i]));
  const ls = [...lessons].sort((a, b) => order.get(a.id) - order.get(b.id));
  const pool = ls.flatMap((l) => termItems(l));
  const seen = new Set(S.recallSeen || []), t = keyOf(today()), m = (it) => S.memory[it.id];
  const pick = [], add = (it) => { if (it && pick.length < n && !pick.includes(it)) pick.push(it); };
  shuffle(pool.filter((it) => m(it) && m(it).due <= t && m(it).box <= 1)).slice(0, Math.ceil(n / 2)).forEach(add); // erreurs à revoir
  const fresh = pool.filter((it) => !seen.has(it.id) && !m(it));
  add(shuffle(fresh.filter((it) => it.lesson === ls[ls.length - 1]))[0]);              // la dernière fiche lue
  shuffle(fresh).forEach(add);                                                          // puis au hasard parmi tout ce qui a été lu
  shuffle(pool.filter((it) => !seen.has(it.id))).forEach(add);
  shuffle(pool).forEach(add);                                                           // tout a déjà été vu : on recommence
  S.recallSeen = [...new Set((S.recallSeen || []).concat(pick.map((it) => it.id)))];
  const pos = (it) => order.get(it.lesson.id);
  return pick.sort((a, b) => pos(a) - pos(b));
}
let ITEM_INDEX = null;
const itemById = (id) => { if (!ITEM_INDEX) ITEM_INDEX = new Map(C.lessons.flatMap(allItemsOf).map((it) => [it.id, it])); return ITEM_INDEX.get(id); };
/* Séances en cours (S.runs[clé]) : étapes figées, étape courante et état de chaque quizz, pour reprendre exactement au même endroit. */
const runOf = (key) => { S.runs = S.runs || {}; return S.runs[key]; };
const endRun = (key) => { if (S.runs && S.runs[key]) { delete S.runs[key]; save(); } };
/* Pastilles de catégorie sur chaque carte de question */
const DISC_COLORS = { 'Idées politiques': '#7b3fbf', Institutions: '#0055a4', 'Méthode': '#5f6b7a', Histoire: '#a0522d', Droit: '#2f4f7f', 'Économie': '#1e8e3e',
  'Société': '#d9730d', 'Écologie': '#2a9d8f', International: '#c2185b', Candidats: '#8a6d00' };
const catPills = (it) => `<span class="qpills"><span class="qpill" style="--pc:${DISC_COLORS[it.lesson.discipline] || '#5f6b7a'}">${esc(it.lesson.discipline)}</span>`
  + `${it.kind === 'term' ? '<span class="qpill" style="--pc:#6d4c41">Vocabulaire</span>' : ''}</span>`;
function dueItems(lessons, limit = 3) {
  const t = keyOf(today());
  return lessons.flatMap(itemsOf).filter((it) => S.memory[it.id] && S.memory[it.id].due <= t)
    .sort((a, b) => S.memory[a.id].due.localeCompare(S.memory[b.id].due)).slice(0, limit);
}
/** Ordre « Anki » : d'abord les questions à revoir (erreurs, échéance passée), puis les nouvelles, enfin les mieux sues en dernier. */
function ankiOrder(pool) {
  const t = keyOf(today()), m = (it) => S.memory[it.id];
  const due = shuffle(pool.filter((it) => m(it) && m(it).due <= t)).sort((a, b) => m(a).box - m(b).box);
  const seen = new Set(unlocked().map((l) => l.id));
  const fresh = shuffle(pool.filter((it) => !m(it) && seen.has(it.lesson.id))).concat(shuffle(pool.filter((it) => !m(it) && !seen.has(it.lesson.id))));
  const later = pool.filter((it) => m(it) && m(it).due > t).sort((a, b) => m(a).due.localeCompare(m(b).due) || m(a).box - m(b).box);
  return due.concat(fresh, later);
}
/** Sélection de n questions selon Anki, présentées dans un ordre aléatoire. */
const pickItems = (pool, n) => shuffle(ankiOrder(pool).slice(0, n));
const doneCount = () => { const ids = new Set(C.lessons.map((l) => l.id)); return S.completed.filter((id) => ids.has(id)).length; };
/* Le parcours est « commencé » quand on a cliqué sur Démarrer, ou fait au moins une fiche ou une séance. */
const started = () => !!(S.started || S.completed.length || S.sessions.length);
const mastered = () => Object.values(S.memory).filter((m) => m.box >= 3).length;
const successRate = () => { const v = Object.values(S.answers); return v.length ? Math.round(100 * v.filter(Boolean).length / v.length) : null; };

/* ---------- Planning : semaines de 7 jours depuis le début, 6 séances puis 1 bilan ---------- */
let PLAN = [];
function buildPlan() {
  const start = parseKey(S.startDate);
  const end = addDays(FIRST_ROUND, -1);
  const n = Math.max(1, daysBetween(start, end) + 1);
  // Semaines régulières de 7 jours à partir du jour de début : 6 séances (une fiche par jour), puis le bilan le 7e jour.
  // Si on commence tard et qu'il n'y a pas assez de semaines, on regroupe des semaines du programme (le bilan reste en fin de semaine).
  // Les jours restants avant le vote sont des séances de révision.
  PLAN = Array.from({ length: n }, (_, i) => { const date = addDays(start, i); return { date, key: keyOf(date), kind: 'session', lessons: [], week: null }; });
  const weeks = [...new Set(C.lessons.map((l) => l.week))].sort((a, b) => a - b);
  const spread = (ls, from, len) => ls.forEach((l, i) => PLAN[from + Math.floor(i * len / ls.length)].lessons.push(l));
  const K = Math.min(weeks.length, Math.floor(n / 7));
  if (!K) { spread(C.lessons, 0, n); PLAN.forEach((d) => { d.week = d.lessons.length ? d.lessons[d.lessons.length - 1].week : null; }); return; }
  for (let b = 0; b < K; b++) {
    const ws = weeks.slice(Math.floor(b * weeks.length / K), Math.floor((b + 1) * weeks.length / K)), wk = ws[ws.length - 1];
    const ls = C.lessons.filter((l) => ws.includes(l.week));
    spread(ls, b * 7, 6);
    for (let i = 0; i < 6; i++) PLAN[b * 7 + i].week = wk;
    Object.assign(PLAN[b * 7 + 6], { kind: 'weekly', lessons: ls, week: wk });
  }
}
buildPlan();
persist();
const planDay = (k) => PLAN.find((d) => d.key === k);
const unlocked = () => { const t = today(); return PLAN.filter((d) => d.date <= t && d.kind === 'session').flatMap((d) => d.lessons); };
const missed = () => { const t = today(); return PLAN.filter((d) => d.date < t && d.lessons.length && !sessionDone(d)); };
const daysLeft = () => daysBetween(today(), FIRST_ROUND);
const dayTitle = (d) => d.kind === 'weekly' ? `Bilan de la semaine${d.week ? ' ' + d.week : ''}` : (d.lessons.map((l) => l.title).join(' + ') || 'Séance de révision');
// Durée annoncée du parcours (04/12/2026) : 5 minutes par fiche et par séance, partout sur le site.
const FICHE_MIN = 5;
const dayMinutes = (d) => d.kind === 'weekly' ? FICHE_MIN : Math.max(FICHE_MIN, d.lessons.length * FICHE_MIN);

/* ---------- Notifications (déléguées au processus principal) ---------- */
function scheduleNotifications() {}

/* ---------- Récaps audio ---------- */
/** Séances à faire jusqu'à aujourd'hui inclus (les plus anciennes d'abord) : on les enchaîne jusqu'à être à jour. */
const pendingDays = () => { const t = today(); return PLAN.filter((d) => d.date <= t && d.lessons.length && !sessionDone(d)); };
/** Écouter tous les audios d'une journée valide aussi sa séance (et inversement, voir completeSession). */
function markListened(x) {
  if (!x || S.listened.includes(x)) return;
  S.listened.push(x);
  const t = today();
  PLAN.filter((d) => d.date <= t && d.lessons.length && !sessionDone(d) && recapIdsOf(d).length && recapIdsOf(d).every((y) => S.listened.includes(y))).forEach(completeSession);
  save();
}
const recapIdsOf = (d) => (d.kind === 'weekly' ? (d.week ? ['week-' + d.week] : []) : d.lessons.map((l) => l.id));
const lessonNum = Object.fromEntries(C.lessons.map((l, i) => [l.id, i + 1]));
const recapTitle = (id) => id.startsWith('week-') ? `Bilan de la semaine ${id.slice(5)} · ${weekByNum[id.slice(5)]?.title || ''}` : `Fiche n° ${lessonNum[id]} · ${lessonById[id]?.title || id}`;
/** Récaps des jours passés et d'aujourd'hui pas encore écoutés, dans l'ordre. */
function recapQueue() {
  const t = today();
  return PLAN.filter((d) => d.date <= t).flatMap(recapIdsOf).filter((id) => !S.listened.includes(id));
}
const fmtDur = (s) => { const m = Math.round(s / 60); return m < 1 ? '1 min' : `${m} min`; };

/* ---------- Composants ---------- */
function box(title, icon, inner) { return `<div class="card"><div class="box-title">${icon} ${esc(title)}</div>${inner}</div>`; }
function credit(im) {
  const author = im.author.length > 70 ? im.author.slice(0, 67) + '…' : im.author;
  return `Photo : ${esc(author)} · ${esc(im.license)} · <a href="${esc(im.source)}" target="_blank">Wikimedia Commons</a>`;
}
function avatar(c, size = 44) {
  const im = IMG.candidates[c.id];
  const ini = c.name.split(' ').map((w) => w[0]).filter((x) => x && x === x.toUpperCase()).slice(0, 2).join('');
  const ph = `<span class="avatar ph" style="width:${size}px;height:${size}px;font-size:${size / 2.6}px">${esc(ini)}</span>`;
  if (!im) return ph;
  return `<span class="avatar-wrap" style="width:${size}px;height:${size}px">${ph}<img class="avatar" style="width:${size}px;height:${size}px" src="${esc(im.file)}" alt="${esc(c.name)}" loading="lazy" data-fallback="remove"></span>`;
}
/** Tampon vert « Validée », même style que celui de la bannière, à droite du contenu. */
const validStamp = (what) => `<span class="valid-stamp" role="img" aria-label="${what} validée"><span class="vs-in"><span class="vs-top">★ ${what} ★</span><span class="vs-main">✓ Validée</span></span></span>`;
function lessonContent(l, withTerms = true) {
  const im = IMG.lessons[l.id];
  let h = im ? `<figure class="hero${im.small ? ' small' : ''}"><img src="${esc(im.file)}" alt="" loading="lazy" data-fallback="parent"><figcaption>${credit(im)}</figcaption></figure>` : '';
  h += `<div class="row wrap"><span class="tag">${esc(l.discipline)}</span><span class="muted small">Semaine ${l.week} · ${esc(moduleById[l.module].title)} · ~${FICHE_MIN} min</span></div>
    ${l.updatedAt ? `<div class="tag" style="background:rgba(30,142,62,.12);color:var(--green)">🆕 Mis à jour le ${esc(new Date(l.updatedAt).toLocaleDateString('fr-FR'))}</div>` : ''}${isDone(l) ? validStamp('Fiche') : ''}<h1>${esc(l.title)}</h1><p class="lead">${esc(l.teaser)}</p>${window.speechSynthesis ? wavePlayer(l.id) : ''}`;
  h += l.body.map((p) => `<p>${md(p)}</p>`).join('');
  if (window.DIAGRAMS) h += window.DIAGRAMS.forLesson(l.id);
  h += box('À retenir', '📌', `<ul>${l.keyPoints.map((k) => `<li>${md(k)}</li>`).join('')}</ul>`);
  if (l.debate) h += box('Le débat', '💬', `<p>${md(l.debate)}</p>`);
  if (withTerms && l.terms?.length) h += box('Vocabulaire', '📖', l.terms.map((t) => `<p><strong>${esc(t.term)}</strong><br><span class="muted">${esc(t.definition)}</span></p>`).join(''));
  // Sources : texte, lien seul, ou { name, url } (sources officielles vérifiées).
  if (l.sources?.length) h += box('Sources', '📚', `<ul class="src-list">${l.sources.map((s) => typeof s === 'object' ? `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a></li>` : s.startsWith('http') ? `<li><a href="${esc(s)}" target="_blank" rel="noopener">${esc(s.replace('https://', ''))}</a></li>` : `<li class="muted">${esc(s)}</li>`).join('')}</ul>`);
  return h;
}

/** Enchaîne des questions dans un ordre aléatoire (choix mélangés aussi), avec score permanent,
 *  correction en vert/rouge et, comme Anki, les erreurs reposées une fois en fin de série. Appelle onFinish(score). */
function quizRunner(el, items, { showSource = false, onFinish = () => {}, untilAll = false, state = null } = {}) {
  // untilAll : on enchaîne toutes les questions (ordre Anki) jusqu'à les avoir toutes réussies ; une erreur revient 4 questions plus loin.
  // state (séances du parcours) : ordre des questions, réponses données et question en cours, enregistrés à chaque réponse.
  let order = untilAll ? items : shuffle(items);
  if (state && !untilAll) {
    if (Array.isArray(state.order)) { const byId = new Map(items.map((it) => [it.id, it])); const o = state.order.map((id) => byId.get(id)).filter(Boolean); if (o.length === items.length) order = o; }
    state.order = order.map((it) => it.id); state.ans = state.ans || {};
  }
  const queue = order.map((it) => ({ it, retry: false }));
  let i = 0, good = 0, answered = 0, firstGood = 0;
  if (state && !untilAll) { i = state.i || 0; good = state.good || 0; answered = state.answered || 0; firstGood = state.firstGood || 0; }
  const persist = () => { if (!state || untilAll) return; Object.assign(state, { i, good, answered, firstGood }); save(); };
  const solved = new Set(), remaining = () => items.length - solved.size;
  if (untilAll) {
    const finish = () => { const n = solved.size;
      el.innerHTML = `<div class="row" style="margin-top:4px"><span style="font-size:34px">${n === items.length ? '🎉' : '✅'}</span><div><h3 style="margin:0">${n === items.length ? `Les ${items.length} questions sont réussies !` : `${n} / ${items.length} questions réussies`}</h3>
        <span class="muted small">${firstGood} réussie${firstGood > 1 ? 's' : ''} du premier coup. Répétition espacée : les erreurs reviendront dès demain, les bonnes réponses de plus en plus rarement.</span></div></div>`;
      onFinish(firstGood); };
    el._finish = finish;
  }
  const scorebar = () => untilAll
    ? `<div class="scorebar"><span>✅ <strong>${solved.size}</strong> / ${items.length} réussie${solved.size > 1 ? 's' : ''} · reste <strong>${remaining()}</strong></span><span class="muted">${answered} réponse${answered > 1 ? 's' : ''} données</span></div>`
    : `<div class="scorebar"><span>✅ <strong>${good}</strong> bonne${good > 1 ? 's' : ''} réponse${good > 1 ? 's' : ''} sur <strong>${answered}</strong></span><span class="muted">Question ${Math.min(i + 1, queue.length)} / ${queue.length}</span></div>`;
  const draw = () => {
    if (!queue.length) { el.innerHTML = '<p class="muted">Aucune question pour le moment.</p>'; onFinish(0); return; }
    if (i >= queue.length && untilAll) { el._finish(); return; }
    if (i >= queue.length) {
      el.innerHTML = `${scorebar()}<div class="row" style="margin-top:12px"><span style="font-size:34px">${firstGood === items.length ? '⭐️' : '✅'}</span><div><h3 style="margin:0">${firstGood} / ${items.length} du premier coup</h3>
        <span class="muted small">Répétition espacée : les erreurs reviendront dès demain, les bonnes réponses de plus en plus rarement.</span></div></div>`;
      onFinish(firstGood); return;
    }
    const { it, retry } = queue[i], q = it.quiz, perm = shuffle(q.choices.map((_, k) => k));
    el.innerHTML = `${scorebar()}<div class="qmeta"><span>${retry ? '<span class="tag">↻ À revoir</span> ' : ''}${showSource ? catPills(it) : ''}</span>${showSource ? `<span class="qsrc">Fiche : ${esc(it.lesson.title)}</span>` : ''}</div>
      <p><strong>${esc(q.question)}</strong></p>
      ${perm.map((j, n) => `<button class="choice" data-j="${j}"><span class="key-hint">${QKEYS[n] || ''}</span><span class="grow">${esc(q.choices[j])}</span><span class="mark"></span></button>`).join('')}
      <div class="feedback"></div><p class="kbd-help">Clavier : ${perm.map((_, n) => `<kbd>${QKEYS[n]}</kbd>`).join(' ')} pour répondre · <kbd>Espace</kbd> pour voir la réponse, puis pour passer à la suite</p>`;
    let shown = false;
    const replay = state && !untilAll && state.ans[i] !== undefined;
    // Clavier : A / Z / E choisissent une réponse ; Espace affiche la réponse, puis passe à la question suivante.
    QUIZ_KEYS.fn = (e) => {
      if (!el.isConnected) return false;
      const k = e.key.toLowerCase();
      if (e.key === ' ' || e.key === 'Enter') { if (!shown) choose(-1); else { const n = el.querySelector('.next'); if (n) n.click(); } return true; }
      const n = QKEYS.indexOf(k.toUpperCase());
      if (!shown && n >= 0 && n < perm.length) { choose(perm[n]); return true; }
      return false;
    };
    el.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', () => choose(Number(b.dataset.j))));
    function choose(j) {
      if (shown) return; shown = true;
      const ok = j === q.answer, reveal = j < 0;
      el.querySelectorAll('.choice').forEach((x) => {
        x.disabled = true; const k = Number(x.dataset.j);
        if (k === q.answer) { x.classList.add('right'); x.querySelector('.mark').textContent = '✓'; }
        else if (k === j) { x.classList.add('wrong'); x.querySelector('.mark').textContent = '✗'; }
      });
      if (!replay) {
        answered++; if (ok) good++;
        if (!retry) { record(it, ok); if (ok) firstGood++; }
        if (state && !untilAll) { state.ans[i] = j; persist(); if (window.queueSync) window.queueSync(); }
      }
      if (ok) solved.add(it.id);
      else if (untilAll) queue.splice(Math.min(queue.length, i + 5), 0, { it, retry: true });
      // Hors Révision (séances, rappels, bilans) : chaque question n'est posée qu'une fois, juste ou faux.
      el.querySelector('.scorebar').outerHTML = scorebar();
      el.querySelector('.feedback').innerHTML = `<div class="fb ${ok ? 'fb-ok' : 'fb-ko'}"><strong>${ok ? '✅ Bonne réponse !' : (reveal ? '👀 Réponse affichée (comptée à revoir).' : '❌ Mauvaise réponse.')}</strong>
        ${ok ? '' : `<br>La bonne réponse était : <strong>« ${esc(q.choices[q.answer])} »</strong>.`}<div class="fb-expl">${md(q.explanation)}</div>${q.source && /^https:\/\//.test(q.source) ? `<div class="fb-expl small">Source : <a href="${esc(q.source)}" target="_blank" rel="noopener">${esc(q.sourceName || q.source.replace(/^https:\/\/(www\.)?/, '').split('/')[0])}</a></div>` : ''}</div>
        <button class="btn next ${i + 1 < queue.length ? 'q-next' : 'q-last'}">${i + 1 < queue.length ? 'Question suivante ↓' : (untilAll ? 'Voir le bilan' : 'Voir mon score')}</button>`;
      el.querySelector('.next').addEventListener('click', () => { i++; persist(); if (window.queueSync) window.queueSync(); draw(); });
      // Dernière question répondue : on débloque tout de suite la suite de la séance (avant, il fallait d'abord cliquer « Voir mon score »).
      if (!untilAll && i + 1 >= queue.length) onFinish(firstGood);
    }
    if (replay) choose(state.ans[i]);
  };
  draw();
}
/* Raccourcis clavier des questionnaires (disposition AZERTY : A, Z, E). */
const QKEYS = ['A', 'Z', 'E', 'R'];
const QUIZ_KEYS = { fn: null };
document.addEventListener('keydown', (e) => {
  if (!QUIZ_KEYS.fn || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable]')) return;
  if (e.target.closest('button, a') && (e.key === ' ' || e.key === 'Enter') && !e.target.closest('.choice, .next')) return;
  if (QUIZ_KEYS.fn(e)) e.preventDefault();
});

function flashcards(el, terms) {
  let i = 0, flipped = false;
  const draw = () => {
    const t = terms[i];
    el.innerHTML = `<div class="flash ${flipped ? 'flipped' : ''}"><div><div class="muted small" style="margin-bottom:8px">${flipped ? 'Définition' : 'Que signifie…'}</div>
      ${flipped ? `<div>${esc(t.definition)}</div>` : `<div class="term">${esc(t.term)}</div>`}</div></div>
      <div class="row between" style="margin-top:12px"><button class="btn secondary prev" ${terms.length < 2 ? 'disabled' : ''}>‹ Carte précédente</button>
      <span class="muted small">Clique sur la carte pour la retourner · ${i + 1}/${terms.length}</span>
      <button class="btn secondary nxt" ${terms.length < 2 ? 'disabled' : ''}>Carte suivante ›</button></div>`;
    el.querySelector('.flash').onclick = () => { flipped = !flipped; draw(); };
    el.querySelector('.prev').onclick = () => { i = (i - 1 + terms.length) % terms.length; flipped = false; draw(); };
    el.querySelector('.nxt').onclick = () => { i = (i + 1) % terms.length; flipped = false; draw(); };
  };
  draw();
}

function reflection(key, prompt) {
  return `<p><strong>${esc(prompt)}</strong></p><textarea data-journal="${esc(key)}" placeholder="Écris librement…">${esc(S.journal[key] || '')}</textarea>
    <p class="muted small">Facultatif — ta réponse est gardée jusqu’à la fermeture du site, et enregistrée dans ton compte si tu es connecté.</p>`;
}
function bindJournal(root) {
  root.querySelectorAll('textarea[data-journal]').forEach((t) => t.addEventListener('input', () => {
    const k = t.dataset.journal; if (t.value.trim()) S.journal[k] = t.value; else delete S.journal[k]; save();
  }));
}

function ring(done, total) {
  const r = 36, c = 2 * Math.PI * r, p = total ? done / total : 0;
  return `<svg class="ring" viewBox="0 0 86 86"><circle cx="43" cy="43" r="${r}" fill="none" stroke="rgba(127,127,127,.2)" stroke-width="9"/>
    <circle cx="43" cy="43" r="${r}" fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 43 43)"/>
    <text x="43" y="41" text-anchor="middle" font-size="18" font-weight="700" fill="currentColor">${done}</text>
    <text x="43" y="57" text-anchor="middle" font-size="11" fill="var(--muted)">/ ${total}</text></svg>`;
}
/* Cocher / décocher à la main (petit rond des listes) : fiches lues, séances faites et audios restent cohérents. */
function syncDays() {
  PLAN.forEach((d) => {
    if (d.kind !== 'session' || !d.lessons.length) return;
    const all = d.lessons.every(isDone);
    if (all && !sessionDone(d)) completeSession(d);
    if (!all && sessionDone(d)) { S.sessions = S.sessions.filter((k) => k !== d.key); S.listened = S.listened.filter((x) => !recapIdsOf(d).includes(x)); }
  });
}
function toggleDone(what) {
  const [kind, id] = what.split(':');
  if (kind === 'lesson') {
    if (S.completed.includes(id)) S.completed = S.completed.filter((x) => x !== id); else S.completed.push(id);
    S.listened = S.completed.includes(id) ? S.listened : S.listened.filter((x) => x !== id);
    syncDays();
  } else {
    const d = planDay(id); if (!d) return;
    if (sessionDone(d)) {
      S.sessions = S.sessions.filter((k) => k !== d.key);
      S.listened = S.listened.filter((x) => !recapIdsOf(d).includes(x));
      if (d.kind === 'session') S.completed = S.completed.filter((x) => !d.lessons.some((l) => l.id === x));
    } else completeSession(d);
    syncDays();
  }
  save();
  // Page « Aujourd'hui » : on la réaffiche (état « à jour / en retard » à recalculer).
  if (/^#\/today/.test(location.hash || '#/today')) { const y = main.scrollTop; route(); main.scrollTop = y; return; }
  // Ailleurs : mise à jour sur place, sans redessiner la page (rien ne bouge, un seul clic suffit).
  $view.querySelectorAll('.check[data-toggle]').forEach((b) => {
    const [k, i] = b.dataset.toggle.split(':'), d = k === 'lesson' ? null : planDay(i);
    const on = k === 'lesson' ? S.completed.includes(i) : !!(d && sessionDone(d));
    const lbl = k === 'lesson' ? (on ? 'Marquer comme non lue' : 'Marquer comme lue') : (on ? 'Marquer comme non faite' : 'Marquer comme faite');
    b.classList.toggle('done', on); b.setAttribute('aria-checked', on); b.title = lbl; b.setAttribute('aria-label', lbl);
    b.textContent = on ? '' : (b.dataset.mark || '');
  });
  $view.querySelectorAll('[data-lessons]').forEach((n) => {
    const ids = n.dataset.lessons.split(',');
    n.textContent = `${ids.filter((x) => S.completed.includes(x)).length}/${ids.length} fiches`;
  });
  renderSide();
}
document.addEventListener('click', (e) => {
  const c = e.target.closest('.check[data-toggle]'); if (!c) return;
  e.preventDefault(); e.stopPropagation(); toggleDone(c.dataset.toggle);
}, true);

/* Ligne de liste : le rond (bouton) coche / décoche sans ouvrir ; le reste de la ligne ouvre la fiche ou la séance. */
function checkBtn(what, done, mark, labelOn, labelOff) {
  return `<button type="button" class="check ${done ? 'done' : ''}" data-toggle="${what}" data-mark="${mark}" role="checkbox" aria-checked="${done}" title="${done ? labelOff : labelOn}" aria-label="${done ? labelOff : labelOn}">${done ? '' : mark}</button>`;
}
/* Fiches bloquées : seules les fiches validées dans le parcours (ou cochées) sont consultables dans Apprendre. */
const LOCK_MSG = 'Cette fiche n’est pas encore débloquée. Débloque-la avec ton parcours (5 fiches par semaine) ou avec l’accès premium.';
const lessonDay = (l) => PLAN.find((d) => d.kind === 'session' && d.lessons.includes(l));
const doneMark = (on) => on ? '<span class="tick" aria-label="Fiche validée"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' : '<span class="check lock" aria-hidden="true">🔒</span>';
const lockedRow = (title, sub) => `<div class="list-item locked" data-locked role="button" tabindex="0" title="Fiche bloquée">${doneMark(false)}<span class="li-link"><span class="grow">${esc(title)}<br><span class="muted small">${sub}</span></span><span class="muted small nowrap">Bloquée</span></span></div>`;
document.addEventListener('click', (e) => { if (e.target.closest('[data-locked]')) toast('🔒 ' + LOCK_MSG); });
function dayRow(d) {
  const done = sessionDone(d);
  // Depuis « Apprendre », un jour de fiche ouvre simplement la fiche ; la séance guidée (étapes Leçon → Quizz → Terminé)
  // est réservée au parcours lancé depuis « Aujourd'hui ». Les bilans et les jours de révision gardent leur page.
  const href = d.kind === 'session' && d.lessons.length ? `#/lesson/${d.lessons[0].id}` : `#/${d.kind}/${d.key}`;
  if (!done) return lockedRow(dayTitle(d), cap(fmtLong(d.date)));
  return `<div class="list-item">${doneMark(true)}
    <a class="li-link" href="${href}"><span class="grow"><strong>${esc(dayTitle(d))}</strong><br><span class="muted small">${cap(fmtLong(d.date))} · validée</span></span><span class="muted">›</span></a></div>`;
}
function lessonRow(l) {
  if (!canRead(l)) return lockedRow(l.title, esc(l.discipline));
  return `<div class="list-item">${isDone(l) ? doneMark(true) : '<span class="check free" aria-label="Fiche en accès libre">📖</span>'}
    <a class="li-link" href="#/lesson/${l.id}"><span class="grow">${esc(l.title)}<br><span class="muted small">${esc(l.discipline)}${isDone(l) ? '' : FREE_LESSONS.has(l.id) ? ' · en accès libre' : ' · débloquée, à lire'}</span></span><span class="muted">›</span></a></div>`;
}

/* ---------- Écrans ---------- */
/* Petite animation : un bulletin glisse dans l'urne transparente. */
const URNE = `<svg class="urne" viewBox="0 22 104 82" aria-hidden="true">
  <defs>
    <linearGradient id="u-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8f3fd" stop-opacity=".75"/><stop offset=".5" stop-color="#cfe3f6" stop-opacity=".35"/><stop offset="1" stop-color="#a9c8e8" stop-opacity=".55"/></linearGradient>
    <linearGradient id="u-side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b7d1ea" stop-opacity=".6"/><stop offset="1" stop-color="#8fb2d6" stop-opacity=".6"/></linearGradient>
    <linearGradient id="u-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b6f8c"/><stop offset="1" stop-color="#2d3c53"/></linearGradient>
    <linearGradient id="u-env" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9cf9c"/><stop offset="1" stop-color="#d2ad6c"/></linearGradient>
    <clipPath id="u-clip"><rect x="0" y="-60" width="104" height="93"/></clipPath>
  </defs>
  <ellipse cx="52" cy="99" rx="44" ry="4" fill="#0b2a5b" opacity=".12"/>
  <!-- face latérale et dos -->
  <polygon points="80,38 96,26 96,86 80,98" fill="url(#u-side)" stroke="#2d3c53" stroke-width="2" stroke-linejoin="round"/>
  <!-- enveloppes déjà dans l'urne -->
  <g class="u-pile">
    <rect x="16" y="82" width="34" height="13" rx="1.5" fill="url(#u-env)" transform="rotate(-6 33 88)"/>
    <rect x="40" y="84" width="34" height="12" rx="1.5" fill="url(#u-env)" transform="rotate(5 57 90)"/>
    <rect x="26" y="76" width="34" height="12" rx="1.5" fill="url(#u-env)" transform="rotate(2 43 82)"/>
  </g>
  <!-- face avant en plexiglas, cadre métal -->
  <rect x="10" y="38" width="70" height="60" rx="2" fill="url(#u-glass)" stroke="#2d3c53" stroke-width="2.5"/>
  <path d="M16 46 L30 46 L18 70 Z" fill="#fff" opacity=".45"/><path d="M34 46 L38 46 L22 90 L18 90 Z" fill="#fff" opacity=".3"/>
  <!-- plaque tricolore -->
  <rect x="31" y="56" width="28" height="13" rx="2" fill="#fff" stroke="#2d3c53" stroke-width="1"/>
  <rect x="33" y="58" width="4" height="9" fill="#0055a4"/><rect x="37" y="58" width="4" height="9" fill="#fff"/><rect x="41" y="58" width="4" height="9" fill="#e1000f"/>
  <rect x="47" y="60" width="10" height="1.8" rx=".9" fill="#2d3c53"/><rect x="47" y="64" width="7" height="1.8" rx=".9" fill="#2d3c53"/>
  <!-- couvercle avec fente -->
  <polygon points="6,38 22,26 100,26 84,38" fill="url(#u-lid)" stroke="#1f2b3d" stroke-width="1.5" stroke-linejoin="round"/>
  <rect x="6" y="38" width="78" height="4" fill="#1f2b3d"/><polygon points="84,38 100,26 100,30 84,42" fill="#1f2b3d"/>
  <polygon points="40,33.5 46,29 64,29 58,33.5" fill="#0d1522"/>
  <!-- enveloppe qui tombe -->
  <g clip-path="url(#u-clip)"><g class="u-env">
    <rect x="38" y="-2" width="24" height="32" rx="2" fill="url(#u-env)" stroke="#b48d4f" stroke-width="1"/>
    <path d="M38 0 L50 12 L62 0" fill="none" stroke="#b48d4f" stroke-width="1.2"/>
  </g></g>
  <polygon points="40,33.5 46,29 64,29 58,33.5" fill="none" stroke="#0d1522" stroke-width=".6"/>
</svg>`;
/* ---------- Fil d'actualités de la semaine (fichier de mise à jour quotidienne, sources de presse) ----------
   Neutralité : on n'affiche pas les sondages ; chaque titre renvoie vers l'article d'origine. */
function renderNews() {
  const el = document.getElementById('news-band'); if (!el) return;
  const all = ((UPD.update && UPD.update.news) || []).filter((n) => n && n.title && /^https:\/\//.test(n.url || '') && !/sondage/i.test(`${n.title} ${n.source || ''}`))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const items = all.slice(0, 20); // les 20 dernières actualités, de la plus récente à la plus ancienne
  if (!items.length) { el.innerHTML = ''; return; }
  const fmt = (d) => { try { return parseKey(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); } catch (_) { return ''; } };
  const one = (n) => `<a class="nb-item" href="${esc(n.url)}" target="_blank" rel="noopener" title="${esc(n.summary || n.title)}"><span class="nb-date">${esc(fmt(n.date))}</span>${esc(String(n.title).replace(/\b2nd\b/g, 'second').replace(/\b2nde?\b/g, 'seconde'))}<span class="nb-src">${esc(String(n.source || '').split(/[,;]/)[0])}</span></a>`;
  const list = items.map(one).join('<span class="nb-sep" aria-hidden="true">•</span>');
  el.innerHTML = `<section class="news-band" aria-label="Dernières actualités"><span class="nb-label">📰 Dernières actualités</span>
    <div class="nb-viewport"><div class="nb-track" style="--nb-dur:${Math.max(30, items.length * 9)}s">${list}<span class="nb-sep" aria-hidden="true">•</span><span class="nb-copy" aria-hidden="true">${list}<span class="nb-sep">•</span></span></div></div></section>`;
  el.querySelectorAll('.nb-copy a').forEach((a) => a.setAttribute('tabindex', '-1'));
}

/* « Mon parcours » : grande jauge des fiches étudiées, avec des paliers à atteindre (ils s'allument une fois franchis). */
const PALIERS = [[0.1, '🌱', 'Premiers pas'], [0.25, '📜', 'Les bases'], [0.5, '⚖️', 'Mi-parcours'], [0.75, '🗳️', 'Presque prêt'], [1, '🏆', 'Prêt à voter']];
function parcoursGauge(n, total, head = '') { // head : titre du cadre, mis sur la même ligne que le compteur (gain de hauteur)
  // Paliers espacés régulièrement (0, 25, 50, 75, 100 % de la barre) : le 1er au début de la barre (1re fiche validée),
  // le dernier à la fin (toutes les fiches du site). La barre avance d'un palier à l'autre selon les fiches validées.
  const last = PALIERS.length - 1;
  const ms = PALIERS.map(([f, ic, lb], i) => ({ need: i === 0 ? 1 : i === last ? Math.max(1, total) : Math.max(i + 1, Math.round(f * total)), ic, lb, p: (i / last) * 100 }));
  let frac = 0;
  if (n >= ms[last].need) frac = 1;
  else if (n > ms[0].need) { const i = ms.findIndex((m) => n < m.need) - 1; frac = (i + (n - ms[i].need) / (ms[i + 1].need - ms[i].need)) / last; }
  const pct = Math.round(frac * 1000) / 10;
  const fPct = total ? Math.min(100, Math.round((n / total) * 100)) : 0;
  const next = ms.find((m) => n < m.need);
  const nextTxt = `<span class="pc-next">${next ? `Prochain palier : ${next.ic} <strong>${next.lb}</strong> dans ${next.need - n} fiche${next.need - n > 1 ? 's' : ''}` : '🏆 Parcours terminé, bravo !'}</span>`;
  const meta = `<div class="pc-meta"><span><strong>${n}/${total}</strong> fiches étudiées · ${fPct} %</span>${nextTxt}</div>`;
  const pl = (k) => `${k} fiche${k > 1 ? 's' : ''}`;
  const tip = (m, i) => {
    const goal = i === last ? `toutes les fiches du site (${total})` : i === 0 ? 'ta 1re fiche' : pl(m.need);
    return n >= m.need ? `${m.lb} : débloqué ✓ (${goal} validée${i === 0 ? '' : 's'})`
      : `${m.lb} : valide ${goal} pour le débloquer · encore ${pl(m.need - n)}`;
  };
  return `<div class="parcours" role="progressbar" aria-label="Fiches étudiées" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${n}">
    ${head ? `<div class="pc-head">${head}<div class="pc-meta">${nextTxt}</div></div>` : ''}
    <div class="pc-track"><div class="pc-fill" style="width:${pct}%"></div>
      ${ms.map((m, i) => `<span class="pc-ms${n >= m.need ? ' on' : ''}${m === next ? ' next' : ''}" style="left:${m.p}%;--p:${m.p}%" tabindex="0" aria-label="${esc(tip(m, i))}"><i>${m.ic}</i><small>${m.lb}</small><span class="pc-tip" role="tooltip">${esc(tip(m, i))}</span></span>`).join('')}</div>
    ${head ? '' : meta}</div>`;
}
/* Tuiles de résultats dans « Mon parcours » : ce que tu as déjà accompli (fiches, temps, quizz, révision, régularité, défi). */
function parcoursStats() {
  const lessonIds = new Set(C.lessons.map((l) => l.id)), total = C.lessons.length, nDone = S.completed.filter((id) => lessonIds.has(id)).length;
  const mins = S.sessions.map(planDay).filter(Boolean).reduce((m, d) => m + dayMinutes(d), 0);
  const time = mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h${mins % 60 ? ' ' + String(mins % 60).padStart(2, '0') : ''}`;
  const rate = successRate(), nMatch = Object.keys(S.matchAnswers || {}).length;
  const tiles = [
    ['📖', `${nDone}/${total}`, `fiches étudiées · ${total ? Math.round(100 * nDone / total) : 0} %`, '#/program'],
    ['⏱️', time, "d'apprentissage", '#/program'],
    ['✅', rate === null ? '—' : `${rate} %`, 'de bonnes réponses', '#/review'],
    ['🧠', `${mastered()}`, 'questions maîtrisées', '#/review'],
    ['🔥', `${streak()} j`, "d'affilée (série en cours)", '#/program'],
    ['🗓️', `${S.sessions.filter((k) => planDay(k)).length}`, 'séances faites', '#/program'],
    ['⚡', `${S.bestChrono || 0}`, 'record au défi chrono', '#/chrono'],
    ['🧭', nMatch ? `${nMatch}` : '—', nMatch ? 'réponses au questionnaire' : 'questionnaire à faire', '#/quiz'],
  ];
  return `<div class="pc-stats">${tiles.map(([ic, v, lb]) => `<div class="pc-stat"><span class="pcs-ic" aria-hidden="true">${ic}</span><strong>${v}</strong><small>${lb}</small></div>`).join('')}</div>`;
}
/* Dernier sondage affiché dans « Aujourd'hui » (demande du 01/12/2026). Un seul sondage, identifié, avec la fourchette publiée
   par l'institut et la mention obligatoire de la marge d'erreur. Valeur par défaut : la tâche hebdomadaire met à jour update.json › poll (dernier sondage Ifop ou Ipsos) ; poll.json = copie de réserve. */
const POLL = {
  url: 'https://www.ipsos.com/fr-fr/presidentielle-2027-melenchon-progresse-le-pen-reste-en-tete',
  top: [['Marine Le Pen', '32-33,5 %'], ['Jean-Luc Mélenchon', '17 %'], ['Raphaël Glucksmann', '13-15,5 %'], ['Édouard Philippe', '13-15 %']],
  label: 'Institut Ipsos bva, pour Le Parisien · 21-22 oct. 2026 · 1 500 inscrits · marge d\'erreur d\'environ 1 à 2,5 points · fourchettes selon les 4 hypothèses testées',
};
// Lignes du sondage (05/12) : photo de chaque candidat (deux photos pour « X et Y ») et barre proportionnelle au score.
const pollFaces = (name) => String(name).split(/\s+et\s+|,\s*/).map((part) => {
  const last = part.trim().split(/\s+/).pop().toLowerCase();
  const c = K.candidates.find((x) => x.name.toLowerCase() === part.trim().toLowerCase() || x.name.toLowerCase().split(/\s+/).pop() === last);
  return c ? avatar(c, 28) : '';
}).join('');
const pollNum = (v) => { const m = String(v).replace(',', '.').match(/\d+(?:\.\d+)?/g); return m ? Math.max(...m.map(Number)) : 0; };
const pollRowsHtml = () => { const max = Math.max(1, ...POLL.top.map(([, v]) => pollNum(v)));
  return POLL.top.map(([n, v]) => `<span class="poll-row"><span class="pr-faces">${pollFaces(n)}</span><span class="pr-main"><span class="pr-line"><b>${esc(n)}</b><i>${esc(v)}</i></span><span class="pr-bar" aria-hidden="true"><span style="width:${Math.round(100 * pollNum(v) / max)}%"></span></span></span></span>`).join(''); };
// Titre du sondage + sa source en dessous (institut, commanditaires, dates), le reste du libellé en bas (04/12/2026).
// Une seule source, officielle et indépendante (04/12/2026) : la Commission des sondages (autorité administrative indépendante),
// page de toutes les notices des sondages de la présidentielle 2027. On cite seulement l'institut et les dates du sondage.
const POLL_OFFICIAL = 'https://www.commission-des-sondages.fr/medias/fichiers/bytag/14/2027-Presidentielle';
const pollParts = () => { const p = String(POLL.label || '').split(' · '), inst = (p[0] || '').split(',')[0].trim();
  return { src: `Commission des sondages (autorité indépendante)${inst ? ` · sondage ${inst}${p[1] ? `, ${p[1]}` : ''}` : ''}`, more: p.slice(2).join(' · ') }; };
function viewToday() {
  const t = planDay(keyOf(today()));
  const { src: pollSrc } = pollParts();
  const pollHead = `<span class="poll-head"><span class="poll-title">Intentions de vote au 1er tour</span>${pollSrc ? `<span class="poll-src">Source : ${esc(pollSrc)}</span>` : ''}</span>`;
  const total = C.lessons.length, rate = successRate(), left = Math.max(0, daysLeft());
  const dayNum = t ? PLAN.indexOf(t) + 1 : null;
  const lessonIds = new Set(C.lessons.map((l) => l.id));
  const nDone = S.completed.filter((id) => lessonIds.has(id)).length, pct = total ? Math.round(nDone / total * 100) : 0;
  const nCand = runningCands().length + (K.others || []).length, official = K.officialCount;
  // 1. Les infos importantes (colonne de droite)
  const info = `<div class="card info-card"><div class="countdown">${URNE}<div class="big-num">J-${left}</div>
      <div class="muted">avant le 1er tour<br><strong style="color:var(--text)">${cap(fmtLong(FIRST_ROUND))} 2027</strong></div></div>
    <div class="info-grid">
      <a class="info" href="https://www.conseil-constitutionnel.fr/les-decisions/election-presidentielle" target="_blank" rel="noopener" title="Le Conseil constitutionnel publie la liste officielle des candidats"><span class="info-num" data-cand-count>${official || nCand}</span><span data-cand-label>${official ? 'candidats officiels' : 'candidats déclarés'}</span><small>${official ? 'Liste du Conseil constitutionnel' : 'Liste officielle : début mars 2027'}</small></a>
      <a class="info" href="https://www.service-public.gouv.fr/particuliers/vosdroits/F1939" target="_blank" rel="noopener" title="Dates des prochaines élections (service-public.gouv.fr)"><span class="info-num">${fmtShort(parseKey(C.secondRound))}</span><span>Second tour</span><small>Entre les deux premiers du 1er tour</small></a>
      <a class="info" href="https://www.service-public.gouv.fr/particuliers/vosdroits/F1367" target="_blank" rel="noopener" title="S’inscrire sur les listes électorales : les démarches (service-public.gouv.fr)"><span class="info-num">5 mars</span><span>Fin des inscriptions</span><small>En ligne ou en mairie · service-public.fr</small></a>
      <a class="info" href="https://www.service-public.gouv.fr/particuliers/vosdroits/F1940" target="_blank" rel="noopener" title="Élection présidentielle : déroulement et campagne (service-public.gouv.fr)"><span class="info-num">29 mars</span><span>Campagne officielle</span><small>Temps de parole égal, affiches officielles</small></a>
    </div>
      <a class="info info-poll" href="${POLL_OFFICIAL}" target="_blank" rel="noopener" title="Toutes les notices officielles des sondages de la présidentielle (Commission des sondages)">${pollHead}
        <span class="poll-rows">${pollRowsHtml()}</span></a>
    </div>`;
  let h = '';
  // 2. Le jour N
  if (t) {
    const w = weekByNum[t.week], done = sessionDone(t);
    const pend = pendingDays(), late = pend.filter((d) => d.key !== t.key).length, first = pend[0] || t;
    const nAud = pend.length; // séances à faire (en retard + celle du jour si elle n'est pas faite)
    const title = t.kind === 'weekly' ? `Bilan de la semaine${w ? ' · ' + w.title : ''}` : (t.lessons.length ? t.lessons.map((l) => l.title).join(' + ') : 'Séance de révision');
    const summary = t.kind === 'weekly' ? `On récapitule les ${t.lessons.length} fiches de la semaine avec un quizz de 10 questions.`
      : (t.lessons.length ? t.lessons.map((l) => l.teaser).join(' ') : 'Pas de nouvelle fiche : on consolide ce que tu as appris.');
    const mins = (nAud ? pend : [t]).reduce((m, d) => m + dayMinutes(d), 0);
    // À jour : on peut prendre de l'avance (séance suivante du parcours) ou refaire une fiche déjà validée (page Apprendre).
    const nextDay = nAud ? null : PLAN.find((d) => d.kind === 'session' && d.lessons.length && d.date > today() && !sessionDone(d));
    // Fiche commencée mais pas terminée (séance entamée, ou fiche ouverte depuis « Mes fiches » sans être validée) : on la reprend.
    const runDay = PLAN.find((d) => d.lessons.length && !sessionDone(d) && S.runs && S.runs[d.key]);
    const readL = !runDay && S.reading && lessonById[S.reading] && !isDone(lessonById[S.reading]) ? lessonById[S.reading] : null;
    const cur = !late && (runDay || readL) ? { title: runDay ? dayTitle(runDay) : readL.title, href: runDay ? `#/${runDay.kind}/${runDay.key}` : `#/lesson/${readL.id}` } : null;
    const GO_ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12h14M12.5 5.5 19 12l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    // Deux cadres : d'abord « Continuer mon apprentissage » (bandeau avec le bouton Continuer), puis « Mon parcours » (frise et résultats).
    h += started() && cur ? `<h2 class="today-h">🚀 Mon parcours</h2><div class="day-wrap"><div class="card accent day-card day-go day-go-mini">${window.PERSO ? `<span class="dgm-pz">${PERSO.tete('lea')}</span>` : ''}
      <div class="dgm-text">
      ${PREMIUM ? `<p class="dgm-next prem-all"><span class="pa-stars" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i></span><strong class="pa-title">Tout est débloqué</strong></p>
      <div class="day-status"><span class="small pa-sub">Toutes les fiches sont ouvertes, à vie · fiche en cours : <strong>${esc(cur.title)}</strong></span></div></div>`
      : `<p class="dgm-next">Fiche en cours : <strong>${esc(cur.title)}</strong></p>
      <div class="day-status"><span class="st-ok st-cur">▶ En cours</span><span class="muted small">Reprends là où tu t’es arrêté</span></div></div>`}
      <a class="go-btn" href="${cur.href}">Continuer${GO_ARROW}</a>
      </div></div>`
      : started() ? `<h2 class="today-h">🚀 Mon parcours</h2><div class="day-wrap"><div class="card accent day-card day-go day-go-mini">${window.PERSO ? `<span class="dgm-pz">${PERSO.tete('lea')}</span>` : ''}
      <div class="dgm-text">
      ${PREMIUM ? `<p class="dgm-next prem-all"><span class="pa-stars" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i></span><strong class="pa-title">Tout est débloqué</strong></p>
      <div class="day-status"><span class="small pa-sub">Toutes les fiches sont ouvertes, à vie · prochaine : <strong>${esc(nAud ? dayTitle(first) : title)}</strong></span></div></div>` : `<p class="dgm-next">${nAud ? 'Prochaine séance' : 'Séance du jour'} : <strong>${esc(nAud ? dayTitle(first) : title)}</strong></p>
      <div class="day-status">${late
        ? `<span class="st-late">⏳ ${late} séance${late > 1 ? 's' : ''} en retard</span><span class="muted small">${late > 1 ? 'Elles s\'enchaînent' : 'Elle passe'} d'abord, puis ${done ? 'tu seras à jour' : 'celle du jour'} · ≈ ${mins} min</span>`
        : `<span class="st-ok">✓ ${done ? 'À jour : séance du jour faite' : 'À jour'}</span><span class="muted small">${done ? (nextDay ? '' : 'Tu peux refaire une fiche validée') : `≈ ${mins} min`}</span>`}</div></div>`}
      ${nAud || !nextDay ? `<a class="go-btn" href="#/${first.kind}/${first.key}">Continuer<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12h14M12.5 5.5 19 12l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a>`
        : `<div class="go-choice"><a class="go-btn" href="#/session/${nextDay.key}" title="${esc(dayTitle(nextDay))}">Fiche suivante<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12h14M12.5 5.5 19 12l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a><a class="go-btn ghost" href="#/program">Refaire une fiche</a></div>`}
      </div></div>`
      : `<h2 class="today-h">🚀 Mon parcours</h2><div class="day-wrap"><div class="card accent day-card day-go day-go-mini">${window.PERSO ? `<span class="dgm-pz">${PERSO.tete('lea')}</span>` : ''}
      <div class="dgm-text">
      <p class="dgm-hook">Comprends enfin la politique, simplement, et sache pour qui voter en <span class="dgm-year">2027</span>.</p>
      <p class="dgm-sub"><strong>5 minutes par jour suffisent</strong> : une fiche claire, un quizz, et tu avances jusqu’au vote.</p></div>
      <button class="go-btn" id="start-btn">Commencer<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12h14M12.5 5.5 19 12l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      </div></div>`;
    h += `      <h2 class="today-h">📈 Ma progression <span class="today-h-sub">Jour ${dayNum}${w ? ` · Semaine ${w.number}` : ''}</span></h2><div class="card accent parcours-card">
      ${parcoursGauge(nDone, total, '<span class="pc-title"></span>')}
      ${parcoursStats()}</div>`;
  } else if (daysLeft() <= 0) {
    h += box('Jour de vote', '🗳️', "<p>Tu as fait le parcours. Va voter avec ta pièce d'identité (la carte électorale n'est pas obligatoire). Bureaux ouverts de 8 h à 19 h, jusqu'à 20 h dans certaines grandes villes.</p>");
  } else {
    h += box('Le parcours commence bientôt', '📅', `<p>Ta première séance est prévue le ${fmtLong(parseKey(S.startDate))}. Tu peux changer la date de début dans les Réglages.</p>`);
  }
  const m = missed();
  // Les séances en retard sont signalées dans l'encart du jour et s'enchaînent avec le bouton (plus d'encart « À rattraper »).
  $view.innerHTML = `<div class="today-grid"><div class="today-main">${h}</div><aside class="today-side"><h2 class="today-h">📊 Chiffres clés</h2>${info}</aside></div>${promoCard('wide')}<div id="news-band"></div>${document.querySelector('.side-foot .sb-social') ? document.querySelector('.side-foot .sb-social').outerHTML.replace('class="sb-social"', 'class="sb-social sbs-foot"').replace(/igG/g, 'igGf') : ''}`;
  // Démarrer : le parcours commence aujourd'hui (calendrier recalculé), puis on ouvre la première séance.
  document.getElementById('start-btn')?.addEventListener('click', () => {
    S.started = true; S.startDate = keyOf(today()); buildPlan(); save();
    const d = PLAN.find((x) => x.kind === 'session' && x.lessons.length); location.hash = d ? `#/session/${d.key}` : '#/program';
  });
  renderNews();
  updateWaves();
}

/** Reprend le parcours là où on s'est arrêté : séance en retard ou du jour, sinon la suivante ; démarre le parcours si besoin. */
function goParcours() {
  if (!started()) { S.started = true; S.startDate = keyOf(today()); buildPlan(); save(); }
  const d = pendingDays()[0] || PLAN.find((x) => x.kind === 'session' && x.lessons.length && !sessionDone(x)) || PLAN.find((x) => !sessionDone(x));
  location.replace(d ? `#/${d.kind}/${d.key}` : '#/program');
}
function viewSession(key) {
  const day = planDay(key);
  if (!day) return notFound();
  if (day.kind === 'weekly') return viewWeekly(key);
  const missing = day.lessons.filter((l) => !lessonLoaded(l));
  if (missing.length && !(missing.some((l) => !isDone(l) && !FREE_LESSONS.has(l.id)) && quotaReached())) {
    $view.innerHTML = `<h1>📅 ${esc(dayTitle(day))}</h1><p class="page-lead">ⓘ Chargement de la séance…</p>`;
    Promise.all(missing.map(ensureLesson)).then((whys) => { if (!(location.hash || '').endsWith('/' + key)) return;
      const why = whys.find(Boolean); if (!why) viewSession(key); else $view.innerHTML = `<h1>📅 ${esc(dayTitle(day))}</h1>${contentErrorHtml(why)}`; });
    return;
  }
  if (day.lessons.some((l) => !isDone(l) && !FREE_LESSONS.has(l.id)) && quotaReached()) {
    $view.innerHTML = `<h1>📅 ${esc(dayTitle(day))}</h1><p class="page-lead">ⓘ Sans accès premium, le parcours permet ${FREE_PER_WEEK} fiches nouvelles par semaine. Tu les as faites cette semaine : la suite se débloque lundi.</p>
      ${premiumLock('Tu as atteint tes ' + FREE_PER_WEEK + ' fiches de la semaine')}`;
    return;
  }
  // La séance en cours est enregistrée (S.runs) : en revenant, on retrouve les mêmes questions de rappel, l'étape et la question en cours.
  let run = runOf(key);
  if (!run || !Array.isArray(run.spec)) {
    const previous = C.lessons.filter((l) => isDone(l) && !day.lessons.includes(l));
    const spec = [];
    const due = recallPick(previous, Math.min(5, 2 + Math.floor(previous.length / 3)));
    if (due.length) spec.push({ type: 'recall', label: 'Rappel', ids: due.map((it) => it.id) });
    day.lessons.forEach((l) => {
      spec.push({ type: 'lesson', label: 'Leçon', lid: l.id });
      if (l.terms?.length) spec.push({ type: 'vocab', label: 'Vocabulaire', lid: l.id });
      spec.push({ type: 'quiz', label: 'Quiz', lid: l.id });
      spec.push({ type: 'reflect', label: 'Réflexion', lid: l.id });
    });
    if (!day.lessons.length) {
      const pool = unlocked(); let items = dueItems(pool, 8);
      if (!items.length) items = shuffle(pool.flatMap(itemsOf)).slice(0, 8);
      if (items.length) spec.push({ type: 'recall', label: 'Révision', ids: items.map((it) => it.id) });
    }
    spec.push({ type: 'done', label: 'Terminé' });
    run = S.runs[key] = { spec, step: 0, q: {} }; save();
  }
  const steps = run.spec.map((x) => ({ ...x, l: x.lid ? lessonById[x.lid] : undefined, items: x.ids ? x.ids.map(itemById).filter(Boolean) : undefined }))
    .filter((x) => x.type === 'done' || x.type === 'recall' ? (x.type === 'done' || x.items.length) : x.l);
  let i = Math.min(run.step || 0, steps.length - 1);
  const qstate = (k) => { run.q = run.q || {}; return (run.q[k] = run.q[k] || {}); };
  let finished = false;
  const drawDone = () => { finished = true; draw(); };
  const draw = () => {
    if (!finished) { run.step = i; save(); }
    // On peut toujours passer à l'étape suivante, même au milieu d'un quizz (les réponses déjà données sont enregistrées) :
    // bloquer jusqu'à la dernière question, erreurs reposées comprises, a été jugé bloquant.
    const s = steps[i], needs = false;
    const lbl = (x) => (x.label === 'Quiz' ? 'Quizz' : x.label);
    let h = `<div class="steps"><div class="row between small muted"><span><strong>Séance du ${fmtLong(day.date)}</strong></span><span>Étape ${i + 1} sur ${steps.length}</span></div>
      <ol class="step-track">${steps.map((x, k) => `<li class="${k < i ? 'past' : k === i ? 'now' : ''}"><span>${k < i ? '✓' : k + 1}</span>${esc(lbl(x))}</li>`).join('')}</ol></div><div id="step"></div>`;
    if (s.type !== 'done') h += `<div class="footer-bar step-nav"><button class="btn ghost" id="back" ${i === 0 ? 'style="visibility:hidden"' : ''}>‹ Étape précédente${i > 0 ? ` : ${esc(lbl(steps[i - 1]))}` : ''}</button>
      <span class="step-hint muted small">${needs ? 'Réponds aux questions pour continuer' : ''}</span>
      <button class="btn big" id="next" ${needs ? 'disabled' : ''}>${steps[i + 1].type === 'done' ? 'Terminer la séance ✓' : `Étape suivante : ${esc(lbl(steps[i + 1]))} ›`}</button></div>`;
    $view.innerHTML = h; main.scrollTop = 0;
    const el = document.getElementById('step');
    const enable = () => { const n = document.getElementById('next'); if (n) n.disabled = false; const hn = document.querySelector('.step-hint'); if (hn) hn.textContent = ''; };
    if (s.type === 'recall') { el.innerHTML = `<h1>🔁 ${s.label === 'Rappel' ? 'Rappel du jour' : 'Révision'}</h1><p class="muted">Quelques questions des séances précédentes, au bon moment pour ne pas oublier.</p><div class="card" id="q"></div>`; quizRunner(document.getElementById('q'), s.items, { showSource: true, onFinish: enable, state: qstate(i) }); }
    if (s.type === 'lesson') { el.innerHTML = lessonContent(s.l, false); glossLink(el); }
    if (s.type === 'vocab') { el.innerHTML = `<h1>📖 Vocabulaire</h1><p class="muted">${esc(s.l.title)}</p><div id="fc"></div>`; flashcards(document.getElementById('fc'), s.l.terms); }
    if (s.type === 'quiz') { el.innerHTML = `<h1>❓ Quizz</h1><p class="muted">${esc(s.l.title)}</p><div class="card" id="q"></div>`; quizRunner(document.getElementById('q'), itemsOf(s.l), { onFinish: enable, state: qstate(i) }); }
    if (s.type === 'reflect') { el.innerHTML = `<h1>💡 Et toi ?</h1><div class="card">${reflection(s.l.id, s.l.reflection || "Qu'est-ce que tu retiens de cette leçon ?")}</div>`; bindJournal(el); }
    if (s.type === 'done') {
      const nxt = PLAN.find((d) => d.date > today()), pendAll = pendingDays(), pendNext = pendAll[0];
      el.innerHTML = `<div class="center session-done">${window.PERSO ? `<div class="pz-mini pz-cheer">${PERSO.svg('lea', { tel: false })}</div>` : '<div class="sd-emoji">🎉</div>'}<h1>Séance terminée !</h1>
        <div class="row sd-stats"><div><div class="big-num">${streak()}</div><div class="muted small">🔥 jour(s) d'affilée</div></div>
        <div><div class="big-num">${doneCount()}/${C.lessons.length}</div><div class="muted small">📚 leçons</div></div>
        <div><div class="big-num">${mastered()}</div><div class="muted small">🧠 questions maîtrisées</div></div></div>
        ${pendNext ? `<p class="muted">Encore ${pendAll.length} séance${pendAll.length > 1 ? 's' : ''} pour être à jour : ${esc(dayTitle(pendNext))}</p>
          <div class="row" style="justify-content:center"><a class="btn big" href="#/${pendNext.kind}/${pendNext.key}">Séance suivante →</a><a class="btn big secondary" href="#/today">Retour à l'accueil</a></div>`
          : `${nxt ? `<p class="muted">Tu es à jour ✓ · Prochaine séance : ${esc(dayTitle(nxt))}</p>` : ''}<a class="btn big" href="#/today">Retour à l'accueil</a>`}</div><div class="sd-promo">${promoCard(true)}</div>`;
    }
    const back = document.getElementById('back'), next = document.getElementById('next');
    if (back) back.onclick = () => { i--; draw(); };
    if (next) next.onclick = () => { i++; if (steps[i].type === 'done') { completeSession(day); endRun(key); i = steps.length - 1; return drawDone(); } draw(); };
  };
  draw();
}

function viewWeekly(key) {
  const day = planDay(key); if (!day) return notFound();
  const w = weekByNum[day.week];
  const wk = `week-${day.week || 0}`;
  $view.innerHTML = `<div class="muted small"><strong>BILAN · ${w ? 'SEMAINE ' + w.number : ''}</strong></div><h1>${esc(w ? w.title : 'Bilan de la semaine')}</h1>
    ${w ? `<p class="lead">${esc(w.goal)}</p>` : ''}
    ${box('Ce que tu as vu cette semaine', '🗂️', day.lessons.map((l) => `<details><summary>${esc(l.title)}</summary><ul>${l.keyPoints.map((k) => `<li>${md(k)}</li>`).join('')}</ul></details>`).join('') || '<p class="muted">Aucune leçon cette semaine.</p>')}
    <div class="card"><div class="box-title">✅ Quizz de la semaine</div><div id="q"></div></div>
    <div class="card"><div class="box-title">💡 Réflexion de la semaine</div>${reflection(wk, "Qu'as-tu appris cette semaine qui t'a surpris ? Ton opinion a-t-elle bougé sur un sujet ?")}</div>
    <div class="row wrap"><button class="btn big ${sessionDone(day) ? 'green' : ''}" id="val">${sessionDone(day) ? '✓ Bilan terminé' : 'Valider mon bilan'}</button>
    ${sessionDone(day) && pendingDays()[0] ? `<a class="btn big" href="#/${pendingDays()[0].kind}/${pendingDays()[0].key}">Séance suivante →</a><span class="muted small">Encore ${pendingDays().length} pour être à jour</span>` : ''}</div>`;
  // Quizz du bilan : mêmes 10 questions et réponses gardées tant que le bilan n'est pas validé.
  const wkey = 'weekly:' + key; let wrun = runOf(wkey);
  if (!wrun || !Array.isArray(wrun.ids)) { wrun = S.runs[wkey] = { ids: shuffle(day.lessons.flatMap(itemsOf)).slice(0, 10).map((it) => it.id), q: {} }; save(); }
  quizRunner(document.getElementById('q'), wrun.ids.map(itemById).filter(Boolean), { showSource: true, state: wrun.q });
  bindJournal($view);
  document.getElementById('val').onclick = () => { completeSession(day); endRun(wkey); viewWeekly(key); };
}

/* ---------- Glossaire ----------
   Les mots viennent du vocabulaire des fiches (data.js) ; glossary.js ajoute des citations sourcées et des schémas.
   Dans les fiches et les séances, la première occurrence de chaque mot renvoie vers sa définition. */
const glossSlug = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Catégories « Candidats » et « Méthode » retirées du glossaire (02/12/2026, jugées peu pertinentes) : leurs mots sont rangés ailleurs.
const GL_MOVE = { tripartition: 'Idées politiques', ticket: 'Idées politiques', 'gauche réformiste': 'Idées politiques', horizons: 'Idées politiques',
  parrainage: 'Institutions', constituante: 'Institutions', investiture: 'Institutions', 'contrat de coalition': 'Institutions', 'profession de foi': 'Institutions', "marge d'erreur": 'Société' };
const glDisc = (k, d) => GL_MOVE[k] || (d === 'Droit' ? 'Institutions' : d === 'Candidats' || d === 'Méthode' ? 'Idées politiques' : d);
const GLOSS = (() => {
  const m = new Map();
  C.lessons.forEach((l) => (l.terms || []).forEach((t) => {
    const k = t.term.trim().toLowerCase();
    if (!m.has(k)) m.set(k, { term: t.term.trim(), def: t.definition, slug: glossSlug(t.term), disc: glDisc(k, l.discipline), lessons: [] });
    if (!m.get(k).lessons.includes(l)) m.get(k).lessons.push(l);
  }));
  // Mots ajoutés à la main (glossary.js › terms) : absents des fiches, rattachés aux fiches du même sujet.
  ((window.GLOSS_EXTRA || {}).terms || []).forEach((t) => {
    const k = t.term.trim().toLowerCase();
    if (!m.has(k)) m.set(k, { term: t.term.trim(), def: t.definition, src: t.source, img: t.img, credit: t.credit, nolink: !!t.nolink, slug: glossSlug(t.term), disc: glDisc(k, t.discipline), extra: true, lessons: (t.lessons || []).map((id) => C.lessons.find((l) => l.id === id)).filter(Boolean) });
  });
  // Personnalités (personnalites.js) : fiche biographique, triée par nom de famille.
  (window.PERSONNES || []).forEach((p) => {
    const k = p.name.toLowerCase();
    if (!m.has(k)) m.set(k, { term: p.name, def: p.role, slug: glossSlug(p.name), disc: 'Personnalités', person: p, sort: p.sort, lessons: [] });
  });
  const key = (g) => g.sort || g.term;
  return [...m.entries()].map(([k, v]) => ({ key: k, ...v })).sort((a, b) => key(a).localeCompare(key(b), 'fr', { sensitivity: 'base' }));
})();
const glossBySlug = Object.fromEntries(GLOSS.map((g) => [g.slug, g]));
// Formes recherchées dans le texte : « Salaire brut / net » → « salaire brut », « net » est trop vague et ignoré ; les parenthèses sont retirées.
const glossForms = (g) => g.term.replace(/\s*\(.*?\)\s*/g, ' ').split(/\s*\/\s*/).map((x) => x.trim()).filter((x) => x.length >= 3);
const GLOSS_RX = GLOSS.filter((g) => !g.nolink).map((g) => ({ g, rx: new RegExp(`(?<![\\p{L}\\p{N}])(${glossForms(g).map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}])`, 'iu') }))
  .filter((x) => glossForms(x.g).length).sort((a, b) => b.g.term.length - a.g.term.length);
function glossLink(root) {
  if (!root) return;
  const done = new Set();
  const nodes = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest('a, h1, h2, h3, .box-title, figure, button, .tag, .src-list, textarea, .gl-link, .promo, .row, .muted') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    let n = node;
    for (const { g, rx } of GLOSS_RX) {
      if (done.has(g.slug) || !n || !n.parentNode) continue;
      const m = rx.exec(n.nodeValue); if (!m) continue;
      done.add(g.slug);
      const after = n.splitText(m.index); const rest = after.splitText(m[0].length);
      const a = document.createElement('a'); a.className = 'gl-link'; a.href = `#/glossaire/${g.slug}`; a.title = glLocked(g) ? 'Définition réservée aux membres premium' : g.def; a.textContent = after.nodeValue;
      after.replaceWith(a); n = rest; // on continue la recherche dans la suite du texte
    }
  });
}
/** Texte de recherche : minuscules, sans accents ; « 49-3 », « 49,3 » ou « 49 3 » s'écrivent « 49.3 ». */
const glNorm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').replace(/(\d)\s*[-,.\s]\s*(\d)/g, '$1.$2').replace(/\s+/g, ' ');
/** Pertinence d'une entrée : nom exact > début du nom > mot du nom > nom qui contient > texte qui contient ; 0 = pas trouvé. */
const glScore = (e, v) => {
  const t = e.dataset.term, x = e.dataset.text, w = new RegExp(`(^|[^a-z0-9])${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  if (t === v || t.replace(/\s*\(.*?\)/g, '') === v) return 100;
  if (t.startsWith(v)) return 80;
  if (w.test(t)) return 70;
  if (t.includes(v)) return 50;
  if (x.includes(v)) return w.test(x) ? 20 : 10;
  const words = v.split(' ').filter((s) => s.length > 1);
  return words.length > 1 && words.every((s) => x.includes(s)) ? 5 : 0;
};
// Émoji de chaque catégorie du glossaire (04/12/2026).
const GL_CAT_ICON = { 'Personnalités': '👤', Histoire: '📜', Institutions: '🏛️', 'Idées politiques': '💡', 'Économie': '💶', 'Société': '👥', 'Écologie': '🌱', International: '🌍' };
const GL_CATS = ['Personnalités', 'Histoire', 'Institutions', 'Idées politiques', 'Économie', 'Société', 'Écologie', 'International'];
const GL_COLOR = (d) => (d === 'Personnalités' ? '#37474f' : DISC_COLORS[d] || '#5f6b7a');
function viewGlossary(slug) {
  const X = window.GLOSS_EXTRA || { quotes: {}, diagrams: {} };
  const cats = GL_CATS.map((d) => ({ d, n: GLOSS.filter((g) => g.disc === d).length })).filter((c) => c.n);
  const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  const person = (p) => `<div class="gl-person">
      ${p.img ? `<figure class="gl-photo"><img src="${esc(p.img)}" alt="${esc(p.name)}" loading="lazy"><figcaption>${esc(p.credit.by)}${p.credit.lic ? ` · <a href="${esc(p.credit.url)}" target="_blank" rel="noopener">${esc(p.credit.lic)}</a>` : ''}</figcaption></figure>` : ''}
      <div class="gl-pbody"><p class="gl-dates">${(() => { const e = p.fem || /^(Simone|Édith|Élisabeth|Marine)\b/.test(p.name) ? 'e' : '', d = (x) => (/^\d{3,4}$/.test(x) ? `en ${x}` : `le ${x}`);
        return `${p.born ? `Né${e} ${esc(d(p.born))}` : ''}${p.died ? ` · mort${e} ${esc(d(p.died))}` : ''}`; })()}</p>
      <p class="gl-def"><b>${esc(p.role)}</b></p><p>${esc(p.bio)}</p>
      <h3 class="gl-facts-t">Faits importants</h3><ul class="gl-facts">${p.faits.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      </div></div>`;
  const entry = (g) => {
    const qt = X.quotes[g.key], dg = X.diagrams[g.key], D = window.DIAGRAMS && window.DIAGRAMS.all, p = g.person;
    if (glLocked(g)) return `<article class="card gl-entry gl-locked" id="gl-${g.slug}" data-cat="${esc(g.disc)}" data-term="${esc(glNorm(g.term))}" data-text="${esc(glNorm(g.term))}" style="--pc:${GL_COLOR(g.disc)}" hidden>
      <div class="gl-head"><h2>${esc(g.term)}</h2><span class="qpill" style="--pc:${GL_COLOR(g.disc)}">🔒 ${esc(g.disc)}</span></div>${premiumLock(p ? 'Fiche biographique' : 'Définition', true)}</article>`;
    const more = (window.GLOSS_MORE || {})[g.term.trim().toLowerCase()] || [];
    const text = p ? [p.name, p.role, p.bio, ...p.faits].join(' ') : g.term + ' ' + g.def + ' ' + more.join(' ');
    return `<article class="card gl-entry${p ? ' gl-pers' : ''}" id="gl-${g.slug}" data-cat="${esc(g.disc)}" data-term="${esc(glNorm(g.term))}" data-text="${esc(glNorm(text))}" style="--pc:${GL_COLOR(g.disc)}" hidden>
      <div class="gl-head"><h2>${esc(g.term)}</h2><span class="qpill" style="--pc:${GL_COLOR(g.disc)}">${esc(g.disc)}</span></div>
      ${p ? person(p) : g.img ? `<div class="gl-person"><figure class="gl-photo"><img src="${esc(g.img)}" alt="${esc(g.term)}" loading="lazy"><figcaption>${esc(g.credit.by)}${g.credit.lic ? ` · <a href="${esc(g.credit.url)}" target="_blank" rel="noopener">${esc(g.credit.lic)}</a>` : ''}</figcaption></figure><div class="gl-pbody"><p class="gl-def">${esc(g.def)}</p>${more.map((x) => `<p class="gl-more">${esc(x)}</p>`).join('')}</div></div>` : `<p class="gl-def">${esc(g.def)}</p>${more.map((x) => `<p class="gl-more">${esc(x)}</p>`).join('')}`}
      ${qt ? `<blockquote class="gl-quote">« ${esc(qt.text)} »<footer>${esc(qt.author)} · <a href="${esc(qt.source.url)}" target="_blank" rel="noopener">${esc(qt.source.name)}</a></footer></blockquote>` : ''}
      ${dg && D && D[dg] ? `<details class="gl-diagram"><summary>📊 Voir le schéma</summary>${D[dg]()}</details>` : ''}
      ${g.lessons.length ? `<p class="gl-seen muted small">${g.extra ? 'Pour aller plus loin' : 'Vu dans'} : ${g.lessons.map((l) => `<a href="#/lesson/${l.id}">${esc(l.title)}</a>`).join(' · ')}</p>` : ''}</article>`;
  };
  $view.innerHTML = `<h1>📖 Glossaire</h1>
    <p class="page-lead">ⓘ ${GLOSS.filter((g) => !g.person).length} mots et ${GLOSS.filter((g) => g.person).length} personnalités pour comprendre la vie politique. Définitions établies à partir de sources officielles et encyclopédiques : Encyclopédie et Dictionnaire Larousse, INSEE, service-public.gouv.fr, vie-publique.fr, Conseil constitutionnel, Légifrance ; photos : Wikimedia Commons (auteur et licence sous chaque photo).</p>
    <input type="search" id="gl-search" class="gl-search" placeholder="Chercher un mot ou une personnalité parmi ${GLOSS.length} (ex. 49.3, laïcité, de Gaulle…)" aria-label="Chercher dans le glossaire">
    <div class="gl-cats"><button type="button" class="gl-cat gl-all" data-cat="*" style="--pc:var(--accent)" aria-pressed="false"><span class="gc-ic" aria-hidden="true">📖</span><span class="gc-txt"><b>Toutes catégories</b><span>${plural(GLOSS.length, 'entrée')}</span></span></button>${cats.map((c) => `<button type="button" class="gl-cat" data-cat="${esc(c.d)}" style="--pc:${GL_COLOR(c.d)}" aria-pressed="false"><span class="gc-ic" aria-hidden="true">${GL_CAT_ICON[c.d] || '📌'}</span><span class="gc-txt"><b>${esc(c.d)}</b><span>${plural(c.n, c.d === 'Personnalités' ? 'fiche' : 'mot')}</span></span>${!PREMIUM && GL_LOCKED.has(c.d) ? '<span class="gc-lock" title="Réservé aux membres premium">🔒</span>' : ''}</button>`).join('')}</div>
    <p class="gl-count muted small" hidden></p>
    <div class="gl-list">${GLOSS.map(entry).join('')}</div>
    <p class="gl-empty muted" hidden>Aucun résultat.</p>`;
  const search = document.getElementById('gl-search');
  const tiles = [...$view.querySelectorAll('.gl-cat')], entries = [...$view.querySelectorAll('.gl-entry')];
  const count = $view.querySelector('.gl-count'), empty = $view.querySelector('.gl-empty'), list = $view.querySelector('.gl-list');
  let cat = null; // null = rien d'affiché, '*' = toutes catégories
  const show = () => {
    const v = glNorm(search.value.trim());
    tiles.forEach((t) => { const on = t.dataset.cat === cat; t.classList.toggle('on', on); t.setAttribute('aria-pressed', on); });
    let n = 0;
    entries.forEach((e) => { const inCat = !cat || cat === '*' || e.dataset.cat === cat; const ok = v ? inCat && glScore(e, v) > 0 : !!cat && inCat; e.hidden = !ok; if (ok) n++; });
    // Résultats rangés par pertinence pendant une recherche (le mot ou le nom lui-même d'abord), sinon ordre alphabétique.
    const order = v ? [...entries].sort((a, b) => glScore(b, v) - glScore(a, v) || entries.indexOf(a) - entries.indexOf(b)) : entries;
    order.forEach((e) => list.appendChild(e));
    const active = !!(v || cat), label = cat && cat !== '*' ? cat : 'Toutes catégories';
    count.hidden = !active || !n;
    count.textContent = v ? `${plural(n, 'résultat')}${cat && cat !== '*' ? ` dans ${cat}` : ''}` : `${label} · ${plural(n, 'entrée')}`;
    empty.hidden = !active || n > 0;
  };
  search.addEventListener('input', show);
  tiles.forEach((t) => t.addEventListener('click', () => { cat = cat === t.dataset.cat ? null : t.dataset.cat; show(); if (cat) count.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  // Arrivée depuis un lien d'une fiche : on ouvre la catégorie du mot et on le met en évidence.
  if (slug && glossBySlug[slug]) {
    cat = glossBySlug[slug].disc; show();
    setTimeout(() => { const el = document.getElementById(`gl-${slug}`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('gl-hit'); } }, 30);
  }
}

/** Page introuvable (adresse d'une fiche, d'une séance ou d'un candidat qui n'existe plus). */
function notFound() {
  $view.innerHTML = `<div class="card lock-card">${window.PERSO ? `<div class="pz-mini pz-lost">${PERSO.svg('moussa', { tel: false })}</div>` : '<div class="lock-ic">🔎</div>'}<h1>Page introuvable</h1><p class="muted">Cette page n’existe pas ou plus.</p><div class="row wrap" style="justify-content:center;gap:10px"><a class="btn" href="#/today">Aujourd’hui</a><a class="btn secondary" href="#/program">Mes fiches</a></div></div>`;
}
/* ---------- Contenu protégé (Supabase, fonction « content ») ----------
   Le texte des fiches (sauf la fiche libre), leur audio et le schéma des Institutions ne sont plus dans les fichiers publics :
   le serveur ne les envoie qu'aux comptes premium, ou dans la limite de 5 fiches nouvelles par semaine. */
const PATCHED = {};
const CONTENT_URL = 'https://vlemqipgcpdqvjkdtrpl.supabase.co/functions/v1/content';
const lessonLoaded = (l) => Array.isArray(l.body) && l.body.length > 0;
async function contentGet(kind, key) {
  const headers = { 'Content-Type': 'application/json', apikey: SUPA.key };
  try { const t = sb && (await sb.auth.getSession()).data.session; if (t && t.access_token) headers.Authorization = 'Bearer ' + t.access_token; } catch (_) {}
  const r = await fetch(CONTENT_URL, { method: 'POST', headers, body: JSON.stringify({ action: 'get', kind, key }) });
  let j = {}; try { j = await r.json(); } catch (_) {}
  return { ok: r.ok && !!j.data, data: j.data, locked: j.locked || (r.ok ? '' : 'erreur') };
}
/** Charge le texte et l'audio d'une fiche si besoin. Renvoie '' si c'est bon, sinon la raison ('quota', 'premium', 'erreur'). */
async function ensureLesson(l) {
  if (lessonLoaded(l)) return '';
  try {
    const r = await contentGet('lesson', l.id);
    if (!r.ok) return r.locked || 'erreur';
    l.body = r.data.body || []; l.debate = r.data.debate || '';
    const pt = PATCHED[l.id]; if (pt) { if (pt.body) l.body = pt.body; if (pt.debate) l.debate = pt.debate; }
    if (r.data.audio) (window.AUDIO = window.AUDIO || {})[l.id] = r.data.audio;
    delete waveCache[l.id];
    return '';
  } catch (_) { return 'erreur'; }
}
const contentErrorHtml = (why, title) => why === 'quota'
  ? premiumLock('Tu as atteint tes ' + FREE_PER_WEEK + ' fiches de la semaine')
  : why === 'premium' ? premiumLock(title || 'Contenu réservé aux membres premium')
  : '<div class="card"><p>Le contenu n’a pas pu être chargé. Vérifie ta connexion à Internet, puis recharge la page.</p></div>';
function viewLesson(id) {
  const l = lessonById[id]; if (!l) return notFound();
  if (canRead(l) && !lessonLoaded(l)) {
    $view.innerHTML = `<h1>${esc(l.title)}</h1><p class="page-lead">ⓘ Chargement de la fiche…</p>`;
    ensureLesson(l).then((why) => { if (!(location.hash || '').startsWith('#/lesson/' + id)) return;
      if (!why) viewLesson(id); else $view.innerHTML = `<h1>${esc(l.title)}</h1><p class="page-lead">ⓘ ${esc(l.teaser || '')}</p>${contentErrorHtml(why)}`; });
    return;
  }
  // Fiche lue depuis « Apprendre » : la fiche seule (le quizz et « Et toi ? » sont dans les séances du parcours et la révision).
  if (!canRead(l)) {
    $view.innerHTML = `<h1>${esc(l.title)}</h1><p class="page-lead">ⓘ ${esc(l.teaser || '')}</p>
      ${premiumLock('Cette fiche n’est pas encore débloquée')}
      <p class="muted small">Elle s’ouvre aussi quand tu la fais dans ton parcours (bouton « Continuer » de la page <a href="#/today">Aujourd’hui</a>, ${FREE_PER_WEEK} fiches par semaine).</p>`;
    return;
  }
  const d = lessonDay(l);
  if (!isDone(l)) {
    if (S.reading !== l.id) { S.reading = l.id; save(); }
    // Fiche ouverte mais pas encore validée : la valider débloque la suivante (dans la limite hebdomadaire sans premium).
    $view.innerHTML = lessonContent(l) + `
    <div class="row wrap" style="gap:10px"><button class="btn big" id="validate">✓ J’ai lu cette fiche : la valider</button></div>${promoCard(true)}`;
    glossLink($view);
    document.getElementById('validate').onclick = () => {
      if (d && d.lessons.every((x) => x === l || isDone(x))) completeSession(d); else markDone([l]);
      const n = nextLesson();
      toast(n && canRead(n) ? `✓ Fiche validée · « ${n.title} » est débloquée` : n ? `✓ Fiche validée · limite de ${FREE_PER_WEEK} fiches cette semaine atteinte` : '✓ Fiche validée');
      viewLesson(id);
    };
    return;
  }
  $view.innerHTML = lessonContent(l) + `
    <div class="row wrap" style="gap:10px"><span class="btn big green" aria-disabled="true">✓ Fiche validée</span>${d ? `<a class="btn big secondary" href="#/session/${d.key}">↻ Refaire la séance (fiche + quizz)</a>` : ''}</div>${promoCard(true)}`;
  glossLink($view);
}

function viewReview() {
  const load = () => {
    const all = C.lessons.flatMap(allItemsOf), items = ankiOrder(all), t = keyOf(today());
    const due = all.filter((it) => S.memory[it.id] && S.memory[it.id].due <= t).length, fresh = all.filter((it) => !S.memory[it.id]).length;
    const seen = unlocked().length, voc = all.filter((it) => it.kind === 'term').length;
    $view.innerHTML = `<h1>🔁 Révision (répétition espacée)</h1>
      <p class="muted"><strong>${all.length} questions disponibles</strong> sur les ${C.lessons.length} fiches du site (dont ${voc} de vocabulaire) · ${due} à revoir aujourd'hui · ${fresh} jamais vues.
      Les questions à revoir passent en premier, puis les nouvelles${seen ? ` (d'abord celles ${seen > 1 ? `des ${seen} fiches déjà vues` : 'de la fiche déjà vue'})` : ''}, puis les mieux sues. Une erreur revient quelques questions plus loin : la série continue jusqu'à ce que tu les aies toutes réussies. Tu peux t'arrêter quand tu veux.</p>
      <div class="card" id="q"></div><div class="row"><button class="btn secondary" id="stop">Arrêter et voir le bilan</button><button class="btn secondary" id="again">Recommencer</button></div>`;
    const q = document.getElementById('q');
    quizRunner(q, items, { showSource: true, untilAll: true, onFinish: () => { document.getElementById('stop').hidden = true; } });
    document.getElementById('stop').onclick = () => { q._finish(); };
    document.getElementById('again').onclick = load;
  };
  load();
}

let programQuery = '';
/* « Mes fiches » (ex-« Ma progression ») : les fiches rangées par thème (chacun démarre le parcours à une date différente).
   Les fiches validées dans le parcours sont en vert et consultables ; les autres sont grisées et bloquées. */
function viewProgram() {
  const nOk = C.lessons.filter(canRead).length, total = C.lessons.length;
  const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12h14M12.5 5.5 19 12l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  $view.innerHTML = `<h1>📚 Mes fiches</h1>
    <p class="page-lead">ⓘ Toutes les fiches, rangées par thème. Celles que tu as validées dans ton parcours sont consultables à tout moment.</p>
    ${premLook() ? `<p class="prem-count"><strong>${total}</strong> fiches</p>` : `<section class="unlock-card">
      <div class="uc-count"><span class="uc-num">${nOk}<small>/${total}</small></span><span>fiche${nOk > 1 ? 's' : ''} débloquée${nOk > 1 ? 's' : ''}</span></div>
      <div class="uc-text"><h2>🔓 Comment débloquer les fiches ?</h2>
        <p><strong>Les fiches grises</strong> 🔒 se débloquent au fil de ton parcours. Pour accéder à toutes les fiches dès maintenant, tu peux cliquer sur le lien ci-dessous.</p>
        <div class="uc-actions"><a class="go-btn" href="#/parcours">${started() ? 'Continuer mon parcours' : 'Commencer mon parcours'}${ARROW}</a><a class="btn uc-book" href="soutenir.html">⭐ Débloquer tout le site</a></div></div>
    </section>`}
    <div class="search-wrap"><input type="text" class="search" id="search" placeholder="🔎 Rechercher une notion (ex. 49.3, dette, laïcité…)" value="${esc(programQuery)}">
      <button type="button" class="search-clear" id="search-clear" aria-label="Effacer la recherche" title="Effacer"${programQuery ? '' : ' hidden'}>×</button></div>
    <div id="plist"></div>`;
  const list = document.getElementById('plist');
  const draw = () => {
    const q = programQuery.trim().toLowerCase();
    if (q) {
      const hits = C.lessons.filter((l) => (l.title + ' ' + l.body.join(' ') + ' ' + (l.terms || []).map((t) => t.term).join(' ')).toLowerCase().includes(q));
      list.innerHTML = `<div class="card">${hits.map(lessonRow).join('') || '<p class="muted">Aucun résultat.</p>'}</div>`; return;
    }
    // Un bloc par thème ; ceux qui contiennent une fiche débloquée sont ouverts.
    list.innerHTML = `<p class="plist-hint">${C.modules.length} thèmes · les fiches débloquées sont cochées ✓</p>` + C.modules.map((m) => {
      const ls = C.lessons.filter((l) => l.module === m.id), ok = ls.filter(isDone).length;
      return `<details class="card chapter"${ok ? ' open' : ''}><summary><span class="grow"><strong>${esc(m.title)}</strong><br><span class="muted small">${esc(m.subtitle)}</span></span>
        <span class="muted small nowrap" data-lessons="${ls.map((l) => l.id).join(',')}">${ok}/${ls.length} fiches</span></summary>${ls.map(lessonRow).join('')}</details>`;
    }).join('');
  };
  draw();
  const s = document.getElementById('search');
  const clr = document.getElementById('search-clear');
  s.oninput = () => { programQuery = s.value; clr.hidden = !s.value; draw(); };
  clr.onclick = () => { s.value = ''; programQuery = ''; clr.hidden = true; draw(); s.focus(); };
  s.onkeydown = (e) => { if (e.key === 'Escape' && s.value) { e.preventDefault(); clr.onclick(); } };
}

let candMode = 'list', candTheme = K.themes[0].id;
/* Page détaillée : ce que pense un candidat sur un thème (sources vérifiables uniquement). */
const DET = window.DETAILS || { cand: {}, themeLinks: {} };
const KIND = { programme: ['📄', 'Programme officiel'], interview: ['🎙️', 'Interview'], video: ['🎬', 'Vidéo'], article: ['📰', 'Article'], comparatif: ['⚖️', 'Comparatif'] };
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return ''; } };
function linkItem(l) {
  const [ic, lab] = KIND[l.k] || KIND.article;
  return `<a class="src-link" href="${esc(l.url)}" target="_blank" rel="noopener"><span class="src-ic">${ic}</span><span><strong>${esc(l.t)}</strong><small>${esc(lab)} · ${esc(l.src)}${l.date ? ' · ' + esc(l.date) : ''} · ${esc(hostOf(l.url))} ↗</small></span></a>`;
}
/* Source datée de chaque position (15/12/2026) : update.json › candidates.candidates[].positionSources = { thème: [{ t, src, url, date (AAAA-MM-JJ ou AAAA-MM) | seen }] }.
   Dans la page Candidats : nom du média et date seulement, sans lien ; les liens sont dans la page détaillée d’une position. */
const posSrcs = (c, tid) => ((c.positionSources || {})[tid] || []).filter((x) => x && x.url && x.src);
function srcDate(x) {
  const d = String(x.date || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return parseKey(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  if (/^\d{4}-\d{2}$/.test(d)) return parseKey(d + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return x.seen && /^\d{4}-\d{2}-\d{2}$/.test(x.seen) ? 'consulté le ' + parseKey(x.seen).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}
const srcNote = (c, tid) => { const a = posSrcs(c, tid)[0]; return a ? `<span class="pos-src">Source : ${esc(a.src)}${srcDate(a) ? ', ' + esc(srcDate(a)) : ''}</span>` : ''; };
function positionDetail(c, th) {
  const d = (DET.cand[c.id] || {}), td = (d.themes || {})[th.id] || { points: [], links: [] };
  const fams = [...new Set(K.candidates.map((x) => x.family))], fi = fams.indexOf(c.family);
  const idx = K.candidates.indexOf(c), prev = K.candidates[(idx - 1 + K.candidates.length) % K.candidates.length], next = K.candidates[(idx + 1) % K.candidates.length];
  const links = (td.links || []).concat(c.programUrl && !(d.general || []).some((l) => l.k === 'programme') ? [{ t: `Site officiel de ${c.name}`, src: c.party, url: c.programUrl, k: 'programme' }] : [], d.general || []);
  const seen = new Set(), uniqLinks = links.filter((l) => !seen.has(l.url) && seen.add(l.url));
  return `<div class="pos-nav"><a class="cand-backlink" href="#/candidates/programmes">‹ Programmes</a>
      <span class="pos-pn"><a href="#/position/${prev.id}/${th.id}">‹ ${esc(prev.name)}</a><a href="#/position/${next.id}/${th.id}">${esc(next.name)} ›</a></span></div>
    <div class="pos-top fam-${fi}">${avatar(c, 72)}<div><div class="pos-theme">${themeIcon(th.id)} ${esc(th.title)}</div><h2>${esc(c.name)}</h2><span class="muted small">${esc(c.party)} · <span class="fam-label">${esc(c.family)}</span></span></div>
      <a class="btn secondary small-btn" style="margin-left:auto" href="#/candidate/${c.id}">Toutes ses positions</a></div>
    <div class="chips" style="margin:12px 0">${K.themes.map((t) => `<a class="chip ${t.id === th.id ? 'on' : ''}" href="#/position/${c.id}/${t.id}"><span class="ci">${themeIcon(t.id)}</span> <span>${esc(t.title)}</span></a>`).join('')}</div>
    <div class="pos-cols">
      <section class="qcol"><h3>📌 En résumé</h3><p class="pos-sum ${c.positions[th.id] ? '' : 'muted'}">${esc(c.positions[th.id] || 'Pas encore de position précise connue sur ce thème.')}</p>
        ${posSrcs(c, th.id).length ? `<ul class="pos-srcs">${posSrcs(c, th.id).map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.t)} ↗</a><small>${esc(x.src)}${srcDate(x) ? ' · ' + esc(srcDate(x)) : ''}</small></li>`).join('')}</ul>` : ''}
        <h3 style="margin-top:14px">🗣️ Ce qu'il ou elle propose</h3>
        ${(td.points || []).length ? `<ul class="pos-points">${td.points.map((p) => `<li>${esc(p.text)} <a class="src-tag" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.src)} ↗</a></li>`).join('')}</ul>`
          : '<p class="muted small">Aucune proposition détaillée et sourcée n\'a encore été trouvée sur ce thème. Cette page est complétée automatiquement dès qu\'une source fiable paraît (programme, interview, article).</p>'}</section>
      <section class="qcol"><h3>🔎 Programme, interviews et articles</h3>
        ${uniqLinks.length ? `<div class="src-list">${uniqLinks.map(linkItem).join('')}</div>` : '<p class="muted small">Pas encore de lien vérifié.</p>'}
        ${(DET.themeLinks[th.id] || []).length ? `<h3 style="margin-top:16px">⚖️ Comparer avec les autres candidats</h3><div class="src-list">${DET.themeLinks[th.id].map(linkItem).join('')}</div>` : ''}</section>
    </div>
    <p class="muted tiny" style="margin-top:12px">ⓘ Seules des sources publiques et vérifiables sont citées (programmes officiels, médias, institutions). Les liens s'ouvrent sur le site d'origine. Informations au ${esc(new Date((DET.updatedAt || K.updatedAt)).toLocaleDateString('fr-FR'))}, mises à jour chaque jour. Une erreur ? <a href="mailto:contact@choisir1candidat.fr">Signale-la</a>.</p>`;
}
function viewPosition(arg) {
  const [cid, tid] = String(arg || '').split('/');
  const c = K.candidates.find((x) => x.id === cid), th = K.themes.find((t) => t.id === tid);
  if (!c || !th) return notFound();
  candMode = 'compare'; candTheme = th.id; viewCandidates(null, { c, th });
}

// Candidats qui ont renoncé (04/12/2026) : un candidat avec fiche porte « withdrawn » (texte court : « a renoncé le 12 déc. 2026 ; soutient X »),
// « withdrawnDate » (AAAA-MM-JJ) et « withdrawnUrl » (source) ; les autres sont dans K.withdrawn ({ name, party, note, date, url }).
const isOut = (c) => !!(c && c.withdrawn);
const runningCands = () => K.candidates.filter((c) => !isOut(c));
const outList = () => [...K.candidates.filter(isOut).map((c) => ({ name: c.name, party: c.party, note: c.withdrawn, date: c.withdrawnDate, url: c.withdrawnUrl, id: c.id })),
  ...(K.withdrawn || []).filter((o) => o && o.name)].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
const outRecent = () => outList().filter((o) => /^\d{4}-\d{2}-\d{2}$/.test(o.date || '') && (today() - parseKey(o.date)) / 864e5 <= 45);
const outBadge = '<span class="out-badge">A renoncé</span>';
// L'onglet ouvert est gardé dans l'adresse (04/12/2026) : #/candidates (fiches) ou #/candidates/programmes/<thème>, pour le retrouver en rechargeant la page.
// Comparateur face à face (duel.js) : état gardé pendant la visite ; pages « programmes » statiques par thème (outils/pages_seo.py › THEME_PAGES).
let duelState = { a: null, b: null, t: '' };
const PROG_SLUG = { economie: 'impots-budget-dette', travail: 'retraites-salaires-travail', immigration: 'immigration', securite: 'securite-justice', services: 'sante-ecole',
  ecologie: 'ecologie-energie', europe: 'europe', international: 'defense-international', institutions: 'institutions-democratie' };
function viewCandidates(sel, pos) {
  if (typeof sel === 'string' || (sel === undefined && !pos)) { const [m, th, ...more] = String(sel || '').split('/'); candMode = m === 'programmes' ? 'compare' : m === 'comparateur' ? 'duel' : 'list';
    if (m === 'comparateur') duelState = { a: th || null, b: more[0] || null, t: more[1] || '' }; else if (th && K.themes.some((t) => t.id === th)) candTheme = th; sel = null; }
  const tab = (id, label) => `<button data-mode="${id}" class="tab ${candMode === id ? 'on' : ''}">${label}</button>`;
  let h = `<h1>🗳️ Candidats et programmes</h1><details class="disclaimer"><summary class="muted small">ⓘ Positions estimées d'après les déclarations publiques · mises à jour chaque jour · données au ${esc(new Date(K.updatedAt).toLocaleDateString('fr-FR'))}</summary><p class="muted small">${esc(K.disclaimer)}</p></details>
    <div class="tabs">${tab('list', `👤 Fiches des candidats (${K.officialCount || runningCands().length + (K.others || []).length})`)}${tab('compare', PREMIUM ? '📋 Programmes' : '🔒 Programmes')}${tab('duel', '⚖️ Comparateur')}</div>`;
  if (!PREMIUM && (pos || (!sel && candMode === 'compare'))) {
    h += premiumLock('Les programmes des candidats thème par thème sont réservés aux membres premium');
  } else if (!sel && !pos && candMode === 'duel') {
    h += '<div id="duel-app"></div>';
  } else if (pos) {
    h += `<div class="cand-panel">${positionDetail(pos.c, pos.th)}</div>`;
  } else if (sel) {
    h += `<div class="cand-panel">${candidateDetail(sel)}</div>`;
  } else if (candMode === 'list') {
    // Une colonne par famille politique, de la gauche à la droite.
    const fams = [...new Set(K.candidates.map((c) => c.family))];
    // --nrows : titre + le plus grand nombre de candidats d'une famille ; les colonnes partagent ces lignes (photos alignées).
    const nrows = 1 + Math.max(...fams.map((f) => K.candidates.filter((c) => c.family === f).length));
    const rec = outRecent();
    if (rec.length) h += `<div class="out-alert out-hero" role="status"><span class="out-ic" aria-hidden="true">🚪</span><div class="oa-body"><span class="oa-kicker">${rec.length > 1 ? 'Derniers retraits' : 'Dernier retrait'}</span>
      ${rec.map((o) => `<span class="oa-item"><b class="oa-name">${esc(o.name)}</b>${o.party ? `<span class="oa-party">${esc(o.party)}</span>` : ''}<span class="oa-note">${esc(o.note || 'a renoncé')}</span></span>`).join('')}</div></div>`;
    h += `<div class="fam-cols" style="--nfam:${fams.length};--nrows:${nrows}">${fams.map((f, i) => `<section class="fam-col fam-${i}"><h3>${esc(f)}</h3>${K.candidates.filter((c) => c.family === f).sort((a, b) => isOut(a) - isOut(b)).map((c) =>
      `<a class="cand-mini${isOut(c) ? ' is-out' : ''}" href="#/candidate/${c.id}">${avatar(c, 46)}<span><strong>${esc(c.name)}</strong><small>${esc(c.party)}</small>${isOut(c) ? outBadge : ''}</span></a>`).join('')}</section>`).join('')}</div>`;
    const outs = outList();
    if (outs.length) h += `<section class="out-sec"><h3>🚫 Ils ont renoncé (${outs.length})</h3><p class="muted small">Ces personnalités s’étaient déclarées puis ont retiré leur candidature : elles ne seront pas sur le bulletin de vote.</p>
      <ul class="out-grid">${outs.map((o) => `<li>${o.id ? `<a href="#/candidate/${o.id}"><strong>${esc(o.name)}</strong></a>` : `<strong>${esc(o.name)}</strong>`}${o.party ? `<small>${esc(o.party)}</small>` : ''}<span class="out-note">${esc(o.note || 'a renoncé')}</span></li>`).join('')}</ul></section>`;
    // Règle 2 : les autres candidats déclarés (ni parti au Parlement, ni testés dans les sondages) sont simplement listés.
    const others = (K.others || []).filter((o) => o && o.name);
    if (others.length) h += `<section class="others"><h3>Autres candidats déclarés</h3>${(() => { let d = ''; try { const x = parseKey(String(K.updatedAt).slice(0, 10)), n = x.getDate(); d = `${n === 1 ? '1er' : n} ${x.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`; } catch (_) {} return `<p class="muted small">Liste des candidats déclarés à date du ${d}.${K.othersNote ? ' ' + esc(K.othersNote) : ''}</p>`; })()}
      <ul>${others.map((o) => `<li><strong>${esc(o.name)}</strong>${o.party ? ` · <span class="muted">${esc(o.party)}</span>` : ''}${o.note ? ` <span class="muted small">(${esc(o.note)})</span>` : ''}</li>`).join('')}</ul></section>`;
  } else {
    const th = K.themes.find((t) => t.id === candTheme) || K.themes[0];
    h += `<p class="muted small" style="margin:14px 0 6px">1. Choisis un thème <span class="swipe-hint">(fais glisser →)</span> :</p>
      <div class="chips">${K.themes.map((t) => `<button class="chip ${t.id === th.id ? 'on' : ''}" data-theme="${t.id}"><span class="ci">${themeIcon(t.id)}</span> <span>${esc(t.title)}</span></button>`).join('')}</div>
      <p class="muted small" style="margin:16px 0 6px">2. Compare les positions sur « <strong>${esc(th.title)}</strong> » :</p>
      <div class="compare-grid">${[...K.candidates].sort((a, b) => isOut(a) - isOut(b)).map((c) => { const p = c.positions[th.id], fi = [...new Set(K.candidates.map((x) => x.family))].indexOf(c.family);
        return `<a class="cmp-card fam-${fi} ${p ? '' : 'empty'}" href="#/position/${c.id}/${th.id}"><div class="row" style="gap:10px">${avatar(c, 40)}<div><strong>${esc(c.name)}</strong>${isOut(c) ? ' ' + outBadge : ''}<br><span class="muted small">${esc(c.party)}</span></div></div>
        <p>${esc(p || 'Position non encore précisée : à compléter quand le programme sera publié.')}</p>${p ? srcNote(c, th.id) : ''}</a>`; }).join('')}</div>`;
  }
  $view.innerHTML = h;
  const dEl = document.getElementById('duel-app');
  if (dEl && window.Duel) {
    const dpath = (st) => `comparateur/${st.a || ''}/${st.b || ''}${st.t ? '/' + st.t : ''}`.replace(/\/+$/, '');
    window.Duel.mount(dEl, { cands: runningCands(), themes: K.themes, icons: THEME_ICON, base: '',
      updated: (() => { try { return new Date(K.updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (_) { return ''; } })(),
      state: duelState, themeHref: (tid) => PROG_SLUG[tid] ? `programmes/${PROG_SLUG[tid]}.html` : '',
      shareUrl: (st) => `${location.origin}${location.pathname.replace(/index\.html$/, '')}comparateur/?a=${encodeURIComponent(st.a)}&b=${encodeURIComponent(st.b)}${st.t ? '&t=' + encodeURIComponent(st.t) : ''}`,
      onState: (st) => { duelState = st; history.replaceState(null, '', '#/candidates/' + dpath(st)); } });
  }
  $view.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => { candMode = b.dataset.mode; const h = candMode === 'compare' ? `#/candidates/programmes/${candTheme}` : candMode === 'duel' ? '#/candidates/' + `comparateur/${duelState.a || ''}/${duelState.b || ''}${duelState.t ? '/' + duelState.t : ''}`.replace(/\/+$/, '') : '#/candidates'; if (location.hash !== h) location.hash = h; else viewCandidates(null); });
  setTimeout(() => $view.querySelector('.chips .chip.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }), 0);
  $view.querySelectorAll('[data-theme]').forEach((b) => b.onclick = () => { candTheme = b.dataset.theme; history.replaceState(null, '', `#/candidates/programmes/${candTheme}`); const y = main.scrollTop; viewCandidates(null); main.scrollTop = y; });
}

const AGREE = ['Pas du tout', 'Plutôt pas', 'Neutre', 'Plutôt', 'Tout à fait'];
const THEME_ICON = { economie: '💶', travail: '💼', immigration: '🛂', securite: '🛡️', services: '🏥', ecologie: '🌱', europe: '🇪🇺', international: '🌍', institutions: '🏛️' };
const themeIcon = (id) => THEME_ICON[id] || '📌';
function candidateDetail(c) {
  const im = IMG.candidates[c.id], fi = [...new Set(K.candidates.map((x) => x.family))].indexOf(c.family);
  return `<a class="cand-backlink" href="#/candidates">‹ Tous les candidats</a><div class="cand-head fam-${fi}">${avatar(c, 110)}
      <div class="cand-id"><h1>${esc(c.name)}</h1><p class="cand-party">${esc(c.party)} · <span class="fam-label">${esc(c.family)}</span></p>${isOut(c) ? outBadge : `<span class="tag">${esc(c.status)}</span>`}
        ${c.programUrl ? ` <a class="small" href="${esc(c.programUrl)}" target="_blank" rel="noopener">Site officiel ↗</a>` : ''}</div>
      <p class="cand-bio">${esc(c.bio)}${im ? `<br><span class="muted tiny">${credit(im)}</span>` : ''}</p></div>
    ${isOut(c) ? `<div class="out-alert"><span class="out-ic" aria-hidden="true">🚫</span><div><strong>${esc(c.name)} ne se présente plus</strong><span class="out-line">${esc(c.withdrawn)}. Ses positions restent affichées pour mémoire.</span></div></div>` : ''}
    <div class="row between wrap" style="margin:18px 0 8px"><h2 style="margin:0">Positions par thème</h2>
      <span class="muted small">Positions estimées d'après les déclarations publiques · <a href="#/quiz">De quel candidat suis-je proche ?</a></span></div>
    <div class="pos-grid">${K.themes.map((t) => { const p = c.positions[t.id];
      return `<a class="pos-card ${p ? '' : 'empty'}" href="#/position/${c.id}/${t.id}"><div class="pos-head"><span class="pos-icon">${themeIcon(t.id)}</span><h3>${esc(t.title)}</h3></div>
        <p>${esc(p || 'Non précisé à ce stade.')}</p>${p ? srcNote(c, t.id) : ''}<span class="pos-more">Détails et sources ›</span></a>`; }).join('')}</div>`;
}
/* La fiche d'un candidat s'affiche dans la page Candidats, sous les onglets (page dans la page). */
function viewCandidate(id) {
  const c = K.candidates.find((x) => x.id === id); if (!c) return notFound();
  candMode = 'list'; viewCandidates(c);
}

const WEIGHTS = ['Ignoré', 'Normal', 'Important', 'Prioritaire'];
const weight = (t) => S.weights[t] ?? 1;
function viewJournal() {
  const parts = C.weeks.map((w) => {
    const ent = C.lessons.filter((l) => l.week === w.number && S.journal[l.id]);
    const wk = S.journal['week-' + w.number];
    if (!ent.length && !wk) return '';
    return `<div class="section-head"><h3>Semaine ${w.number} · ${esc(w.title)}</h3></div><div class="card">
      ${ent.map((l) => `<p><span class="muted small">${esc(l.reflection || l.title)}</span><br>${esc(S.journal[l.id]).replace(/\n/g, '<br>')}</p>`).join('')}
      ${wk ? `<p><span class="muted small">Bilan de la semaine</span><br>${esc(wk).replace(/\n/g, '<br>')}</p>` : ''}</div>`;
  }).join('');
  $view.innerHTML = `<h1>Mon carnet</h1><p class="muted">Tes réponses aux questions « Et toi ? ». Relis-les avant de voter : tu verras comment ton regard a évolué.</p>${parts || '<div class="card muted">Ton carnet est encore vide.</div>'}`;
}

/* ---------- Récaps audio : lecture par la voix de synthèse de l'appareil (Web Speech API) ---------- */
const TTS = window.speechSynthesis;
if (TTS) TTS.onvoiceschanged = () => { if ((location.hash || '').startsWith('#/settings')) viewSettings(); };
const ROMAN = { Ve: 'Cinquième', IVe: 'Quatrième', IIIe: 'Troisième', IIe: 'Deuxième', VIe: 'Sixième', XIXe: 'dix-neuvième', XXe: 'vingtième', XXIe: 'vingt-et-unième', XVIIIe: 'dix-huitième' };
function spoken(s) {
  s = String(s).replace(/\*\*?(.+?)\*\*?/g, '$1').replace(/\b49\.3\b/g, 'quarante-neuf trois')
    .replace(/(\d) ?Md ?€/g, "$1 milliards d'euros").replace(/Md€/g, "milliards d'euros").replace(/(\d) ?M ?€/g, "$1 millions d'euros")
    .replace(/≈|~/g, 'environ ').replace(/→/g, ', ').replace(/·/g, ',');
  Object.entries(ROMAN).forEach(([k, v]) => { s = s.replace(new RegExp(`\\b${k}\\b`, 'g'), v); });
  return s.replace(/\s+/g, ' ').trim();
}
/** Texte d'un récap : numéro et titre, puis le texte de la fiche (sans répétition). */
function recapParagraphs(id) {
  if (id.startsWith('pl:')) return id.slice(3).split('|').filter(Boolean).flatMap((x) => recapParagraphs(x));
  if (id.startsWith('week-')) {
    const n = Number(id.slice(5)), w = weekByNum[n];
    return [`Bilan de la semaine ${n}. ${w ? w.title : ''}.`, w ? spoken(w.goal) : ''].concat(C.lessons.filter((l) => l.week === n).map((l) => `${l.title}. ${spoken(l.keyPoints[0])}`)).filter(Boolean);
  }
  const l = lessonById[id]; if (!l) return [];
  // Texte audio rédigé pour l'oral (audio.js) s'il existe ; sinon, la fiche elle-même.
  const au = (window.AUDIO || {})[id];
  if (Array.isArray(au) && au.length) return [`Fiche numéro ${lessonNum[id]}. ${l.title}${/[.?!…]$/.test(l.title) ? '' : '.'}`].concat(au.map(spoken));
  return [`Fiche de révision numéro ${lessonNum[id]}. ${l.title}.`].concat(l.body.map(spoken), l.debate ? ['Le débat. ' + spoken(l.debate)] : []);
}
/* Découpe en phrases courtes : certains navigateurs coupent les énoncés trop longs. */
const splitLong = (x) => x.length < 110 ? [x] : (x.match(/[^,;:]+[,;:]*\s*/g) || [x]).reduce((acc, s) => { if (acc.length && (acc[acc.length - 1].length < 45 || s.length < 25)) acc[acc.length - 1] += s; else acc.push(s); return acc; }, []);
const chunks = (p) => (p.match(/[^.!?…]+[.!?…]*\s*/g) || [p]).flatMap(splitLong).reduce((acc, s) => { if (acc.length && (acc[acc.length - 1].length < 40 || (acc[acc.length - 1] + s).length < 90)) acc[acc.length - 1] += s; else acc.push(s); return acc; }, []).map((x) => x.trim()).filter(Boolean);
const recapSeconds = (id) => Math.round(recapParagraphs(id).join(' ').split(/\s+/).length / 2.5);
function frenchVoices() {
  const vs = (TTS ? TTS.getVoices() : []).filter((v) => /^fr(-|_|$)/i.test(v.lang));
  const score = (v) => (/natural|neural|online/i.test(v.name) ? 40 : 0) + (/premium|enhanced|améliorée|siri/i.test(v.name) ? 30 : 0) + (/fr-FR/i.test(v.lang) ? 10 : 0) + (/google/i.test(v.name) ? 8 : 0) + (v.localService ? 0 : 2);
  return vs.sort((a, b) => score(b) - score(a));
}
const player = { queue: [], i: 0, parts: [], p: 0, playing: false };
const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.8v12.4a1 1 0 0 0 1.5.86l10-6.2a1 1 0 0 0 0-1.72l-10-6.2a1 1 0 0 0-1.5.86z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.3" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.3" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2.2" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C10.3 5.2 7.8 4.6 4 4.8v13c3.8-.2 6.3.4 8 1.7 1.7-1.3 4.2-1.9 8-1.7v-13c-3.8-.2-6.3.4-8 1.7z"/><path d="M12 6.5v13"/></svg>',
  headphones: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/></svg>'
};
function pickVoice() { const vs = frenchVoices(); return vs.find((v) => v.name === S.voiceName) || vs[0] || null; }
function startPlaylist(ids) { if (!ids.length || !TTS || !PREMIUM) return; TTS.cancel(); player.queue = ids; player.i = 0; player.from = location.hash || '#/today'; loadItem(); speakNext(); }
function loadItem() { const id = player.queue[player.i]; player.parts = recapParagraphs(id).flatMap(chunks); player.p = 0; player.off = 0; }
function speakNext() {
  if (!TTS || !player.queue.length) return;
  if (player.p >= player.parts.length) {
    const id = player.queue[player.i];
    (id && id.startsWith('pl:') ? id.slice(3).split('|') : [id]).forEach(markListened);
    if (player.i + 1 < player.queue.length) { player.i++; loadItem(); } else { player.playing = false; player.queue = []; updatePlayer(); return; }
  }
  const cid = player.queue[player.i];
  if (cid && cid.startsWith('pl:')) { let acc = 0; cid.slice(3).split('|').forEach((x) => { acc += recapParagraphs(x).flatMap(chunks).length; if (acc <= player.p) markListened(x); }); }
  const base = player.off || 0, u = new SpeechSynthesisUtterance(player.parts[player.p].slice(base));
  const v = pickVoice(); if (v) u.voice = v; u.lang = v ? v.lang : 'fr-FR'; u.rate = S.audioRate || 0.95;
  const tok = player.tok = (player.tok || 0) + 1;
  u.onstart = () => { if (tok === player.tok) { player.t0 = performance.now(); player.ci = -1; } };
  u.onboundary = (e) => { if (tok === player.tok && e.name !== 'sentence') player.ci = base + e.charIndex; };
  u.onend = () => { if (!player.playing || tok !== player.tok) return; player.p++; player.off = 0; speakNext(); };
  u.onerror = (e) => { if (tok !== player.tok || e.error === 'interrupted' || e.error === 'canceled') return; player.p++; player.off = 0; speakNext(); };
  player.t0 = performance.now(); player.ci = -1;
  player.playing = true; TTS.speak(u); updatePlayer(); waveLoop();
}
function pausePlayer() { if (player.queue.length && player.parts.length) player.off = wordStartAt(player.parts[player.p] || '', curChar()); player.playing = false; player.tok = (player.tok || 0) + 1; TTS && TTS.cancel(); updatePlayer(); }
function resumePlayer() { if (player.queue.length) speakNext(); }
function jumpItem(dir) { if (!player.queue.length) return; TTS.cancel(); player.i = Math.min(player.queue.length - 1, Math.max(0, player.i + dir)); loadItem(); speakNext(); }
function jumpPart(dir) { if (!player.queue.length) return; TTS.cancel(); player.off = 0; player.p = Math.min(player.parts.length - 1, Math.max(0, player.p + dir)); speakNext(); }

/* ---------- Arrêt et mini-lecteur flottant ----------
   Arrêt : coupe la voix et remet la tête de lecture au tout début.
   Mini-lecteur : visible dès qu'une lecture est en cours ou en pause et que sa fiche n'est pas affichée. */
function stopPlayer() {
  player.tok = (player.tok || 0) + 1; TTS && TTS.cancel();
  player.playing = false; player.i = 0; if (player.queue.length) loadItem(); player.p = 0; player.off = 0;
  updatePlayer();
}
function closePlayer() { stopPlayer(); player.queue = []; updatePlayer(); }
function updateMini() {
  let m = document.getElementById('mini-player');
  if (!m) {
    m = document.createElement('div'); m.id = 'mini-player'; m.hidden = true; m.setAttribute('role', 'region'); m.setAttribute('aria-label', 'Lecture audio en cours');
    m.innerHTML = `<button class="mp-btn mp-play" aria-label="Lecture">${ICON.play}</button><button class="mp-btn mp-stop" aria-label="Arrêter et revenir au début">${ICON.stop}</button>
      <a class="mp-txt" title="Revenir à la fiche en cours de lecture"><small>🎧 Lecture audio</small><strong class="mp-title"></strong></a><a class="mp-back" title="Revenir à la fiche en cours de lecture" aria-label="Revenir à la fiche en cours de lecture">↩ Fiche</a><button class="mp-close" aria-label="Fermer le lecteur">✕</button>`;
    document.body.appendChild(m);
    m.querySelector('.mp-play').onclick = () => { if (player.playing) pausePlayer(); else resumePlayer(); };
    m.querySelector('.mp-stop').onclick = stopPlayer;
    m.querySelector('.mp-close').onclick = closePlayer;
  }
  const id = player.queue[player.i], onPage = id && document.querySelector(`.wave-player[data-wp="${CSS.escape(id)}"]`);
  m.hidden = !id || !!onPage;
  if (!id) return;
  const pl = m.querySelector('.mp-play'), st = player.playing ? 'pause' : 'play';
  if (pl.dataset.st !== st) { pl.dataset.st = st; pl.innerHTML = ICON[st]; pl.setAttribute('aria-label', st === 'pause' ? 'Pause' : 'Lecture'); }
  const t = recapTitle(id.startsWith('pl:') ? id.slice(3).split('|')[0] : id); m.querySelector('.mp-title').textContent = t;
  m.querySelectorAll('.mp-txt, .mp-back').forEach((a) => { a.href = player.from || '#/today'; });
}
window.addEventListener('hashchange', () => setTimeout(updateMini, 0));
document.addEventListener('click', (e) => {
  const b = e.target.closest('.wp-stop'); if (!b) return;
  const id = b.closest('.wave-player').dataset.wp; if (player.queue[player.i] === id) stopPlayer();
});
function updatePlayer(light) {
  updateMini();
  updateWaves();
  const el = document.getElementById('player'); if (!el) return;
  const id = player.queue[player.i], active = player.queue.length > 0;
  const cur = el.querySelector('#np-title'), bar = el.querySelector('#np-bar'), time = el.querySelector('#np-time'), pp = el.querySelector('#np-play');
  if (cur) cur.textContent = active ? recapTitle(id) : 'Choisis un récap ou lance la lecture';
  if (bar) bar.style.width = active && player.parts.length ? `${100 * player.p / player.parts.length}%` : '0%';
  if (time) time.textContent = active ? `Passage ${Math.min(player.p + 1, player.parts.length)} / ${player.parts.length}` : '';
  if (pp) pp.innerHTML = player.playing ? ICON.pause : ICON.play;
  if (!light) el.querySelectorAll('[data-rid]').forEach((r) => {
    const rid = r.dataset.rid, playing = active && id === rid, c = r.querySelector('.check');
    r.classList.toggle('playing', playing); c.className = 'check ' + (S.listened.includes(rid) ? 'done' : '');
    c.textContent = S.listened.includes(rid) ? '✓' : (playing ? '♪' : '');
  });
}
/* ---------- Lecteur à forme d'onde intégré aux fiches (style SoundCloud) ----------
   La voix de synthèse ne fournit pas de vrai fichier audio : la forme d'onde est dessinée à partir du texte
   (une barre par tranche de mots, plus haute pour les mots longs, creux aux fins de phrase). On peut cliquer
   ou faire glisser le curseur : la lecture reprend au début de la phrase visée. */
const WAVE_BARS = 140, waveCache = {};
const wordsPerSec = () => 2.5 * (S.audioRate || 0.95) / 0.95;
const wordStarts = (t) => { const r = [], re = /\S+/g; let m; while ((m = re.exec(t))) r.push(m.index); return r; };
/** Début du mot qui contient le caractère « c » (pour reprendre une phrase au mot près). */
const wordStartAt = (t, c) => { const ws = wordStarts(t); let k = 0; while (k + 1 < ws.length && ws[k + 1] <= c) k++; return ws.length ? ws[k] : 0; };
/** Caractère en cours de lecture dans la phrase (signal du navigateur, sinon estimation au temps écoulé). */
function curChar() {
  const t = player.parts[player.p] || '', ws = wordStarts(t), base = player.off || 0;
  if (!player.playing) return base;
  if (player.ci >= 0) return player.ci;
  const k0 = ws.findIndex((x) => x >= base), k = Math.min(ws.length - 1, Math.max(0, k0) + Math.floor((performance.now() - (player.t0 || performance.now())) / 1000 * wordsPerSec()));
  return ws.length ? ws[k] : 0;
}
function waveData(id) {
  if (waveCache[id]) return waveCache[id];
  const parts = recapParagraphs(id).flatMap(chunks);
  const starts = parts.map(wordStarts);
  const cum = [0]; starts.forEach((w) => cum.push(cum[cum.length - 1] + w.length));
  const words = parts.join(' ').split(/\s+/).filter(Boolean), total = words.length || 1;
  // Une barre par tranche de texte : plus haute pour les mots longs, creux aux fins de phrase.
  const bars = Array.from({ length: WAVE_BARS }, (_, b) => {
    const i0 = Math.floor(b * total / WAVE_BARS), ws = words.slice(i0, Math.max(Math.floor((b + 1) * total / WAVE_BARS), i0 + 1));
    const len = ws.reduce((a, w) => a + w.length, 0) / (ws.length || 1);
    const stop = ws.some((w) => /[.!?…,;:]$/.test(w));
    const seed = (ws.join('') + b).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) / 997;
    return Math.round(Math.max(12, Math.min(100, 20 + len * 7 + seed * 26 - (stop ? 16 : 0))));
  });
  // Liste de lecture : position (en mots) du début de chaque fiche, pour afficher le chapitre en cours
  const subs = []; if (id.startsWith('pl:')) { let w = 0; id.slice(3).split('|').forEach((x) => { subs.push({ id: x, w }); w += recapParagraphs(x).flatMap(chunks).join(' ').split(/\s+/).filter(Boolean).length; }); }
  return (waveCache[id] = { parts, starts, cum, total, bars, subs });
}
/** Temps au dixième de seconde : 1:07,4 */
const mmss = (sec) => { sec = Math.max(0, Math.round(sec * 10) / 10); const m = Math.floor(sec / 60), r = sec - m * 60; return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1).replace('.', ',')}`; };
function wavePlayer(id, title = '🎧 Écouter cette fiche', extra = '') {
  // Écoute audio réservée aux membres premium (demande du 03/12/2026) : verrou compact commun à la place du lecteur.
  if (!PREMIUM) return premiumLock('🎧 Écoute audio de la fiche', true);
  const d = waveData(id);
  return `<div class="wave-player" data-wp="${esc(id)}"><div class="wp-btns"><button class="wp-play" aria-label="Écouter">${ICON.play}</button><button class="wp-stop" aria-label="Arrêter et revenir au début">${ICON.stop}</button></div>
    <div class="wp-main"><div class="wp-head"><span class="wp-title">${title}${extra}</span><span class="wp-time">0:00,0 / ${mmss(d.total / wordsPerSec())}</span></div>
    <div class="wp-wave" tabindex="0" role="slider" aria-label="Position de lecture" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
      ${d.bars.map((h) => `<i style="height:${h}%"></i>`).join('')}<span class="wp-cursor"></span><span class="wp-tip"></span></div>${id.startsWith('pl:') ? '<div class="wp-now"></div>' : ''}</div></div>`;
}
/** Position de lecture de la fiche « id », en nombre de mots (fractionnaire) depuis le début. */
function wavePos(id) {
  if (!player.queue.length || player.queue[player.i] !== id) return 0;
  const d = waveData(id), p = Math.min(player.p, d.parts.length - 1), ws = d.starts[p], c = curChar();
  let k = 0; while (k + 1 < ws.length && ws[k + 1] <= c) k++;
  let extra = 0;
  if (player.playing && player.ci < 0) { // estimation entre deux mots pour un mouvement fluide
    const sec = (performance.now() - (player.t0 || performance.now())) / 1000 * wordsPerSec(); extra = sec - Math.floor(sec);
  }
  return Math.min(d.total, d.cum[p] + k + extra);
}
const waveFrac = (id) => wavePos(id) / waveData(id).total;
function updateWaves() {
  document.querySelectorAll('.wave-player').forEach((el) => {
    const id = el.dataset.wp, d = waveData(id), f = waveFrac(id), on = Math.round(f * WAVE_BARS);
    const mine = player.queue.length > 0 && player.queue[player.i] === id;
    el.classList.toggle('playing', mine && player.playing);
    // L'icône n'est redessinée que si elle change : la redessiner à chaque image (60 fois par seconde pendant la lecture)
    // remplaçait le bouton sous le doigt ou la souris, et le clic « Pause » était souvent perdu (surtout sous Safari).
    const pb = el.querySelector('.wp-play'), st = mine && player.playing ? 'pause' : 'play';
    if (pb.dataset.st !== st) { pb.dataset.st = st; pb.innerHTML = ICON[st]; pb.setAttribute('aria-label', st === 'pause' ? 'Pause' : 'Écouter'); }
    el.querySelectorAll('.wp-wave i').forEach((b, k) => b.classList.toggle('on', k < on));
    const w = el.querySelector('.wp-wave'); w.setAttribute('aria-valuenow', String(Math.round(f * 100)));
    const now = el.querySelector('.wp-now');
    if (now && d.subs.length) { const pos = f * d.total; let k = 0; while (k + 1 < d.subs.length && d.subs[k + 1].w <= pos + 0.01) k++;
      const label = `${mine && (player.playing || f > 0) ? (player.playing ? '▶ En lecture' : '❚❚ En pause') : 'Pour commencer'} : <strong>${esc(recapTitle(d.subs[k].id))}</strong>${d.subs.length > 1 ? ` <span class="muted">(${k + 1}/${d.subs.length})</span>` : ''}`;
      if (now.dataset.l !== label) { now.innerHTML = label; now.dataset.l = label; } }
    if (!w.classList.contains('drag')) el.querySelector('.wp-time').textContent = `${mmss(f * d.total / wordsPerSec())} / ${mmss(d.total / wordsPerSec())}`;
  });
}
let waveRaf = 0;
function waveLoop() { if (waveRaf) return; const step = () => { updateWaves(); waveRaf = player.playing && document.querySelector('.wave-player') ? requestAnimationFrame(step) : 0; }; waveRaf = requestAnimationFrame(step); }
/** Lecture de la fiche « id » à partir de la fraction « f », au mot près (la voix ne peut pas commencer au milieu d'un mot). */
function waveSeek(id, f) {
  if (!TTS) return;
  const d = waveData(id), w = Math.min(d.total - 1, Math.max(0, Math.floor(f * d.total + 0.25)));
  let p = 0; while (p + 1 < d.parts.length && d.cum[p + 1] <= w) p++;
  player.tok = (player.tok || 0) + 1; TTS.cancel();
  if (player.queue[player.i] !== id) { player.queue = [id]; player.i = 0; loadItem(); }
  player.p = p; player.off = d.starts[p][w - d.cum[p]] || 0; speakNext();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.wp-play'); if (!b) return;
  const id = b.closest('.wave-player').dataset.wp;
  if (player.queue[player.i] === id) { if (player.playing) pausePlayer(); else resumePlayer(); } else startPlaylist([id]);
});
document.addEventListener('pointerdown', (e) => {
  const w = e.target.closest('.wp-wave'); if (!w || e.button > 0) return;
  const el = w.closest('.wave-player'), id = el.dataset.wp, d = waveData(id);
  const at = (ev) => { const r = w.getBoundingClientRect(); return Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)); };
  const show = (f) => { w.style.setProperty('--x', `${f * 100}%`); const t = mmss(f * d.total / wordsPerSec()); w.querySelector('.wp-tip').textContent = t;
    el.querySelector('.wp-time').textContent = `${t} / ${mmss(d.total / wordsPerSec())}`;
    w.querySelectorAll('i').forEach((b, k) => b.classList.toggle('pv', k < Math.round(f * WAVE_BARS))); };
  w.setPointerCapture(e.pointerId); w.classList.add('drag'); show(at(e));
  const move = (ev) => show(at(ev));
  const up = (ev) => { w.removeEventListener('pointermove', move); w.removeEventListener('pointerup', up); w.removeEventListener('pointercancel', up);
    w.classList.remove('drag'); w.querySelectorAll('i.pv').forEach((b) => b.classList.remove('pv'));
    if (ev.type === 'pointerup') waveSeek(id, at(ev)); updateWaves(); };
  w.addEventListener('pointermove', move); w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up);
});
document.addEventListener('pointermove', (e) => {
  const w = e.target.closest && e.target.closest('.wp-wave'); if (!w || w.classList.contains('drag') || e.pointerType !== 'mouse') return;
  const r = w.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), d = waveData(w.closest('.wave-player').dataset.wp);
  w.style.setProperty('--x', `${f * 100}%`); w.querySelector('.wp-tip').textContent = mmss(f * d.total / wordsPerSec());
});
document.addEventListener('keydown', (e) => {
  const w = e.target.closest && e.target.closest('.wp-wave'); if (!w || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault(); const id = w.closest('.wave-player').dataset.wp, d = waveData(id);
  waveSeek(id, Math.min(1, Math.max(0, (wavePos(id) + (e.key === 'ArrowRight' ? 3 : -3)) / d.total)));
});


/* ---------- Défi chrono ---------- */
function viewChrono() {
  let pool = unlocked().flatMap(itemsOf);
  if (pool.length < 15) pool = C.lessons.filter((l) => l.week <= 2).flatMap(itemsOf);
  $view.innerHTML = `<div class="center"><div style="font-size:56px">⚡</div><h1>Défi chrono</h1>
    <p class="lead">60 secondes pour répondre juste au plus de questions possible, tirées au hasard des fiches déjà vues, dans un ordre différent à chaque partie (les questions à revoir reviennent plus souvent).</p>
    <p>Record : <strong>${S.bestChrono || 0}</strong> bonne${(S.bestChrono || 0) > 1 ? 's' : ''} réponse${(S.bestChrono || 0) > 1 ? 's' : ''}</p><button class="btn big" id="go">C'est parti !</button>
    <p class="kbd-help">Clavier : <kbd>Espace</kbd> pour lancer · <kbd>A</kbd> <kbd>Z</kbd> <kbd>E</kbd> pour répondre · <kbd>Espace</kbd> pour voir la réponse, puis pour passer à la suite</p></div>`;
  QUIZ_KEYS.fn = (e) => { if (!location.hash.startsWith('#/chrono') || !document.getElementById('go')) return false; if (e.key === ' ' || e.key === 'Enter') { document.getElementById('go').click(); return true; } return false; };
  document.getElementById('go').onclick = () => {
    // Ordre aléatoire à chaque partie : les questions à revoir et les autres sont mélangées séparément,
    // puis entremêlées au hasard (une chance sur deux de piocher une question à revoir tant qu'il en reste).
    const t = keyOf(today()), isDue = (it) => S.memory[it.id] && S.memory[it.id].due <= t;
    const due = shuffle(pool.filter(isDue)), rest = shuffle(pool.filter((it) => !isDue(it))), qs = [];
    while (due.length || rest.length) qs.push((due.length && (!rest.length || Math.random() < 0.5) ? due : rest).shift());
    let k = 0, score = 0, answered = 0, lock = false, timer = null;
    const end = Date.now() + 60000;
    const draw = () => {
      const it = qs[k % qs.length], q = it.quiz, perm = shuffle(q.choices.map((_, x) => x));
      $view.innerHTML = `<div class="scorebar"><span>✅ <strong>${score}</strong> bonne${score > 1 ? 's' : ''} réponse${score > 1 ? 's' : ''} sur <strong>${answered}</strong></span><span id="clock" class="big-clock"></span></div>
        <div class="progress" style="margin:8px 0 18px"><div id="tbar"></div></div>
        <div class="card"><p class="muted small">${esc(it.lesson.title)}</p><p><strong>${esc(q.question)}</strong></p>
        ${perm.map((j, n) => `<button class="choice" data-j="${j}"><span class="key-hint">${QKEYS[n] || ''}</span><span class="grow">${esc(q.choices[j])}</span><span class="mark"></span></button>`).join('')}<div id="fb"></div>
        <p class="kbd-help">Clavier : ${perm.map((_, n) => `<kbd>${QKEYS[n]}</kbd>`).join(' ')} pour répondre · <kbd>Espace</kbd> pour voir la réponse, puis pour passer à la suite</p></div>`;
      const next = () => { clearTimeout(timer); lock = false; k++; if (Date.now() < end && location.hash.startsWith('#/chrono')) draw(); };
      // j = -1 : réponse affichée avec Espace (comptée comme une erreur, comme dans la Révision).
      const choose = (j) => {
        if (lock) return; lock = true;
        const ok = j === q.answer, b = $view.querySelector(`.choice[data-j="${j}"]`);
        $view.querySelectorAll('.choice').forEach((x) => { x.disabled = true; });
        if (b) b.classList.add(ok ? 'right' : 'wrong'); if (!ok) $view.querySelector(`.choice[data-j="${q.answer}"]`).classList.add('right');
        answered++; if (ok) score++; record(it, ok);
        $view.querySelector('.scorebar span').innerHTML = `✅ <strong>${score}</strong> bonne${score > 1 ? 's' : ''} réponse${score > 1 ? 's' : ''} sur <strong>${answered}</strong>`;
        // Pas de passage automatique : on passe à la suite avec le bouton ou la touche Espace.
        document.getElementById('fb').innerHTML = `<div class="fb ${ok ? 'fb-ok' : 'fb-ko'}"><strong>${ok ? '✅ Bonne réponse !' : (j < 0 ? '👀 Réponse affichée.' : '❌ Mauvaise réponse.')}</strong>${ok ? '' : ` La bonne réponse était : <strong>« ${esc(q.choices[q.answer])} »</strong>.`}
          <p class="small" style="margin:8px 0 0">Pour aller plus loin : <a href="#/lesson/${it.lesson.id}" target="_blank" rel="noopener">${esc(it.lesson.title)}</a></p></div>
          <p style="margin-top:12px"><button class="btn" id="nextq">Question suivante →</button></p>`;
        document.getElementById('nextq').onclick = next;
      };
      $view.querySelectorAll('.choice').forEach((b) => b.onclick = () => choose(Number(b.dataset.j)));
      // Clavier : A / Z / E répondent ; Espace affiche la réponse, puis passe tout de suite à la question suivante.
      QUIZ_KEYS.fn = (e) => {
        if (!location.hash.startsWith('#/chrono') || Date.now() >= end) return false;
        if (e.key === ' ' || e.key === 'Enter') { if (!lock) choose(-1); else next(); return true; }
        const n = QKEYS.indexOf(e.key.toUpperCase());
        if (!lock && n >= 0 && n < perm.length) { choose(perm[n]); return true; }
        return false;
      };
    };
    const tick = setInterval(() => {
      if (!location.hash.startsWith('#/chrono')) { clearInterval(tick); return; }
      const left = Math.max(0, end - Date.now()), c = document.getElementById('clock'), tb = document.getElementById('tbar');
      if (c) c.textContent = '⏱ ' + Math.ceil(left / 1000) + ' s'; if (tb) tb.style.width = (100 * left / 60000) + '%';
      if (!left) {
        clearInterval(tick);
        const best = score > (S.bestChrono || 0); if (best) S.bestChrono = score;
        save();
        $view.innerHTML = `<div class="center"><div style="font-size:56px">${best && score ? '🏅' : '⏱'}</div><h1>${score} bonne${score > 1 ? 's' : ''} réponse${score > 1 ? 's' : ''} sur ${answered}</h1>
          <p class="lead">${best && score ? 'Nouveau record !' : `Record : ${S.bestChrono}`}</p><p class="muted small">Tes erreurs reviendront dès demain dans la révision.</p>
          <button class="btn big" id="again">Rejouer</button> <a class="btn secondary big" href="#/quiz">Questionnaires</a></div>`;
        document.getElementById('again').onclick = viewChrono;
      }
    }, 200);
    draw();
  };
}

/* ---------- Questionnaires : défi chrono + « De quel candidat suis-je proche ? » ---------- */
const AGREE_SCALE = [[2, 'Tout à fait d\'accord'], [1, 'Plutôt d\'accord'], [0, 'Neutre'], [-1, 'Plutôt pas d\'accord'], [-2, 'Pas du tout d\'accord']];
const statementsFor = (theme) => (K.statements || []).filter((s) => theme === 'all' || s.theme === theme);
// Test express gratuit (19/12/2026) : une affirmation par thème. Pour être juste avec tous, celle qui donne la position du plus grand nombre
// de candidats encore en lice ; à égalité, celle qui les sépare le plus (écart des positions le plus grand).
const EXPRESS_URL = 'https://choisir1candidat.fr/test-presidentielle-2027-quel-candidat.html';
function expressList() {
  const ids = runningCands().map((c) => c.id);
  const cover = (s) => ids.filter((id) => (s.stances || {})[id] !== undefined).length;
  const spread = (s) => { const v = Object.values(s.stances || {}); if (!v.length) return 0; const m = v.reduce((a, b) => a + b, 0) / v.length; return v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length; };
  const better = (a, b) => cover(a) - cover(b) || spread(a) - spread(b);
  return K.themes.map((t) => statementsFor(t.id).reduce((best, s) => (!best || better(s, best) > 0 ? s : best), null)).filter(Boolean);
}
// Partage sans le nom du candidat : une opinion politique reste privée, chacun découvre son propre résultat.
async function shareExpress() {
  const n = expressList().length, text = `J’ai fait le test « De quel candidat suis-je proche ? » pour la présidentielle 2027 : ${n} questions, sans nom ni parti. Mon résultat m’a surpris. Et toi ?`;
  try {
    if (navigator.share) { await navigator.share({ title: 'De quel candidat suis-je proche ?', text, url: EXPRESS_URL }); return; }
    await navigator.clipboard.writeText(text + ' ' + EXPRESS_URL); toast('Lien copié : colle-le où tu veux');
  } catch (e) { if (e && e.name !== 'AbortError') toast('Partage impossible : copie l’adresse ' + EXPRESS_URL); }
}
function viewQuiz() {
  const themes = K.themes.filter((t) => statementsFor(t.id).length);
  const done = (t) => statementsFor(t).length && statementsFor(t).every((s) => S.matchAnswers[s.id] !== undefined);
  const due = (() => { const t = keyOf(today()); return C.lessons.flatMap(allItemsOf).filter((it) => S.memory[it.id] && S.memory[it.id].due <= t).length; })();
  $view.innerHTML = `<h1>🧩 Questionnaires</h1>
    <p class="page-lead">ⓘ Compare tes idées aux programmes, puis révise et teste-toi sur les notions des fiches.</p>
    <div class="quiz-cols">
      <section class="qcol qcol-match" style="--qc:var(--accent)"><div class="qcol-icon">🧭</div><h2>De quel candidat suis-je proche ?</h2>
        <p><strong>Et si ton candidat n’était pas celui que tu crois ?</strong> Réponds à une liste de questions, thème par thème, sans voir aucun nom ni parti. À la fin, tu découvres ton pourcentage d’accord avec chaque candidat : <strong>tu sais pour qui voter.</strong></p>
        ${PREMIUM ? `<div class="qcol-list">${themes.map((t) => `<a class="qcol-item" href="#/match/${t.id}"><span>${esc(t.title)}</span><small>${done(t.id) ? '✓ fait' : statementsFor(t.id).length + ' questions'}</small></a>`).join('')}</div>
        <a class="btn big qcol-btn" href="#/match/all">Tous les thèmes · résultat global →</a>` : `<a class="btn big qcol-btn qcol-express" href="#/match/express">Test express gratuit · ${expressList().length} questions →</a>
        <p class="muted small qcol-full">Une question par thème. Le questionnaire complet (${(K.statements || []).length} questions, résultat par thème) fait partie de l’accès premium.</p>
        <div class="qcol-lockall">${premiumLock('Questionnaire complet', true)}</div>`}</section>
      <section class="qcol" style="--qc:#1e8e3e"><div class="qcol-icon">🔁</div><h2>Révision</h2><p class="muted small" style="margin-top:-6px">La répétition espacée, pour retenir durablement</p>
        <p>Tes erreurs reviennent dès le lendemain, ce que tu sais revient de plus en plus rarement. Quelques minutes par jour suffisent pour ne rien oublier.</p>
        <div class="qcol-stats"><div><b>${C.lessons.flatMap(allItemsOf).length}</b><span>questions disponibles</span></div><div><b>${due}</b><span>à revoir aujourd'hui</span></div><div><b>${mastered()}</b><span>maîtrisées</span></div></div>
        <a class="btn big qcol-btn" href="#/review">Réviser →</a></section>
      <section class="qcol" style="--qc:#e08600"><div class="qcol-icon">⚡</div><h2>Défi chrono</h2><p class="muted small" style="margin-top:-6px">60 secondes</p>
        <p>Réponds juste au plus de questions possible en une minute, tirées des fiches déjà vues.</p>
        <div class="qcol-stats"><div><b>${S.bestChrono || 0}</b><span>meilleur score</span></div></div>
        <a class="btn big qcol-btn" href="#/chrono">Lancer le défi →</a></section>
    </div><p class="muted tiny" style="margin-top:10px">ⓘ ${esc(K.statementsNote || '')}</p>`;
}
function matchScores(statements) {
  return runningCands().map((c) => {
    let sum = 0, n = 0, wsum = 0;
    statements.forEach((s) => { const u = S.matchAnswers[s.id], v = s.stances[c.id]; if (u === undefined || u === null || v === undefined) return; const w = weight(s.theme); if (!w) return; sum += w * (1 - Math.abs(u - v) / 4); wsum += w; n++; });
    return { c, n, pct: wsum ? Math.round(100 * sum / wsum) : null };
  }).sort((a, b) => (b.n >= 3) - (a.n >= 3) || (b.pct ?? -1) - (a.pct ?? -1));
}
// Source d'une position du questionnaire, quand elle est connue (statements[].sources[candidat], ajoutées le 19/12/2026).
function matchSrc(s, c) {
  const x = (s.sources || {})[c.id]; if (!x || !/^https:\/\//.test(x.url || '')) return '';
  const d = srcDate(x);
  return `<br><span class="muted tiny">Source : <a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.src)}</a>${d ? ', ' + esc(d) : ''}${/2022/.test(x.t || '') ? ' · programme 2022' : ''}</span>`;
}
function viewMatch(theme) {
  const express = theme === 'express';
  if (!PREMIUM && !express) { $view.innerHTML = `<h1>🧭 De quel candidat suis-je proche ?</h1>${premiumLock('Questionnaire réservé aux membres premium')}<p style="margin-top:14px"><a class="btn big" href="#/match/express">Faire le test express gratuit (${expressList().length} questions) →</a></p>`; return; }
  const list = express ? expressList() : shuffle(statementsFor(theme || 'all')); if (!list.length) return notFound();
  const tTitle = express ? 'Test express' : theme === 'all' ? 'Tous les thèmes' : (K.themes.find((t) => t.id === theme) || {}).title;
  let i = list.findIndex((s) => S.matchAnswers[s.id] === undefined); if (i < 0) i = list.length;
  const draw = () => {
    if (i >= list.length) return result();
    const s = list[i], cur = S.matchAnswers[s.id];
    $view.innerHTML = `<div class="row between" style="margin-top:8px"><strong>🧭 ${esc(tTitle)}</strong><span class="muted small">${i + 1} / ${list.length}</span></div>
      <div class="progress" style="margin:8px 0 18px"><div style="width:${100 * i / list.length}%"></div></div>
      <div class="card"><p class="muted small">${esc((K.themes.find((t) => t.id === s.theme) || {}).title || '')}</p><h2 style="margin:4px 0 16px">« ${esc(s.text)} »</h2>
      ${AGREE_SCALE.map(([v, l]) => `<button class="choice ${cur === v ? 'right' : ''}" data-v="${v}"><span>${l}</span></button>`).join('')}
      <button class="choice ${cur === null ? 'right' : ''}" data-v="skip"><span class="muted">Sans avis / je ne sais pas</span></button></div>
      <div class="row between"><button class="btn ghost" id="prev" ${i === 0 ? 'disabled' : ''}>‹ Question précédente</button>
      <button class="btn secondary" id="see">Voir le résultat maintenant</button></div>`;
    $view.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => { S.matchAnswers[s.id] = b.dataset.v === 'skip' ? null : Number(b.dataset.v); save(); i++; draw(); });
    document.getElementById('prev').onclick = () => { i = Math.max(0, i - 1); draw(); };
    document.getElementById('see').onclick = () => { i = list.length; draw(); };
  };
  const result = () => {
    const sc = matchScores(list), answered = list.filter((s) => S.matchAnswers[s.id] !== undefined && S.matchAnswers[s.id] !== null).length;
    const lbl = (v) => (AGREE_SCALE.find((x) => x[0] === v) || [, '—'])[1];
    $view.innerHTML = `<h1>🧭 Résultat · ${esc(tTitle)}</h1>
      <p class="muted">Basé sur tes ${answered} réponse(s). Pour chaque affirmation, 100 % = même avis que le candidat, 0 % = avis opposé.</p>
      ${theme === 'all' ? `<details class="card"><summary><strong>⚖️ Donner plus ou moins d'importance à chaque thème</strong> <span class="muted small">(facultatif)</span></summary>
        ${K.themes.filter((t) => statementsFor(t.id).length).map((t) => `<div style="margin:8px 0"><div class="row between"><span>${esc(t.title)}</span><span class="muted small" id="wl-${t.id}">${WEIGHTS[weight(t.id)]}</span></div>
        <input type="range" min="0" max="3" step="1" value="${weight(t.id)}" data-w="${t.id}"></div>`).join('')}</details>` : ''}
      <div class="card">${sc.map(({ c, n, pct }) => `<details class="match-row"><summary class="row" style="align-items:center">${avatar(c, 40)}<span class="grow"><strong>${esc(c.name)}</strong>
        <span class="muted small"> · ${esc(c.party)}</span>${n >= 3 ? `<div class="bar"><div style="width:${pct}%"></div></div>` : ''}</span>
        <span class="match-pct">${n >= 3 ? pct + ' %' : '<span class="muted small">données insuffisantes</span>'}</span></summary>
        <div class="small" style="padding:6px 0 10px 52px">${list.filter((s) => S.matchAnswers[s.id] !== undefined && S.matchAnswers[s.id] !== null).map((s) => `<div style="margin:4px 0">« ${esc(s.text)} »<br>
          <span class="muted">Toi : ${lbl(S.matchAnswers[s.id])} · ${esc(c.name.split(' ').slice(-1)[0])} : ${s.stances[c.id] === undefined ? 'position inconnue' : lbl(s.stances[c.id])}</span>${matchSrc(s, c)}</div>`).join('')}
          <p class="muted">Comparé sur ${n} affirmation(s).</p></div></details>`).join('')}</div>
      <div class="card small muted">⚠️ Résultat indicatif : les positions des candidats sont <strong>estimées</strong> d'après leurs déclarations et programmes connus, et seront précisées au fil des publications. Ce n'est pas une consigne de vote : la crédibilité, l'équipe et la capacité à gouverner comptent aussi. Sur « Tous les thèmes », tu peux donner plus d'importance aux thèmes qui comptent pour toi.</div>
      ${express ? `<div class="card accent ex-share"><div><strong>Et tes proches, ils seraient proches de qui ?</strong><span class="muted small">Le lien partagé ne dit pas ton résultat : chacun fait son propre test.</span></div>
        <button class="btn big" id="ex-share">Partager le test</button></div>
        ${PREMIUM ? '' : `<div class="card small">Pour aller plus loin : le questionnaire complet (${(K.statements || []).length} questions, résultat thème par thème) fait partie de l’<a href="soutenir.html">accès premium</a>. Les positions des candidats restent lisibles par tous dans <a href="#/candidates">Candidats et programmes</a>.</div>`}` : ''}
      <div class="row"><button class="btn secondary" id="redo">Recommencer ce questionnaire</button><a class="btn" href="#/quiz">${express ? 'Autres questionnaires' : 'Autre thème'}</a></div>`;
    document.getElementById('ex-share')?.addEventListener('click', shareExpress);
    document.getElementById('redo').onclick = () => { list.forEach((s) => delete S.matchAnswers[s.id]); save(); i = 0; draw(); };
    $view.querySelectorAll('[data-w]').forEach((r) => { r.oninput = () => { S.weights[r.dataset.w] = Number(r.value); document.getElementById('wl-' + r.dataset.w).textContent = WEIGHTS[r.value]; save(); }; r.onchange = () => { const y = main.scrollTop; result(); main.scrollTop = y; const d = $view.querySelector('details.card'); if (d) d.open = true; }; });
  };
  draw();
}

/* ---------- Sources ---------- */
// Sources de la page Candidats (04/12/2026) : jamais de lien « source » dans la page Candidats, elles sont toutes réunies ici.
const candSources = () => [...outList().filter((o) => /^https:\/\//.test(o.url || '')).map((o) => ({ name: o.name, what: 'retrait de candidature', url: o.url })),
  ...(K.others || []).filter((o) => o && o.name && /^https:\/\//.test(o.url || '')).map((o) => ({ name: o.name, what: 'candidature déclarée', url: o.url }))];
function viewSources(arg) {
  const SRC = window.SOURCES || { groups: [] };
  const lessonLinks = [...new Set(C.lessons.flatMap((l) => (l.sources || []).map((x) => (typeof x === 'object' ? x.url : x)).filter((x) => x && x.startsWith('http'))))];
  const feeds = (UPD.status || []).filter((x) => x.n !== undefined).map((x) => x.name);
  $view.innerHTML = `<h1>📚 Sources</h1>
    <p class="muted">Toutes les sources utilisées pour rédiger les fiches, les schémas, les pages candidats et les questionnaires, ainsi que les photos et la voix de lecture des fiches. Le contenu est complété chaque jour à partir de l'actualité de ces sources.</p>
    ${SRC.groups.map((g) => `<h2>${esc(g.title)}</h2><div class="card small">${g.note ? `<p class="muted">${esc(g.note)}</p>` : ''}${g.items.map((it) => `<div style="margin:5px 0">${it.url ? `<a href="${esc(it.url)}" target="_blank">${esc(it.name)}</a>` : `<strong>${esc(it.name)}</strong>`}${it.desc ? ` — <span class="muted">${esc(it.desc)}</span>` : ''}</div>`).join('')}</div>`).join('')}
    ${candSources().length ? `<h2 id="src-cand">Candidats : candidatures et retraits</h2><div class="card small">${candSources().map((x) => `<div style="margin:5px 0"><strong>${esc(x.name)}</strong> <span class="muted">(${x.what})</span> — <a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.url.replace(/^https:\/\/(www\.)?/, '').split('/')[0])}</a></div>`).join('')}</div>` : ''}
    <h2>Liens cités dans les leçons</h2><div class="card small">${lessonLinks.map((u) => `<div><a href="${esc(u)}" target="_blank">${esc(u.replace('https://', ''))}</a></div>`).join('')}</div>
    <h2>Photos</h2><div class="card small">${Object.entries(IMG.candidates).map(([id, im]) => [K.candidates.find((c) => c.id === id)?.name || id, im]).concat(Object.entries(IMG.lessons).map(([id, im]) => [lessonById[id]?.title || id, im])).map(([n, im]) => `<p>${esc(n)} — ${credit(im)}</p>`).join('')}</div>`;
  if (arg === 'candidats') setTimeout(() => document.getElementById('src-cand')?.scrollIntoView({ block: 'start' }), 0);
}

/* ---------- Barre de séparation redimensionnable ---------- */
(function sidebarResizer() {
  const side = document.querySelector('.sidebar'), grip = document.getElementById('resizer');
  if (!side || !grip) return;
  // Largeur maximale du menu : 30 % de la fenêtre (480 px au plus), pour que le contenu garde assez de place (04/12/2026).
  const maxW = () => Math.max(170, Math.min(480, Math.round(innerWidth * 0.3)));
  const apply = (w) => { w = Math.min(maxW(), w); side.style.width = w + 'px'; document.body.classList.toggle('side-narrow', w < 190); };
  apply(Math.max(170, S.sideWidth || 230));
  window.addEventListener('resize', () => apply(Math.max(170, S.sideWidth || 230)));
  let dragging = false;
  grip.addEventListener('mousedown', (e) => { dragging = true; document.body.classList.add('resizing'); e.preventDefault(); });
  window.addEventListener('mousemove', (e) => { if (dragging) apply(Math.max(170, e.clientX)); });
  window.addEventListener('mouseup', () => { if (!dragging) return; dragging = false; document.body.classList.remove('resizing'); S.sideWidth = parseInt(side.style.width, 10); save(); });
  grip.addEventListener('dblclick', () => { apply(230); S.sideWidth = 230; save(); });
})();

/* ---------- Contact : formulaire qui prépare un e-mail (aucune donnée n'est envoyée à un service tiers) ---------- */
function viewContact() {
  const kinds = [['question', '❓ Question'], ['erreur', '⚠️ Signaler une erreur'], ['reclamation', '📣 Réclamation'], ['remarque', '💬 Remarque ou suggestion'], ['merci', '🙏 Remerciement'], ['autre', '✉️ Autre']];
  $view.innerHTML = `<h1>✉️ Contact</h1>
    <p class="muted contact-intro">Une question, une erreur, une réclamation, une idée ou un merci : écris-moi, je lis tous les messages.</p>
    <div class="contact-grid">
      <form class="set-card contact-form" id="cf" novalidate>
        <h2>Ton message</h2>
        <div class="contact-kinds" role="radiogroup" aria-label="Type de message">${kinds.map(([k, t], n) => `<label class="chip"><input type="radio" name="kind" value="${k}"${n === 0 ? ' checked' : ''}> ${t}</label>`).join('')}</div>
        <div class="field-row">
          <label class="field"><span>Prénom <small>(facultatif)</small></span><input type="text" name="name" autocomplete="given-name" maxlength="60"></label>
          <label class="field"><span>Ton e-mail <small>(facultatif)</small></span><input type="email" name="email" autocomplete="email" maxlength="120"></label>
          <label class="field"><span>Page concernée <small>(facultatif)</small></span><input type="text" name="about" maxlength="120" placeholder="ex. Fiche n° 12"></label>
        </div>
        <label class="field field-msg"><span>Message</span><textarea name="msg" required maxlength="4000" placeholder="Écris ton message ici…"></textarea></label>
        <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <p class="contact-err" id="cf-err" hidden>Écris d'abord ton message.</p>
        <div class="row wrap contact-send"><button class="btn big" type="submit" id="cf-send">Envoyer le message →</button><span class="muted small" id="cf-state">Envoyé directement depuis le site.</span></div>
      </form>
    </div>
    ${document.querySelector('.side-foot .sb-social') ? `<div class="set-card contact-social"><h2>Suivre le site</h2><p class="muted small">Une notion de culture G par jour, en vidéo de 30 secondes.</p>${document.querySelector('.side-foot .sb-social').outerHTML.replace('class="sb-social"', 'class="sb-social sbs-big"').replace(/igG/g, 'igGc')}</div>` : ''}
    <p class="muted small contact-privacy">Ton message est enregistré de façon sécurisée (Supabase, serveurs dans l'Union européenne) et lu uniquement par l'éditeur du site. Voir la <a href="https://choisir1candidat.fr/confidentialite.html">politique de confidentialité</a>.</p>`;
  const f = document.getElementById('cf');
  f.elements.msg.oninput = () => { document.getElementById('cf-err').hidden = true; };
  const t0 = Date.now();
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = (n) => (f.elements[n].value || '').trim(), kind = kinds.find(([k]) => k === f.elements.kind.value) || kinds[0];
    if (!v('msg')) { document.getElementById('cf-err').hidden = false; f.elements.msg.focus(); return; }
    if (v('website') || Date.now() - t0 < 2500) return; // piège à robots
    const btn = document.getElementById('cf-send'), st = document.getElementById('cf-state');
    btn.disabled = true; st.textContent = 'Envoi en cours…';
    let ok = false;
    try {
      if (sb) { const { error, status } = await sb.from('contact_messages').insert({ kind: kind[0], name: v('name') || null, email: v('email') || null, about: v('about') || null, message: v('msg') }); ok = !error && status >= 200 && status < 300; }
    } catch (_) { ok = false; }
    if (ok) {
      f.innerHTML = `<h2>Message envoyé ✓</h2><p>Merci ! Ton message a bien été reçu, je le lirai très vite.</p>
        <div class="row"><button class="btn secondary" type="button" id="cf-again">Écrire un autre message</button><a class="btn" href="#/today">Retour à l'accueil</a></div>`;
      document.getElementById('cf-again').onclick = viewContact;
    } else {
      btn.disabled = false; st.innerHTML = '<span class="contact-err">L\'envoi n\'a pas abouti. Vérifie ta connexion et réessaie dans un instant.</span>';
    }
  };
}

function viewSettings() {
  const upd = UPD.update && UPD.update.updatedAt ? new Date(UPD.update.updatedAt).toLocaleDateString('fr-FR') : null;
  const row = (label, ctrl) => `<div class="set-row"><span>${label}</span>${ctrl}</div>`;
  $view.innerHTML = `<h1>⚙️ Réglages</h1>
    <div class="set-grid">
      <section class="set-card"><h2>🎨 Apparence</h2>
        ${row('Thème', `<div class="seg" id="theme">${[['light','☀️ Clair'],['dark','🌙 Sombre'],['auto','Auto']].map(([k,t]) => `<button data-t="${k}" class="${(S.theme||'light')===k?'on':''}">${t}</button>`).join('')}</div>`)}
        <p class="set-hint">« Auto » suit le réglage clair ou sombre de ton appareil.</p>
        <div class="set-row set-skin"><span>Couleur</span>${PREMIUM ? skinPicker() : '<span class="set-hint">🔒 Or, violet ou vert avec l’<a href="soutenir.html">accès premium</a></span>'}</div>
        ${PREMIUM ? '<p class="set-hint">La couleur des cadres, des onglets et du bandeau Premium. Elle est gardée dans ton compte.</p>' : ''}</section>
      ${TTS ? `<section class="set-card"><h2>🎧 Lecture audio des fiches</h2>
        ${row('Voix', `<select id="set-voice">${frenchVoices().map((v) => `<option value="${esc(v.name)}">${esc(v.name.replace(/Microsoft |Google /, ''))}</option>`).join('') || '<option>Voix par défaut</option>'}</select>`)}
        ${row('Vitesse', '<select id="set-rate"><option value="0.85">0,85×</option><option value="0.95">0,95×</option><option value="1.05">1,05×</option><option value="1.2">1,2×</option></select>')}
        <details class="set-hint"><summary>Avoir une voix plus naturelle</summary>Sur Mac et iPhone : Réglages › Accessibilité › Contenu énoncé › Voix, puis télécharge une voix française « Améliorée » ou « Premium ». Sur ordinateur, le navigateur Edge propose des voix « Natural ».</details></section>` : ''}
      <section class="set-card"><h2>📅 Calendrier</h2>
        ${row('Début du parcours', `<input type="date" id="sd" value="${esc(S.startDate)}" max="${C.firstRound}">`)}
        ${row('1er tour', `<strong>${cap(fmtLong(FIRST_ROUND))}</strong>`)}
        ${row('Second tour', `<strong>${cap(fmtLong(parseKey(C.secondRound)))}</strong>`)}
        <p class="set-hint">Chaque semaine : 6 séances d'une fiche, puis un bilan le 7e jour.</p></section>
      <section class="set-card"><h2>📚 Sources et sites utiles</h2>
        <a class="set-link" href="#/sources"><span>Toutes les sources du site</span><span>›</span></a>
        <a class="set-link" href="#/sources/candidats"><span>Sources des pages candidats <small>candidatures et retraits</small></span><span>›</span></a>
        <a class="set-link" href="https://www.vie-publique.fr" target="_blank" rel="noopener"><span>vie-publique.fr <small>institutions et lois</small></span><span>↗</span></a>
        <a class="set-link" href="https://www.conseil-constitutionnel.fr" target="_blank" rel="noopener"><span>Conseil constitutionnel <small>candidats, parrainages</small></span><span>↗</span></a>
        <a class="set-link" href="https://www.insee.fr" target="_blank" rel="noopener"><span>INSEE <small>statistiques</small></span><span>↗</span></a>
        <a class="set-link" href="https://www.service-public.fr/particuliers/vosdroits/N47" target="_blank" rel="noopener"><span>service-public.fr <small>inscription, procuration</small></span><span>↗</span></a></section>
      <section class="set-card"><h2>💾 Ma progression</h2>
        ${row('Fiches lues', `<strong>${doneCount()} / ${C.lessons.length}</strong>`)}
        ${row('Contenu à jour le', `<strong>${esc(upd || C.updatedAt)}</strong>`)}
        <p class="set-hint">Enregistrée dans ce navigateur, et dans ton compte si tu es connecté.</p>
        <button class="btn secondary small-btn set-danger" id="reset">Réinitialiser ma progression</button></section>
      <section class="set-card"><h2>ℹ️ À propos</h2>
        <div class="row"><img class="logo-img" src="img/icon.png" alt="" style="width:44px;height:44px"><div><strong>Choisir 1 candidat</strong><br><span class="set-hint">© 2026 Choisir 1 candidat. Tous droits réservés.</span></div></div>
        <a class="set-link" href="plan-du-site.html"><span>Toutes les fiches</span><span>›</span></a>
        <a class="set-link" href="mentions-legales.html"><span>Mentions légales</span><span>›</span></a>
        <a class="set-link" href="confidentialite.html"><span>Confidentialité</span><span>›</span></a></section>
    </div>`;
  document.querySelectorAll('#theme button').forEach((b) => b.onclick = () => { S.theme = b.dataset.t; save(); applyTheme(); viewSettings(); });
  bindSkin(viewSettings);
  document.getElementById('sd').onchange = (e) => { if (e.target.value) { S.startDate = e.target.value; buildPlan(); save(); } };
  const sv = document.getElementById('set-voice'), sr = document.getElementById('set-rate');
  if (sv) { const pv = pickVoice(); if (pv) sv.value = pv.name; sv.onchange = (e) => { S.voiceName = e.target.value; save(); }; }
  if (sr) { sr.value = String(S.audioRate || 0.95); sr.onchange = (e) => { S.audioRate = Number(e.target.value); save(); updateWaves(); }; }
  document.getElementById('reset').onclick = () => {
    if (confirm('Effacer la progression, les résultats de quizz, les séances, les fiches écoutées et les réponses aux questionnaires ? (Tes réponses « Et toi ? » sont conservées.)')) {
      Object.assign(S, { completed: [], sessions: [], memory: {}, answers: {}, listened: [], bestChrono: 0, matchAnswers: {} }); save(); viewSettings();
    }
  };
}

/* ---------- Mises à jour du contenu (en arrière-plan) ---------- */
let UPD = { at: null, update: null };
/** Applique le fichier publié chaque matin : candidats, positions, questionnaire, corrections de fiches. */
function applyUpdate(u) {
  if (!u || typeof u !== 'object') return;
  if (u.candidates && Array.isArray(u.candidates.candidates)) Object.assign(K, u.candidates);
  if (u.details && u.details.cand) { Object.entries(u.details.cand).forEach(([cid, v]) => { const d = DET.cand[cid] = DET.cand[cid] || { general: [], themes: {} }; if (v.general) d.general = v.general; Object.assign(d.themes, v.themes || {}); }); if (u.details.themeLinks) Object.assign(DET.themeLinks, u.details.themeLinks); if (u.details.updatedAt) DET.updatedAt = u.details.updatedAt; }
  Object.entries(u.lessonPatches || {}).forEach(([id, patch]) => { if (lessonById[id]) { const { quizzes, body, debate, ...rest } = patch || {}; Object.assign(lessonById[id], rest);
    // Texte corrigé d'une fiche réservée : appliqué seulement une fois la fiche obtenue du serveur (le texte reste protégé à l'affichage).
    if (body || debate) PATCHED[id] = { body, debate }; if (FREE_LESSONS.has(id)) { if (body) lessonById[id].body = body; if (debate) lessonById[id].debate = debate; } } });
  // Questions : on ne remplace jamais la liste (la progression est liée à la position de chaque question).
  const okQuiz = (q) => q && typeof q.question === 'string' && Array.isArray(q.choices) && q.choices.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length && typeof q.explanation === 'string';
  Object.entries(u.quizFixes || {}).forEach(([id, fixes]) => { const l = lessonById[id]; if (!l) return; Object.entries(fixes || {}).forEach(([k, q]) => { if (l.quizzes[k] && okQuiz(q)) l.quizzes[k] = q; }); });
  // Intentions de vote (poll.json, tâche hebdomadaire) : dernier sondage Ifop ou Ipsos, s'il est complet
  const pl = u.poll; if (pl && typeof pl.url === 'string' && /^https:\/\/(www\.)?(ifop\.com|ifopgroup\.com|ipsos\.com|commission-des-sondages\.fr)\//.test(pl.url) && Array.isArray(pl.top) && pl.top.length && typeof pl.label === 'string') Object.assign(POLL, { url: pl.url, top: pl.top.slice(0, 5), label: pl.label, second: typeof pl.second === 'string' ? pl.second : '' });
  Object.entries(u.quizAdds || {}).forEach(([id, arr]) => { const l = lessonById[id]; if (!l || !Array.isArray(arr)) return; arr.forEach((q) => { if (okQuiz(q) && !l.quizzes.some((x) => x.question === q.question)) l.quizzes.push(q); }); });
}
async function runUpdates() {
  try {
    const r = await fetch('update.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const u = await r.json();
    // Intentions de vote : la tâche hebdomadaire écrit update.json › poll ; poll.json garde une copie de réserve. On prend la plus récente.
    try { const rp = await fetch('poll.json?t=' + Date.now(), { cache: 'no-store' }); if (rp.ok) { const pj = await rp.json(); if (!u.poll || String(pj.checkedAt || '') > String(u.poll.checkedAt || '')) u.poll = pj; } } catch (_) {}
    UPD = { at: new Date().toISOString(), update: u }; applyUpdate(u); renderNews();
    try { localStorage.setItem('c1c-upd', JSON.stringify(u)); } catch (_) {}
    // Aujourd'hui : on met à jour le nombre de candidats sur place (sans redessiner la page ni couper l'audio).
    const cc = document.querySelector('[data-cand-count]'); if (cc) { cc.textContent = K.officialCount || runningCands().length + (K.others || []).length; const cl = document.querySelector('[data-cand-label]'); if (cl) cl.textContent = K.officialCount ? 'candidats officiels' : 'candidats déclarés'; }
    const name = (location.hash || '#/today').split('/')[1];
    if (['today', 'candidates', 'candidate', 'quiz', 'lesson', 'settings', 'decision', 'agenda'].includes(name) && !(name === 'today' && player.playing)) { const y = main.scrollTop; route(); main.scrollTop = y; }
  } catch (_) {}
}

/* ---------- Compte : connexion par e-mail et sauvegarde en ligne (Supabase, UE) ---------- */
const SUPA = { url: 'https://vlemqipgcpdqvjkdtrpl.supabase.co', key: 'sb_publishable_9nInwoCxjK4QDbvin5dEmg_SgKCTiyV' };
let sb = null, user = null, syncTimer = null, lastSync = null, pulled = false, authKnown = false, dirty = false, pushing = null;
// Au rechargement : la session enregistrée dans ce navigateur est lue immédiatement ; Supabase la confirme (ou la renouvelle) juste après.
try { const j = JSON.parse(localStorage.getItem('c1c-auth') || 'null'); if (j && j.user && j.refresh_token) user = j.user; } catch (_) {}
if (user) setTimeout(refreshPremium, 0); // compte de l'éditeur reconnu dès l'ouverture
try { if (window.supabase && SUPA.key) sb = window.supabase.createClient(SUPA.url, SUPA.key, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true, storageKey: 'c1c-auth' } }); } catch (_) { sb = null; }
const uniq = (x, y) => [...new Set([...(x || []), ...(y || [])])];
/** Fusionne la progression de cet appareil (a) et celle du compte (b) sans rien perdre. */
function mergeStates(a, b) {
  const m = Object.assign({}, b, a);
  ['completed', 'sessions', 'listened'].forEach((k) => { m[k] = uniq(a[k], b[k]); });
  m.memory = Object.assign({}, b.memory); Object.entries(a.memory || {}).forEach(([k, v]) => { const r = m.memory[k]; if (!r || (v.due || '') > (r.due || '')) m.memory[k] = v; });
  ['answers', 'matchAnswers', 'weights', 'scores'].forEach((k) => { m[k] = Object.assign({}, b[k], a[k]); });
  ['journal', 'notes'].forEach((k) => { m[k] = Object.assign({}, b[k]); Object.entries(a[k] || {}).forEach(([i, t]) => { if (t && String(t).length >= String(m[k][i] || '').length) m[k][i] = t; }); });
  m.bestChrono = Math.max(a.bestChrono || 0, b.bestChrono || 0);
  m.started = !!(a.started || b.started);
  if (a.startDate && b.startDate) m.startDate = a.startDate < b.startDate ? a.startDate : b.startDate;
  // Couleur Premium : le choix le plus récent l'emporte (enregistrée dans le compte, retrouvée à la reconnexion).
  const ta = a.premiumThemeAt || 0, tb = b.premiumThemeAt || 0, w = tb > ta ? b : a;
  if (w.premiumTheme) { m.premiumTheme = w.premiumTheme; m.premiumThemeAt = Math.max(ta, tb); } else { delete m.premiumTheme; delete m.premiumThemeAt; }
  return m;
}
const cloudData = () => { const d = Object.assign({}, S); delete d.sideWidth; return d; };
// Synchro automatique (04/12/2026) : avant chaque envoi, on relit la progression du compte et on la fusionne avec celle de cet appareil,
// pour qu'un onglet resté ouvert ailleurs n'efface jamais ce qui a été fait sur un autre appareil. Plus de bouton « Synchroniser ».
async function pushProgress(pullOnly) {
  if (!sb || !user || !pulled) return;
  if (pushing) return pushing;
  pushing = (async () => {
    const wasDirty = dirty; dirty = false;
    const r = await sb.from('progress').select('data').eq('user_id', user.id).maybeSingle();
    if (r.error) { dirty = dirty || wasDirty; return; }
    if (r.data && r.data.data) { const keep = S.sideWidth; Object.assign(S, mergeStates(S, r.data.data)); S.sideWidth = keep; S.owner = user.id; buildPlan(); persist(); applyPremiumTheme(); }
    if (pullOnly && !wasDirty && r.data) { lastSync = new Date(); return; }
    const { error } = await sb.from('progress').upsert({ user_id: user.id, data: cloudData(), updated_at: new Date().toISOString() });
    if (error) { dirty = true; return; }
    lastSync = new Date(); const el = document.getElementById('sync-status'); if (el) el.textContent = syncLabel();
  })();
  try { await pushing; } finally { pushing = null; }
}
window.queueSync = () => { if (!sb || !user) return; dirty = true; if (!pulled) return; clearTimeout(syncTimer); syncTimer = setTimeout(pushProgress, 2500); };
// En revenant sur l'onglet : on récupère ce qui a été fait sur un autre appareil (pages calmes seulement, pour ne pas couper un quizz).
async function refreshFromCloud() {
  if (!sb || !user || !pulled) return;
  await pushProgress(!dirty); renderSide();
  if (/^(#\/?(today|program|parcours)?)?$/.test(location.hash || '')) route();
}
async function pullAndMerge() {
  if (!sb || !user) return;
  const { data, error } = await sb.from('progress').select('data').eq('user_id', user.id).maybeSingle();
  if (error) return;
  // Progression d'un autre compte restée sur l'appareil : on ne la mélange pas.
  if (S.owner && S.owner !== user.id) clearLocalProgress();
  try { const old = JSON.parse(localStorage.getItem('civis-state-untagged') || 'null'); if (old) { Object.assign(S, mergeStates(S, old)); localStorage.removeItem('civis-state-untagged'); } } catch (_) {}
  if (data && data.data) { const keep = S.sideWidth; Object.assign(S, mergeStates(S, data.data)); S.sideWidth = keep; }
  S.owner = user.id; buildPlan(); persist(); applyTheme(); applyPremiumTheme();
  pulled = true; dirty = true; await pushProgress(); renderSide();
}
const syncLabel = () => lastSync ? `✅ Progression sauvegardée à ${lastSync.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Synchronisation…';
if (sb) {
  sb.auth.onAuthStateChange((event, session) => {
    const was = user; user = session ? session.user : null; authKnown = true; refreshPremium();
    if (user && !pulled) setTimeout(async () => { await pullAndMerge(); if (location.search.includes('code=')) { history.replaceState(null, '', location.pathname + '#/account'); route(); } else { const h = location.hash || ''; if (/^#\/(session|weekly|quiz|chrono|match|review)/.test(h)) renderSide(); else route(); } }, 0);
    // Sans connexion, la progression d'un compte (S.owner) ne reste pas affichée : elle revient à la reconnexion.
    if (!user) { pulled = false; lastSync = null; if (S.owner || (event === 'SIGNED_OUT' && was)) { clearLocalProgress(); route(); } }
    renderSide();
  });
  document.addEventListener('visibilitychange', () => { if (!user || !pulled) return;
    if (document.visibilityState === 'hidden') { if (dirty) { clearTimeout(syncTimer); pushProgress(); } }
    else refreshFromCloud(); });
  window.addEventListener('pagehide', () => { if (user && pulled && dirty) { clearTimeout(syncTimer); pushProgress(); } });
}
/** À la déconnexion : la progression (déjà enregistrée dans le compte) est retirée de cet appareil ; elle revient à la reconnexion. */
function clearLocalProgress() {
  const keep = {}; S_PREFS.forEach((k) => { if (k in S) keep[k] = S[k]; });
  Object.keys(S).forEach((k) => delete S[k]);
  Object.assign(S, S_DEFAULTS(), keep);
  delete S.premiumTheme; delete S.premiumThemeAt; // la couleur Premium appartient au compte : elle revient à la reconnexion
  persist(); buildPlan(); renderSide();
}
async function logout() {
  if (!sb) return;
  clearTimeout(syncTimer); dirty = true; try { await pushProgress(); } catch (_) {}
  await sb.auth.signOut(); user = null; pulled = false; clearLocalProgress(); updateAccountUI(); toast('Déconnecté : ta progression est gardée dans ton compte');
  route();
}
/** Pastille de compte (en haut à droite, sur toutes les pages) : verte « Connecté » ou grise « Se connecter ». */
window.addEventListener('resize', () => updateAccountUI());
function updateAccountUI() {
  const on = typeof user !== 'undefined' && !!user;
  const pill = document.getElementById('account-pill');
  if (pill) { pill.classList.toggle('on', on); pill.title = on ? `Connecté : ${user.email}` : 'Se connecter pour sauvegarder ta progression';
    pill.setAttribute('aria-label', on ? 'Mon compte (connecté)' : 'Se connecter ou créer un compte');
    pill.innerHTML = `<span class="ap-icon" aria-hidden="true">👤<span class="ap-dot"></span></span><span class="ap-text">${on ? 'Connecté' : 'Se connecter / Créer un compte'}</span>`;
    pill.title = on ? `Connecté : ${user.email || ''} · cliquer pour se déconnecter` : 'Se connecter pour sauvegarder ta progression';
    pill.setAttribute('aria-label', on ? 'Se déconnecter' : 'Se connecter ou créer un compte');
    pill.setAttribute('href', on ? '#' : '#/account');
    pill.querySelector('.ap-text').innerHTML = on ? '<span class="ap-on">Connecté</span><span class="ap-off">Se déconnecter</span>' : 'Se connecter';
    // Le bouton ne sert qu'à se connecter ou se déconnecter (la page « Mon compte » est dans le menu).
    pill.onclick = on ? async (e) => { e.preventDefault(); if (!confirm('Se déconnecter ? Ta progression est enregistrée dans ton compte : elle disparaîtra de cet appareil et reviendra quand tu te reconnecteras.')) return; await logout(); } : null;
    // À l'arrivée : le bouton s'affiche en entier un instant (une fois l'état de connexion connu), puis se replie.
    if (!pill.dataset.intro && (authKnown || !sb)) { pill.dataset.intro = '1'; pill.classList.add('peek'); setTimeout(() => pill.classList.remove('peek'), 1800); } }
  const hl = document.getElementById('hero-login');
  if (hl) hl.innerHTML = on ? `<span class="hero-logged">✅ Connecté : ta progression est sauvegardée</span>`
    : `<a class="btn hero-login-btn" href="#/account">👤 Se connecter / créer un compte</a><span class="hero-login-sub">Sans mot de passe : pour retrouver ta progression sur tous tes appareils</span>`;
}
/** Carte « Mon calendrier » : date de début et rythme (fiches par jour). */
function calendarCard() {
  const sess = PLAN.filter((d) => d.kind === 'session'), withL = sess.filter((d) => d.lessons.length);
  const left = PLAN.filter((d) => d.date >= today() && d.kind === 'session' && d.lessons.length);
  const remaining = C.lessons.filter((l) => !isDone(l)).length;
  const perDay = withL.length ? (C.lessons.length / withL.length) : 0;
  const maxDay = Math.max(0, ...sess.map((d) => d.lessons.length));
  return `<section class="qcol"><div class="qcol-icon">📅</div><h2>Mon calendrier</h2>
    <label class="small">Date de début du parcours<br><input type="date" id="acc-sd" value="${esc(S.startDate)}" max="${C.firstRound}" class="date-input"></label>
    <div class="qcol-stats" style="margin-top:12px"><div><b>${perDay ? perDay.toFixed(1).replace('.', ',') : '–'}</b><span>fiche(s) par jour en moyenne</span></div><div><b>${left.length}</b><span>séances restantes</span></div></div>
    <p class="small" style="margin:0">${C.lessons.length} fiches réparties jusqu'au ${fmtLong(addDays(FIRST_ROUND, -1))} : 6 séances par semaine, puis un bilan le 7e jour. ${maxDay > 1 ? `Certains jours comptent jusqu'à <strong>${maxDay} fiches</strong>.` : 'Une fiche par jour.'} Il te reste <strong>${remaining}</strong> fiche(s) à lire.</p>
    <p class="muted small cal-tip" style="margin-top:8px">Change la date de début pour recalculer le rythme : plus tu commences tôt, moins il y a de fiches par jour.</p></section>`;
}
function bindCalendar(rerender) {
  const el = document.getElementById('acc-sd');
  if (el) el.onchange = (e) => { if (e.target.value) { S.startDate = e.target.value; buildPlan(); save(); toast('Calendrier recalculé'); rerender(); } };
}
/** Statut premium du compte connecté (table protégée : chacun ne lit que sa propre ligne). */
// Compte de l'éditeur : tout débloqué pour vérifier le site. Seule l'empreinte SHA-256 de l'adresse e-mail est stockée, jamais l'adresse.
const OWNER_HASHES = ['bd6f2cf818aa155418fbe63ebe8cf196d51827005f2534db613545c98e69b77f'];
/** SHA-256 en JavaScript pur : crypto.subtle n'existe que sur une page HTTPS (le site peut encore s'ouvrir en http://). */
function sha256Hex(str) {
  const b = new TextEncoder().encode(str), K = [], H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  for (let n = 2, c = 0; c < 64; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) K[c++] = (Math.cbrt(n) % 1) * 2 ** 32 | 0; }
  const len = ((b.length + 9 + 63) >> 6) << 6, m = new Uint8Array(len); m.set(b); m[b.length] = 0x80;
  const dv = new DataView(m.buffer); dv.setUint32(len - 4, b.length * 8); dv.setUint32(len - 8, Math.floor(b.length / 2 ** 29));
  const r = (x, n) => (x >>> n) | (x << (32 - n)), w = new Int32Array(64);
  for (let o = 0; o < len; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++) { const a = w[i - 15], c = w[i - 2]; w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) | 0; }
    let [A, B, Cc, D, E, F, G, Hh] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (Hh + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0, t2 = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B) ^ (A & Cc) ^ (B & Cc))) | 0;
      Hh = G; G = F; F = E; E = (D + t1) | 0; D = Cc; Cc = B; B = A; A = (t1 + t2) | 0;
    }
    [A, B, Cc, D, E, F, G, Hh].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
  }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
async function isOwner() {
  try { return OWNER_HASHES.includes(sha256Hex(String(user && user.email || '').trim().toLowerCase())); } catch (_) { return false; }
}
async function refreshPremium() {
  const was = PREMIUM;
  if (!user) PREMIUM = false;
  else if (await isOwner()) PREMIUM = true;
  else if (!sb) PREMIUM = false;
  else { try { const { data, error } = await sb.from('premium_accounts').select('user_id').eq('user_id', user.id).maybeSingle(); PREMIUM = !error && !!data; } catch (_) { PREMIUM = false; } }
  premChecked = true; try { if (PREMIUM) localStorage.setItem('c1c-prem', '1'); else localStorage.removeItem('c1c-prem'); } catch (_) {}
  document.documentElement.classList.toggle('is-premium', PREMIUM); applyPremiumTheme(); renderSide(); mobileBookBar();
  if (was !== PREMIUM) route();
}
// Apparence des comptes premium (05/12) : « or » (par défaut) ou « classique » (bleu). Les bandeaux « Tout est débloqué » et « Compte Premium » restent dorés.
const SKINS = [['blue', 'Classique'], ['gold', 'Or'], ['violet', 'Violet'], ['green', 'Vert']];
const skinOf = () => (SKINS.some(([k]) => k === S.premiumTheme) ? S.premiumTheme : 'gold');
const applyPremiumTheme = () => { const h = document.documentElement.classList, k = PREMIUM ? skinOf() : 'blue';
  h.remove('has-skin', 'skin-gold', 'skin-violet', 'skin-green'); if (k !== 'blue') h.add('has-skin', 'skin-' + k); };
// Choix de la couleur Premium (04/12/2026) : dans Réglages › Apparence, à côté du thème clair / sombre.
const skinPicker = () => `<div class="prem-theme" role="radiogroup" aria-label="Couleur du site">${SKINS.map(([k, label]) => `<button type="button" class="pt-opt pt-${k}${skinOf() === k ? ' on' : ''}" data-pt="${k}" role="radio" aria-checked="${skinOf() === k}"><span class="pt-sw" aria-hidden="true"></span>${label}</button>`).join('')}</div>`;
const bindSkin = (rerender) => document.querySelectorAll('.prem-theme .pt-opt').forEach((b) => b.onclick = () => { S.premiumTheme = b.dataset.pt; S.premiumThemeAt = Date.now(); save(); applyPremiumTheme(); rerender(); });
/* Liste des fonctionnalités débloquées (04/12/2026) : simple liste stylisée dans le cadre « Accès premium » de Mon compte, sans liens. */
const PREM_FEATS = () => [
  ['📚', 'Fiches', `Les ${C.lessons.length} fiches en entier, sans limite par semaine · écoute audio`],
  ['🗳️', 'Candidats', 'Programmes thème par thème · positions détaillées et sourcées'],
  ['🧭', 'Questionnaires', 'De quel candidat suis-je proche ? en entier'],
  ['🏛️', 'Institutions et glossaire', 'Schéma « Qui fait quoi ? » · Institutions et Économie'],
  ['🎨', 'Apparence', 'Couleur du site : classique, or, violet ou vert (Réglages)'],
];
const premFeatsHtml = () => `<ul class="prem-feats" aria-label="Fonctionnalités débloquées">${PREM_FEATS().map(([ic, t, d]) => `<li><span class="pf-ic" aria-hidden="true">${ic}</span><span class="pf-txt"><strong>${t}</strong><small>${d}</small></span><span class="pf-ok" aria-hidden="true">✓</span></li>`).join('')}</ul>`;
const premiumCard = () => `<section class="qcol"><div class="qcol-icon">⭐</div><h2>Accès premium</h2>${PREMIUM
  ? `<p><strong>Actif</strong> : tout le site est débloqué, à vie. Merci pour ton soutien !</p>
     ${premFeatsHtml()}`
  : `<p>L’accès premium (${premiumPriceTxt()}, sur Tipeee, une seule fois) débloque tout le site à vie. Tu reçois ensuite un code par la messagerie Tipeee : saisis-le ici.</p>
     <form id="code-form" class="row wrap" style="gap:8px" autocomplete="off"><input id="code-in" class="gl-search" style="flex:1;min-width:180px;margin:0" placeholder="XXXX-XXXX-XXXX" maxlength="20" aria-label="Code premium" required>
     <button class="btn" type="submit">Activer</button></form><p id="code-msg" class="muted small" aria-live="polite"></p>
     <div class="qcol-actions"><a class="btn secondary" href="soutenir.html">Devenir premium sur Tipeee</a></div>`}</section>`;
function bindPremium() {
  const f = document.getElementById('code-form'); if (!f) return;
  f.onsubmit = async (e) => {
    e.preventDefault(); const msg = document.getElementById('code-msg'); msg.textContent = 'Vérification…';
    try {
      const { data, error } = await sb.functions.invoke('redeem-code', { body: { code: document.getElementById('code-in').value } });
      if (!error && data && data.premium) { msg.textContent = '✓ Accès premium activé !'; await refreshPremium(); viewAccount(); return; }
      const why = error && error.context && error.context.json ? (await error.context.json().catch(() => ({}))).error : (data && data.error);
      msg.textContent = { format: 'Le code doit avoir 12 caractères (XXXX-XXXX-XXXX).', invalide: 'Code inconnu ou déjà utilisé.', trop: 'Trop d’essais : réessaie dans une heure.', compte: 'Connecte-toi d’abord.' }[why]
        || 'L’activation n’est pas encore disponible. Réessaie plus tard ou écris-nous via Contact.';
    } catch (_) { msg.textContent = 'L’activation n’est pas encore disponible. Réessaie plus tard ou écris-nous via Contact.'; }
  };
}
/* Statistiques de visite (15/12/2026) : visibles seulement par l’éditeur, dans Mon compte. Totaux anonymes de la table page_views (supabase/stats.sql). */
const STAT_PAGE = (p) => ({ '/': 'Accueil', '/#/today': 'Aujourd’hui', '/#/program': 'Mes fiches', '/#/candidates': 'Candidats et programmes', '/#/glossaire': 'Glossaire',
  '/#/quiz': 'Questionnaires', '/#/lesson': 'Une fiche (dans l’appli)', '/#/session': 'Une séance', '/#/account': 'Mon compte' }[p] || p);
async function ownerStats(days) {
  const grid = $view.querySelector('.account-grid'); if (!grid || !sb) return;
  let box = document.getElementById('owner-stats');
  if (!box) { box = document.createElement('section'); box.id = 'owner-stats'; box.className = 'qcol owner-stats'; grid.appendChild(box); }
  box.innerHTML = '<div class="qcol-icon">📊</div><h2>Statistiques de visite</h2><p class="muted small">Chargement…</p>';
  const { data, error } = await sb.rpc('stats_summary', { nb_days: days });
  if (error || !data) { box.querySelector('p').textContent = 'Statistiques indisponibles (la table page_views est-elle installée dans Supabase ?).'; return; }
  const sum = (a, k) => a.reduce((t, x) => t + (x[k] || 0), 0), J = data.jours || [], last7 = J.filter((x) => x.day >= keyOf(addDays(today(), -6)));
  const max = Math.max(1, ...J.map((x) => x.visites));
  const list = (a, lab, k) => (a.length ? `<ol class="os-list">${a.map((x) => `<li><span>${esc(lab(x))}</span><b>${x[k]}</b></li>`).join('')}</ol>` : '<p class="muted small">Rien pour l’instant.</p>');
  box.innerHTML = `<div class="qcol-icon">📊</div><h2>Statistiques de visite</h2>
    <p class="muted small">Visible par vous seul. Comptage anonyme, sans cookie : une « visite » est une arrivée sur le site, une « page vue » chaque page affichée.</p>
    <div class="row wrap os-sw">${[7, 30, 90].map((d) => `<button class="btn ${d === days ? '' : 'ghost'} small" data-d="${d}">${d} jours</button>`).join('')}</div>
    <div class="qcol-stats"><div><b>${sum(last7, 'visites')}</b><span>visites (7 jours)</span></div><div><b>${sum(J, 'visites')}</b><span>visites (${days} jours)</span></div><div><b>${sum(J, 'vues')}</b><span>pages vues (${days} jours)</span></div></div>
    <div class="os-bars" aria-label="Visites par jour">${J.map((x) => `<i style="height:${Math.round(100 * x.visites / max)}%" title="${esc(x.day)} : ${x.visites} visite(s), ${x.vues} page(s) vue(s)"></i>`).join('')}</div>
    <h3>Pages les plus vues</h3>${list(data.pages || [], (x) => STAT_PAGE(x.path), 'vues')}
    <h3>D’où viennent les visiteurs</h3>${list(data.sources || [], (x) => x.ref, 'visites')}
    <h3>Appareils</h3>${list(data.appareils || [], (x) => x.device === 'mobile' ? 'Téléphone' : 'Ordinateur', 'visites')}`;
  box.querySelectorAll('[data-d]').forEach((b) => { b.onclick = () => ownerStats(Number(b.dataset.d)); });
}
function viewAccount() {
  if (!sb) { $view.innerHTML = '<h1>👤 Mon compte</h1><p class="muted">La connexion est momentanément indisponible. Ta progression est gardée jusqu’à la fermeture du site.</p>'; return; }
  if (user) {
    $view.innerHTML = `<h1>👤 Mon compte</h1>
      <div class="account-grid">
        <section class="qcol"><div class="qcol-icon">👤</div><h2>Tu es connecté</h2><p><strong>${esc(user.email)}</strong></p>
          <p id="sync-status" class="muted small">${syncLabel()}</p>
          <p class="small">Ta progression (fiches, quizz, révisions, questionnaires, réponses « Et toi ? ») est sauvegardée automatiquement. Connecte-toi avec la même adresse sur un autre appareil pour la retrouver.</p>
          <div class="row wrap" style="gap:8px"><button class="btn secondary" id="logout">Se déconnecter</button></div>
          <div class="acc-danger"><p>Supprimer le compte efface <strong>définitivement</strong> ton adresse e-mail et ta progression sauvegardée en ligne.</p>
            <button class="btn danger" id="delete">Supprimer mon compte et mes données</button></div></section>
        ${premiumCard()}
        ${calendarCard()}
      </div>`;
    bindCalendar(viewAccount); bindPremium();
    isOwner().then((o) => { if (o) ownerStats(30); });
    document.getElementById('logout').onclick = async () => { await logout(); };
    document.getElementById('delete').onclick = async () => {
      if (!confirm('Supprimer définitivement ton compte et ta progression sauvegardée en ligne ?')) return;
      const { error } = await sb.rpc('delete_my_account');
      if (error) { alert("La suppression n'a pas abouti. Réessaie, ou écris à contact@choisir1candidat.fr."); return; }
      await sb.auth.signOut(); toast('Compte supprimé'); viewAccount();
    };
    return;
  }
  $view.innerHTML = `<h1>👤 Se connecter</h1>
    <p class="lead">Crée un compte avec ton e-mail pour <strong>sauvegarder ta progression</strong> et la retrouver sur tous tes appareils. Pas de mot de passe : tu reçois un <strong>lien de connexion</strong> par e-mail.</p>
    <div class="account-grid">
      <section class="qcol"><div class="qcol-icon">✉️</div><h2 id="step-title">1. Ton adresse e-mail</h2>
        <form id="f-email"><input type="email" id="email" required placeholder="prenom@exemple.fr" autocomplete="email" class="search" style="margin:4px 0 10px">
          <label class="small row" style="align-items:flex-start;gap:8px"><input type="checkbox" id="consent" required style="margin-top:3px"><span>J'accepte que mon adresse e-mail et ma progression soient enregistrées pour la sauvegarde de mon compte (voir <a href="confidentialite.html" target="_blank">Confidentialité</a>).</span></label>
          <button class="btn big" style="margin-top:12px" id="send">Recevoir mon lien de connexion</button></form>
        <form id="f-code" hidden>
          <p class="mail-sent">📬 Un e-mail vient d'être envoyé à <strong id="email-sent"></strong>.</p>
          <ol class="mail-steps"><li>Ouvre cet e-mail (regarde aussi dans les courriers indésirables).</li><li>Clique sur le lien de connexion qu'il contient.</li><li>Tu es connecté automatiquement, et ta progression est sauvegardée.</li></ol>
          <p class="muted small">Le lien doit s'ouvrir dans <strong>ce navigateur</strong>. S'il s'ouvre dans un autre (par exemple Safari au lieu de Brave), copie l'adresse du lien et colle-la ici, dans la barre d'adresse.</p>
          <div class="row wrap" style="gap:8px;margin-top:10px"><button type="button" class="btn secondary" id="resend">Renvoyer l'e-mail</button><button type="button" class="btn secondary" id="back-email">Changer d'adresse</button></div>
          <details class="code-alt"><summary>Tu as reçu un code à 6 chiffres plutôt qu'un lien ?</summary>
            <input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="123456" class="search code-input">
            <button class="btn" id="verify">Valider le code</button></details></form>
        <p id="acc-msg" class="small"></p></section>
      <section class="qcol"><div class="qcol-icon">🔒</div><h2>Ce que ça change</h2>
        <ul class="s-list-small"><li>Ta progression est sauvegardée automatiquement</li><li>Tu la retrouves sur ordinateur, téléphone et tablette</li><li>Aucun mot de passe à retenir</li><li>Tes données sont hébergées dans l'Union européenne</li><li>Tu peux supprimer ton compte à tout moment</li></ul>
        <p class="muted small">Le compte est facultatif, mais sans compte ta progression est effacée quand tu fermes le site.</p></section>
    </div>`;
  const msg = (t, ok) => { const m = document.getElementById('acc-msg'); m.textContent = t; m.className = 'small ' + (ok ? 'ok' : 'ko'); };
  let email = '';
  // Deux limites Supabase : 60 s entre deux e-mails à la même adresse, et un plafond d’e-mails par heure pour tout le site
  const limitMsg = (err) => /seconds/i.test(err.message) ? 'Un e-mail vient déjà de t’être envoyé : patiente une minute avant d’en redemander un.' : 'Trop de demandes d’e-mails sur le site en ce moment. Réessaie dans une heure, ou écris-nous via la page Contact.';
  document.getElementById('f-email').onsubmit = async (e) => {
    e.preventDefault(); email = document.getElementById('email').value.trim();
    const b = document.getElementById('send'); b.disabled = true; b.textContent = 'Envoi…';
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } });
    b.disabled = false; b.textContent = 'Recevoir mon lien de connexion';
    if (error) { msg(/rate|limit|seconds/i.test(error.message) ? limitMsg(error) : /fetch|network|Failed/i.test(error.message) ? "Connexion au service impossible : vérifie ta connexion internet (ou désactive un bloqueur de publicité pour ce site) puis réessaie." : "L'envoi a échoué : vérifie l'adresse et réessaie.", false); return; }
    document.getElementById('f-email').hidden = true; document.getElementById('f-code').hidden = false;
    document.getElementById('email-sent').textContent = email; document.getElementById('step-title').textContent = '2. Clique sur le lien reçu'; msg('', true);
  };
  document.getElementById('resend').onclick = async () => {
    const b = document.getElementById('resend'); b.disabled = true; b.textContent = 'Envoi…';
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } });
    b.disabled = false; b.textContent = 'Renvoyer l\'e-mail';
    msg(error ? (/rate|limit|seconds/i.test(error.message) ? limitMsg(error) : 'L\'envoi n\'a pas abouti. Réessaie dans un instant.') : 'Nouvel e-mail envoyé.', !error);
  };
  document.getElementById('back-email').onclick = () => { document.getElementById('f-email').hidden = false; document.getElementById('f-code').hidden = true; document.getElementById('step-title').textContent = '1. Ton adresse e-mail'; };
  document.getElementById('f-code').onsubmit = async (e) => {
    e.preventDefault(); const token = document.getElementById('code').value.replace(/\s/g, '');
    const b = document.getElementById('verify'); b.disabled = true; b.textContent = 'Vérification…';
    const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
    b.disabled = false; b.textContent = 'Se connecter';
    if (error) { msg('Code incorrect ou expiré. Vérifie-le, ou demande un nouveau code.', false); return; }
    toast('✅ Connecté : ta progression est sauvegardée');
  };
}

/* ---------- Fenêtre « livre » permanente sur smartphone (fermée pour la visite en cours seulement) ---------- */
function mobileBookBar() {
  let closed = false; try { closed = sessionStorage.getItem('c1c-book-closed') === '1'; } catch (_) {}
  const landing = document.body.classList.contains('landing');
  let bar = document.getElementById('book-bar');
  if (closed || !SUPPORT_URL || landing || premLook()) { if (bar) bar.remove(); return; }
  if (bar) return;
  bar = document.createElement('div'); bar.id = 'book-bar'; bar.className = 'book-bar';
  bar.innerHTML = xmasOn() ? `<a href="soutenir.html" class="bb-link"><img src="img/livre-mini.png?v=1" alt=""><span><strong>🎄 Offre Noël : <b>5 €</b></strong><small>Tout le site à vie + le livre · jusqu'au 31/12</small></span><span class="bb-cta">J'en profite</span></a>`
    : `<a href="soutenir.html" class="bb-link"><img src="img/livre-mini.png?v=1" alt=""><span><strong>⭐ Accès premium · 7 €</strong><small>Tout le site débloqué à vie · livre PDF seul : 5 €</small></span><span class="bb-cta">Je débloque</span></a>`;
  bar.classList.toggle('xmas', xmasOn());
  bar.innerHTML += `
    <button class="bb-close" aria-label="Fermer">✕</button>`;
  bar.querySelector('.bb-close').onclick = () => { try { sessionStorage.setItem('c1c-book-closed', '1'); } catch (_) {} bar.remove(); };
  document.body.appendChild(bar);
}

/* Carte du livre sur l'accueil. Pendant l'offre de Noël : à 3 s les clochettes sonnent (cloche qui s'agite sur la carte),
   à 5 s, quand le Père Noël sort de la cheminée, la carte se retourne et devient l'offre de Noël. */
/* Pendant l'offre, la carte a deux faces déjà en place (recto : le livre, verso : l'offre de Noël), empilées dans la même case :
   sa taille ne change jamais et le retournement est un seul mouvement 3D, sans rien recharger. */
const heroFront = () => `<img src="img/livre-mini.png?v=1" alt=""><span><strong>⭐ Accès premium : tout le site débloqué à vie</strong><br>7 € · le livre PDF seul : 5 €</span>`;
const heroXmasInner = () => `<img src="img/livre-mini.png?v=1" alt=""><span><strong>Tout le site débloqué à vie + le livre officiel</strong><br>${xmasPrice} · jusqu'au 31 décembre</span>`;
const heroBookInner = () => !xmasOn() ? heroFront()
  : `<span class="hp-inner"><span class="hp-face hp-front">${heroFront()}</span><span class="hp-face hp-back" aria-hidden="true"><em class="hp-tag">🎄 Offre de Noël</em>${heroXmasInner()}</span></span>`;
function heroMorph(hero) {
  const card = hero.querySelector('.hero-promo.hp3d'); if (!card || !xmasOn()) return;
  card.classList.add('flipped'); // la transition CSS fait tourner la carte d'un seul mouvement (0,9 s)
  card.querySelector('.hp-front')?.setAttribute('aria-hidden', 'true');
  card.querySelector('.hp-back')?.removeAttribute('aria-hidden');
  xmasChime();
}
/* Carillon de Noël au retournement : quatre cloches qui descendent (ding, ding, ding, dong) sur un fond de grelots.
   Cloches synthétisées (partiels d'une vraie cloche : bourdon, tierce mineure, quinte, octave), rien à télécharger.
   Comme tous les sons du site, il ne joue qu'après un premier clic sur le site (règle des navigateurs). */
function xmasChime() {
  const ctx = audioCtx(); if (!ctx) return;
  const play = () => {
    const t0 = ctx.currentTime + 0.03, out = ctx.createGain(), soft = ctx.createBiquadFilter(); out.gain.value = 0.55;
    soft.type = 'lowpass'; soft.frequency.value = 2600; soft.Q.value = 0.5; out.connect(soft).connect(ctx.destination); // moins d'aigus
    [[1047, 0], [880, 0.18], [784, 0.36], [523, 0.6]].forEach(([f, dt], n) => {
      const t = t0 + dt, len = n === 3 ? 2.4 : 1.5;
      [[0.5, 0.25], [1, 1], [1.19, 0.35], [1.5, 0.25], [2, 0.3], [2.74, 0.12]].forEach(([m, a]) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 * a, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + len / (m > 1 ? m * 0.8 : 1));
        o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05);
      });
    });
    for (let k = 0; k < 10; k++) { // grelots légers pendant que la carte tourne
      const t = t0 + k * 0.09 + Math.random() * 0.02, f = 1500 + Math.random() * 500;
      [1, 2.76].forEach((m, j) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03 / (j + 1), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); o.connect(g).connect(out); o.start(t); o.stop(t + 0.3); });
    }
  };
  if (ctx.state === 'running') play(); else ctx.resume().then(play).catch(() => {});
}
/* ---------- Accueil : tampon, décor, son et vibration synchronisés ----------
   1. Le décor est inséré dans la page (une image de fond ne rejoue pas ses animations une fois en cache).
   2. Le tampon ne part qu'une fois le décor prêt (classe .go), pour que tout parte ensemble.
   3. Au choc (délai 0,4 s + 30 % de 1,2 s = 0,76 s après .go), on ajoute .hit : arbres et drapeaux bougent,
      le son et la vibration partent au même instant. Durées calées sur styles.css (hSway 1,6-1,8 s, hWave 1,8 s).
   Le son n'est permis par les navigateurs qu'après un clic sur le site ; la vibration n'existe que sur Android. */
let heroSvg = null, fxCtx = null;
const getHeroSvg = () => heroSvg || (heroSvg = fetch('img/elysee-accueil.svg?v=3').then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
  .then((t) => t.replace(/<style[\s\S]*?<\/style>/, '').replace(/<\?xml[^>]*>/, '')).catch((e) => { heroSvg = null; throw e; }));
function startHero(hero) {
  if (!hero) return;
  const art = hero.querySelector('.hero-art'), stamp = hero.querySelector('.stamp-in');
  const go = () => {
    if (!hero.isConnected) return;
    const ctx = audioCtx(); // ouvert dès maintenant : il a 0,76 s pour être prêt avant le choc
    void hero.offsetWidth; hero.classList.add('go'); void hero.offsetWidth;
    // L'image décide : on attend l'heure exacte où l'animation du tampon démarre vraiment, puis on vise le choc
    // (délai 0,4 s + 30 % de 1,2 s = 0,76 s). Arbres et drapeaux partent du même instant en CSS (délai .76s).
    const an = stamp.getAnimations ? stamp.getAnimations().find((x) => x.animationName === 'stampSlam') : null;
    if (an && an.ready) an.ready.then(() => { if (hero.isConnected) stampFx(ctx, (an.startTime ?? performance.now()) + 760); }).catch(() => {});
    else stampFx(ctx, performance.now() + 760);
    // Période de Noël : après 5 s sur l'accueil, le Père Noël sort de la cheminée.
    // Le Père Noël part au coup de tampon (0,76 s), en même temps que les oiseaux et les drapeaux.
    if (isChristmas()) setTimeout(() => { if (hero.isConnected && !document.hidden) runSanta(hero); }, 760);
    // Offre de Noël : la carte du livre se retourne pendant le parcours du Père Noël (il est sonné sur le toit, vers 5 s),
    // puis il vient s'asseoir dessus (voir runSanta).
    setTimeout(() => { if (hero.isConnected) heroMorph(hero); }, 760 + 4200);
  };
  getHeroSvg().then((svg) => { if (!hero.isConnected) return; art.innerHTML = svg; art.querySelector('svg')?.insertAdjacentHTML('beforeend', heroBirds()); art.classList.add('inline'); go(); }).catch(() => { art.classList.add('fallback'); go(); });
}
/* Oiseaux posés en haut des arbres du décor (coordonnées du SVG) ; au choc, ils s'envolent et quittent l'écran.
   [x, y du sommet de l'arbre, dx, dy du trajet, retard de réaction en s] — les oiseaux de gauche partent à gauche, ceux de droite à droite. */
const BIRDS = [ // grands arbres visibles (gauche / droite du palais), puis orangers en pot devant le palais (visibles aussi sur iPhone)
  [-341, 478, -820, -470, .06], [-57, 487, -700, -520, .13], [80, 478, -600, -560, .02], [216, 467, -480, -600, .09],
  [1415, 480, 480, -600, .04], [1568, 484, 600, -560, .11], [1709, 474, 720, -520, .07], [1997, 491, 840, -470, .15],
  [420, 700, -520, -820, .03], [620, 700, -300, -860, .10], [980, 700, 300, -860, .05], [1180, 700, 520, -820, .12]];
function heroBirds() {
  return `<g class="birds" aria-hidden="true">${BIRDS.map(([x, y, dx, dy, d], i) => `<g transform="translate(${x} ${y + 6})"><g class="bird" style="--dx:${dx}px;--dy:${dy}px;--d:${(0.76 + d).toFixed(2)}s;--f:${(0.15 + (i % 3) * 0.02).toFixed(2)}s">
    <path class="bw" d="M-24 0 Q-12 -13 0 0 Q12 -13 24 0" /><ellipse cx="0" cy="2" rx="5.5" ry="4" /></g></g>`).join('')}</g>`;
}
function audioCtx() {
  if (!document.body.classList.contains('landing')) return null; // sons réservés à l'accueil
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try { fxCtx = fxCtx || new AC({ latencyHint: 'interactive' }); } catch (e) { return null; }
  if (fxCtx.state === 'suspended') fxCtx.resume().catch(() => {});
  return fxCtx;
}
/* impact = instant du choc, sur l'horloge de la page (performance.now). Le son est programmé sur l'horloge audio
   en tenant compte du délai de sortie (enceintes, écouteurs Bluetooth), pour être entendu pile au moment du choc. */
function stampFx(ctx, impact) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const active = !navigator.userActivation || navigator.userActivation.hasBeenActive;
  // Vibration : le choc, puis de petites secousses au rythme des arbres (0,2 s · 0,5 s · 0,85 s).
  if (active && navigator.vibrate) setTimeout(() => { try { navigator.vibrate([35, 150, 16, 300, 10, 340, 6]); } catch (e) {} }, Math.max(0, impact - performance.now()));
  if (!ctx) return;
  const schedule = () => {
    let t0;
    const ts = ctx.getOutputTimestamp && ctx.getOutputTimestamp();
    if (ts && ts.performanceTime > 0) t0 = ts.contextTime + (impact - ts.performanceTime) / 1000;
    else t0 = ctx.currentTime + (impact - performance.now()) / 1000 - (ctx.outputLatency || ctx.baseLatency || 0);
    if (t0 < ctx.currentTime - 0.08) return; // trop tard (onglet en arrière-plan…) : mieux vaut aucun son qu'un son décalé
    playStamp(ctx, Math.max(t0, ctx.currentTime + 0.005));
  };
  if (ctx.state === 'running') schedule();
  else ctx.resume().then(schedule).catch(() => {});
}
function playStamp(ctx, t0) {
  const out = ctx.createGain(); out.gain.value = 0.95; out.connect(ctx.destination);
  const noise = (dur) => { const n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; return s; };
  const env = (g, t, pts) => { g.gain.setValueAtTime(0.0001, t); pts.forEach(([dt, v]) => g.gain.linearRampToValueAtTime(v, t + dt)); };
  // 1. Le choc, grave et sourd : une basse qui tombe (85 → 38 Hz), un corps étouffé (bruit filtré sous 260 Hz)
  //    et un tout petit contact du caoutchouc, lui aussi adouci (sous 700 Hz).
  const o = ctx.createOscillator(), og = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(85, t0); o.frequency.exponentialRampToValueAtTime(38, t0 + 0.22);
  og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(1, t0 + 0.006); og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
  o.connect(og).connect(out); o.start(t0); o.stop(t0 + 0.35);
  const b = noise(0.2), bf = ctx.createBiquadFilter(), bg = ctx.createGain();
  bf.type = 'lowpass'; bf.frequency.setValueAtTime(260, t0); bf.Q.value = 0.7;
  bg.gain.setValueAtTime(0.0001, t0); bg.gain.exponentialRampToValueAtTime(0.9, t0 + 0.004); bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
  b.connect(bf).connect(bg).connect(out); b.start(t0); b.stop(t0 + 0.2);
  const c = noise(0.06), cf = ctx.createBiquadFilter(), cg = ctx.createGain();
  cf.type = 'lowpass'; cf.frequency.value = 700;
  cg.gain.setValueAtTime(0.0001, t0); cg.gain.exponentialRampToValueAtTime(0.25, t0 + 0.002); cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.045);
  c.connect(cf).connect(cg).connect(out); c.start(t0); c.stop(t0 + 0.06);
  // 2. Les feuilles : souffle qui suit la vitesse des arbres (hSway, 1,6-1,8 s, allers-retours à 12/30/50/70 %).
  const L = 1.8, r = noise(L), hp = ctx.createBiquadFilter(), bp = ctx.createBiquadFilter(), rg = ctx.createGain();
  hp.type = 'highpass'; hp.frequency.value = 1800; bp.type = 'bandpass'; bp.frequency.value = 4200; bp.Q.value = 0.6;
  env(rg, t0, [[0.1, 0.15], [0.2, 0.08], [0.36, 0.12], [0.5, 0.05], [0.68, 0.08], [0.85, 0.03], [1.02, 0.045], [1.2, 0.018], [1.5, 0.01], [L, 0.0001]]);
  r.connect(hp).connect(bp).connect(rg).connect(out); r.start(t0); r.stop(t0 + L);
  // 2 bis. Les oiseaux qui s'envolent : froissement d'ailes qui palpite (≈ 13 battements/s) et s'éloigne, plus deux petits cris.
  const wl = 1.1, w = noise(wl), wf = ctx.createBiquadFilter(), wg = ctx.createGain(), am = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  wf.type = 'bandpass'; wf.frequency.value = 1100; wf.Q.value = 0.9;
  lfo.frequency.value = 13; lg.gain.value = 0.5; am.gain.value = 0.5; lfo.connect(lg).connect(am.gain);
  env(wg, t0 + 0.06, [[0.08, 0.16], [0.35, 0.09], [0.7, 0.03], [wl, 0.0001]]);
  w.connect(wf).connect(am).connect(wg).connect(out); w.start(t0 + 0.06); w.stop(t0 + 0.06 + wl); lfo.start(t0 + 0.06); lfo.stop(t0 + 0.06 + wl);
  [[0.14, 3200, 4300], [0.31, 3600, 4700]].forEach(([dt, f1, f2]) => {
    const p = ctx.createOscillator(), pg = ctx.createGain(), t = t0 + dt;
    p.type = 'sine'; p.frequency.setValueAtTime(f1, t); p.frequency.exponentialRampToValueAtTime(f2, t + 0.07);
    pg.gain.setValueAtTime(0.0001, t); pg.gain.exponentialRampToValueAtTime(0.05, t + 0.01); pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    p.connect(pg).connect(out); p.start(t); p.stop(t + 0.09);
  });
  // 3. Les drapeaux : un claquement de tissu à chaque battement (hWave : 10/28/48/70 % de 1,8 s).
  [[0.18, 0.28], [0.5, 0.18], [0.86, 0.1], [1.26, 0.05]].forEach(([dt, v]) => {
    const f = noise(0.12), ff = ctx.createBiquadFilter(), fg = ctx.createGain(), t = t0 + dt;
    ff.type = 'bandpass'; ff.frequency.value = 550; ff.Q.value = 1.2;
    fg.gain.setValueAtTime(0.0001, t - 0.04); fg.gain.linearRampToValueAtTime(v, t); fg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    f.connect(ff).connect(fg).connect(out); f.start(t - 0.04); f.stop(t + 0.12);
  });
}
/* ---------- Accueil, période de Noël (1er décembre - 6 janvier) : le Père Noël coincé dans la cheminée ----------
   Après 5 s sur l'accueil : son bonnet sort de la cheminée, il regarde autour de lui, se tortille (gros ventre coincé)
   en grognant, puis « Hooooop ! » il jaillit, fait un salto, retombe assis sur le toit, sonné (étoiles qui tournent),
   voit que sa hotte est tombée sur l'aile du palais, saute la chercher, la met sur son dos et s'en va en se dandinant.
   Tout est dessiné en SVG dans le décor et animé avec une seule horloge ; les sons sont calés sur la même horloge
   (Web Audio pour les bruitages, sans voix). Coordonnées = celles du SVG du décor. */
const isChristmas = () => { const d = new Date(), m = d.getMonth(), j = d.getDate(); return m === 11 || (m === 0 && j <= 6); };
const SANTA = { capY: 366, roofY: 416, roofEnd: 1236, wingY: 512, wingStart: 1290, wingEnd: 1492, chimneyX: 1180 };
function santaChimney(svg, art) {
  // Cheminée de droite si elle est visible ; sinon (écran étroit, iPhone) on en ajoute une sur la partie visible du toit.
  const toScreen = (x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = y; return p.matrixTransform(svg.getScreenCTM()); };
  const r = art.getBoundingClientRect(), s = toScreen(SANTA.chimneyX, SANTA.capY);
  if (s.x > r.left + 40 && s.x < r.right - 60) return SANTA.chimneyX;
  const inv = svg.getScreenCTM().inverse(), p = svg.createSVGPoint(); p.x = r.left + r.width * 0.68; p.y = s.y;
  const x = Math.round(Math.min(1150, Math.max(700, p.matrixTransform(inv).x)));
  svg.querySelector('.birds')?.insertAdjacentHTML('beforebegin', `<g class="santa-chimney"><rect x="${x - 14}" y="372" width="28" height="50" fill="#e9dcc0"/><rect x="${x - 18}" y="366" width="36" height="9" fill="#d6c39d"/></g>`);
  return x;
}
/* Dessin du Père Noël (origine = sous ses bottes), partagé par le décor et par la carte où il finit assis. */
const santaSack = (id) => `<g class="${id}"><path d="M-17 -2 Q-21 -30 -6 -40 L6 -40 Q21 -30 17 -2 Q0 6 -17 -2 Z" fill="#8a5a2b" stroke="#6b4320" stroke-width="2"/>
      <rect x="-12" y="-52" width="11" height="12" fill="#d0263a" rx="1.5"/><rect x="-7.5" y="-52" width="2" height="12" fill="#ffd24a"/>
      <rect x="1" y="-49" width="11" height="10" fill="#1e8e3e" rx="1.5"/><rect x="5.5" y="-49" width="2" height="10" fill="#ffd24a"/>
      <path d="M-7 -40 Q0 -44 7 -40" fill="none" stroke="#6b4320" stroke-width="3" stroke-linecap="round"/></g>`;
function santaFigure() {
  const star = (a) => { const x = Math.cos(a) * 17, y = Math.sin(a) * 17; return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" d="M0 -5 L1.5 -1.6 L5 -1.5 L2.3 0.9 L3.1 4.5 L0 2.5 L-3.1 4.5 L-2.3 0.9 L-5 -1.5 L-1.5 -1.6 Z" fill="#ffd24a" stroke="#e0a800" stroke-width=".6"/>`; };
  const arm = (cls, x) => `<g transform="translate(${x} -56)"><g class="${cls}"><rect x="-5" y="-2" width="10" height="21" rx="5" fill="#d0263a"/><rect x="-6" y="15" width="12" height="4" rx="2" fill="#fff"/><circle cx="0" cy="22.5" r="5" fill="#2e4a2a"/></g></g>`;
  return `      <ellipse cx="-9" cy="-3" rx="9" ry="5" fill="#1d1d1f"/><ellipse cx="10" cy="-3" rx="9" ry="5" fill="#1d1d1f"/>
      <rect x="-15" y="-22" width="11" height="18" fill="#c21f32"/><rect x="4" y="-22" width="11" height="18" fill="#c21f32"/>
      ${arm('s-armL', -25)}${arm('s-armR', 25)}
      <ellipse cx="0" cy="-38" rx="32" ry="26" fill="#d0263a"/>
      <ellipse cx="-9" cy="-48" rx="10" ry="7" fill="#e85a6a" opacity=".55"/>
      <rect x="-3.5" y="-62" width="7" height="48" fill="#fff"/>
      <path d="M-31 -41 Q0 -35 31 -41 L31 -33 Q0 -27 -31 -33 Z" fill="#1d1d1f"/><rect x="-6" y="-41" width="12" height="10" rx="2" fill="none" stroke="#ffd24a" stroke-width="3"/>
      <path d="M-30 -24 Q0 -10 30 -24 Q28 -14 0 -11 Q-28 -14 -30 -24 Z" fill="#fff"/>
      <circle cx="0" cy="-67" r="12" fill="#f6c9a8"/>
      <path d="M-14 -66 Q-16 -50 -6 -45 Q0 -40 6 -45 Q16 -50 14 -66 Q8 -58 0 -60 Q-8 -58 -14 -66 Z" fill="#fff"/>
      <circle cx="-7" cy="-63" r="2.6" fill="#f2a1a1"/><circle cx="7" cy="-63" r="2.6" fill="#f2a1a1"/>
      <path d="M-8 -60 Q-4 -63 0 -60 Q4 -63 8 -60 Q4 -56 0 -58.5 Q-4 -56 -8 -60 Z" fill="#fff"/>
      <circle cx="0" cy="-63.5" r="2.6" fill="#e08a7a"/>
      <g class="s-eyes"><circle cx="-4.5" cy="-68.5" r="1.6" fill="#1d1d1f"/><circle cx="4.5" cy="-68.5" r="1.6" fill="#1d1d1f"/></g>
      <g class="s-dizzy" opacity="0" stroke="#1d1d1f" stroke-width="1.2" stroke-linecap="round"><path d="M-6.5 -70.5 l4 4 M-2.5 -70.5 l-4 4 M2.5 -70.5 l4 4 M6.5 -70.5 l-4 4"/></g>
      <path d="M-12 -74 Q-4 -100 16 -94 Q8 -84 12 -74 Z" fill="#d0263a"/>
      <rect x="-14" y="-78" width="28" height="7" rx="3.5" fill="#fff"/><circle cx="17" cy="-94" r="4.5" fill="#fff"/>
      <g class="s-stars" opacity="0" transform="translate(0 -104) scale(1 .45)"><g class="s-stars-r">${[0, 2.1, 4.2].map(star).join('')}</g></g>`;
}
function santaSvg() {
  const sack = santaSack;
  return `<g class="santa-scene" aria-hidden="true">
    <defs><clipPath id="santa-clip" clipPathUnits="userSpaceOnUse"><rect x="-3000" y="-3000" width="8000" height="${3000 + SANTA.capY}"/></clipPath></defs>
    <g class="santa-snow"></g>
    ${sack('s-sack')}
    <g class="santa-wrap" clip-path="url(#santa-clip)"><g class="s-body"><g class="s-waddle">
      <g transform="translate(-24 -6)">${sack('s-backsack')}</g>
      ${santaFigure()}
    </g></g></g>
  </g>`;
}
function runSanta(hero) {
  const art = hero.querySelector('.hero-art'), svg = art && art.querySelector('svg');
  if (!svg || !hero.isConnected || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cx = santaChimney(svg, art);
  svg.querySelector('.birds')?.insertAdjacentHTML('afterend', santaSvg());
  const sc = svg.querySelector('.santa-scene'), body = sc.querySelector('.s-body'), wrap = sc.querySelector('.santa-wrap');
  const $ = (c) => sc.querySelector(c);
  // --- Chorégraphie (secondes depuis le début) ---
  const landX = Math.min(cx + 40, SANTA.roofEnd - 14), walk1 = Math.max(0.4, (SANTA.roofEnd - landX) / 110);
  const sackX = SANTA.wingStart + 40, tEdge = 6.5 + walk1, tHop = tEdge + 0.35, tWing = tHop + 0.5, tSack = tWing + 0.5;
  const tPick = tSack + 0.35, tGo = tPick + 0.3, walk2 = (SANTA.wingEnd - sackX) / 120, tEnd = tGo + walk2;
  // Pendant l'offre de Noël, il ne part plus derrière l'arbre : une fois sa hotte ramassée, il saute s'asseoir sur la carte de l'offre.
  const card = xmasOn() ? hero.querySelector('.hero-promo.hp3d') : null, D = card ? tGo : tEnd + 0.9;
  const P = (x, y, r = 0, sx = 1, sy = 1) => `translate(${x}px, ${y}px) translate(0px, -45px) rotate(${r}deg) scale(${sx}, ${sy}) translate(0px, 45px)`;
  const K = (frames) => frames.map(([t, x, y, r, sx, sy, e]) => ({ offset: Math.min(1, t / D), transform: P(x, y, r, sx, sy), easing: e || 'ease-in-out' }));
  const Y = SANTA.roofY, W = SANTA.wingY;
  const bodyFrames = [
    [0, cx, 470], [0.5, cx, 442, 0, 1, 1, 'ease-out'], [1.0, cx, 425], [1.25, cx, 425, -7], [1.5, cx, 425, 7], [1.65, cx, 425, 0],
    [1.85, cx, 410, -8, .94, 1.06], [2.1, cx, 419, 6, 1.06, .94], [2.4, cx, 404, -9, .93, 1.07], [2.7, cx, 415, 8, 1.05, .95],
    [3.0, cx, 398, -5, .9, 1.1], [3.3, cx, 409, 0, 1.12, .88, 'cubic-bezier(.2,.8,.3,1)'],
    [3.42, cx, 355, 0, .88, 1.15, 'ease-out'], [3.8, (cx + landX) / 2, 230, 200, 1, 1, 'ease-in'],
    [4.15, landX, Y, 360, 1.25, .72, 'ease-out'], [4.32, landX, Y, 360, .94, 1.06], [4.5, landX, Y, 360],
    [4.9, landX, Y, 352], [5.3, landX, Y, 368], [5.7, landX, Y, 353], [6.1, landX, Y, 366], [6.3, landX, Y, 360],
    [6.5, landX, Y, 360, 1, 1, 'linear'], [tEdge, SANTA.roofEnd, Y, 360], [tEdge + 0.15, SANTA.roofEnd, Y, 372], [tHop, SANTA.roofEnd, Y, 360, 1.05, .9, 'ease-out'],
    [tHop + 0.22, (SANTA.roofEnd + SANTA.wingStart) / 2, Y - 40, 360, 1, 1, 'ease-in'], [tWing, SANTA.wingStart, W, 360, 1.15, .82, 'ease-out'], [tWing + 0.15, SANTA.wingStart, W, 360],
    [tSack - 0.05, sackX - 12, W, 360], [tPick - 0.15, sackX - 12, W, 360, 1.08, .84], [tPick, sackX - 12, W, 360, 1, 1, 'linear'],
    [tGo, sackX - 12, W, 360, 1, 1, 'linear'], [tEnd, SANTA.wingEnd, W, 360, 1, 1, 'ease-out'], [tEnd + 0.4, SANTA.wingEnd + 60, W - 70, 375, 1, 1, 'ease-in'],
    [D, SANTA.wingEnd + 110, W + 40, 390]].filter((f) => !card || f[0] < tGo).concat(card ? [[D, sackX - 12, W, 360]] : []);
  const opts = { duration: D * 1000, fill: 'both' };
  const anims = [];
  const A = (el, kf, o = opts) => { if (el) anims.push(el.animate(kf, o)); };
  A(body, K(bodyFrames));
  if (!card) A(body, [{ opacity: 1 }, { opacity: 1, offset: (tEnd + 0.4) / D }, { opacity: 0 }], opts);
  // Hotte : sort avec lui, vole plus loin et tombe sur l'aile du palais ; il la ramasse.
  const sk = $('.s-sack'), SK = (t, x, y, r = 0, e = 'ease-in-out') => ({ offset: t / D, transform: `translate(${x}px, ${y}px) rotate(${r}deg)`, easing: e });
  A(sk, [SK(0, cx, 470), SK(3.38, cx, 470, 0, 'ease-out'), SK(3.45, cx, 360, 0, 'ease-out'), SK(4.0, (cx + sackX) / 2, 200, 240, 'ease-in'),
    SK(4.6, sackX, W, 400, 'ease-out'), SK(4.75, sackX + 6, W - 14, 410, 'ease-in'), SK(4.9, sackX + 9, W, 400), SK(tPick - 0.01, sackX + 9, W, 400), SK(D, sackX + 9, W, 400)]);
  A(sk, [{ opacity: 0 }, { opacity: 0, offset: 3.4 / D }, { opacity: 1, offset: 3.42 / D }, { opacity: 1, offset: tPick / D }, { opacity: 0, offset: (tPick + 0.01) / D }, { opacity: 0 }]);
  A($('.s-backsack'), [{ opacity: 0 }, { opacity: 0, offset: tPick / D }, { opacity: 1, offset: (tPick + 0.01) / D }, { opacity: 1 }]);
  // Bras : levés pour s'extraire, agités pendant le vol, baissés une fois assis.
  const arms = (s) => [[0, 0], [1.6, 0], [1.75, 150], [2.05, 128], [2.35, 160], [2.65, 125], [2.95, 165], [3.3, 140], [3.8, 175], [4.15, 120], [4.4, 25], [tPick - 0.2, 25], [tPick, 60], [tPick + 0.2, 10], [D, 10]]
    .map(([t, a]) => ({ offset: t / D, transform: `rotate(${s * a}deg)` }));
  A($('.s-armL'), arms(1)); A($('.s-armR'), arms(-1));
  // Yeux : regarde à gauche, à droite ; croix quand il est sonné.
  A($('.s-eyes'), [{ transform: 'translate(0px,0px)' }, { transform: 'translate(0px,0px)', offset: 1.1 / D }, { transform: 'translate(-2px,0px)', offset: 1.25 / D }, { transform: 'translate(2px,0px)', offset: 1.5 / D }, { transform: 'translate(0px,0px)', offset: 1.65 / D }, { transform: 'translate(0px,0px)' }]);
  A($('.s-eyes'), [{ opacity: 1 }, { opacity: 1, offset: 4.12 / D }, { opacity: 0, offset: 4.14 / D }, { opacity: 0, offset: 6.2 / D }, { opacity: 1, offset: 6.22 / D }, { opacity: 1 }]);
  A($('.s-dizzy'), [{ opacity: 0 }, { opacity: 0, offset: 4.12 / D }, { opacity: 1, offset: 4.14 / D }, { opacity: 1, offset: 6.2 / D }, { opacity: 0, offset: 6.22 / D }, { opacity: 0 }]);
  A($('.s-stars'), [{ opacity: 0 }, { opacity: 0, offset: 4.25 / D }, { opacity: 1, offset: 4.45 / D }, { opacity: 1, offset: 6.0 / D }, { opacity: 0, offset: 6.25 / D }, { opacity: 0 }]);
  A($('.s-stars-r'), [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 900, iterations: Infinity });
  // Dandinement pendant la marche.
  const wd = $('.s-waddle'), wad = (t1, t2) => { const n = Math.max(1, Math.round((t2 - t1) / 0.3)); A(wd, [{ transform: 'rotate(-5deg) translate(0px,0px)' }, { transform: 'rotate(5deg) translate(0px,-3px)' }], { duration: ((t2 - t1) / n) * 1000, delay: t1 * 1000, iterations: n, direction: 'alternate', easing: 'ease-in-out' }); };
  wad(6.5, tEdge); wad(tWing + 0.15, tSack); if (!card) wad(tGo, tEnd);
  // Il sort de la cheminée : on retire le masque au moment du « Hooop ».
  setTimeout(() => wrap.removeAttribute('clip-path'), 3400);
  // Neige légère pendant la scène.
  const snow = $('.santa-snow');
  for (let i = 0; i < 38; i++) {
    const x = -300 + Math.random() * 2300, s = 1.5 + Math.random() * 2.5, dl = Math.random() * 3000;
    snow.insertAdjacentHTML('beforeend', `<circle r="${s.toFixed(1)}" fill="#fff" opacity=".9"/>`);
    A(snow.lastElementChild, [{ transform: `translate(${x}px, ${120 + Math.random() * 100}px)`, opacity: 0 }, { opacity: .9, offset: .15 }, { opacity: .9, offset: .8 },
      { transform: `translate(${x + 60 - Math.random() * 120}px, 900px)`, opacity: 0 }], { duration: 5000 + Math.random() * 3000, delay: dl, iterations: Math.ceil(D * 1000 / 6000), fill: 'both' });
  }
  if (card) anims[0].finished.then(() => { if (!hero.isConnected) return; wrap.style.display = 'none'; santaOnCard(svg, card, sackX - 12, W); }).catch(() => {});
  setTimeout(() => { anims.forEach((a) => a.cancel()); sc.remove(); }, D * 1000 + 6000);
  santaSounds(hero, { tEdge, tHop, tWing, tPick, tGo, tEnd, D, card: !!card });
}
/* Fin de la scène pendant l'offre : le Père Noël quitte le décor (même taille à l'écran), saute sur la carte de l'offre,
   s'assoit sur son bord, jambes pendantes devant, pose sa hotte à côté de lui et ne bouge plus. Il reste attaché à la carte. */
function santaOnCard(svg, card, x, y) {
  const ctm = svg.getScreenCTM(), p = svg.createSVGPoint(); p.x = x; p.y = y;
  const from = p.matrixTransform(ctm), k = Math.min(1.05, Math.max(0.5, ctm.a)), cr = card.getBoundingClientRect();
  const seatX = cr.width * 0.8, seatY = 22 * k; // assis sur le bord du haut (ses hanches au niveau du bord), à droite de la carte
  const el = document.createElement('span'); el.className = 'santa-seat'; el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `left:${seatX - 50 * k}px;top:${seatY - 112 * k}px;width:${120 * k}px;height:${118 * k}px;transform-origin:${50 * k}px ${112 * k}px`;
  el.innerHTML = `<svg viewBox="-50 -112 120 118" width="100%" height="100%" overflow="visible">
    <g class="ss-back" transform="translate(-24 -6)">${santaSack('s-backsack')}</g>${santaFigure()}
    <g transform="translate(44 -25)"><g class="ss-side" opacity="0">${santaSack('s-sidesack')}</g></g></svg>`;
  card.appendChild(el);
  const dx = from.x - (cr.left + seatX), dy = from.y - (cr.top + seatY), top = Math.min(dy, 0) - 140 * k;
  const T = (tx, ty, r = 0, sx = 1, sy = 1) => `translate(${tx}px, ${ty}px) rotate(${r}deg) scale(${sx}, ${sy})`;
  const jump = el.animate([
    { transform: T(dx, dy), easing: 'ease-in-out' }, { transform: T(dx, dy, 0, 1.08, .86), offset: .14, easing: 'cubic-bezier(.2,.7,.4,1)' },
    { transform: T(dx * .45, top, -12), offset: .55, easing: 'cubic-bezier(.5,0,.8,.6)' },
    { transform: T(0, 0, 0, 1.14, .84), offset: .86, easing: 'ease-out' }, { transform: T(0, 0) }], { duration: 1150, fill: 'forwards' });
  // Bras levés pendant le saut, puis posés le long du corps.
  const arm = (sel, sgn) => el.querySelector(sel)?.animate([{ transform: `rotate(${sgn * 10}deg)` }, { transform: `rotate(${sgn * 150}deg)`, offset: .45 }, { transform: `rotate(${sgn * 10}deg)`, offset: .9 }, { transform: `rotate(${sgn * 10}deg)` }], { duration: 1150, fill: 'forwards' });
  arm('.s-armL', 1); arm('.s-armR', -1);
  // Une fois assis : il pose la hotte à côté de lui, puis plus rien ne bouge.
  jump.finished.then(() => {
    el.querySelector('.ss-back')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay: 250, fill: 'forwards' });
    el.querySelector('.ss-side')?.animate([{ opacity: 0, transform: 'translate(-30px, -18px)' }, { opacity: 1, transform: 'translate(-4px, -10px)', offset: .5 }, { opacity: 1, transform: 'translate(0px, 0px)' }], { duration: 380, delay: 250, easing: 'ease-out', fill: 'forwards' });
  }).catch(() => {});
}
/* --- Sons du Père Noël : clochettes, bouchon, chute sourde, oiseaux qui tournent (pas de voix) --- */
function santaSounds(hero, T) {
  const t0p = performance.now();
  const ctx = audioCtx(); if (!ctx) return;
  const go = () => {
    const ts = ctx.getOutputTimestamp && ctx.getOutputTimestamp();
    const base = ts && ts.performanceTime > 0 ? ts.contextTime + (t0p - ts.performanceTime) / 1000 : ctx.currentTime + (t0p - performance.now()) / 1000;
    // Passe-bas : on coupe les aigus pour des clochettes douces, pas criardes.
    const out = ctx.createGain(), soft = ctx.createBiquadFilter(); out.gain.value = 0.85; soft.type = 'lowpass'; soft.frequency.value = 2800; soft.Q.value = 0.5; out.connect(soft).connect(ctx.destination);
    const at = (t) => Math.max(ctx.currentTime + 0.005, base + t);
    const noise = (dur) => { const n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; return s; };
    const bell = (t, v = 0.08, f = 1600) => { const tt = at(t); [1, 2.76, 5.4].forEach((m, k) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m * (0.98 + Math.random() * 0.04); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(v / (k + 1), tt + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.35 - k * 0.08); o.connect(g).connect(out); o.start(tt); o.stop(tt + 0.4); }); };
    const jingle = (t, n = 6, v = 0.07) => { for (let i = 0; i < n; i++) bell(t + i * 0.07 + Math.random() * 0.03, v * (0.6 + Math.random() * 0.4), 1400 + Math.random() * 500); };
    const thud = (t, v = 1, f = 75) => { const tt = at(t), o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f, tt); o.frequency.exponentialRampToValueAtTime(f * 0.45, tt + 0.2); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.9 * v, tt + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.3); o.connect(g).connect(out); o.start(tt); o.stop(tt + 0.32);
      const s = noise(0.18), lp = ctx.createBiquadFilter(), sg = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 240; sg.gain.setValueAtTime(0.0001, tt); sg.gain.exponentialRampToValueAtTime(0.7 * v, tt + 0.004); sg.gain.exponentialRampToValueAtTime(0.0001, tt + 0.15); s.connect(lp).connect(sg).connect(out); s.start(tt); s.stop(tt + 0.18); };
    // 1. Le bonnet sort : clochettes.
    jingle(0.05, 7, 0.06);
    // 2-3. Il se débat puis jaillit : bouchon qui saute et sifflement du vol (aucune voix).
    { const tt = at(3.4), o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(380, tt); o.frequency.exponentialRampToValueAtTime(1300, tt + 0.05); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.35, tt + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.08); o.connect(g).connect(out); o.start(tt); o.stop(tt + 0.1);
      const w = noise(0.75), bp = ctx.createBiquadFilter(), wg = ctx.createGain(); bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(600, tt); bp.frequency.exponentialRampToValueAtTime(2400, tt + 0.4); bp.frequency.exponentialRampToValueAtTime(700, tt + 0.75);
      wg.gain.setValueAtTime(0.0001, tt); wg.gain.linearRampToValueAtTime(0.12, tt + 0.2); wg.gain.exponentialRampToValueAtTime(0.0001, tt + 0.75); w.connect(bp).connect(wg).connect(out); w.start(tt); w.stop(tt + 0.75); }
    jingle(3.45, 5, 0.05);
    // 4. Il retombe sur les fesses : bruit sourd + clochettes secouées ; la hotte tombe à son tour, les cadeaux s'entrechoquent.
    thud(4.15, 1, 70); jingle(4.17, 4, 0.05); thud(4.6, 0.55, 95); [4.63, 4.7, 4.78].forEach((t) => { const tt = at(t), s = noise(0.03), bp = ctx.createBiquadFilter(), g = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 4; g.gain.setValueAtTime(0.25, tt); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.03); s.connect(bp).connect(g).connect(out); s.start(tt); s.stop(tt + 0.04); });
    // 5. Sonné : petits oiseaux de dessin animé qui tournent (gazouillis).
    for (let t = 4.4; t < 6.1; t += 0.32) [0, 0.1].forEach((d) => { const tt = at(t + d), o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(2700, tt); o.frequency.exponentialRampToValueAtTime(3700, tt + 0.06); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.045, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.07); o.connect(g).connect(out); o.start(tt); o.stop(tt + 0.08); });
    // 6. Il marche (clochette à chaque pas), saute sur l'aile, ramasse la hotte, s'en va.
    for (let t = 6.5; t < T.tEdge; t += 0.3) bell(t, 0.035, 1700);
    thud(T.tWing, 0.5, 90); for (let t = T.tWing + 0.2; t < T.tPick; t += 0.3) bell(t, 0.035, 1700);
    jingle(T.tPick, 8, 0.07);
    if (T.card) { // 7. Il saute sur la carte de l'offre (élan, atterrissage sur les fesses), puis pose sa hotte.
      { const tt = at(T.tGo + 0.1), w = noise(0.6), bp = ctx.createBiquadFilter(), wg = ctx.createGain(); bp.type = 'bandpass'; bp.Q.value = 2; bp.frequency.setValueAtTime(500, tt); bp.frequency.exponentialRampToValueAtTime(1500, tt + 0.35); bp.frequency.exponentialRampToValueAtTime(500, tt + 0.6);
        wg.gain.setValueAtTime(0.0001, tt); wg.gain.linearRampToValueAtTime(0.1, tt + 0.25); wg.gain.exponentialRampToValueAtTime(0.0001, tt + 0.6); w.connect(bp).connect(wg).connect(out); w.start(tt); w.stop(tt + 0.6); }
      jingle(T.tGo + 0.15, 4, 0.04); thud(T.tGo + 0.99, 0.6, 85); jingle(T.tGo + 1.0, 5, 0.045); thud(T.tGo + 1.55, 0.3, 110);
    } else for (let t = T.tGo; t < T.tEnd + 0.6; t += 0.3) bell(t, 0.05 * Math.max(0.15, 1 - (t - T.tGo) / (T.tEnd - T.tGo + 0.8)), 1700 + Math.random() * 300);
  };
  if (ctx.state === 'running') go(); else ctx.resume().then(go).catch(() => {});
}
// Bannière : toute la bande des vidéos réunie devant l’Élysée (deux rangs, clignements décalés, Léa fait coucou au chargement).
(() => {
  const b = document.querySelector('.site-banner'); if (!b || !window.PERSO) return;
  const back = ['jeanne', 'karim', 'awa', 'thomas', 'fatima'], front = ['bernard', 'sacha', 'lea', 'moussa', 'ines', 'linh'];
  const one = (nom, i, row) => `<span class="sbc sbc-${row}${nom === 'lea' ? ' sbc-hi' : ''}" style="--i:${i};--d:${(i * 1.37 + (row === 'b' ? .6 : 0)) % 5}s">${PERSO.svg(nom, { tel: false })}</span>`;
  const crew = document.createElement('span'); crew.className = 'sb-crew'; crew.setAttribute('aria-hidden', 'true');
  crew.innerHTML = back.map((n, i) => one(n, i, 'b')).join('') + front.map((n, i) => one(n, i, 'f')).join('');
  b.append(crew);
})();
// Clic sur la bannière : on revient à l'accueil sans recharger tout le site (évite un double chargement).
document.querySelector('.site-banner')?.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault(); if (location.hash && location.hash !== '#/') location.hash = '#/'; else { $view.innerHTML = ''; route(); }
});
/* ---------- Institutions : schéma « Qui fait quoi ? » de la Ve République ----------
   Schéma en HTML/CSS (pas d'image) : lisible sur iPhone, suit le mode sombre. Chiffres : Constitution de 1958, sites officiels. */
function viewInstitutions(tabArg) {
  const head = `<h1>🏛️ Institutions</h1>
    <p class="page-lead">ⓘ Qui fait quoi en France ? Les institutions de la V<sup>e</sup> République en un coup d'œil : qui élit qui, qui fait les lois, qui les applique et qui les contrôle.</p>`;
  if (!PREMIUM) {
    $view.innerHTML = `<h1>🏛️ Institutions</h1>
    <p class="page-lead">ⓘ Qui fait quoi en France ? Le schéma complet des institutions de la V<sup>e</sup> République : citoyens, pouvoir exécutif, Parlement, contrôle et justice, territoires, Europe, et comment naît une loi.</p>
    ${premiumLock('Le schéma des institutions est réservé aux membres premium')}`;
    return;
  }
  // Le schéma (HTML) est servi par le serveur aux seuls comptes premium (contenu protégé).
  if (INST_HTML) { $view.innerHTML = head + INST_HTML; instTabs(tabArg); return; }
  $view.innerHTML = head + '<p class="muted">Chargement du schéma…</p>';
  contentGet('institutions', 'main').then((r) => { if (!(location.hash || '').startsWith('#/institutions')) return;
    if (r.ok && r.data && r.data.html) { INST_HTML = r.data.html; $view.innerHTML = head + INST_HTML; instTabs(tabArg); }
    else $view.innerHTML = head + contentErrorHtml(r.locked, 'Le schéma des institutions est réservé aux membres premium'); }).catch(() => { $view.innerHTML = head + contentErrorHtml('erreur'); });
}
let INST_HTML = '';
/* Institutions : le contenu (serveur) est découpé en <section class="it-panel" data-it="…">. La première (data-it="schema")
   montre tout l'essentiel ; un clic sur un bloc (data-it-go) ouvre la partie détaillée, avec « ← Retour au schéma ».
   Pas de rechargement : l'adresse devient #/institutions/<partie> (liens partageables, flèche Précédent du navigateur). */
function instTabs(want) {
  const panels = [...$view.querySelectorAll('.it-panel[data-it]')]; if (!panels.length) return;
  const home = panels[0].dataset.it, root = $view.querySelector('.it');
  panels.slice(1).forEach((p) => {
    const top = document.createElement('div'); top.className = 'it-back';
    top.innerHTML = `<button class="btn ghost" data-it-go="${home}">← Retour au schéma</button>`; p.prepend(top);
    const bot = top.cloneNode(true); bot.classList.add('it-back-end'); p.append(bot); });
  const show = (id, scroll) => { if (!panels.some((p) => p.dataset.it === id)) id = home;
    panels.forEach((p) => { p.hidden = p.dataset.it !== id; });
    const url = '#/institutions' + (id === home ? '' : '/' + id); if (location.hash !== url) history[scroll ? 'pushState' : 'replaceState'](null, '', url);
    if (scroll && root && root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start' }); };
  root?.addEventListener('click', (e) => { const b = e.target.closest('[data-it-go]'); if (!b) return; e.preventDefault(); show(b.dataset.itGo, true); });
  show(want, false);
}
function applyTheme() { document.documentElement.dataset.theme = S.theme || 'light'; }
applyTheme();

/* ---------- Barre latérale et routeur ---------- */
const main = document.getElementById('main');
function renderSide() {
  const el = document.getElementById('side-countdown'); if (el) el.textContent = `J-${Math.max(0, daysLeft())} · 1er tour le ${FIRST_ROUND.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
  const st = document.getElementById('side-stats');
  if (st) st.innerHTML = `📚 ${doneCount()}/${C.lessons.length} leçons<br>🔥 ${streak()} jour(s) d'affilée<br>🧠 ${mastered()} questions maîtrisées`;
  updateAccountUI(); mobileBookBar();
  const sp = document.getElementById('side-support'); if (sp) sp.innerHTML = premLook()
    ? '<a class="side-premium" href="#/account" title="Ton compte premium : tout le site est débloqué à vie"><span class="sp-crown" aria-hidden="true">★</span><span class="sp-txt"><small>Compte</small><strong>Premium</strong></span><span class="sp-emblem" aria-hidden="true">👑</span></a>'
    : (SUPPORT_URL ? supportBtn('side') : ''); // Bandeau du livre retiré de la colonne de gauche (04/12/2026).
}
/* ---------- Voter en 2027 (16/12/2026) : guides pratiques (pages statiques fabriquées par outils/pages_seo.py) ---------- */
function viewVoter() {
  const g = [
    ['comment-fonctionne-election-presidentielle.html', '🗳️', 'Comment fonctionne l’élection présidentielle', 'Deux tours, majorité absolue, campagne, résultats : l’essentiel en 5 minutes.', 'vie-publique.fr et Constitution, modifié le 30 avril 2026'],
    ['presidentielle-2027-date-calendrier.html', '📅', 'Dates et calendrier 2027', `Premier tour le ${fmtLong(FIRST_ROUND)}, second tour deux semaines plus tard, et toutes les dates limites.`, 'service-public.gouv.fr, mis à jour le 23 décembre 2026'],
    ['inscription-listes-electorales-2027.html', '✍️', 'S’inscrire sur les listes électorales', 'Jusqu’au 5 mars 2027 en général : en ligne, en mairie ou par courrier.', 'service-public.gouv.fr, vérifié le 23 décembre 2026'],
    ['vote-procuration-2027.html', '🤝', 'Voter par procuration', 'Absent le jour du vote ? Quelqu’un de confiance vote à ta place.', 'service-public.gouv.fr, vérifié le 10 décembre 2026'],
    ['parrainages-presidentielle-2027.html', '✒️', 'Les 500 parrainages', 'Pourquoi tous les candidats déclarés ne seront pas sur le bulletin.', 'vie-publique.fr, modifié le 9 décembre 2026'],
    ['#/agenda', '📅', 'Agenda de campagne', 'Les prochains meetings des candidats et les prochains débats à la télévision.', 'une source pour chaque date'],
    ['sondages-presidentielle-2027.html', '📊', 'Le dernier sondage', 'Avec sa notice officielle : institut, dates, échantillon, marge d’erreur.', 'notice de la Commission des sondages'],
    ['historique.html', '📝', 'Journal des mises à jour', 'Ce qui change sur le site, daté : positions, candidatures, renoncements.'],
  ];
  $view.innerHTML = `<h1>🗓️ Voter en 2027</h1>
    <p class="page-lead">ⓘ Tout ce qu’il faut savoir pour aller voter : dates, inscription, procuration, et comment l’élection fonctionne. Chaque guide cite ses sources officielles, datées, relues le 16 décembre 2026.</p>
    <div class="voter-grid">${g.map(([h, i, t, d, src]) => `<a class="card voter-card" href="${h}"><span class="vc-ico" aria-hidden="true">${i}</span><span><strong>${t}</strong><small>${d}</small>${src ? `<span class="pos-src">Source : ${src}</span>` : ''}</span></a>`).join('')}</div>
    <p class="muted small">Pour comparer les candidats : <a href="comparateur/">le comparateur</a> · <a href="programmes/">les programmes par thème</a> · <a href="methodologie.html">notre méthode</a>.</p>`;
}
/* ---------- Agenda de campagne (16/12/2026) : meetings et débats télévisés, lus dans update.json › agenda (mis à jour par la tâche quotidienne).
   Seulement des événements annoncés par le site de campagne du candidat ou par un média, chacun avec sa source. ---------- */
function viewAgenda() {
  const A = (UPD.update && UPD.update.agenda) || null;
  const now = keyOf(today());
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const dOf = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d || 1); };
  const pubTxt = (s) => { if (!s) return ''; const p = String(s).split('-'); return p.length === 3 ? dOf(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : `${MOIS[+p[1] - 1]} ${p[0]}`; };
  const who = (n) => { const c = (K.candidates || []).find((x) => x.name === n); return c ? `<a href="#/candidate/${esc(c.id)}">${esc(n)}</a>` : esc(n); };
  const hour = (t) => t ? esc(t.replace(':', ' h ').replace(' h 00', ' h')) : '';
  const srcLine = (e) => /^https:\/\//.test(e.url || '') ? `<span class="pos-src">Source : <a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.src || 'lien')}</a>${e.pub ? `, ${pubTxt(e.pub)}` : e.seen ? `, consulté le ${pubTxt(e.seen)}` : ''}</span>` : '';
  const dateBox = (e) => { const d = dOf(e.date); return `<span class="ag-date${e.date === now ? ' is-today' : ''}" aria-hidden="true"><small>${d.toLocaleDateString('fr-FR', { weekday: 'short' })}</small><strong>${d.getDate()}</strong><small>${MOIS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}</small></span>`; };
  const dateTxt = (e) => `${dOf(e.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${e.date === now ? ' (aujourd’hui)' : ''}${e.time ? `, ${hour(e.time)}` : ''}`;
  const meet = (e) => `<li class="card ag-item">${dateBox(e)}<div class="ag-body">
      <span class="ag-kind">${esc(e.kind || 'Meeting')}</span>
      <strong class="ag-title">${who(e.name)}${e.with ? ` <span class="muted">${esc(e.with)}</span>` : ''}</strong>
      <span class="ag-where">📍 ${esc(e.city || 'lieu non précisé')}${e.place ? ` · ${esc(e.place)}` : ''}</span>
      <span class="ag-when">🕒 ${dateTxt(e)}${e.time ? '' : ' · heure non précisée'}</span>${srcLine(e)}</div></li>`;
  const deb = (e) => `<li class="card ag-item">${dateBox(e)}<div class="ag-body">
      <span class="ag-kind ag-tv">📺 ${e.channel ? esc(e.channel) : 'Chaîne pas encore annoncée'}</span>
      <strong class="ag-title">${esc(e.title || 'Débat')}</strong>
      <span class="ag-when">🕒 ${dateTxt(e)}</span>
      ${(e.names || []).length ? `<span class="ag-where">👥 ${e.names.map(who).join(', ')}</span>` : ''}
      ${e.status ? `<span class="ag-note">${esc(e.status)}</span>` : ''}${srcLine(e)}</div></li>`;
  const ok = (e) => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date || '');
  const meetings = ((A && A.meetings) || []).filter(ok).filter((e) => e.date >= now).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const debs = ((A && A.debates) || []).filter(ok);
  const nextD = debs.filter((e) => e.date >= now).sort((a, b) => a.date.localeCompare(b.date));
  const pastD = debs.filter((e) => e.date < now).sort((a, b) => b.date.localeCompare(a.date));
  const checked = A && A.checkedAt ? pubTxt(A.checkedAt) : '';
  $view.innerHTML = `<h1>📅 Agenda de campagne</h1>
    <p class="page-lead">ⓘ Les prochains meetings des candidats et les prochains débats à la télévision, avec la source de chaque date${checked ? `. Liste vérifiée le ${checked}` : ''}.</p>
    ${!A ? '<p class="muted">L’agenda se charge… Vérifie ta connexion si rien n’apparaît.</p>' : `
    <section class="ag-sec"><h2>📺 Prochains débats télévisés</h2>
      ${nextD.length ? `<ul class="ag-list">${nextD.map(deb).join('')}</ul>` : '<p class="muted">Aucun débat télévisé n’est annoncé pour l’instant avec une date et une chaîne confirmées.</p>'}
    </section>
    <section class="ag-sec"><h2>🎤 Prochains meetings</h2>
      ${meetings.length ? `<ul class="ag-list">${meetings.map(meet).join('')}</ul>` : '<p class="muted">Aucun meeting annoncé pour l’instant.</p>'}
    </section>
    ${pastD.length ? `<section class="ag-sec"><h2>Débats déjà diffusés</h2><ul class="ag-list ag-past">${pastD.map(deb).join('')}</ul></section>` : ''}
    <p class="muted small">${esc(A.note || '')} Tous les candidats ne publient pas leur agenda : la liste n’est pas complète. Un oubli ? <a href="#/contact">Écris-nous</a>.</p>`}`;
}
function route() {
  const [, name, ...rest] = (location.hash || '#/').split('/'); const arg = rest.join('/') || undefined;
  document.body.classList.remove('landing');
  // En quittant l'accueil (ex. bouton « Commencer »), on coupe net tous ses sons (tampon, oiseaux, Père Noël, carillon).
  try { if (name && fxCtx) { const c = fxCtx; fxCtx = null; c.close().catch(() => {}); } } catch (_) {}
  // Plus de page d’accueil séparée (16/12/2026) : l’adresse du site ouvre directement « Aujourd’hui ».
  const nav = name || 'today';
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav || (nav === 'candidate' && a.dataset.nav === 'candidates') || (nav === 'agenda' && a.dataset.nav === 'voter')));
  const views = { parcours: goParcours, today: viewToday, session: viewSession, weekly: viewWeekly, lesson: viewLesson, review: viewReview, program: viewProgram,
    candidates: viewCandidates, candidate: viewCandidate, position: viewPosition, decision: viewQuiz, journal: viewToday, settings: viewSettings,
    listen: viewToday, night: viewToday, account: viewAccount, chrono: viewChrono, quiz: viewQuiz, match: viewMatch, sources: viewSources, contact: viewContact, institutions: viewInstitutions, glossaire: viewGlossary, voter: viewVoter, agenda: viewAgenda };
  (views[name] || viewToday)(arg && decodeURIComponent(arg));
  const back = document.getElementById('back-btn');
  // Bouton du haut : « ← Retour » sur les pages d'apprentissage (séances, bilans), « Quitter » dans les questionnaires.
  if (back) { back.hidden = !PARENT[name]; const quit = { review: 'Quitter la révision', chrono: 'Quitter le défi', match: 'Quitter le questionnaire' }[name];
    back.innerHTML = quit ? `<span class="arrow">✕</span> ${quit}` : '<span class="arrow">←</span> Retour'; back.classList.toggle('quit', !!quit); }
  if (!name) { document.title = 'Présidentielle 2027 : candidats, programmes et fiches · Choisir 1 candidat'; main.scrollTop = 0; renderSide(); return; }
  document.title = (document.querySelector('#view h1')?.textContent || document.querySelector('#nav a.active')?.textContent || '').replace(/^[^\wÀ-ÿ«]+/, '').trim().slice(0, 60) + ' · Choisir 1 candidat';
  main.scrollTop = 0; renderSide();
}
/* En-têtes de rubrique dans l’univers des vidéos : fond de couleur vive à rayons, étiquette, personnage animé.
   [couleur, personnage, étiquette, téléphone en main]. Pas d’en-tête pendant les séances et les questionnaires (concentration). */
const HERO = {
  program: ['corail', 'lea', 'Apprendre', true], lesson: ['corail', 'lea', 'Fiche', true],
  candidates: ['jaune', 'sacha', 'Comparer'], institutions: ['menthe', 'jeanne', 'Comprendre'],
  glossaire: ['violet', 'moussa', 'Les mots'], quiz: ['bleu', 'awa', 'S’entraîner'], review: ['bleu', 'awa', 'Réviser'],
  account: ['nuit', 'linh', 'Ton espace', true], settings: ['nuit', 'thomas', 'Ton espace'], contact: ['nuit', 'ines', 'Écris-nous', true],
  sources: ['nuit', 'fatima', 'Vérifier'], voter: ['menthe', 'karim', 'Voter'], agenda: ['corail', 'bernard', 'Sur le terrain'],
};
let heroSeen = '';
function decorateHero() {
  const name = (location.hash || '').split('/')[1], cfg = HERO[name];
  if (!cfg || !window.PERSO) return;
  const h1 = $view.querySelector(':scope > h1'); if (!h1) return;
  const lead = h1.nextElementSibling && h1.nextElementSibling.matches('p.page-lead, p.muted') ? h1.nextElementSibling : null;
  const first = heroSeen !== location.hash; heroSeen = location.hash;
  const hero = document.createElement('header');
  hero.className = `pg-hero pg-${cfg[0]}${first ? ' pg-wave' : ''}`;
  hero.innerHTML = `<div class="pg-txt"><span class="pg-tag">${cfg[2]}</span></div><div class="pg-perso">${PERSO.svg(cfg[1], { tel: !!cfg[3] })}</div>`;
  h1.replaceWith(hero);
  // L’émoji du titre laisse la place au personnage.
  const t = h1.firstChild; if (t && t.nodeType === 3) t.textContent = t.textContent.replace(/^[^\wÀ-ÿ«]+/, '');
  hero.firstChild.append(h1); if (lead) hero.firstChild.append(lead);
}
new MutationObserver(decorateHero).observe($view, { childList: true });
/* Flèche de retour : revient à la page précédente du site, ou à la rubrique parente. */
const PARENT = { lesson: 'program', session: 'today', weekly: 'today', review: 'quiz', match: 'quiz', chrono: 'quiz', sources: 'settings' };
let navDepth = 0;
window.addEventListener('hashchange', () => { navDepth++; route(); });
document.getElementById('back-btn')?.addEventListener('click', () => {
  const name = (location.hash || '#/today').split('/')[1];
  if (navDepth > 0) { navDepth -= 2; history.back(); } else location.hash = '#/' + (PARENT[name] || 'today');
});
// Photo indisponible (hors connexion) : on garde les initiales ou on masque l'illustration.
document.addEventListener('error', (e) => {
  const img = e.target; if (!img || img.tagName !== 'IMG' || !img.dataset.fallback) return;
  if (img.dataset.fallback === 'parent') img.parentNode.remove(); else img.remove();
}, true);
// À minuit, rafraîchir l'accueil pour afficher la nouvelle séance.
let lastDay = keyOf(today());
setInterval(() => { const k = keyOf(today()); if (k !== lastDay) { lastDay = k; if ((location.hash || '#/today') === '#/today') route(); renderSide(); } }, 60000);
scheduleNotifications();
try { const cached = JSON.parse(localStorage.getItem('c1c-upd') || 'null'); if (cached) { applyUpdate(cached); UPD = { at: null, update: cached }; } } catch (_) {}
route();
runUpdates();
setInterval(runUpdates, 6 * 3600 * 1000);
