#!/usr/bin/env python3
"""Fabrique les pages statiques lues par Google, à partir des données du site.

À lancer depuis le dossier du site :  python3 outils/pages_seo.py
Refait : fiches/*.html, candidats/*.html, programmes/*.html, les 5 pages pratiques,
plan-du-site.html et sitemap.xml (avec la date de dernière modification de chaque page).
Données lues : data.js (fiches, candidats) et update.json (candidats mis à jour chaque jour).
"""
import datetime
import html
import json
import os
import re

SITE = "https://choisir1candidat.fr/"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TODAY = datetime.date.today().isoformat()


def iso_dt(d):
    """Date avec heure et fuseau, exigée par Google pour les pages de profil (ProfilePage)."""
    d = str(d or TODAY)
    return d if "T" in d else d[:10] + "T00:00:00+01:00"
CSS_V = "202612192200"


def P(*parts):
    return os.path.join(ROOT, *parts)


def esc(s):
    return html.escape(str(s or ""), quote=True)


def txt(s):
    """Texte simple : échappé, **gras** rendu, « 2nd » écrit « second »."""
    s = re.sub(r"\b2nd(e?)\b", lambda m: "second" + m.group(1), str(s or ""))
    s = esc(s)
    return re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)


def plain(s):
    s = re.sub(r"\b2nd(e?)\b", lambda m: "second" + m.group(1), str(s or ""))
    return re.sub(r"\*\*(.+?)\*\*", r"\1", s)


def load_js(name):
    s = open(P("data.js"), encoding="utf-8").read()
    m = re.search(r"window\." + name + r"\s*=\s*", s)
    obj, _ = json.JSONDecoder().raw_decode(s[m.end():])
    return obj


CUR = load_js("CURRICULUM")
CAND = load_js("CANDIDATES")
try:
    UPD = json.load(open(P("update.json"), encoding="utf-8"))
    if UPD.get("candidates", {}).get("candidates"):
        CAND = UPD["candidates"]
except Exception:
    UPD = {}

LESSONS = CUR["lessons"]
NUM = {l["id"]: i + 1 for i, l in enumerate(LESSONS)}
FREE = {LESSONS[0]["id"]}
MODULES = {m["id"]: m for m in CUR["modules"]}
FIRST = CUR.get("firstRound", "2027-04-11")
SECOND = CUR.get("secondRound", "2027-04-25")

MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
        "septembre", "octobre", "novembre", "décembre"]


def date_fr(iso):
    d = datetime.date.fromisoformat(iso[:10])
    return f"{'1er' if d.day == 1 else d.day} {MOIS[d.month - 1]} {d.year}"


CAND_DATE = date_fr(CAND.get("updatedAt", TODAY))


def src_date(x):
    """Date d'une source de position : AAAA-MM-JJ, AAAA-MM, ou date de consultation (« seen »)."""
    d = str(x.get("date") or "")
    if len(d) == 10:
        return date_fr(d)
    if len(d) == 7:
        return f"{MOIS[int(d[5:7]) - 1]} {d[:4]}"
    return f"consulté le {date_fr(x['seen'])}" if x.get("seen") else ""


def pos_sources(c, tid):
    """Sources datées d'une position (update.json › positionSources), en petit sous le texte."""
    xs = [x for x in (c.get("positionSources") or {}).get(tid, []) if x.get("url") and x.get("src")]
    if not xs:
        return ""
    items = " ; ".join(f'<a href="{esc(x["url"])}" rel="noopener nofollow">{esc(x.get("t") or x["src"])}</a> '
                       f'({esc(x["src"])}{", " + src_date(x) if src_date(x) else ""} · {esc(proof_kind(c, x))})'
                       + (' <strong>⚠️ source ancienne : la position a pu évoluer</strong>' if is_old(x) else "") for x in xs)
    return f'<p class="small muted">{"Sources" if len(xs) > 1 else "Source"} : {items}</p>'


# ---------------------------------------------------------------- statuts et type de preuve (nouvel audit, 15/12/2026)

STATUTS = {"declare": "Candidature déclarée", "pressenti": "Candidature envisagée", "investi": "Investi(e) ou désigné(e)",
           "retire": "A renoncé", "valide": "Candidature validée (Conseil constitutionnel)"}


def status_kind(c):
    """Statut normalisé d'un candidat, déduit de son statut daté (mêmes règles pour tous, voir methodologie.html#statuts)."""
    if c.get("withdrawn"):
        return "retire"
    st = str(c.get("status") or "").lower()
    if c.get("validated"):
        return "valide"
    if "investi" in st or "primaire" in st or "désign" in st:
        return "investi"
    if "pressenti" in st or "envisag" in st or "réfléchi" in st:
        return "pressenti"
    return "declare"


def status_badge(c):
    k = status_kind(c)
    return f'<span class="st-badge st-{k}">{esc(STATUTS[k])}</span>'


def proof_kind(c, x):
    """Type de preuve d'une source de position : document du candidat ou de son parti, ou presse."""
    dom = lambda u: re.sub(r"^www\.", "", (u or "").split("//")[-1].split("/")[0])
    own = c.get("programUrl") and dom(x.get("url")) == dom(c.get("programUrl"))
    t = (x.get("t") or "").lower()
    if own and "programme" in t:
        return "Programme du candidat"
    if own:
        return "Document du candidat ou de son parti"
    if "programme" in t:
        return "Programme, rapporté par la presse"
    return "Déclaration rapportée par la presse"


def is_old(x):
    """Source d'une campagne précédente ou de plus d'un an : à signaler comme ancienne."""
    d = str(x.get("date") or x.get("seen") or "")
    return "2022" in (x.get("t") or "") or (len(d) >= 7 and d[:7] < (datetime.date.today() - datetime.timedelta(days=365)).isoformat()[:7])


NODOC = "Position non documentée : aucune source fiable trouvée pour l'instant."

# Pages « thème » : une par thème des candidats (même ordre, mêmes textes que l'appli).
THEME_PAGES = {
    "economie": ("impots-budget-dette", "Impôts, budget et dette", "Économie", ["dette", "impôt", "budget", "dépense", "déficit", "fiscal"]),
    "travail": ("retraites-salaires-travail", "Retraites, salaires et travail", "Économie", ["retraite", "salaire", "emploi", "chômage", "travail", "pouvoir d'achat", "syndicat"]),
    "immigration": ("immigration", "Immigration", "Société", ["immigr", "asile", "intégration", "nationalité"]),
    "securite": ("securite-justice", "Sécurité et justice", "Société", ["sécurité", "justice", "police", "prison", "délinqu"]),
    "services": ("sante-ecole", "Santé et école", "Société", ["santé", "hôpital", "école", "éducation", "médec"]),
    "ecologie": ("ecologie-energie", "Écologie et énergie", "Écologie", ["climat", "énergie", "nucléaire", "écolog", "agricult", "renouvel"]),
    "europe": ("europe", "Europe", "International", ["europ", "union"]),
    "international": ("defense-international", "Défense et international", "International", ["défense", "armée", "ukraine", "otan", "monde", "chine", "états-unis", "afrique"]),
    "institutions": ("institutions-democratie", "Institutions et démocratie", "Institutions", ["président", "assemblée", "constitution", "référendum", "49", "proportionnelle", "sénat", "parlement"]),
}

PRATIQUES = [
    ("presidentielle-2027-date-calendrier.html", "Présidentielle 2027 : dates et calendrier"),
    ("candidats-presidentielle-2027.html", "Liste des candidats à la présidentielle 2027"),
    ("inscription-listes-electorales-2027.html", "S'inscrire sur les listes électorales pour 2027"),
    ("vote-procuration-2027.html", "Voter par procuration en 2027"),
    ("parrainages-presidentielle-2027.html", "Les 500 parrainages : comment un candidat se qualifie"),
    ("comment-fonctionne-election-presidentielle.html", "Comment fonctionne l'élection présidentielle"),
]

# ---------------------------------------------------------------- gabarit commun

INLINE_CSS = (
    "body{overflow:auto} .wrap{max-width:820px;margin:0 auto;padding:24px 20px 60px} .cta{display:inline-block;margin:18px 0}"
    " .wrap h2{margin-top:28px} .wrap li{margin:4px 0} .seo-nav{display:flex;flex-wrap:wrap;gap:6px 14px;margin:6px 0 18px;font-size:.92em}"
    " .pos{border-top:1px solid var(--card-line,#d8e1ee);padding:12px 0} .pos h3{margin:0 0 2px;font-size:1.05em} .pos .muted{margin:0 0 6px}"
    " .faq dt{font-weight:600;margin-top:12px} .faq dd{margin:4px 0 0} table.cal{border-collapse:collapse;width:100%}"
    " table.cal td,table.cal th{border-bottom:1px solid var(--card-line,#d8e1ee);padding:8px 6px;text-align:left;vertical-align:top}"
    " details{margin:8px 0} summary{cursor:pointer}"
    " .st-badge{display:inline-block;font-size:.8em;font-weight:600;padding:2px 9px;border-radius:999px;background:#e8eef8;color:#173a6b;border:1px solid #c9d6ea}"
    " .st-retire{background:#f3f3f3;color:#555;border-color:#ddd} .st-valide{background:#e6f4ea;color:#1d5b2c;border-color:#bfe0c8}"
    " .st-investi{background:#eef0fb;color:#2b2f7a}"
    " .wrap p a,.wrap li a,.wrap dd a,.wrap td a{text-decoration:underline;text-underline-offset:2px}"
)

BANNER = ('<a class="site-banner" href="{r}index.html" aria-label="Choisir 1 candidat · accueil"><span class="sb-art" '
          'style="background-image:url(\'{r}img/elysee.svg\')"></span><span class="sb-fade"></span><span class="sb-text">'
          '<span class="flag"></span><strong>Choisir 1 candidat</strong><span>Mieux comprendre pour mieux choisir.</span></span>'
          '<span class="sb-stamp" aria-hidden="true"><span class="stamp-in"><span class="st-top">★ Mis à jour ★</span>'
          '<span class="st-main">Présidentielle</span><span class="st-year">2027</span></span></span></a>')


def nav(r):
    links = [("presidentielle-2027-date-calendrier.html", "Calendrier 2027"),
             ("candidats-presidentielle-2027.html", "Les candidats"),
             ("comparateur/", "Comparateur"),
             ("programmes/", "Programmes par thème"),
             ("comprendre/", "Comprendre la politique"),
             ("comment-fonctionne-election-presidentielle.html", "Comment ça marche"),
             ("inscription-listes-electorales-2027.html", "S'inscrire pour voter"),
             ("vote-procuration-2027.html", "Procuration"),
             ("sondages-presidentielle-2027.html", "Sondages"),
             ("glossaire/", "Glossaire")]
    return '<nav class="seo-nav small">' + "".join(f'<a href="{r}{h}">{esc(t)}</a>' for h, t in links) + "</nav>"


# ---------------------------------------------------------------- habillage de l'appli (16/12/2026)
# Pages de « Voter en 2027 » et comparateur : même menu de gauche que l'appli (lu dans index.html), en-tête coloré avec un personnage
# (persos.js + shell.js), contenu en encarts. shell = (rubrique active du menu, couleur, personnage, étiquette) : mêmes valeurs que HERO dans app.js.
SHELL_VOTER = ("voter", "menthe", "karim", "Voter")
SHELL_CMP = ("candidates", "jaune", "sacha", "Comparer")
PERSOS_V = re.search(r'persos\.js\?v=(\w+)', open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()).group(1)
SHELL_JS_V = "2"
# Habillage par défaut selon l'adresse de la page (16/12/2026 : toutes les pages fabriquées ici ont le design de l'appli).
SHELL_AUTO = [("fiches/", ("program", "corail", "lea", "Fiche", True)), ("comprendre/", ("program", "corail", "lea", "Apprendre", True)),
              ("candidats/", ("candidates", "jaune", "sacha", "Candidats")), ("programmes/", ("candidates", "jaune", "sacha", "Comparer")),
              ("glossaire/", ("glossaire", "violet", "moussa", "Les mots")), ("test-", ("quiz", "bleu", "awa", "S’entraîner")),
              ("methodologie", ("settings", "nuit", "fatima", "Vérifier")), ("plan-du-site", ("program", "corail", "lea", "Tout le site", True))]


def auto_shell(path):
    for pre, sh in SHELL_AUTO:
        if path.startswith(pre):
            return sh
    return SHELL_VOTER
SHELL_CSS = (
    " body.static{overflow:hidden} .sv{max-width:1100px} .sv>.card{margin:0 0 16px} .sv h2{margin:0 0 10px} .sv .card>p:last-child,.sv .card>ul:last-child{margin-bottom:0}"
    " .sv p a,.sv li a,.sv dd a,.sv td a{text-decoration:underline;text-underline-offset:2px} .sv .cta{margin:6px 0 16px}"
    " .sv table.cal th{font-size:.85em;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)} .sv table.cal tr:last-child td{border-bottom:0}"
    " .pg-hero .pg-kick{margin:0 0 6px;font-size:13px;font-weight:600;opacity:.85} .sv .faq dt{margin-top:14px} .sv .faq dt:first-child{margin-top:0} .sv-foot{margin-top:26px} .sv-foot .seo-nav{display:none}"
    " .sv .cmp-th{background:var(--accent-soft,#e8f0fd);border-radius:10px} .sv .cmp-table td{padding:12px 10px}"
    " .sv .cmp-pick{margin:0} .sv #cmp-out{margin-top:16px} .sv #cmp-out:empty{display:none}"
    " @media(max-width:760px){body.static{overflow:auto} .sv>.card{padding:14px 12px} .sv table.cal{font-size:.88em} .sv table.cal td,.sv table.cal th{padding:7px 4px} .sv table.cal td:last-child{overflow-wrap:anywhere} .sv .cmp-pick label{flex:1 1 100%;min-width:0} .sv .cmp-pick select{min-width:0;width:100%}}"
)


def shell_nav(r, active):
    """Menu de gauche de l'appli, repris tel quel d'index.html (liens #/… réécrits vers l'appli)."""
    idx = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    nav_ = re.search(r'<nav id="nav">.*?</nav>', idx, re.S).group(0)
    nav_ = re.sub(r'href="#/', f'href="{r}index.html#/', nav_)
    nav_ = re.sub(r'href="(?!https?:|#|/|\.\./|index\.html)([^"]+)"', lambda m: f'href="{r}{m.group(1)}"', nav_)
    nav_ = nav_.replace(f'data-nav="{active}"', f'data-nav="{active}" class="active" aria-current="page"')
    return nav_


VOID_TAGS = {"br", "img", "input", "meta", "link", "hr", "source", "wbr", "area", "col", "base", "embed", "param", "track"}


def split_top_h2(h):
    """Coupe le HTML avant chaque <h2> du premier niveau (pas ceux rangés dans un bloc), sans toucher aux scripts."""
    cuts, depth = [0], 0
    for m in re.finditer(r"<script\b.*?</script>|<!--.*?-->|<(/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(/?)>", h, re.S):
        if not m.group(2):
            continue
        tag = m.group(2).lower()
        if m.group(1):
            depth = max(0, depth - 1)
        elif tag not in VOID_TAGS and not m.group(3):
            if tag == "h2" and depth == 0:
                cuts.append(m.start())
            depth += 1
    cuts.append(len(h))
    return [h[a:b] for a, b in zip(cuts, cuts[1:])]


def shell_wrap(r, shell, body):
    """Contenu d'une page dans l'habillage de l'appli : en-tête coloré (h1 + chapeau) puis encarts découpés aux <h2> du premier niveau."""
    active, color, perso, tag = shell[:4]
    tel = ' data-tel="1"' if len(shell) > 4 and shell[4] else ""
    # Le premier <h1> (avec la petite ligne grise juste avant et le chapeau juste après) monte dans l'en-tête coloré.
    m = re.search(r'(<p class="muted small">((?:(?!</p>).)*)</p>\s*)?<h1>(.*?)</h1>(\s*<p class="lead">.*?</p>)?', body, re.S)
    kick, h1, lead = (m.group(2) or "", m.group(3), (m.group(4) or "").replace('class="lead"', 'class="page-lead"')) if m else ("", "", "")
    rest = (body[:m.start()] + body[m.end():]) if m else body
    kick = f'<p class="pg-kick">{kick}</p>' if kick else ""
    hero = (f'<header class="pg-hero pg-{color} pg-wave"><div class="pg-txt"><span class="pg-tag">{esc(tag)}</span>{kick}<h1>{h1}</h1>{lead}</div>'
            f'<div class="pg-perso" data-perso="{perso}"{tel} aria-hidden="true"></div></header>')
    parts = split_top_h2(rest)
    cards = "".join(f'<section class="card">{p}</section>' for p in parts if re.sub(r"<script.*?</script>|\s", "", p, flags=re.S))
    scripts = "".join(re.findall(r'<script.*?</script>', "".join(p for p in parts if not re.sub(r"<script.*?</script>|\s", "", p, flags=re.S)), re.S))
    return hero + cards + scripts


# Réseaux sociaux (19/12/2026) : les boutons sont dans le menu d'index.html, recopié dans chaque page par shell_nav ; adresses pour le JSON-LD ; icônes dessinées en SVG (la CSP n'autorise pas les images externes).
SOCIAL = "<div class=\"sb-social\" aria-label=\"Choisir 1 candidat sur les réseaux sociaux\"><a class=\"sbs sbs-yt\" href=\"https://www.youtube.com/@choisir1candidat\" target=\"_blank\" rel=\"noopener me\" title=\"Chaîne YouTube\" aria-label=\"YouTube\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"1.5\" y=\"5\" width=\"21\" height=\"14\" rx=\"4.5\" fill=\"#ff0033\"/><path d=\"M10 9.2v5.6l4.9-2.8z\" fill=\"#fff\"/></svg></a><a class=\"sbs sbs-tt\" href=\"https://www.tiktok.com/@choisir1candidat\" target=\"_blank\" rel=\"noopener me\" title=\"TikTok\" aria-label=\"TikTok\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M14.2 4h2.6c.2 1.7 1.4 3 3.2 3.2v2.6c-1.2 0-2.3-.4-3.2-.9v5.6a5 5 0 1 1-5-5v2.7a2.3 2.3 0 1 0 2.4 2.3z\" fill=\"#25f4ee\" transform=\"translate(-.9 -.7)\"/><path d=\"M14.2 4h2.6c.2 1.7 1.4 3 3.2 3.2v2.6c-1.2 0-2.3-.4-3.2-.9v5.6a5 5 0 1 1-5-5v2.7a2.3 2.3 0 1 0 2.4 2.3z\" fill=\"#fe2c55\" transform=\"translate(.9 .7)\"/><path d=\"M14.2 4h2.6c.2 1.7 1.4 3 3.2 3.2v2.6c-1.2 0-2.3-.4-3.2-.9v5.6a5 5 0 1 1-5-5v2.7a2.3 2.3 0 1 0 2.4 2.3z\" fill=\"#111\"/></svg></a><a class=\"sbs sbs-ig\" href=\"https://www.instagram.com/choisir1candidat/\" target=\"_blank\" rel=\"noopener me\" title=\"Instagram\" aria-label=\"Instagram\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><defs><linearGradient id=\"igG\" x1=\"0\" y1=\"1\" x2=\"1\" y2=\"0\"><stop offset=\"0\" stop-color=\"#feda75\"/><stop offset=\".35\" stop-color=\"#fa7e1e\"/><stop offset=\".62\" stop-color=\"#d62976\"/><stop offset=\"1\" stop-color=\"#4f5bd5\"/></linearGradient></defs><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"5.5\" fill=\"none\" stroke=\"url(#igG)\" stroke-width=\"2.2\"/><circle cx=\"12\" cy=\"12\" r=\"4.1\" fill=\"none\" stroke=\"url(#igG)\" stroke-width=\"2.2\"/><circle cx=\"17.2\" cy=\"6.8\" r=\"1.3\" fill=\"url(#igG)\"/></svg></a></div>"
SOCIAL_URLS = ["https://www.youtube.com/@choisir1candidat", "https://www.tiktok.com/@choisir1candidat", "https://www.instagram.com/choisir1candidat/"]


def page(path, title, desc, body, og_type="article", jsonld=None, crumbs=None, noindex=False, extra_head="", shell=None):
    shell = shell or auto_shell(path)
    depth = path.count("/")
    r = "../" * depth
    url = SITE + (path[:-10] if path.endswith("index.html") else path)
    ld = list(jsonld or [])
    trail = [("Accueil", SITE)] + (crumbs or []) + ([(title, url)] if crumbs is not None else [])
    if crumbs is not None:
        ld.append({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(trail)]})
    head = (
        '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n'
        f"<title>{esc(title)} · Choisir 1 candidat</title><meta name=\"description\" content=\"{esc(desc)}\">"
        + ('<meta name="robots" content="noindex, follow">' if noindex else f'<link rel="canonical" href="{url}">')
        + f'\n<link rel="icon" href="{r}img/icon.png"><link rel="stylesheet" href="{r}styles.css?v={CSS_V}">\n'
        f"<style>{INLINE_CSS}{SHELL_CSS if shell else ''}</style>"
        f'<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}">'
        f'<meta property="og:url" content="{url}"><meta property="og:type" content="{og_type}">'
        f'<meta property="og:image" content="{SITE}img/partage.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'
        '<meta property="og:image:alt" content="Choisir 1 candidat : comprendre la politique française avant la présidentielle 2027">'
        '<meta property="og:site_name" content="Choisir 1 candidat"><meta property="og:locale" content="fr_FR"><meta name="twitter:card" content="summary_large_image">'
        + "".join('<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False).replace("</", "<\\/") + "</script>" for x in ld)
        + extra_head + f'<script src="{r}stats.js?v=1" defer></script>' + "\n</head>\n"
    )
    foot = (f'<hr>{nav(r)}<p class="small muted">© 2026 Choisir 1 candidat · <a href="{r}mentions-legales.html">Mentions légales</a> · '
            f'<a href="{r}confidentialite.html">Confidentialité</a> · <a href="{r}methodologie.html">Méthodologie</a> · <a href="{r}plan-du-site.html">Plan du site</a></p>')
    if shell:
        side = (f'<aside class="sidebar"><div class="drag"></div>{shell_nav(r, shell[0])}<div class="side-foot">{SOCIAL}<div class="copy">© 2026 Choisir 1 candidat<br>'
                f'<a href="{r}mentions-legales.html">Mentions légales</a> · <a href="{r}confidentialite.html">Confidentialité</a> · '
                f'<a href="{r}methodologie.html">Méthodologie</a> · <a href="{r}plan-du-site.html">Plan du site</a></div></div></aside>')
        return (head + '<body class="spa static">' + BANNER.format(r=r) + '<div class="app">' + side
                + '<main id="main"><div class="view"><div class="sv">' + shell_wrap(r, shell, body)
                + f'<div class="sv-foot">{foot}</div></div></div></main></div>'
                + f'<script src="{r}persos.js?v={PERSOS_V}" defer></script><script src="{r}shell.js?v={SHELL_JS_V}" defer></script></body></html>\n')
    return head + "<body>" + BANNER.format(r=r) + '<main class="wrap">\n' + nav(r) + body + foot + "</main></body></html>\n"


PUBLISHER = {"@type": "Organization", "name": "Choisir 1 candidat", "url": SITE, "logo": SITE + "img/icon.png", "sameAs": SOCIAL_URLS}
OUT = {}  # chemin -> contenu


def emit(path, content, index=True):
    OUT[path] = (content, index)


def sources_html(srcs):
    if not srcs:
        return ""
    items = []
    for s in srcs:
        if isinstance(s, str):
            s = {"url": s, "name": s.split("//")[-1].rstrip("/")} if s.startswith("http") else {"name": s}
        if s.get("url"):
            items.append(f'<li><a href="{esc(s["url"])}" rel="noopener">{esc(s.get("name") or s["url"])}</a></li>')
        elif s.get("name"):
            items.append(f"<li>{esc(s['name'])}</li>")
    return ('<h2>Sources</h2><ul class="small">' + "".join(items) + "</ul>") if items else ""


def lesson_link(l, r="../"):
    return f'<a href="{r}fiches/{l["id"]}.html">Fiche {NUM[l["id"]]} · {esc(l["title"])}</a>'


# ---------------------------------------------------------------- fiches


def theme_for_lesson(l):
    t = (l["title"] + " " + l.get("teaser", "")).lower()
    best = None
    for tid, (slug, name, disc, kws) in THEME_PAGES.items():
        score = sum(1 for k in kws if k in t)
        if score and (best is None or score > best[0]):
            best = (score, tid)
    return best[1] if best else None


def build_fiches():
    for i, l in enumerate(LESSONS):
        lid, n = l["id"], NUM[l["id"]]
        mod = MODULES.get(l["module"], {})
        b = [f'<p class="muted small">Fiche n° {n} · {esc(l.get("discipline"))} · semaine {l.get("week")} · {l.get("minutes", 10)} min</p>'
             f'<h1>{esc(l["title"])}</h1><p class="lead">{txt(l.get("teaser"))}</p>']
        if lid in FREE and l.get("body"):
            b.append("".join(f"<p>{txt(p)}</p>" for p in l["body"]))
        if l.get("keyPoints"):
            b.append('<div class="card"><h2 class="box-title">📌 À retenir</h2><ul>' + "".join(f"<li>{txt(k)}</li>" for k in l["keyPoints"]) + "</ul></div>")
        if lid in FREE and l.get("debate"):
            b.append(f'<div class="card"><h2 class="box-title">💬 Le débat</h2><p>{txt(l["debate"])}</p></div>')
        if l.get("terms"):
            b.append('<div class="card"><h2 class="box-title">📖 Vocabulaire</h2>' + "".join(
                f'<p><strong>{esc(t["term"])}</strong> : {txt(t["definition"])}</p>' for t in l["terms"]) + "</div>")
        qs = l.get("quizzes") or []
        if qs:
            items = []
            for q in qs[:3]:
                ch = q.get("choices") or []
                a = q.get("answer", 0)
                good = ch[a] if 0 <= a < len(ch) else ""
                items.append(f'<li><p><strong>{txt(q["question"])}</strong></p><p class="small">' + " · ".join(
                    f"{chr(65 + k)}) {txt(c)}" for k, c in enumerate(ch)) + f'</p><details><summary>Voir la réponse</summary><p>{chr(65 + a)}) {txt(good)}. {txt(q.get("explanation"))}</p></details></li>')
            more = f" (et {len(qs) - 3} autres dans l'appli)" if len(qs) > 3 else ""
            b.append(f'<h2>🧩 Teste-toi{more}</h2><ol>' + "".join(items) + "</ol>")
        if l.get("reflection"):
            b.append(f'<p><strong>Pour réfléchir :</strong> {txt(l["reflection"])}</p>')
        if lid not in FREE:
            b.append('<div class="card fiche-locked"><h2 class="box-title">🔒 Le texte complet de la fiche</h2><p>Le texte complet et la lecture audio sont '
                     "réservés aux membres premium. Sans compte premium, le parcours guidé débloque jusqu'à 5 nouvelles fiches par semaine, "
                     "et la première fiche est en accès libre.</p></div>")
        b.append(f'<a class="btn big cta" href="../index.html#/lesson/{lid}">Ouvrir la fiche sur le site →</a>')
        tid = theme_for_lesson(l)
        if tid:
            slug, name = THEME_PAGES[tid][:2]
            b.append(f'<p>👉 Ce que proposent les candidats : <a href="../programmes/{slug}.html">{esc(name)} : les programmes 2027 comparés</a></p>')
        b.append(sources_html(l.get("sources")))
        same = [x for x in LESSONS if x["module"] == l["module"] and x["id"] != lid][:8]
        nb = []
        if i > 0:
            nb.append("← " + lesson_link(LESSONS[i - 1]))
        if i < len(LESSONS) - 1:
            nb.append(lesson_link(LESSONS[i + 1]) + " →")
        b.append(f'<p class="small">{" · ".join(nb)}</p>')
        if same:
            b.append(f'<h2>Dans le même thème : {esc(mod.get("title"))}</h2><ul>' + "".join(f"<li>{lesson_link(x)}</li>" for x in same) + "</ul>")
        ld = [{"@context": "https://schema.org", "@type": "LearningResource", "name": l["title"], "headline": l["title"],
               "description": plain(l.get("teaser")), "url": f"{SITE}fiches/{lid}.html", "inLanguage": "fr",
               "learningResourceType": "Fiche de cours", "educationalLevel": "Grand public", "timeRequired": f"PT{l.get('minutes', 10)}M",
               "isAccessibleForFree": lid in FREE, "publisher": PUBLISHER,
               "isPartOf": {"@type": "WebSite", "name": "Choisir 1 candidat", "url": SITE}, "about": l.get("discipline"),
               "teaches": [plain(k) for k in l.get("keyPoints", [])]}]
        desc = plain(l.get("teaser"))
        if l.get("keyPoints"):
            desc = (desc + " À retenir : " + plain(l["keyPoints"][0]))[:300]
        emit(f"fiches/{lid}.html", page(f"fiches/{lid}.html", f'{l["title"]} · Fiche n° {n}', desc, "".join(b), jsonld=ld,
                                        crumbs=[("Toutes les fiches et les candidats", SITE + "plan-du-site.html")]))
    # Anciennes fiches fusionnées ou retirées : page qui renvoie vers le plan du site, non indexée.
    for f in sorted(os.listdir(P("fiches"))):
        lid = f[:-5]
        if f.endswith(".html") and lid not in NUM:
            body = ('<h1>Cette fiche a été refondue</h1><p>Son contenu a été intégré à d\'autres fiches du programme.</p>'
                    '<a class="btn big cta" href="../plan-du-site.html">Voir toutes les fiches →</a>')
            emit(f"fiches/{f}", page(f"fiches/{f}", "Fiche refondue", "Cette fiche a été intégrée à d'autres fiches du programme.", body,
                                     noindex=True, extra_head='<meta http-equiv="refresh" content="0; url=../plan-du-site.html">'), index=False)


# ---------------------------------------------------------------- candidats

def active_candidates():
    return sorted([c for c in CAND["candidates"] if not c.get("withdrawn")], key=lambda c: c["id"])


def build_candidats():
    themes = CAND["themes"]
    actives = active_candidates()
    ids = {c["id"] for c in CAND["candidates"]}
    for c in CAND["candidates"]:
        cid = c["id"]
        b = [f'<h1>{esc(c["name"])} : programme et positions pour la présidentielle 2027</h1>'
             f'<p>{status_badge(c)}</p><p class="muted">{esc(c.get("party"))} · {esc(c.get("family"))} · {txt(c.get("status"))}</p>']
        if c.get("withdrawn"):
            b.append(f'<div class="card"><p><strong>A renoncé :</strong> {txt(c["withdrawn"])}</p></div>')
        elif TODAY < "2027-03-01":  # à revoir quand le Conseil constitutionnel publiera la liste officielle
            b.append(f'<p class="small"><strong>Statut au {CAND_DATE} :</strong> {txt(c.get("status"))}. Candidature pas encore validée : '
                     "la liste officielle sera publiée par le Conseil constitutionnel au plus tard le 19 mars 2027, après le dépôt des parrainages. "
                     '<a href="../methodologie.html#statuts">Comment nous classons les candidats</a></p>')
        b.append(f'<p>{txt(c.get("bio"))}</p><h2>Positions par thème</h2>')
        known = 0
        for t in themes:
            slug, name = THEME_PAGES.get(t["id"], (None, t["title"]))[:2]
            p = c.get("positions", {}).get(t["id"])
            link = f' <a class="small" href="../programmes/{slug}.html">Comparer avec les autres candidats →</a>' if slug else ""
            if p:
                known += 1
                b.append(f'<div class="pos"><h3>{esc(t["title"])}</h3><p>{txt(p)}{link}</p>{pos_sources(c, t["id"])}</div>')
        if not known:
            b.append("<p>Ses positions ne sont pas encore connues avec assez de certitude : elles seront ajoutées dès la publication de son programme.</p>")
        missing = [t["title"] for t in themes if not c.get("positions", {}).get(t["id"])]
        if known and missing:
            b.append(f'<p class="small muted">Position non documentée (aucune source fiable trouvée pour l\'instant) sur : {esc(", ".join(missing))}.</p>')
        if c.get("programUrl"):
            b.append(f'<p>Site officiel : <a href="{esc(c["programUrl"])}" rel="noopener nofollow">{esc(c["programUrl"].split("//")[-1].rstrip("/"))}</a></p>')
        b.append(f'<p class="small muted">{esc(CAND.get("disclaimer", "").split(" : vérifie")[0])}.</p>')
        if not c.get("withdrawn"):
            b.append(f'<p>⚖️ <a href="../comparateur/?c={cid}">Comparer {esc(c["name"])} avec un autre candidat, thème par thème</a></p>')
        b.append('<a class="btn big cta" href="../index.html#/quiz">Faire le questionnaire « De quel candidat suis-je proche ? » →</a>')
        b.append('<h2>Les autres candidats</h2><ul>' + "".join(
            f'<li><a href="{x["id"]}.html">{esc(x["name"])}</a> ({esc(x.get("party"))})</li>' for x in actives if x["id"] != cid) + "</ul>")
        ld = [{"@context": "https://schema.org", "@type": "ProfilePage", "name": f'{c["name"]} : programme présidentielle 2027',
               "url": f"{SITE}candidats/{cid}.html", "inLanguage": "fr", "dateModified": iso_dt(CAND.get("updatedAt", TODAY)),
               "mainEntity": {"@type": "Person", "name": c["name"], "description": plain(c.get("bio")),
                              "affiliation": {"@type": "Organization", "name": c.get("party")}}}]
        desc = f'{c["name"]} ({c.get("party")}) : ses positions pour la présidentielle 2027, thème par thème (impôts, retraites, immigration, sécurité, écologie, Europe…). Neutre et sourcé.'
        emit(f"candidats/{cid}.html", page(f"candidats/{cid}.html", f'{c["name"]} : programme présidentielle 2027', desc, "".join(b),
                                          og_type="profile", jsonld=ld, crumbs=[("Liste des candidats", SITE + "candidats-presidentielle-2027.html")]))
    # Anciennes pages de candidats qui ne sont plus dans la liste.
    wd = {w["name"].split()[-1].lower(): w for w in CAND.get("withdrawn", [])}
    for f in sorted(os.listdir(P("candidats"))):
        cid = f[:-5]
        if not f.endswith(".html") or cid in ids:
            continue
        w = next((v for k, v in wd.items() if k.replace("-", "") in cid), None)
        if w:
            body = (f'<h1>{esc(w["name"])} : a renoncé à la présidentielle 2027</h1><p class="muted">{esc(w.get("party"))}</p>'
                    f'<p>{esc(w["name"])} {txt(w.get("note"))}. <a href="{esc(w.get("url"))}" rel="noopener">Source</a></p>'
                    '<a class="btn big cta" href="../candidats-presidentielle-2027.html">Voir la liste des candidats →</a>')
            emit(f"candidats/{f}", page(f"candidats/{f}", f'{w["name"]} : a renoncé à la présidentielle 2027',
                                       f'{w["name"]} ne sera pas candidat à la présidentielle 2027 : {plain(w.get("note"))}.', body,
                                       crumbs=[("Liste des candidats", SITE + "candidats-presidentielle-2027.html")]))
        else:
            body = ('<h1>Ce candidat ne figure plus dans notre liste</h1>'
                    '<a class="btn big cta" href="../candidats-presidentielle-2027.html">Voir la liste des candidats →</a>')
            emit(f"candidats/{f}", page(f"candidats/{f}", "Candidat retiré de la liste", "Ce candidat ne figure plus dans la liste.", body,
                                       noindex=True, extra_head='<meta http-equiv="refresh" content="0; url=../candidats-presidentielle-2027.html">'), index=False)


# ---------------------------------------------------------------- programmes (pages thème)

def related_lessons(tid, limit=6):
    slug, name, disc, kws = THEME_PAGES[tid]
    scored = []
    for l in LESSONS:
        t = (l["title"] + " " + l.get("teaser", "")).lower()
        s = sum(2 for k in kws if k in t) + (1 if l.get("discipline") == disc else 0)
        if s >= 2:
            scored.append((-s, NUM[l["id"]], l))
    return [x[2] for x in sorted(scored, key=lambda x: (x[0], x[1]))[:limit]]


def build_programmes():
    actives = active_candidates()
    themes = {t["id"]: t for t in CAND["themes"]}
    hub = []
    for tid, (slug, name, disc, kws) in THEME_PAGES.items():
        if tid not in themes:
            continue
        b = [f"<h1>{esc(name)} : ce que proposent les candidats à la présidentielle 2027</h1>",
             f'<p class="lead">Les propositions de chaque candidat sur le thème « {esc(themes[tid]["title"])} », présentées de la même façon '
             f"et par ordre alphabétique. Situation au {CAND_DATE}.</p>",
             '<p class="small muted">Les positions résument des prises de parole et des programmes connus, en attendant les programmes officiels de 2027 ; '
             "elles ne sont pas validées par les candidats. « Position non documentée » signifie qu'aucune source fiable n'a été trouvée : nous ne la devinons jamais à partir du parti.</p>"]
        known = 0
        for c in actives:
            p = c.get("positions", {}).get(tid)
            known += bool(p)
            b.append(f'<div class="pos"><h3><a href="../candidats/{c["id"]}.html">{esc(c["name"])}</a></h3>'
                     f'<p class="muted small">{esc(c.get("party"))} · {esc(c.get("family"))}</p>'
                     + (f"<p>{txt(p)}</p>{pos_sources(c, tid)}" if p else f'<p class="muted">{NODOC}</p>') + "</div>")
        b.append(f'<p>⚖️ <a href="../comparateur/?t={tid}">Comparer seulement les candidats de mon choix sur ce thème</a></p>')
        rel = related_lessons(tid)
        if rel:
            b.append("<h2>Comprendre le sujet avant de choisir</h2><ul>" + "".join(f"<li>{lesson_link(l)}</li>" for l in rel) + "</ul>")
        b.append('<a class="btn big cta" href="../index.html#/quiz">De quel candidat suis-je proche ? Faire le questionnaire →</a>')
        b.append("<h2>Les autres thèmes</h2><ul>" + "".join(
            f'<li><a href="{s2}.html">{esc(n2)}</a></li>' for t2, (s2, n2, *_r) in THEME_PAGES.items() if t2 != tid) + "</ul>")
        title = f"{name} : les programmes des candidats 2027 comparés"
        desc = f"{name} : ce que proposent les {len(actives)} candidats à la présidentielle 2027, côte à côte et par ordre alphabétique. Neutre, mis à jour le {CAND_DATE}."
        ld = [{"@context": "https://schema.org", "@type": "Article", "headline": title, "description": desc, "inLanguage": "fr",
               "dateModified": CAND.get("updatedAt"), "url": f"{SITE}programmes/{slug}.html", "publisher": PUBLISHER, "author": PUBLISHER}]
        emit(f"programmes/{slug}.html", page(f"programmes/{slug}.html", title, desc, "".join(b), jsonld=ld,
                                            crumbs=[("Comparer les programmes", SITE + "programmes/")]))
        hub.append((slug, name, known))
    b = ["<h1>Comparer les programmes des candidats à la présidentielle 2027</h1>",
         f'<p class="lead">Thème par thème, ce que proposent les {len(actives)} candidats suivis par le site, présentés de la même façon et par ordre alphabétique. '
         f"Situation au {CAND_DATE}.</p><ul>"]
    b += [f'<li><a href="{s}.html">{esc(n)}</a> <span class="small muted">({k} candidats avec une position connue)</span></li>' for s, n, k in hub]
    b.append("</ul><h2>Les candidats</h2><ul>" + "".join(
        f'<li><a href="../candidats/{c["id"]}.html">{esc(c["name"])}</a> ({esc(c.get("party"))})</li>' for c in actives) + "</ul>")
    b.append('<a class="btn big cta" href="../index.html#/candidates">Voir les candidats dans l\'appli →</a>')
    desc = "Retraites, impôts, immigration, sécurité, écologie, Europe… : les programmes des candidats à la présidentielle 2027 comparés thème par thème. Neutre et sourcé."
    emit("programmes/index.html", page("programmes/index.html", "Comparer les programmes des candidats à la présidentielle 2027", desc, "".join(b),
                                       og_type="website", crumbs=[]))


# ---------------------------------------------------------------- pages pratiques

# Sources officielles des guides pratiques (rubrique « Voter en 2027 »), toutes relues le 16/12/2026.
# d = date affichée par la page elle-même (« Vérifié le », « Mise à jour le », « Dernière modification ») ; ce qui n'y figure pas n'est pas écrit.
GUIDE_CHECKED = "2026-12-16"
GS = {
    "dates": ("Les dates de l'élection présidentielle de 2027 sont annoncées", "service-public.gouv.fr",
              "https://www.service-public.gouv.fr/particuliers/actualites/A15053", "publié le 2 juillet 2026, mis à jour le 23 décembre 2026"),
    "prochaines": ("Quelles sont les dates des prochaines élections ?", "service-public.gouv.fr",
                   "https://www.service-public.gouv.fr/particuliers/vosdroits/F1939", "vérifié le 23 décembre 2026"),
    "inscr": ("Jusqu'à quelle date peut-on s'inscrire sur les listes électorales pour voter à l'élection présidentielle de 2027 ?", "service-public.gouv.fr",
              "https://www.service-public.gouv.fr/particuliers/vosdroits/F34240", "vérifié le 23 décembre 2026"),
    "office": ("Liste électorale : inscription d'office à 18 ans si le recensement citoyen a été fait à 16 ans", "service-public.gouv.fr",
               "https://www.service-public.gouv.fr/particuliers/vosdroits/F1961", "vérifié le 28 novembre 2025"),
    "verif": ("Vérifier votre inscription électorale et votre bureau de vote", "service-public.gouv.fr",
              "https://www.service-public.gouv.fr/particuliers/vosdroits/R51788", "vérifié le 18 juin 2026"),
    "ident": ("Élections : papiers d'identité à présenter pour voter", "service-public.gouv.fr",
              "https://www.service-public.gouv.fr/particuliers/vosdroits/F1361", "vérifié le 21 septembre 2026"),
    "proc": ("Vote par procuration", "service-public.gouv.fr",
             "https://www.service-public.gouv.fr/particuliers/vosdroits/F1604", "vérifié le 10 décembre 2026"),
    "maproc": ("Maprocuration (téléservice)", "service-public.gouv.fr",
               "https://www.service-public.gouv.fr/particuliers/vosdroits/R58939", "vérifié le 23 octobre 2023"),
    "parr": ("Élection présidentielle : les règles pour les parrainages des candidats", "vie-publique.fr",
             "https://www.vie-publique.fr/eclairage/23872-parrainage-des-candidats-la-presidentielle-les-500-signatures", "dernière modification le 9 décembre 2026"),
    "cond": ("Quelles sont les conditions à remplir pour être candidat à l'élection présidentielle ?", "vie-publique.fr",
             "https://www.vie-publique.fr/fiches/19428-quelles-conditions-pour-etre-candidat-lelection-presidentielle", "dernière modification le 23 janvier 2026"),
    "elu": ("Comment est élu le président de la République et pour combien de temps ?", "vie-publique.fr",
            "https://www.vie-publique.fr/fiches/19427-comment-est-elu-le-president-de-la-republique-et-pour-combien-de-temps", "dernière modification le 30 avril 2026"),
    "camp": ("Comment se déroule la campagne électorale pour l'élection présidentielle ?", "vie-publique.fr",
             "https://www.vie-publique.fr/fiches/19429-comment-se-deroule-la-campagne-electorale-pour-lelection-presidentielle", "dernière modification le 30 avril 2026"),
    "ess": ("Scrutin, mandat, parrainages : l'essentiel de l'élection présidentielle", "vie-publique.fr",
            "https://www.vie-publique.fr/eclairage/21892-scrutin-mandat-parrainages-lessentiel-de-lelection-presidentielle", "dernière modification le 2 septembre 2026"),
    "const": ("Constitution du 4 octobre 1958, articles 6, 7 et 8 (texte en vigueur)", "Conseil constitutionnel",
              "https://www.conseil-constitutionnel.fr/le-bloc-de-constitutionnalite/texte-integral-de-la-constitution-du-4-octobre-1958-en-vigueur", ""),
    "pdr22": ("Décision n° 2022-197 PDR du 27 avril 2022 (proclamation des résultats : mandat commencé le 14 mai 2022 à 0 heure)", "Conseil constitutionnel",
              "https://www.conseil-constitutionnel.fr/decision/2022/2022197PDR.htm", "27 avril 2022"),
}


def gs_item(k):
    t, site, u, d = GS[k]
    return f'<a href="{u}" rel="noopener">{esc(t)}</a> ({esc(site)}{", " + esc(d) if d else ""})'


def gsrc(*keys):
    """Sources datées sous une partie d'un guide pratique : repliées derrière une ligne courte qui garde le nom des sites (16/12/2026)."""
    sites = []
    for k in keys:
        if GS[k][1] not in sites:
            sites.append(GS[k][1])
    return (f'<details class="gd-src"><summary>{"Sources" if len(keys) > 1 else "Source"} : {esc(", ".join(sites))}</summary>'
            '<ul>' + "".join(f"<li>{gs_item(k)}</li>" for k in keys) + "</ul></details>")


def faq_block(items):
    html_ = ('<h2>Questions fréquentes</h2><div class="gd-faq">'
             + "".join(f"<details><summary>{esc(q)}</summary><div>{a}</div></details>" for q, a in items) + "</div>")
    ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": re.sub(r"<[^>]+>", "", a)}} for q, a in items]}
    return html_, ld


def cal_table(rows):
    """Tableau de dates avec, pour chaque ligne, sa source officielle datée (lien court)."""
    def short(k):
        t, site, u, d = GS[k]
        return f'<a href="{u}" rel="noopener" title="{esc(t)}">{esc(site)}</a>' + (f"<br><span class=\"muted\">{esc(d)}</span>" if d else "")
    return ('<table class="cal"><tr><th>Date</th><th>Étape</th><th>Source</th></tr>'
            + "".join(f'<tr><td>{d}</td><td>{e}</td><td class="small">{short(k)}</td></tr>' for d, e, k in rows) + "</table>")


def src_list(keys):
    return (f'<h2>Sources officielles</h2><p class="small muted">Relues le {date_fr(GUIDE_CHECKED)} ; les pages sur les dates et les inscriptions, le 30 décembre 2026. La date indiquée est celle affichée par la page '
            "(vérification, mise à jour ou dernière modification).</p>"
            '<ul class="small">' + "".join(f"<li>{gs_item(k)}</li>" for k in keys) + "</ul>")


def fiche_links(ids):
    ls = [l for l in LESSONS if l["id"] in ids]
    return ("<h2>Pour aller plus loin</h2><ul>" + "".join(f'<li>{lesson_link(l, "")}</li>' for l in ls) + "</ul>") if ls else ""


def art(title):
    return [{"@context": "https://schema.org", "@type": "Article", "headline": title, "inLanguage": "fr", "dateModified": TODAY,
             "publisher": PUBLISHER, "author": PUBLISHER}]


# ---------------------------------------------------------------- briques visuelles des guides « Voter en 2027 » (16/12/2026)
# Lecture en quelques secondes : l'essentiel en chiffres, des schémas en HTML (pas d'image, pas de script), les sources repliées.
# Le style est dans styles.css, section « Guides Voter en 2027 » (classes gd-*).

def dshort(iso):
    """« 11 avril » à partir d'une date ISO."""
    d = datetime.date.fromisoformat(iso[:10])
    return f"{'1er' if d.day == 1 else d.day} {MOIS[d.month - 1]}"


def dshift(iso, days):
    return (datetime.date.fromisoformat(iso[:10]) + datetime.timedelta(days=days)).isoformat()


def gd_kf(items, title="L’essentiel en 10 secondes"):
    """Chiffres clés : [(gros texte, légende)]. Le premier est mis en avant (une seule audace par page)."""
    return (f'<div class="gd-ess"><p class="gd-eyebrow">{title}</p><div class="gd-kf">'
            + "".join(f'<div class="gd-k{" is-main" if i == 0 else ""}"><b>{big}</b><span>{lab}</span></div>' for i, (big, lab) in enumerate(items))
            + "</div></div>")


def gd_short_src(k):
    t, site, u, d = GS[k]
    return f'<a class="gd-tl-src" href="{u}" rel="noopener" title="{esc(t)}">{esc(site)}{" · " + esc(d) if d else ""}</a>'


def gd_tl(rows):
    """Frise verticale : [(date courte, titre, détail, clé de source, niveau)] ; niveau '' | 'hl' (date limite) | 'top' (jour de vote)."""
    return ('<ol class="gd-tl">' + "".join(
        f'<li class="gd-tl-{lv or "n"}"><span class="gd-tl-d">{d}</span><div class="gd-tl-b"><strong>{ti}</strong>'
        f'{f"<p>{de}</p>" if de else ""}{gd_short_src(k) if k else ""}</div></li>' for d, ti, de, k, lv in rows) + "</ol>")


def gd_path(items, label):
    """Parcours en étapes reliées (horizontal sur ordinateur, vertical sur téléphone) : [(petite étiquette, titre, sous-titre)]."""
    return (f'<ol class="gd-path" aria-label="{esc(label)}">' + "".join(
        f'<li><span class="gd-p-n">{i + 1}</span><span class="gd-p-k">{k}</span><strong>{t}</strong>{f"<small>{s}</small>" if s else ""}</li>'
        for i, (k, t, s) in enumerate(items)) + "</ol>")


def gd_flow_tours(f1s, f2s):
    """Schéma du scrutin majoritaire à deux tours."""
    return ('<figure class="gd-flow" aria-label="Schéma : le scrutin majoritaire à deux tours">'
            f'<div class="gd-node"><span class="gd-tag">Premier tour · {f1s}</span><strong>Tous les candidats de la liste officielle</strong></div>'
            '<div class="gd-arrow" aria-hidden="true"></div>'
            '<div class="gd-q">Un candidat a-t-il <b>plus de 50 %</b> des suffrages exprimés ?</div>'
            '<div class="gd-split">'
            '<div class="gd-branch"><span class="gd-yn gd-yes">Oui</span><div class="gd-node is-end"><strong>Il est élu dès le premier tour</strong>'
            '<small>Ce n’est jamais arrivé depuis 1965</small></div></div>'
            '<div class="gd-branch"><span class="gd-yn gd-no">Non</span><div class="gd-node"><span class="gd-tag">Second tour · ' + f2s + '</span>'
            '<strong>Seuls les 2 premiers restent</strong></div><div class="gd-arrow" aria-hidden="true"></div>'
            '<div class="gd-node is-end"><strong>Celui qui a le plus de voix est élu</strong></div></div>'
            '</div><figcaption>Les votes blancs et nuls ne comptent pas dans les « suffrages exprimés ».</figcaption></figure>')


def gd_band(segs, caption):
    """Bande colorée en segments : [(période, résultat, ton)] ; ton : ok | mid | low | no. Le ton est toujours écrit en clair (pas seulement en couleur)."""
    return ('<figure class="gd-band"><div class="gd-band-row">' + "".join(
        f'<div class="gd-seg gd-{tone}"><span class="gd-seg-p">{p}</span><strong>{r}</strong></div>' for p, r, tone in segs)
        + f"</div><figcaption>{caption}</figcaption></figure>")


def gd_opts(items):
    """Choix possibles côte à côte : [(étiquette, titre, texte)]."""
    return '<div class="gd-opts">' + "".join(
        f'<div class="gd-opt"><span class="gd-opt-k">{k}</span><strong>{t}</strong><p>{x}</p></div>' for k, t, x in items) + "</div>"


def gd_checks(items):
    return '<ul class="gd-checks">' + "".join(f"<li>{x}</li>" for x in items) + "</ul>"


def gd_action(href, title, sub):
    return (f'<a class="gd-action" href="{href}" rel="noopener"><span><strong>{title}</strong><small>{sub}</small></span>'
            '<span class="gd-action-go" aria-hidden="true">→</span></a>')


def build_pratiques():
    f1, f2 = date_fr(FIRST), date_fr(SECOND)
    f1s, f2s = dshort(FIRST), dshort(SECOND)
    # 1. Calendrier (sources relues le 16/12/2026 : voir GS)
    faq, ld = faq_block([
        ("Quand a lieu la présidentielle 2027 ?", f"Selon le calendrier annoncé par la présidence de la République le 23 décembre 2026, le premier tour aura lieu le dimanche {f1} "
         f"et le second tour le dimanche {f2} (les samedis 10 avril et 24 avril en Guadeloupe, en Martinique, en Guyane, à Saint-Pierre-et-Miquelon, Saint-Barthélemy, Saint-Martin et en Polynésie française). "
         "Ces dates seront fixées officiellement par le décret de convocation des électeurs, publié au Journal officiel au plus tard 10 semaines avant le premier tour."),
        ("Jusqu'à quand peut-on s'inscrire pour voter ?", f'En règle générale jusqu\'au vendredi 5 mars 2027 (en ligne, en mairie ou par courrier). '
         f'Quelques situations permettent de s\'inscrire jusqu\'au 1er avril 2027. <a href="inscription-listes-electorales-2027.html">Tout savoir sur l\'inscription</a>.'),
        ("Quand connaîtra-t-on la liste officielle des candidats ?", "Elle est établie par le Conseil constitutionnel après la fin du recueil des parrainages "
         "(vendredi 5 mars 2027) et publiée au Journal officiel au plus tard le quatrième vendredi avant le premier tour, soit le vendredi 19 mars 2027."),
    ])
    b = ["<h1>Présidentielle 2027 : dates et calendrier</h1>",
         f'<p class="lead">Premier tour le <strong>dimanche {f1}</strong>, second tour le <strong>dimanche {f2}</strong> : '
         "toutes les dates à retenir pour voter ou suivre la campagne.</p>",
         gd_kf([(f1s, "Premier tour (dimanche)"), (f2s, "Second tour (dimanche)"), ("5 mars", "Dernier jour pour s’inscrire"), ("19 mars", "Liste officielle des candidats")]),
         "<h2>Toutes les dates, dans l’ordre</h2>",
         gd_tl([
             ("D’ici fin janvier", "Décret de convocation des électeurs", "Publié au Journal officiel au plus tard dix semaines avant le premier tour : il fixe officiellement les dates.", "prochaines", ""),
             ("Du décret au 5 mars", "Les élus envoient leurs parrainages", 'Au Conseil constitutionnel, par courrier ou, nouveauté de 2027, en ligne. '
              '<a href="parrainages-presidentielle-2027.html">Comment ça marche</a>', "parr", ""),
             ("5 mars", "Date limite pour s’inscrire sur les listes électorales", 'Cas général, en ligne, en mairie ou par courrier. '
              '<a href="inscription-listes-electorales-2027.html">S’inscrire</a>', "inscr", "hl"),
             ("19 mars", "Liste officielle des candidats", "Établie par le Conseil constitutionnel et publiée au Journal officiel au plus tard ce jour-là.", "parr", ""),
             ("29 mars", "Début de la campagne officielle", "Le deuxième lundi avant le premier tour.", "camp", ""),
             ("1er avril", "Inscription : dernier délai pour quelques cas", "18 ans, déménagement professionnel, départ à la retraite, nouvelle nationalité, droit de vote retrouvé…", "inscr", ""),
             (dshort(dshift(FIRST, -2)), "Dernier jour conseillé pour une procuration", 'Le vendredi avant chaque tour, à minuit. '
              '<a href="vote-procuration-2027.html">Voter par procuration</a>', "proc", "hl"),
             (f1s, "Premier tour", "Si un candidat obtient plus de 50 % des suffrages exprimés, il est élu ; sinon, les deux premiers s’affrontent au second tour.", "dates", "top"),
             (dshort(dshift(SECOND, -2)), "Dernier jour conseillé pour une procuration", "Pour le second tour.", "proc", ""),
             (f2s, "Second tour", "", "dates", "top"),
             ("13 mai", "Fin du mandat d’Emmanuel Macron, à minuit", "Commencé le 14 mai 2022 ; élu en 2017 et réélu en 2022, il ne peut pas se représenter "
              "(deux mandats consécutifs au plus, article 6 de la Constitution).", "pdr22", ""),
         ]),
         '<p class="gd-note">En Guadeloupe, Martinique, Guyane, à Saint-Pierre-et-Miquelon, Saint-Barthélemy, Saint-Martin et en Polynésie française, '
         'on vote la veille (samedis 10 avril et 24 avril) à cause du décalage horaire. Ces dates ont été annoncées le 23 décembre 2026 : le vote était d’abord prévu les 18 avril et 2 mai. Elles '
         'seront fixées officiellement par le décret de convocation des électeurs, pas encore publié.</p>',
         gsrc("dates"),
         faq,
         '<a class="btn big cta" href="candidats-presidentielle-2027.html">Voir la liste des candidats →</a>',
         fiche_links({"m1-06", "m3-01"}),
         src_list(["dates", "prochaines", "inscr", "parr", "camp", "proc", "pdr22", "const"])]
    emit(PRATIQUES[0][0], page(PRATIQUES[0][0], "Présidentielle 2027 : dates et calendrier",
                               f"Présidentielle 2027 : premier tour le {f1}, second tour le {f2}. Inscription sur les listes, parrainages, liste des candidats, procuration : toutes les dates.",
                               "".join(b), jsonld=art("Présidentielle 2027 : dates et calendrier") + [ld], crumbs=[], shell=SHELL_VOTER))

    # 2. Liste des candidats
    actives = active_candidates()
    def tile(c):
        img = f"img/candidates/{c['id']}.jpg"
        ini = "".join(w[0] for w in c["name"].split() if w[:1].isupper())[:2]
        ph = (f'<img src="{img}" alt="" loading="lazy" width="56" height="56">' if os.path.exists(P(img)) else f'<span class="gd-ini">{esc(ini)}</span>')
        return (f'<a class="gd-cand" href="candidats/{c["id"]}.html"><span class="gd-ph">{ph}</span><span class="gd-cand-t">'
                f'<strong>{esc(c["name"])}</strong><small>{esc(c.get("party"))}</small>{status_badge(c)}</span>'
                f'<span class="gd-cand-bio">{txt(c.get("bio"))}</span></a>')
    fams = []
    for c in CAND["candidates"]:  # ordre des données : familles de la gauche à la droite
        if not c.get("withdrawn") and c in actives and c.get("family") not in fams:
            fams.append(c.get("family"))
    b = ["<h1>Liste des candidats à la présidentielle 2027</h1>",
         f'<p class="lead">{len(actives)} candidats suivis en détail, {len(CAND.get("others", []))} autres candidats déclarés. Situation au {CAND_DATE}, '
         "mise à jour régulièrement.</p>",
         gd_kf([(str(len(actives)), "candidats suivis en détail"), (str(len(CAND.get("others", []))), "autres candidats déclarés"),
                ("500", "parrainages d’élus pour être sur le bulletin"), ("19 mars", "liste officielle, au plus tard")]),
         '<p class="gd-note">La liste officielle sera arrêtée par le Conseil constitutionnel et publiée au plus tard le 19 mars 2027, après le dépôt des 500 parrainages : '
         'beaucoup de candidats déclarés ne les obtiennent pas. <a href="parrainages-presidentielle-2027.html">Comment ça marche</a>.</p>',
         "<h2>Les candidats suivis par le site</h2>"]
    for f in fams:
        b.append(f'<h3 class="gd-fam">{esc(f or "Autres")}</h3><div class="gd-cands">'
                 + "".join(tile(c) for c in sorted((c for c in actives if c.get("family") == f), key=lambda c: c["name"].split()[-1])) + "</div>")
    if CAND.get("others"):
        b.append("<h2>Les autres candidats déclarés</h2>")
        if CAND.get("othersNote"):
            b.append(f'<p class="gd-note">{txt(CAND["othersNote"])}</p>')
        b.append('<ul class="gd-list">' + "".join(f'<li><strong>{esc(o["name"])}</strong> <span class="muted">({esc(o.get("party"))})</span> : {txt(o.get("note"))}'
                                  + (f' · <a href="{esc(o["url"])}" rel="noopener">source</a>' if o.get("url") else "") + "</li>"
                                  for o in sorted(CAND["others"], key=lambda o: o["name"].split()[-1])) + "</ul>")
    if CAND.get("withdrawn"):
        b.append('<h2>Ils ont renoncé</h2><ul class="gd-list">' + "".join(
            f'<li><strong>{esc(w["name"])}</strong> <span class="muted">({esc(w.get("party"))})</span> : {txt(w.get("note"))}'
            + (f' · <a href="{esc(w["url"])}" rel="noopener">source</a>' if w.get("url") else "") + "</li>"
            for w in sorted(CAND["withdrawn"], key=lambda w: w.get("date", ""), reverse=True)) + "</ul>")
    b.append('<a class="btn big cta" href="comparateur/">Comparer deux candidats face à face →</a>')
    b.append(fiche_links({"m10-01", "m10-02", "m1-06"}))
    ld = [{"@context": "https://schema.org", "@type": "ItemList", "name": "Candidats à la présidentielle 2027", "itemListOrder": "https://schema.org/ItemListOrderAscending",
           "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": c["name"], "url": f'{SITE}candidats/{c["id"]}.html'} for i, c in enumerate(actives)]}]
    emit(PRATIQUES[1][0], page(PRATIQUES[1][0], "Liste des candidats à la présidentielle 2027",
                               f"Qui sont les candidats à la présidentielle 2027 ? La liste complète, mise à jour le {CAND_DATE} : candidats déclarés, partis, positions, et ceux qui ont renoncé.",
                               "".join(b), jsonld=art("Liste des candidats à la présidentielle 2027") + ld, crumbs=[], shell=SHELL_VOTER))

    # 3. Inscription
    faq, ld = faq_block([
        ("Quelle est la date limite pour s'inscrire et voter à la présidentielle 2027 ?",
         "En règle générale, le vendredi 5 mars 2027, que l'inscription se fasse en ligne, en mairie ou par courrier."),
        ("Je vais avoir 18 ans juste avant l'élection, comment faire ?",
         "Si tu as 18 ans entre le 6 mars et le 10 avril 2027, tu peux t'inscrire jusqu'au 1er avril 2027 (sur place ou par courrier). "
         "Si tu as 18 ans entre le 11 avril et le 24 avril 2027, l'inscription jusqu'au 1er avril te permet de voter au second tour seulement. "
         "Si tu as fait ton recensement citoyen à 16 ans, tu es en principe inscrit d'office à 18 ans : vérifie-le quand même."),
        ("Comment savoir si je suis déjà inscrit ?", f'Le téléservice officiel « Vérifier votre inscription électorale et votre bureau de vote » '
         f'donne la réponse tout de suite : <a href="{GS["verif"][2]}" rel="noopener">service-public.gouv.fr</a>.'),
        ("J'ai déménagé, dois-je me réinscrire ?", "Oui, pour voter dans ta nouvelle commune il faut t'y inscrire au plus tard le 5 mars 2027. "
         "Si le déménagement a lieu après cette date, tu ne pourras en général pas voter dans ta nouvelle commune pour cette élection "
         "(sauf exceptions : départ à la retraite, mutation d'un agent public, fin de service militaire…)."),
    ])
    b = ["<h1>S'inscrire sur les listes électorales pour la présidentielle 2027</h1>",
         '<p class="lead">Pour voter en avril 2027, il faut être inscrit sur les listes électorales au plus tard le <strong>vendredi 5 mars 2027</strong>.</p>',
         gd_kf([("5 mars", "Date limite pour s’inscrire (cas général)"), ("3 façons", "En ligne, à la mairie ou par courrier"),
                ("1er avril", "Dernier délai pour quelques cas particuliers"), ("À 16 ans", "Recensement : inscription d’office à 18 ans, en principe")]),
         gd_action(GS["verif"][2], "Vérifier mon inscription et mon bureau de vote", "Service officiel, réponse immédiate"),
         "<h2>Les 3 façons de s'inscrire</h2>",
         gd_opts([("Le plus rapide", "En ligne", "Sur service-public.gouv.fr, si tu as déjà 18 ans, avec un justificatif d’identité et un justificatif "
                   "de domicile de moins de 3 mois, numérisés."),
                  ("Sur place", "À la mairie", "Avec les mêmes justificatifs."),
                  ("À distance", "Par courrier", "Envoyé à la mairie.")]),
         gsrc("inscr"),
         "<h2>Tu as 18 ans en 2027 ?</h2>",
         gd_band([("18 ans avant le 6 mars", "Inscription jusqu’au 5 mars", "ok"),
                  ("18 ans du 6 mars au 10 avril", "Inscription jusqu’au 1er avril", "mid"),
                  ("18 ans du 11 au 24 avril", "Second tour seulement", "low"),
                  ("18 ans à partir du 25 avril", "Pas de vote en 2027", "no")],
                 "Entre le 6 mars et le 24 avril, l’inscription se fait sur place ou par courrier."),
         gsrc("inscr"),
         "<h2>Les autres exceptions jusqu'au 1er avril 2027</h2>",
         gd_checks(["Tu déménages après le 5 mars pour un départ à la retraite, une mutation ou un déménagement professionnel d’agent public, "
                    "ou à la fin d’un service militaire.",
                    "Tu deviens français après le 5 mars 2027.",
                    "Tu retrouves ton droit de vote après le 5 mars 2027."]),
         gsrc("inscr"),
         "<h2>Déjà inscrit ?</h2><p>Si tu as fait ton recensement citoyen à 16 ans, tu es en principe inscrit d'office sur la liste électorale de ta commune à 18 ans. "
         "Dans tous les cas, vérifie ton inscription :</p>",
         gd_action(GS["verif"][2], "Vérifier mon inscription et mon bureau de vote", "Service officiel, réponse immédiate"),
         gsrc("office", "verif"),
         faq,
         '<a class="btn big cta" href="presidentielle-2027-date-calendrier.html">Voir tout le calendrier 2027 →</a>',
         fiche_links({"m1-06"}),
         src_list(["inscr", "office", "verif"])]
    emit(PRATIQUES[2][0], page(PRATIQUES[2][0], "S'inscrire sur les listes électorales pour la présidentielle 2027",
                               "Présidentielle 2027 : date limite d'inscription sur les listes électorales le 5 mars 2027. En ligne, en mairie ou par courrier, exceptions jusqu'au 1er avril, vérifier son inscription.",
                               "".join(b), jsonld=art("S'inscrire sur les listes électorales pour la présidentielle 2027") + [ld], crumbs=[], shell=SHELL_VOTER))

    # 4. Procuration
    faq, ld = faq_block([
        ("Faut-il un justificatif pour voter par procuration ?", "Non : il suffit d'être absent le jour du vote, aucun justificatif d'absence n'est demandé."),
        ("La personne qui vote pour moi doit-elle habiter dans ma commune ?", "Non. Elle peut être inscrite dans une autre commune, mais elle "
         "devra venir voter dans ton bureau de vote."),
        ("Combien de procurations une personne peut-elle avoir ?", "Une seule procuration faite en France (plus éventuellement une procuration faite à l'étranger)."),
        ("Jusqu'à quand faire sa procuration ?", "Le plus tôt possible. Service-public.gouv.fr indique de la faire au plus tard le vendredi précédant "
         "chaque tour, à minuit, pour qu'elle arrive à temps."),
    ])
    b = ["<h1>Voter par procuration à la présidentielle 2027</h1>",
         "<p class=\"lead\">Absent le jour du vote ? Tu peux choisir un électeur de confiance qui votera à ta place. Voici comment faire, simplement.</p>",
         gd_kf([(dshort(dshift(FIRST, -2)), "Dernier jour conseillé pour le premier tour (minuit)"), ("0", "justificatif d’absence demandé"),
                ("1 seule", "procuration faite en France par mandataire"), ("Partout", "Ton mandataire peut habiter une autre commune")]),
         "<h2>Comment ça marche</h2>",
         gd_path([("Toi", "Tu es absent le jour du vote", ""), ("Ton choix", "Un électeur de confiance", "Il peut être inscrit dans une autre commune"),
                  ("Le jour J", "Il vote à ta place", "Dans ton bureau de vote")], "Schéma : principe de la procuration"),
         "<h2>Les 3 étapes</h2>",
         gd_path([("En ligne", "Fais la demande", f'Sur <a href="{GS["maproc"][2]}" rel="noopener">Maprocuration</a> (FranceConnect) ou avec le formulaire papier'),
                  ("Qui vote ?", "Indique ton mandataire", "Son numéro d’électeur et sa date de naissance, ou son état civil et sa commune de vote"),
                  ("Validation", "Passe au commissariat ou à la gendarmerie", "Avec une pièce d’identité et la référence reçue par mail. "
                   "Avec France Identité, tout peut se faire en ligne")], "Les étapes d’une procuration"),
         gsrc("proc", "maproc"),
         "<h2>Combien de temps est-elle valable ?</h2>",
         gd_opts([("Le plus simple", "Pour une élection", "Les deux tours, ou un seul."),
                  ("En France", "Jusqu’à 1 an", "Si tu es inscrit sur une liste électorale en France."),
                  ("À l’étranger", "Jusqu’à 3 ans", "Si tu es inscrit sur une liste consulaire.")]),
         gsrc("proc"),
         faq,
         '<a class="btn big cta" href="presidentielle-2027-date-calendrier.html">Voir tout le calendrier 2027 →</a>',
         src_list(["proc", "maproc"])]
    emit(PRATIQUES[3][0], page(PRATIQUES[3][0], "Voter par procuration à la présidentielle 2027",
                               "Présidentielle 2027 : comment voter par procuration. Démarche en ligne sur Maprocuration, commissariat ou gendarmerie, mandataire d'une autre commune, date limite.",
                               "".join(b), jsonld=art("Voter par procuration à la présidentielle 2027") + [ld], crumbs=[], shell=SHELL_VOTER))

    # 5. Parrainages
    faq, ld = faq_block([
        ("Combien de parrainages faut-il pour être candidat ?", "500 parrainages d'élus, venant d'au moins 30 départements ou collectivités "
         "d'outre-mer, sans que plus d'un dixième (50) viennent d'un même département."),
        ("Qui peut parrainer un candidat ?", "Environ 42 000 élus : maires, parlementaires, conseillers départementaux et régionaux, "
         "conseillers de Paris, présidents d'intercommunalité, représentants français au Parlement européen… Chacun ne peut parrainer qu'un seul candidat, "
         "et ce choix est définitif."),
        ("Les noms des parrains sont-ils publics ?", "Oui. Le Conseil constitutionnel publie les noms des parrains au fur et à mesure "
         "(au moins deux fois par semaine), puis la liste complète au moins 8 jours avant le premier tour."),
        ("Qui valide la liste des candidats ?", "Le Conseil constitutionnel : il vérifie les parrainages et établit la liste officielle des candidats, "
         "publiée au Journal officiel au plus tard le vendredi 19 mars 2027."),
    ])
    b = ["<h1>Les 500 parrainages : comment un candidat se qualifie pour la présidentielle</h1>",
         "<p class=\"lead\">Se déclarer candidat ne suffit pas : pour figurer sur le bulletin de vote, il faut réunir 500 « présentations » "
         "(parrainages) d'élus. Beaucoup de candidats déclarés n'y arrivent pas.</p>",
         gd_kf([("500", "parrainages d’élus au minimum"), ("30", "départements différents au moins"),
                ("50 max", "venant d’un même département"), ("1 seul", "candidat par élu, choix définitif")]),
         "<h2>Le chemin d’un parrainage</h2>",
         gd_path([("Un élu", "Il choisit un seul candidat", "Parmi environ 42 000 élus : maires, parlementaires…"),
                  ("Jusqu’au 5 mars", "Il l’envoie lui-même", "Au Conseil constitutionnel, par courrier ou en ligne (nouveauté 2027)"),
                  ("Au fur et à mesure", "Son nom est publié", "Par le Conseil constitutionnel"),
                  ("19 mars au plus tard", "Liste officielle", "Les candidats qualifiés, au Journal officiel")], "Schéma : le chemin d’un parrainage"),
         "<h2>Les règles en détail</h2>",
         gd_checks(["<strong>500 parrainages</strong> d'élus au minimum.",
                    "Venant d'au moins <strong>30 départements</strong> ou collectivités d'outre-mer.",
                    "Pas plus d'<strong>un dixième</strong> (50) venant d'un même département.",
                    "Chaque élu ne peut parrainer <strong>qu'un seul</strong> candidat, et ce choix est définitif.",
                    "L'élu l'envoie lui-même au Conseil constitutionnel : par courrier, ou, <strong>nouveauté de 2027</strong>, en ligne "
                    "(téléservice du Conseil, connexion par FranceConnect+), prévu par un décret du 9 décembre 2026.",
                    "Les noms des parrains sont <strong>publiés</strong>, au fur et à mesure."]),
         gsrc("parr", "cond"),
         "<h2>Le calendrier</h2>",
         gd_tl([("Dès le décret", "Les parrainages peuvent être envoyés", "Dès la publication du décret de convocation des électeurs (au moins dix semaines avant le premier tour).", "parr", ""),
                ("5 mars", "Fin de l’envoi des parrainages", f"Le sixième vendredi avant le premier tour du {f1}.", "parr", "hl"),
                ("19 mars", "Liste officielle des candidats", "Publiée au Journal officiel au plus tard le quatrième vendredi avant le premier tour.", "parr", "top")]),
         faq,
         '<a class="btn big cta" href="candidats-presidentielle-2027.html">Voir les candidats déclarés →</a>',
         fiche_links({"m1-06", "m10-01"}),
         src_list(["parr", "cond"])]
    emit(PRATIQUES[4][0], page(PRATIQUES[4][0], "Les 500 parrainages : comment un candidat se qualifie pour la présidentielle 2027",
                               "Présidentielle 2027 : les règles des 500 parrainages d'élus (30 départements, 10 % maximum par département), qui peut parrainer, calendrier et publication.",
                               "".join(b), jsonld=art("Les 500 parrainages pour la présidentielle 2027") + [ld], crumbs=[], shell=SHELL_VOTER))

    # 6. Comment fonctionne l'élection (15/12/2026)
    path = PRATIQUES[5][0]
    faq, ld = faq_block([
        ("Comment est élu le président de la République ?", "Au suffrage universel direct, c'est-à-dire par tous les électeurs, au scrutin "
         "majoritaire à deux tours (article 7 de la Constitution). Pour être élu dès le premier tour, il faut la majorité absolue des suffrages "
         "exprimés : plus de la moitié des votes, sans compter les blancs et les nuls."),
        ("Qui va au second tour ?", "Si personne n'a la majorité absolue au premier tour, un second tour a lieu deux semaines plus tard. "
         "Seuls les deux candidats arrivés en tête peuvent s'y présenter (après le retrait éventuel de candidats mieux placés). Celui qui obtient "
         "le plus de voix est élu."),
        ("Combien de temps dure le mandat ?", "Cinq ans (le quinquennat, adopté par référendum en 2000). Depuis la révision de la Constitution de 2008, "
         "nul ne peut faire plus de deux mandats consécutifs (article 6) : Emmanuel Macron, élu en 2017 et réélu en 2022, ne peut donc pas se représenter en 2027."),
        ("Qui peut être candidat ?", "Une personne de nationalité française, âgée d'au moins 18 ans, électrice et qui n'est pas privée de son droit d'être élue. "
         "Elle doit réunir 500 parrainages d'élus et remettre au Conseil constitutionnel une déclaration de patrimoine et une déclaration d'intérêts et d'activités."),
        ("Que se passe-t-il si le président quitte ses fonctions avant la fin ?", "Le président du Sénat assure l'intérim, puis une nouvelle élection a lieu "
         "dans un délai de 20 à 35 jours (article 7 de la Constitution)."),
    ])
    b = ["<h1>Comment fonctionne l'élection présidentielle ?</h1>",
         '<p class="lead">Mode de scrutin, deux tours, parrainages, campagne, résultats : l\'élection présidentielle expliquée simplement, '
         "étape par étape, avec les textes officiels.</p>",
         gd_kf([("2 tours", f"Dimanches {f1s} et {f2s} 2027"), ("&gt;&nbsp;50&nbsp;%", "plus de la moitié des suffrages exprimés pour gagner"),
                ("500", "parrainages d’élus pour être candidat"), ("5 ans", "de mandat, 2 mandats de suite au plus")]),
         gd_path([("Jusqu’au 5 mars", "Devenir candidat", "500 parrainages"), ("19 mars", "Liste officielle", "Conseil constitutionnel"),
                  ("29 mars", "Campagne officielle", "Même temps de parole"), (f"{f1s} et {f2s}", "Le vote", "Deux tours"),
                  ("14 mai", "Le mandat commence", "Pour 5 ans")], "Schéma : les grandes étapes de l’élection présidentielle 2027"),
         "<h2>1. Un vote direct, à deux tours</h2>"
         "<p>Depuis 1962, le président de la République est élu directement par les électeurs (avant, il était élu par un collège d'élus). "
         "Le vote est <strong>majoritaire à deux tours</strong> :</p>",
         gd_flow_tours(f1s, f2s),
         gsrc("elu", "const"),
         "<h2>2. Avant le vote : devenir candidat</h2>"
         "<p>Se déclarer ne suffit pas. Pour être sur le bulletin, il faut :</p>",
         gd_checks(["Être <strong>français</strong>, avoir au moins <strong>18 ans</strong> et pouvoir être élu.",
                    'Réunir <strong>500 parrainages</strong> d\'élus venant d\'au moins 30 départements (<a href="parrainages-presidentielle-2027.html">les règles</a>).',
                    "Remettre au Conseil constitutionnel une <strong>déclaration de patrimoine</strong> et une déclaration d'intérêts et d'activités."]),
         "<p>Le <strong>Conseil constitutionnel</strong> vérifie tout et publie la <strong>liste officielle des candidats</strong> "
         f'au plus tard le vendredi 19 mars 2027. D\'ici là, on parle de candidats « déclarés ». <a href="candidats-presidentielle-2027.html">Voir les candidats déclarés</a>.</p>',
         gsrc("cond", "parr"),
         "<h2>3. La campagne</h2>"
         f"<p>La <strong>campagne officielle</strong> s'ouvre le deuxième lundi avant le premier tour : le <strong>lundi 29 mars 2027</strong> si le premier tour a bien lieu le {f1}.</p>",
         gd_checks(["Le <strong>même temps de parole</strong> à la radio et à la télévision pour chaque candidat.",
                    "Un <strong>affichage</strong> assuré, et l'envoi de leurs professions de foi aux électeurs pris en charge.",
                    "Des <strong>dépenses plafonnées</strong> ; l'État en rembourse une partie selon le score."]),
         gsrc("camp", "ess"),
         "<h2>4. Le jour du vote et les résultats</h2>",
         gd_opts([("Avant", "Être inscrit", '<a href="inscription-listes-electorales-2027.html">S’inscrire jusqu’au 5 mars 2027</a>.'),
                  ("Le dimanche", "Voter au bureau de vote", "Avec une pièce d’identité (obligatoire dans les communes de 1 000 habitants et plus). "
                   "La veille dans certains territoires d’outre-mer."),
                  ("Absent ?", "Par procuration", '<a href="vote-procuration-2027.html">Voter par procuration</a>.')]),
         "<p>C'est le <strong>Conseil constitutionnel</strong> qui proclame les résultats officiels.</p>",
         gsrc("ident", "ess"),
         "<h2>5. Après l'élection</h2>"
         "<p>Le nouveau président entre en fonctions à la fin du mandat de son prédécesseur : le mandat actuel a commencé le 14 mai 2022 à 0 heure "
         "et se termine donc le 13 mai 2027 à minuit. Il est élu pour <strong>cinq ans</strong> et ne peut faire que deux mandats de suite. "
         "Il nomme ensuite le Premier ministre (article 8 de la Constitution).</p>",
         gsrc("pdr22", "const", "elu"),
         '<p class="gd-note">Dates annoncées par la présidence de la République le 23 décembre 2026, fixées officiellement par le décret de convocation des électeurs. '
         '<a href="presidentielle-2027-date-calendrier.html">Tout le calendrier</a>.</p>',
         faq,
         '<a class="btn big cta" href="comparateur/">Comparer les programmes des candidats →</a>',
         fiche_links({"m1-06", "m3-01", "m10-01"}),
         src_list(["const", "elu", "cond", "parr", "camp", "ess", "ident", "pdr22", "dates", "inscr"])]
    emit(path, page(path, "Comment fonctionne l'élection présidentielle ? Le mode de scrutin expliqué simplement",
                    "Élection présidentielle : scrutin majoritaire à deux tours, majorité absolue, 500 parrainages, campagne officielle, résultats et mandat de 5 ans. "
                    "Expliqué simplement, avec les textes officiels.",
                    "".join(b), jsonld=art("Comment fonctionne l'élection présidentielle ?") + [ld], crumbs=[], shell=SHELL_VOTER))


# ---------------------------------------------------------------- plan du site et sitemap

# ---------------------------------------------------------------- glossaire, sondages, questionnaire (15/12/2026)

EXTRAS = [
    ("sondages-presidentielle-2027.html", "Sondages de la présidentielle 2027 : les derniers chiffres"),
    ("test-presidentielle-2027-quel-candidat.html", "Test : de quel candidat suis-je proche en 2027 ?"),
    ("glossaire/", "Glossaire de la politique française"),
]
GL_MOVE = {"tripartition": "Idées politiques", "ticket": "Idées politiques", "gauche réformiste": "Idées politiques", "horizons": "Idées politiques",
           "parrainage": "Institutions", "constituante": "Institutions", "investiture": "Institutions", "contrat de coalition": "Institutions",
           "profession de foi": "Institutions", "marge d'erreur": "Société"}
GL_CATS = [("Personnalités", "personnalites"), ("Histoire", "histoire"), ("Institutions", "institutions"), ("Idées politiques", "idees-politiques"),
           ("Économie", "economie"), ("Société", "societe"), ("Écologie", "ecologie"), ("International", "international")]
GL_LOCKED = {"Institutions", "Économie"}  # mêmes verrous que dans l'appli (app.js › GL_LOCKED)
POLL_OFFICIAL = "https://www.commission-des-sondages.fr/medias/fichiers/bytag/14/2027-Presidentielle"


def slugify(t):
    import unicodedata
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def load_gloss_js():
    """Lit glossary.js, glossary-more.js et personnalites.js (fichiers JavaScript) avec node, ou à défaut le JavaScript de macOS."""
    import shutil, subprocess
    files = ["glossary.js", "glossary-more.js", "personnalites.js"]
    node = shutil.which("node") or os.path.expanduser("~/.local/node/bin/node")
    try:
        if os.path.exists(node):
            code = ("global.window={};const p=require('path');for(const f of " + json.dumps(files) + ")require(p.join(process.argv[1],f));"
                    "process.stdout.write(JSON.stringify({x:window.GLOSS_EXTRA||{},more:window.GLOSS_MORE||{},pers:window.PERSONNES||[]}))")
            return json.loads(subprocess.run([node, "-e", code, P()], capture_output=True, text=True, check=True).stdout)
        if shutil.which("osascript"):
            code = ("ObjC.import('Foundation');this.window={};" + "".join(
                f"(0,eval)($.NSString.stringWithContentsOfFileEncodingError({json.dumps(P(f))},4,null).js);" for f in files)
                + "JSON.stringify({x:window.GLOSS_EXTRA||{},more:window.GLOSS_MORE||{},pers:window.PERSONNES||[]})")
            return json.loads(subprocess.run(["osascript", "-l", "JavaScript", "-e", code], capture_output=True, text=True, check=True).stdout)
    except Exception as e:
        print("Glossaire non lu :", e)
    return None


def gl_disc(k, d):
    return GL_MOVE.get(k) or ("Institutions" if d == "Droit" else "Idées politiques" if d in ("Candidats", "Méthode") else d)


def keep_existing(prefix):
    """Si le glossaire ne peut pas être lu, on garde les pages déjà fabriquées (et leur place dans le sitemap)."""
    d = P(prefix)
    if os.path.isdir(d):
        for f in sorted(os.listdir(d)):
            if f.endswith(".html"):
                emit(f"{prefix}/{f}", open(os.path.join(d, f), encoding="utf-8").read())


def build_glossaire():
    G = load_gloss_js()
    if not G:
        return keep_existing("glossaire")
    X, MORE = G["x"], G["more"]
    m = {}
    for l in LESSONS:
        for t in l.get("terms") or []:
            k = t["term"].strip().lower()
            if k not in m:
                m[k] = {"term": t["term"].strip(), "def": t["definition"], "disc": gl_disc(k, l["discipline"]), "lessons": []}
            if l not in m[k]["lessons"]:
                m[k]["lessons"].append(l)
    for t in X.get("terms") or []:
        k = t["term"].strip().lower()
        if k not in m:
            m[k] = {"term": t["term"].strip(), "def": t["definition"], "disc": gl_disc(k, t.get("discipline")),
                    "lessons": [l for l in LESSONS if l["id"] in (t.get("lessons") or [])]}
    for p in G["pers"]:
        k = p["name"].lower()
        if k not in m:
            m[k] = {"term": p["name"], "def": p["role"], "disc": "Personnalités", "person": p, "sort": p.get("sort"), "lessons": []}
    entries = sorted([dict(v, key=k, slug=slugify(v["term"])) for k, v in m.items()], key=lambda g: slugify(g.get("sort") or g["term"]))
    cats = [(d, s, [g for g in entries if g["disc"] == d]) for d, s in GL_CATS]
    cats = [c for c in cats if c[2]]
    intro_src = ("Définitions établies à partir de sources officielles et encyclopédiques : Dictionnaire et Encyclopédie Larousse, INSEE, "
                 "service-public.gouv.fr, vie-publique.fr, Conseil constitutionnel, Assemblée nationale, Sénat.")
    cat_nav = '<p class="small">' + " · ".join(f'<a href="{s}.html">{esc(d)}</a> ({len(gs)})' for d, s, gs in cats) + "</p>"
    for d, s, gs in cats:
        locked = d in GL_LOCKED
        b = [f"<h1>Glossaire : {esc(d.lower() if d != 'Personnalités' else 'les personnalités politiques')}</h1>"]
        if d == "Personnalités":
            b.append(f'<p class="lead">{len(gs)} personnalités qui ont marqué la vie politique française : présidents, chefs de gouvernement, '
                     "figures de partis et acteurs de l'histoire, avec leurs dates et les faits importants à retenir.</p>")
        else:
            b.append(f'<p class="lead">{len(gs)} mots de la catégorie « {esc(d)} », expliqués simplement. {intro_src}</p>')
        b.append('<p class="small"><a href="./">← Tout le glossaire</a></p>' + cat_nav)
        b.append('<p class="small">' + " · ".join(f'<a href="#{g["slug"]}">{esc(g["term"])}</a>' for g in gs) + "</p>")
        defined = []
        for g in gs:
            seen = ("<p class=\"small muted\">Vu dans : " + " · ".join(lesson_link(l) for l in g["lessons"]) + "</p>") if g["lessons"] else ""
            p = g.get("person")
            if p:
                fem = p.get("fem") or re.match(r"(Simone|Édith|Élisabeth|Marine)\b", p["name"])  # même règle que l'appli
                born = f"Né·e le {p['born']}" if p.get("born") else ""
                died = f" · mort·e le {p['died']}" if p.get("died") else ""
                dates = re.sub(r"le (\d{3,4})\b", r"en \1", born + died).replace("Né·e", "Née" if fem else "Né").replace("mort·e", "morte" if fem else "mort")
                b.append(f'<section class="pos" id="{g["slug"]}"><h2>{esc(p["name"])}</h2>'
                         + (f'<p class="muted small">{esc(dates)}</p>' if dates else "")
                         + f"<p><strong>{esc(p['role'])}</strong></p><p>{esc(p['bio'])}</p>"
                         + ("<ul>" + "".join(f"<li>{esc(f)}</li>" for f in p.get("faits") or []) + "</ul>")
                         + "</section>")
                continue
            if locked:
                b.append(f'<section class="pos" id="{g["slug"]}"><h2>{esc(g["term"])}</h2>'
                         + (seen or '<p class="small muted">Définition détaillée dans le glossaire du site (accès premium).</p>') + "</section>")
                continue
            q = (X.get("quotes") or {}).get(g["key"])
            more = MORE.get(g["key"]) or []
            b.append(f'<section class="pos" id="{g["slug"]}"><h2>{esc(g["term"])}</h2><p>{esc(g["def"])}</p>'
                     + "".join(f"<p>{esc(x)}</p>" for x in more)
                     + (f'<blockquote>« {esc(q["text"])} »<br><span class="small">{esc(q["author"])} · '
                        f'<a href="{esc(q["source"]["url"])}" rel="noopener">{esc(q["source"]["name"])}</a></span></blockquote>' if q else "")
                     + seen + "</section>")
            defined.append({"@type": "DefinedTerm", "name": g["term"], "description": g["def"], "url": f"{SITE}glossaire/{s}.html#{g['slug']}"})
        b.append('<a class="btn big cta" href="../index.html#/glossaire">Chercher un mot dans le glossaire du site →</a>')
        ld = [{"@context": "https://schema.org", "@type": "DefinedTermSet", "name": f"Glossaire de la politique française : {d}",
               "inLanguage": "fr", "hasDefinedTerm": defined}] if defined else []
        title = ("Personnalités politiques françaises : biographies et dates clés" if d == "Personnalités"
                 else f"{d} : le vocabulaire de la politique expliqué")
        desc = (f"{len(gs)} personnalités de la vie politique française en fiches courtes : rôle, dates, faits importants. Neutre et sourcé."
                if d == "Personnalités" else
                f"{len(gs)} mots de la catégorie {d.lower()} expliqués simplement" + (" : " + ", ".join(g["term"] for g in gs[:5]) + "…" if gs else "") + " Neutre et sourcé.")
        emit(f"glossaire/{s}.html", page(f"glossaire/{s}.html", title, desc, "".join(b), jsonld=ld,
                                         crumbs=[("Glossaire", SITE + "glossaire/")]))
    # Accueil du glossaire : tous les mots de A à Z.
    by_letter = {}
    for g in entries:
        by_letter.setdefault((slugify(g.get("sort") or g["term"])[:1] or "#").upper(), []).append(g)
    cat_of = {d: s for d, s, _ in cats}
    b = ["<h1>Glossaire de la politique française</h1>",
         f'<p class="lead">{sum(1 for g in entries if not g.get("person"))} mots et {sum(1 for g in entries if g.get("person"))} personnalités '
         f"pour comprendre la vie politique et la présidentielle 2027 : institutions, économie, idées politiques, histoire. {intro_src}</p>",
         '<h2>Par catégorie</h2><ul>' + "".join(f'<li><a href="{s}.html">{esc(d)}</a> ({len(gs)})</li>' for d, s, gs in cats) + "</ul>",
         '<h2>De A à Z</h2><p class="small">' + " · ".join(f'<a href="#l-{k.lower()}">{k}</a>' for k in sorted(by_letter)) + "</p>"]
    for k in sorted(by_letter):
        b.append(f'<h3 id="l-{k.lower()}">{k}</h3><p>' + " · ".join(
            f'<a href="{cat_of[g["disc"]]}.html#{g["slug"]}">{esc(g["term"])}</a>' for g in by_letter[k] if g["disc"] in cat_of) + "</p>")
    emit("glossaire/index.html", page("glossaire/index.html", "Glossaire de la politique française : définitions simples",
                                      f"Le vocabulaire de la politique française expliqué simplement : {len(entries)} mots et personnalités, "
                                      "du 49.3 à la laïcité, pour comprendre la présidentielle 2027. Neutre et sourcé.",
                                      "".join(b), og_type="website", crumbs=[]))


def latest_poll():
    cands = []
    if UPD.get("poll"):
        cands.append(UPD["poll"])
    try:
        cands.append(json.load(open(P("poll.json"), encoding="utf-8")))
    except Exception:
        pass
    cands = [c for c in cands if c and c.get("top")]
    return max(cands, key=lambda c: c.get("checkedAt", "")) if cands else None


def build_sondages():
    p = latest_poll()
    path = EXTRAS[0][0]
    faq, ld = faq_block([
        ("Qui contrôle les sondages électoraux en France ?", "La Commission des sondages, une autorité administrative indépendante. Pour chaque sondage "
         "électoral publié, l'institut doit lui déposer une notice qui précise la méthode, l'échantillon et la marge d'erreur ; ces notices sont publiques."),
        ("Un sondage permet-il de prévoir le résultat ?", "Non. Un sondage mesure des intentions de vote à un moment donné, avec une marge d'erreur. "
         "Les intentions évoluent pendant la campagne, surtout tant que la liste des candidats n'est pas connue."),
        ("Qu'est-ce que la marge d'erreur ?", "C'est l'écart possible entre le chiffre du sondage et la réalité, dû au fait qu'on interroge seulement "
         "un échantillon. Avec environ 1 000 personnes, elle est de l'ordre de 2 à 3 points pour un score proche de 20 à 50 %."),
        ("Les sondages sont-ils interdits avant le vote ?", "Oui : la veille et le jour du scrutin, la publication de sondages électoraux est interdite "
         "(loi du 19 juillet 1977 relative aux sondages d'opinion)."),
    ])
    b = ["<h1>Sondages de la présidentielle 2027 : les derniers chiffres</h1>",
         '<p class="lead">Les intentions de vote pour l\'élection présidentielle de 2027 selon le dernier sondage publié, '
         "avec sa méthode et la source officielle. Un sondage n'est pas une prédiction : c'est une photographie à un moment donné.</p>",
         gd_kf([("Une photo", "pas une prédiction : les intentions bougent pendant la campagne"), ("± 2 à 3 pts", "de marge d’erreur avec environ 1 000 personnes"),
                ("Contrôlés", "par la Commission des sondages, notices publiques"), ("Interdits", "la veille et le jour du vote")])]
    if p:
        num = lambda v: float((re.search(r"\d+(?:[.,]\d+)?", str(v)) or re.search("0", "0")).group(0).replace(",", "."))
        mx = max([num(v) for _n, v in p["top"]] + [1])
        b.append("<h2>Dernier sondage : premier tour</h2>"
                 '<figure class="gd-bars" aria-label="Intentions de vote au premier tour, dernier sondage">' + "".join(
                     f'<div class="gd-bar"><span class="gd-bar-n">{esc(n)}</span><span class="gd-bar-t"><span class="gd-bar-f gd-w{round(num(v) / mx * 20) * 5}"></span></span>'
                     f'<b>{esc(v)}</b></div>' for n, v in p["top"]) + "</figure>")
        if p.get("second"):
            b.append(f"<p>{esc(re.sub(r'^2nd tour', 'Second tour', p['second']))}</p>")
        b.append(f'<p class="small muted">{esc(p.get("label", ""))}. Vérifié le {esc(date_fr(p["checkedAt"]) if p.get("checkedAt") else "")}.</p>')
    b.append(f'<p>Toutes les notices des sondages sur la présidentielle 2027 sont publiées par la '
             f'<a href="{POLL_OFFICIAL}" rel="noopener">Commission des sondages</a> (autorité indépendante).</p>')
    b.append("<h2>Comment lire un sondage</h2>" + gd_opts([
        ("1", "La marge d’erreur", "Deux candidats séparés de 2 points peuvent être à égalité."),
        ("2", "L’hypothèse testée", "Les instituts testent plusieurs listes de candidats : les scores changent selon la liste."),
        ("3", "La date et l’échantillon", "Un sondage est une photographie à un moment donné, sur un nombre limité de personnes."),
        ("4", "La tendance", "Comparez plusieurs sondages dans le temps plutôt qu’un seul chiffre.")]))
    b.append(faq)
    b.append('<p><a href="candidats-presidentielle-2027.html">Voir la liste des candidats</a> · <a href="programmes/">Comparer leurs programmes</a></p>')
    b.append('<a class="btn big cta" href="index.html#/today">Comprendre la présidentielle avec une fiche par jour →</a>')
    emit(path, page(path, "Sondages présidentielle 2027 : dernières intentions de vote",
                    "Dernier sondage sur la présidentielle 2027 : intentions de vote au premier et au second tour, méthode, marge d'erreur et "
                    "source officielle (Commission des sondages). Comment bien lire un sondage.",
                    "".join(b), jsonld=art("Sondages présidentielle 2027 : dernières intentions de vote") + [ld], crumbs=[], shell=SHELL_VOTER))


def build_questionnaire():
    path = EXTRAS[1][0]
    st = CAND.get("statements") or []
    themes = [t for t in CAND["themes"] if any(s["theme"] == t["id"] for s in st)]
    faq, ld = faq_block([
        ("Comment fonctionne le test ?", f"Vous réagissez à {len(st)} affirmations sur {len(themes)} thèmes, de « tout à fait d'accord » à "
         "« pas du tout d'accord », sans voir aucun nom ni parti. Chaque réponse est comparée à la position connue de chaque candidat."),
        ("Le résultat dit-il pour qui voter ?", "Non. Il indique un pourcentage d'accord avec chaque candidat sur les sujets abordés. "
         "C'est un point de départ pour lire les programmes, pas une consigne de vote."),
        ("D'où viennent les positions des candidats ?", esc(CAND.get("statementsNote") or "Des déclarations publiques et des programmes connus.")),
        ("Le test est-il gratuit ?", f"Oui pour le test express : {len(themes)} questions, une par thème, choisie parmi celles qui séparent le plus "
         f"les candidats. Le questionnaire complet ({len(st)} questions) fait partie de l'accès premium."),
        ("Peut-on donner plus d'importance à un thème ?", "Oui, dans le questionnaire complet : à la fin, chaque thème peut compter plus ou moins dans le résultat global."),
    ])
    b = ["<h1>Test présidentielle 2027 : de quel candidat suis-je proche ?</h1>",
         f'<p class="lead">Et si votre candidat n\'était pas celui que vous croyez ? Répondez à {len(st)} affirmations, thème par thème, '
         "sans voir aucun nom ni parti. À la fin, vous découvrez votre pourcentage d'accord avec chaque candidat à la présidentielle 2027.</p>",
         "<h2>Les thèmes du questionnaire</h2><ul>"]
    for t in themes:
        ex = next(s for s in st if s["theme"] == t["id"])
        n = sum(1 for s in st if s["theme"] == t["id"])
        b.append(f"<li><strong>{esc(t['title'])}</strong> ({n} questions), par exemple : « {esc(ex['text'])} »</li>")
    b.append("</ul>")
    b.append(f'<p><strong>Le test express est gratuit</strong> : {len(themes)} questions, une par thème. Le questionnaire complet '
             f'({len(st)} questions, résultat thème par thème) fait partie de l\'<a href="soutenir.html">accès premium</a> du site. '
             'Les programmes des candidats restent consultables thème par thème.</p>')
    b.append(f'<a class="btn big cta" href="index.html#/match/express">Faire le test express gratuit ({len(themes)} questions) →</a>')
    b.append(faq)
    b.append('<p><a href="programmes/">Comparer les programmes</a> · <a href="candidats-presidentielle-2027.html">Tous les candidats</a></p>')
    emit(path, page(path, "Test présidentielle 2027 : de quel candidat suis-je proche ?",
                    f"Test politique 2027 : {len(st)} affirmations sur {len(themes)} thèmes, sans nom ni parti, pour découvrir de quel candidat "
                    "à la présidentielle vous êtes le plus proche. Neutre et sourcé.",
                    "".join(b), jsonld=[ld], crumbs=[]))



def build_methodo():
    """Page « Méthodologie » : règles éditoriales réellement appliquées par le site (15/12/2026)."""
    path = "methodologie.html"
    st = CAND.get("statements") or []
    b = ["<h1>Méthodologie : comment le site est fait</h1>",
         '<p class="lead">Choisir 1 candidat explique la politique française et compare les propositions des candidats à la présidentielle 2027, '
         "sans recommander de vote. Voici les règles que nous appliquons, pour que chacun puisse les vérifier.</p>",
         '<h2 id="principes">Nos principes</h2><ul>'
         "<li><strong>Aucune consigne de vote</strong> : le site présente, compare et explique ; il ne classe pas les candidats et ne dit pas pour qui voter.</li>"
         "<li><strong>Même traitement pour tous</strong> : les candidats sont présentés par ordre alphabétique, avec les mêmes rubriques.</li>"
         "<li><strong>Des sources vérifiables</strong> : les faits, chiffres et définitions viennent de sources officielles ou de référence, citées sur chaque page.</li>"
         "<li><strong>Des dates réelles</strong> : chaque « situation au » ou « vérifié le » correspond à une vérification réellement faite ce jour-là.</li></ul>",
         '<h2 id="sources">Les sources que nous utilisons</h2>'
         "<p>Textes officiels et institutions : Légifrance, Conseil constitutionnel, Assemblée nationale, Sénat, vie-publique.fr, service-public.gouv.fr, "
         "info.gouv.fr, ministère de l'Intérieur. Chiffres : INSEE, Cour des comptes, Banque de France. Définitions : Dictionnaire et Encyclopédie Larousse. "
         "Sondages : uniquement les notices déposées auprès de la Commission des sondages. Candidatures et retraits : annonces publiques des intéressés, "
         "rapportées par la presse nationale, avec le lien vers l'article.</p>",
         '<h2 id="guides">Les guides pratiques (rubrique « Voter en 2027 »)</h2>'
         "<p>Dates, inscription, procuration, parrainages et fonctionnement de l'élection : chaque information renvoie, juste en dessous, à sa source officielle "
         "(service-public.gouv.fr, vie-publique.fr, Conseil constitutionnel), avec la date affichée par cette page (vérification, mise à jour ou dernière modification). "
         "Dans les calendriers, chaque date a sa propre source. Toutes ces sources ont été relues le " + date_fr(GUIDE_CHECKED) + " (celles sur les dates et les inscriptions, le 30 décembre 2026) ; une information qu'elles "
         "ne confirment pas n'est pas écrite. Les dates de 2027 restent celles annoncées par le Gouvernement tant que le décret de convocation des électeurs "
         "n'est pas publié.</p>"
         '<h2 id="statuts">Comment nous classons les candidats</h2>'
         "<p>Chaque candidat a une étiquette de statut, attribuée avec les mêmes règles pour tous et datée sur sa page :</p><ul>"
         "<li><strong>Candidature envisagée</strong> : la personne a dit réfléchir à une candidature, sans l'annoncer.</li>"
         "<li><strong>Candidature déclarée</strong> : la personne a annoncé publiquement sa candidature ; nous indiquons la date et la source de l'annonce.</li>"
         "<li><strong>Investi(e) ou désigné(e)</strong> : un parti ou une primaire l'a désigné(e) comme candidat(e).</li>"
         "<li><strong>Candidature validée</strong> : la personne figure sur la liste officielle publiée par le Conseil constitutionnel après le dépôt "
         "des 500 parrainages (au plus tard le 19 mars 2027). Avant cette date, aucune candidature n'est validée.</li>"
         "<li><strong>A renoncé</strong> : la personne a annoncé publiquement qu'elle ne serait pas candidate ; elle reste visible dans la rubrique "
         "« Ils ont renoncé », avec la date et la source.</li></ul>"
         '<p>Certains candidats ont une fiche détaillée avec leurs positions ; les autres candidats déclarés sont listés avec la source de leur annonce. '
         'Voir la <a href="candidats-presidentielle-2027.html">liste des candidats</a>.</p>',
         '<h2 id="positions">Comment nous résumons les positions</h2>'
         "<p>Les positions résument les déclarations publiques et les programmes connus de chaque candidat, en attendant les programmes officiels de 2027. "
         "Elles ne sont pas validées par les candidats. Quand une position n'est pas connue avec assez de certitude, la case reste vide plutôt que d'être devinée. "
         "Chaque position renvoie à sa source : programme officiel, site de campagne, discours ou article de presse nationale "
         "(Public Sénat, LCP, franceinfo…), avec la date de publication, ou la date de consultation quand la page n'est pas datée. "
         "Quand une position reprend un programme d'une élection précédente, la source le précise (par exemple « programme 2022 »). "
         "Une proposition qu'aucune source fiable ne confirme n'est pas affichée : la case indique alors « position non documentée ». "
         "Nous ne déduisons jamais la position d'un candidat de celle de son parti. Chaque source précise son type (programme du candidat, "
         "document du candidat ou de son parti, déclaration rapportée par la presse) et sa date ; une source de plus d'un an ou d'une campagne précédente "
         "est signalée comme ancienne. "
         "Un lien vers le site officiel de chaque candidat permet aussi de lire ses propres textes.</p>"
         f"<p>Les candidatures, retraits et positions sont revus chaque jour à partir de l'actualité ; la date de la dernière mise à jour est indiquée "
         f"sur chaque page (actuellement : {CAND_DATE}).</p>",
         '<h2 id="questionnaire">Le questionnaire « De quel candidat suis-je proche ? »</h2>'
         f"<p>Il compte {len(st)} affirmations. Pour chacune, la position de chaque candidat est estimée sur une échelle de « pas du tout d'accord » (−2) "
         "à « tout à fait d'accord » (+2). Votre réponse est comparée à la sienne : 100 % quand elles sont identiques, 0 % quand elles sont opposées, "
         "puis on fait la moyenne. Les questions sans réponse ou sans position connue sont ignorées, et vous pouvez donner plus ou moins de poids à chaque thème. "
         "Aucun nom ni parti n'est affiché pendant les questions. Le résultat est un pourcentage d'accord, pas une consigne de vote. "
         '<a href="test-presidentielle-2027-quel-candidat.html">En savoir plus</a>.</p>',
         '<h2 id="sondages">Les sondages</h2>'
         "<p>Nous affichons uniquement le dernier sondage dont la notice officielle est publiée par la Commission des sondages, avec l'institut, les dates, "
         "l'échantillon, l'hypothèse testée et la marge d'erreur. Les sondages ne figurent jamais dans les actualités. "
         '<a href="sondages-presidentielle-2027.html">Voir le dernier sondage</a>.</p>',
         '<h2 id="fiches">Les fiches et le glossaire</h2>'
         "<p>Chaque fiche cite ses sources en bas de page. Les citations de textes officiels (Constitution, Déclaration des droits de l'homme…) sont "
         'reprises mot pour mot depuis leur source officielle, indiquée sous la citation. Voir <a href="plan-du-site.html">toutes les fiches</a> et '
         '<a href="glossaire/">le glossaire</a>.</p>',
         '<h2 id="corrections">Signaler une erreur</h2>'
         '<p>Une erreur, une position mal résumée, une source manquante ? Écrivez-nous à <a href="mailto:contact@choisir1candidat.fr">contact@choisir1candidat.fr</a> '
         'ou par le <a href="index.html#/contact">formulaire de contact</a>. Les corrections sont faites après vérification auprès d\'une source fiable.</p>',
         '<h2 id="historique">Historique des changements</h2>'
         '<p>Chaque ajout, modification ou retrait de position, chaque nouvelle candidature et chaque renoncement est daté dans le '
         '<a href="historique.html">journal des mises à jour</a>.</p>'
         '<h2 id="financement">Financement</h2>'
         '<p>Le site est financé par ses lecteurs : accès premium et livre. <a href="soutenir.html">Soutenir le site</a>.</p>']
    ld = [{"@context": "https://schema.org", "@type": "AboutPage", "name": "Méthodologie de Choisir 1 candidat", "url": SITE + path,
           "inLanguage": "fr", "publisher": PUBLISHER}]
    emit(path, page(path, "Méthodologie et sources",
                    "Comment Choisir 1 candidat est fait : sources utilisées, classement des candidats, résumé des positions, calcul du questionnaire, "
                    "sondages et corrections. Aucune consigne de vote.", "".join(b), og_type="website", jsonld=ld, crumbs=[]))


def build_plan():
    b = ["<h1>Toutes les fiches et les candidats</h1>",
         "<h2>Guides pratiques</h2><ul>" + "".join(f'<li><a href="{h}">{esc(t)}</a></li>' for h, t in PRATIQUES + EXTRAS) + "</ul>",
         '<h2>Comparer les programmes</h2><ul><li><a href="comparateur/">Comparateur : deux candidats côte à côte</a></li><li><a href="programmes/">Tous les thèmes</a></li>' + "".join(
             f'<li><a href="programmes/{s}.html">{esc(n)}</a></li>' for s, n, *_r in THEME_PAGES.values()) + "</ul>",
         "<h2>Les candidats</h2><ul>" + "".join(
             f'<li><a href="candidats/{c["id"]}.html">{esc(c["name"])}</a> ({esc(c.get("party"))})</li>' for c in active_candidates()) + "</ul>",
         '<h2>Toutes les fiches</h2><p><a href="comprendre/">Comprendre la politique : les fiches par thème, avec leur résumé</a></p>']
    for m in CUR["modules"]:
        ls = [l for l in LESSONS if l["module"] == m["id"]]
        if ls:
            b.append(f'<h3>{esc(m["title"])}</h3><ul>' + "".join(f"<li>{lesson_link(l, '')}</li>" for l in ls) + "</ul>")
    b.append('<h2>Le site</h2><ul><li><a href="methodologie.html">Méthodologie et sources</a></li><li><a href="historique.html">Journal des mises à jour</a></li><li><a href="soutenir.html">Soutenir le site</a></li><li><a href="mentions-legales.html">Mentions légales</a></li>'
             '<li><a href="confidentialite.html">Confidentialité</a></li></ul>')
    emit("plan-du-site.html", page("plan-du-site.html", "Toutes les fiches et les candidats",
                                   "Plan du site Choisir 1 candidat : toutes les fiches pour comprendre la politique, les candidats à la présidentielle 2027, les programmes comparés et les guides pratiques.",
                                   "".join(b), og_type="website", crumbs=[]))


def build_home():
    """Bloc de liens lisible par Google sous l'écran d'accueil (index.html, entre les marques <!-- home-seo -->).
    app.js (viewHome) le replace sous le tampon ; ailleurs il est retiré de la page."""
    col = lambda t, items: f'<div class="hs-col"><h3>{esc(t)}</h3><ul>' + "".join(f'<li><a href="{h}">{esc(n)}</a></li>' for h, n in items) + "</ul></div>"
    html = ('<section class="home-seo" id="home-seo" aria-labelledby="hs-t"><div class="hs-in">'
            '<h2 id="hs-t">Présidentielle 2027 : comprendre et comparer les propositions, avec une source pour chaque position</h2>'
            '<p class="hs-lead">Choisir 1 candidat (choisir1candidat.fr) aide à comprendre la politique française avant l\'élection présidentielle de 2027 : '
            'un comparateur des programmes où chaque position a sa source datée, une fiche claire chaque jour, des quizz et des guides pratiques '
            'pour aller voter. Neutre, sans consigne de vote.</p><div class="hs-cols">'
            + col("Guides pratiques", PRATIQUES + EXTRAS)
            + col("Comparer les programmes", [("comparateur/", "Comparateur : deux candidats côte à côte"), ("programmes/", "Tous les thèmes")] + [(f"programmes/{s}.html", n) for s, n, *_r in THEME_PAGES.values()])
            + col("Les candidats", [(f'candidats/{c["id"]}.html', c["name"]) for c in active_candidates()])
            + '</div><p class="hs-all"><a href="comprendre/">Toutes les fiches pour comprendre la politique →</a></p></div></section>')
    f = P("index.html")
    src = open(f, encoding="utf-8").read()
    new = re.sub(r"<!-- home-seo -->.*?<!-- home-seo -->", lambda m: "<!-- home-seo -->" + html + "<!-- home-seo -->", src, flags=re.S)
    if new != src:
        open(f, "w", encoding="utf-8").write(new)
        print("index.html : liens de l'accueil mis à jour.")


# ---------------------------------------------------------------- comparateur, comprendre, historique (nouvel audit, 15/12/2026)

def build_comparateur():
    """Comparateur face à face : deux candidats, un thème ou tous, avec la source datée de chaque position.
    Données brutes intégrées à la page (JSON) ; ../duel.js (module commun avec l'appli) dessine le comparateur. Lien partageable ?a=&b=&t=."""
    actives = active_candidates()
    icons = {"economie": "💶", "travail": "💼", "immigration": "🛂", "securite": "🛡️", "services": "🏥", "ecologie": "🌱",
             "europe": "🇪🇺", "international": "🌍", "institutions": "🏛️"}  # mêmes icônes que l'appli (app.js › THEME_ICON)
    data = {"themes": [{"id": t["id"], "title": t["title"], "slug": THEME_PAGES.get(t["id"], ("",))[0]} for t in CAND["themes"]],
            "cands": [{k: c.get(k) for k in ("id", "name", "party", "family", "programUrl", "positions", "positionSources")}
                      for c in CAND["candidates"] if not c.get("withdrawn")],  # ordre des données : familles de la gauche à la droite
            "updated": CAND_DATE, "icons": icons}
    b = ['<header class="dl-page-head">'
         "<h1>Deux candidats, face à face</h1>"
         '<p class="lead">Choisis deux candidats : leurs propositions s\'affichent côte à côte, thème par thème, chacune avec sa source et sa date. '
         "Sans score et sans consigne de vote.</p></header>",
         '<div id="cmp-out"><noscript><p>Le comparateur a besoin de JavaScript. Sans lui, les comparaisons complètes sont dans les '
         '<a href="../programmes/">pages par thème</a>.</p></noscript></div>',
         '<h2>Comment lire la comparaison</h2><ul>'
         "<li>Les positions résument des programmes et des déclarations publiques ; elles ne sont pas validées par les candidats.</li>"
         "<li>Chaque position indique le type de sa source : programme du candidat, document du candidat ou de son parti, ou déclaration rapportée par la presse.</li>"
         "<li>Une source ancienne (campagne précédente ou plus d'un an) est signalée : la position a pu évoluer.</li>"
         "<li>« Position non documentée » : aucune source fiable trouvée ; nous ne devinons jamais une position à partir du parti.</li></ul>"
         '<p>Une erreur ? <a href="mailto:contact@choisir1candidat.fr?subject=Erreur%20dans%20le%20comparateur">Signale-la</a> : '
         'elle sera corrigée après vérification et notée dans le <a href="../historique.html">journal des mises à jour</a>. '
         '<a href="../methodologie.html#positions">Notre méthode</a>.</p>',
         "<h2>Comparer tous les candidats sur un thème</h2><ul>" + "".join(
             f'<li><a href="../programmes/{s2}.html">{esc(n2)}</a></li>' for s2, n2, *_r in THEME_PAGES.values()) + "</ul>",
         "<h2>Les fiches des candidats</h2><ul>" + "".join(
             f'<li><a href="../candidats/{c["id"]}.html">{esc(c["name"])}</a> ({esc(c.get("party"))})</li>' for c in actives) + "</ul>",
         '<script type="application/json" id="cmp-data">' + json.dumps(data, ensure_ascii=False).replace("</", "<\\/") + "</script>",
         f'<script src="../img/credits.js?v=1" defer></script><script src="../duel.js?v={CSS_V}" defer></script><script src="comparateur.js?v={CSS_V}" defer></script>']
    title = "Comparateur des programmes présidentielle 2027 : deux candidats face à face"
    desc = ("Compare les programmes de deux candidats à la présidentielle 2027, thème par thème : impôts, retraites, immigration, "
            "sécurité, écologie, Europe… Chaque position avec sa source datée. Sans score, sans consigne de vote.")
    ld = [{"@context": "https://schema.org", "@type": "WebApplication", "name": "Comparateur des programmes 2027", "url": SITE + "comparateur/",
           "applicationCategory": "EducationalApplication", "operatingSystem": "Tous", "inLanguage": "fr", "publisher": PUBLISHER}]
    emit("comparateur/index.html", page("comparateur/index.html", title, desc, "".join(b), og_type="website", jsonld=ld, crumbs=[], shell=SHELL_CMP))


def build_comprendre():
    """« Comprendre la politique » : toutes les fiches par grand thème, avec leur résumé (porte d'entrée de vulgarisation)."""
    b = ["<h1>Comprendre la politique française, simplement</h1>",
         f'<p class="lead">{len(LESSONS)} fiches courtes et sourcées pour comprendre les institutions, l\'histoire, les idées, l\'économie et les grands débats, '
         "avant de choisir en 2027. Chaque fiche se lit en 5 à 10 minutes.</p>",
         '<p>Pour commencer : <a href="../comment-fonctionne-election-presidentielle.html">comment fonctionne l\'élection présidentielle</a>, '
         '<a href="../glossaire/">le glossaire</a> et <a href="../fiches/' + LESSONS[0]["id"] + '.html">la première fiche, en accès libre</a>.</p>',
         '<nav class="small" aria-label="Thèmes">' + " · ".join(f'<a href="#{m["id"]}">{esc(m["title"])}</a>' for m in CUR["modules"]) + "</nav>"]
    for m in CUR["modules"]:
        ls = [l for l in LESSONS if l["module"] == m["id"]]
        if not ls:
            continue
        b.append(f'<h2 id="{m["id"]}">{esc(m["title"])}</h2><p class="muted">{txt(m.get("subtitle"))}</p><ul>'
                 + "".join(f'<li>{lesson_link(l)}<br><span class="small muted">{txt(l.get("teaser"))}</span></li>' for l in ls) + "</ul>")
    b.append('<a class="btn big cta" href="../index.html#/today">Suivre le parcours guidé (5 minutes par jour) →</a>')
    title = "Comprendre la politique française : fiches simples et sourcées"
    desc = (f"{len(LESSONS)} fiches pour comprendre la politique française : institutions de la Ve République, histoire, partis, économie, "
            "écologie, Europe, démocratie. Simple, neutre et sourcé, avant la présidentielle 2027.")
    ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": title, "url": SITE + "comprendre/", "inLanguage": "fr", "publisher": PUBLISHER}]
    emit("comprendre/index.html", page("comprendre/index.html", title, desc, "".join(b), og_type="website", jsonld=ld, crumbs=[]))


HISTO = P("outils", "positions_historique.json")


def build_historique():
    """Journal public des changements : positions ajoutées, modifiées ou retirées (comparaison avec l'instantané précédent),
    candidatures et renoncements. Instantané et journal gardés dans outils/positions_historique.json (journal commencé le 15/12/2026)."""
    try:
        h = json.load(open(HISTO, encoding="utf-8"))
    except Exception:
        h = {"since": TODAY, "snapshot": None, "log": []}
    themes = {t["id"]: t["title"] for t in CAND["themes"]}
    snap = {c["id"]: {"name": c["name"], "pos": c.get("positions", {}), "withdrawn": bool(c.get("withdrawn"))} for c in CAND["candidates"]}
    old = h.get("snapshot")
    if old is not None:
        new_ev = []
        for cid, c in snap.items():
            o = old.get(cid)
            if o is None:
                new_ev.append(f"Nouveau candidat suivi : {c['name']}.")
                continue
            if c["withdrawn"] and not o.get("withdrawn"):
                new_ev.append(f"{c['name']} a renoncé à sa candidature.")
            for tid, title in themes.items():
                a, b2 = (o["pos"] or {}).get(tid), (c["pos"] or {}).get(tid)
                if a == b2:
                    continue
                verb = "ajoutée" if not a else ("retirée (plus de source fiable)" if not b2 else "modifiée")
                new_ev.append(f"{c['name']} · {title} : position {verb}." + (f" Avant : « {plain(a)} »" if a and b2 else ""))
        for cid, o in old.items():
            if cid not in snap:
                new_ev.append(f"{o['name']} n'est plus suivi en détail.")
        if new_ev:
            h["log"].insert(0, {"date": TODAY, "events": new_ev})
    h["snapshot"] = snap
    json.dump(h, open(HISTO, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    b = ["<h1>Journal des mises à jour</h1>",
         '<p class="lead">Ce qui change sur le site, daté : positions des candidats ajoutées, corrigées ou retirées, nouvelles candidatures et renoncements. '
         "Rien n'est modifié en silence.</p>"]
    if h["log"]:
        for e in h["log"][:200]:
            b.append(f'<h2>{date_fr(e["date"])}</h2><ul>' + "".join(f"<li>{esc(x)}</li>" for x in e["events"]) + "</ul>")
    else:
        b.append(f'<p>Journal des positions commencé le {date_fr(h["since"])} : les changements apparaîtront ici à chaque mise à jour.</p>')
    wd = sorted([(w.get("date", ""), f'{w["name"]} ({w.get("party")}) : {plain(w.get("note"))}') for w in CAND.get("withdrawn", [])]
                + [(c.get("withdrawnDate", ""), f'{c["name"]} : {plain(c["withdrawn"])}') for c in CAND["candidates"] if c.get("withdrawn")], reverse=True)
    if wd:
        b.append("<h2>Renoncements</h2><ul>" + "".join(f"<li>{date_fr(d) + ' · ' if len(d) == 10 else ''}{esc(t)}</li>" for d, t in wd) + "</ul>")
    b.append('<p>Une erreur ? <a href="mailto:contact@choisir1candidat.fr">contact@choisir1candidat.fr</a>. <a href="methodologie.html">Notre méthode</a>.</p>')
    emit("historique.html", page("historique.html", "Journal des mises à jour : positions et candidatures",
                                 "Journal public de Choisir 1 candidat : positions des candidats à la présidentielle 2027 ajoutées, corrigées ou retirées, candidatures et renoncements, datés.",
                                 "".join(b), og_type="website", crumbs=[], shell=SHELL_VOTER))


DATE_RX = r'"dateModified": "\d{4}-\d{2}-\d{2}(T[0-9:+-]+)?"'


# ---------------------------------------------------------------- page des vidéos (lien de la bio TikTok / Instagram, 19/12/2026)
# Une ligne par vidéo publiée : (n° ou « ★ » pour une vidéo d’actualité, date de publication AAAA-MM-JJ, accroche de la vidéo, fiche « mX-YY » ou page guide « ….html »).
# Ajouter chaque nouvelle vidéo ici puis relancer le programme. videos/videos.js (écrit à la main) cache les vidéos pas encore publiées (date future)
# et met la plus récente en haut.
VIDEOS = [
    (1, "2026-12-15", "Tu as déménagé ? Ton inscription, elle, n’a pas bougé", "inscription-listes-electorales-2027.html"),
    (2, "2026-12-16", "Ton vote compte comment ? Ça dépend de l’élection", "m1-09"),
    (3, "2026-12-17", "Pourquoi on dit « citoyen » ? Merci 1789", "m2-01"),
    (4, "2026-12-18", "Ta retraite, qui la paie vraiment ?", "m5-10"),
    (5, "2026-12-19", "Parrainage : c’est quoi ?", "parrainages-presidentielle-2027.html"),
    (6, "2026-12-20", "Le PIB, tu sais ce que c’est ? 3 questions", "m5-02"),
    (7, "2026-12-21", "Gauche, droite : ça vient d’où ?", "m1-02"),
    ("★", "2026-12-21", "Actu : le budget 2027 est adopté. Il se vote comment ?", "m3-06"),
    (8, "2026-12-22", "République, nation, citoyen… tu sais faire la différence ?", "m1-08"),
    (10, "2026-12-23", "1814-1870 : la France hésite entre 5 régimes", "m2-02"),
    (11, "2026-12-24", "Retraites : quelles options sont sur la table ?", "m5-11"),
    (9, "2026-12-25", "Quiz de Noël : 3 questions, combien tu en as ?", "m1-06"),
    (12, "2026-12-26", "Présidentielle : les règles du jeu", "m1-06"),
    (13, "2026-12-27", "Le président peut tout ? Pas si simple…", "m3-01"),
    (14, "2026-12-28", "Premier ministre : il sert à quoi ?", "m3-02"),
    (15, "2026-12-29", "Assemblée, Sénat : qui fait quoi ?", "m3-03"),
    (16, "2026-12-30", "Une loi adoptée sans vote ? Le 49.3", "m3-04"),
    (17, "2026-12-31", "Qui vérifie les lois ?", "m3-05"),
    (18, "2027-01-01", "Le peuple vote une loi ? Le référendum", "m3-07"),
    (19, "2027-01-02", "Pourquoi la Ve République ?", "m2-05"),
]

VD_CSS = ("<style>.vd-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px} .vd-list li{margin:0}"
          " .sv .vd-item{display:flex;align-items:center;gap:14px;padding:12px 14px;border:1px solid var(--card-line,#d8e1ee);border-radius:14px;"
          "background:var(--panel,#fff);color:inherit;text-decoration:none;transition:border-color .15s,background .15s}"
          " .sv .vd-item:hover,.sv .vd-item:focus-visible{border-color:var(--accent);background:var(--card,#f3f7fd)}"
          " .vd-n{flex:none;width:34px;height:34px;border-radius:50%;background:var(--accent);color:#fff;font-weight:700;font-size:15px;"
          "display:inline-flex;align-items:center;justify-content:center}"
          " .vd-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px} .vd-txt strong{font-size:16px;line-height:1.3}"
          " .vd-txt small{color:var(--muted);font-size:13.5px} .vd-go{flex:none;color:var(--accent);font-size:20px;font-weight:700}</style>")


def build_videos():
    path = "videos/index.html"
    lessons = {l["id"]: l for l in LESSONS}
    guides = dict(PRATIQUES + EXTRAS)
    items = []
    for n, d, hook, target in VIDEOS:
        if target.endswith(".html"):
            href, what = "../" + target, "Guide · " + guides[target]
        else:
            href, what = f"../fiches/{target}.html", f"Fiche {NUM[target]} · {plain(lessons[target]['title'])}"
        later = ' hidden' if d > datetime.date.today().isoformat() else ''   # vidéo pas encore publiée : cachée même sans script
        items.append(f'<li data-from="{d}"{later}><a class="vd-item" href="{href}"><span class="vd-n">{n}</span>'
                     f'<span class="vd-txt"><strong>{esc(hook)}</strong><small>{esc(what)}</small></span><span class="vd-go" aria-hidden="true">→</span></a></li>')
    b = ['<h1>Tu viens d’une vidéo ?</h1><p class="lead">Retrouve ici la fiche qui va avec : la vidéo la plus récente est en haut. '
         'Chaque fiche se lit en 5 minutes, avec ses sources.</p>',
         '<h2>Les vidéos et leur fiche</h2><ol class="vd-list">' + "".join(items) + '</ol>',
         '<h2>Envie d’aller plus loin ?</h2><p>Une fiche courte et un quizz par jour, jusqu’au vote de 2027.</p>'
         '<a class="btn big cta" href="../index.html#/today">Commencer le parcours →</a>'
         '<script src="videos.js?v=2" defer></script>']
    emit(path, page(path, "Les vidéos et leur fiche", "Retrouvez la fiche qui accompagne chaque vidéo de Choisir 1 candidat sur TikTok et Instagram.",
                    "".join(b), og_type="website", noindex=True, extra_head=VD_CSS, shell=("program", "bleu", "lea", "Vidéos", True)), index=False)


def build_llms():
    """llms.txt : résumé du site en Markdown pour les assistants (ChatGPT, Claude, Perplexity…), recalculé à chaque lancement."""
    L = ["# Choisir 1 candidat", "",
         "> Site indépendant et neutre pour comprendre la politique française et préparer l’élection présidentielle 2027 : "
         "fiches courtes, candidats et programmes comparés thème par thème avec des sources datées, guides pratiques pour voter.", "",
         "Règles : positions des candidats seulement avec une source fiable lue et datée ; aucune consigne de vote ni classement des candidats ; "
         "candidats présentés par ordre alphabétique avec les mêmes rubriques ; sondages repris uniquement des notices de la Commission des sondages. Méthode détaillée : " + SITE + "methodologie.html", "",
         "## Voter en 2027"]
    L += [f"- [{t}]({SITE}{h})" for h, t in PRATIQUES + EXTRAS]
    L += ["", "## Candidats", f"- [Comparateur : deux candidats côte à côte]({SITE}comparateur/)"]
    L += [f"- [{c['name']}]({SITE}candidats/{c['id']}.html) : {c.get('party') or ''}" for c in active_candidates()]
    L += ["", "## Programmes par thème", f"- [Tous les thèmes]({SITE}programmes/)"]
    L += [f"- [{n}]({SITE}programmes/{s}.html)" for s, n, *_r in THEME_PAGES.values()]
    L += ["", "## Comprendre la politique (fiches)", f"- [Toutes les fiches avec leur résumé]({SITE}comprendre/)"]
    L += [f"- [Fiche {NUM[l['id']]} · {plain(l['title'])}]({SITE}fiches/{l['id']}.html)" for l in LESSONS]
    L += ["", "## Optional", f"- [Journal des mises à jour]({SITE}historique.html)", f"- [Plan du site]({SITE}plan-du-site.html)", ""]
    txt_ = "\n".join(L)
    full = P("llms.txt")
    if not os.path.exists(full) or open(full, encoding="utf-8").read() != txt_:
        open(full, "w", encoding="utf-8").write(txt_)


def write_all():
    old_lastmod = {}
    if os.path.exists(P("sitemap.xml")):
        for loc, lm in re.findall(r"<loc>([^<]+)</loc>(?:<lastmod>([^<]+)</lastmod>)?", open(P("sitemap.xml"), encoding="utf-8").read()):
            old_lastmod[loc] = lm
    entries = []
    changed = 0
    for path, (content, index) in sorted(OUT.items()):
        full = P(*path.split("/"))
        os.makedirs(os.path.dirname(full), exist_ok=True)
        prev = open(full, encoding="utf-8").read() if os.path.exists(full) else None
        url = SITE + (path[:-10] if path.endswith("index.html") else path)
        same = prev is not None and re.sub(DATE_RX, "", prev) == re.sub(DATE_RX, "", content)
        if same:
            content = prev  # seule la date du jour a changé : on garde la page (et sa date) telle quelle
        if prev != content:
            open(full, "w", encoding="utf-8").write(content)
            changed += 1
            lm = TODAY
        else:
            lm = old_lastmod.get(url) or TODAY
        if index:
            entries.append((url, lm))
    # Pages écrites à la main, gardées dans le sitemap.
    for p in ["soutenir.html"]:
        url = SITE + p
        entries.append((url, old_lastmod.get(url) or TODAY))
    home = (SITE, max([lm for _, lm in entries] + [old_lastmod.get(SITE) or TODAY]))
    order = [home] + sorted(entries, key=lambda e: (0 if "/fiches/" not in e[0] and "/candidats/" not in e[0] else 1, e[0]))
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
           + "".join(f"<url><loc>{u}</loc><lastmod>{lm}</lastmod></url>\n" for u, lm in order) + "</urlset>\n")
    open(P("sitemap.xml"), "w", encoding="utf-8").write(xml)
    print(f"{len(OUT)} pages fabriquées, {changed} modifiées ; sitemap : {len(order)} adresses.")


if __name__ == "__main__":
    build_fiches()
    build_candidats()
    build_programmes()
    build_pratiques()
    build_glossaire()
    build_sondages()
    build_questionnaire()
    build_methodo()
    build_comparateur()
    build_comprendre()
    build_historique()
    build_plan()
    build_videos()
    build_home()
    build_llms()
    write_all()
