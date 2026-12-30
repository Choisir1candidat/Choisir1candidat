/* Schémas pédagogiques (SVG générés, adaptés au mode clair/sombre). */
'use strict';
(function () {
  const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const fig = (title, svg, caption) => `<figure class="diagram"><div class="diagram-title">📊 ${e(title)}</div>${svg}${caption ? `<figcaption>${e(caption)}</figcaption>` : ''}</figure>`;
  const P = ['#0055a4', '#e1000f', '#1e8e3e', '#d9730d', '#7b3fbf', '#0b8f8f', '#8a6d3b', '#c2185b', '#5f6b7a'];

  /* Texte multiligne centré */
  function txt(x, y, s, { size = 13, weight = 400, anchor = 'middle', fill = 'currentColor', lh = 1.25, max = 22 } = {}) {
    const words = String(s).split(' '); const lines = []; let cur = '';
    words.forEach((w) => { if ((cur + ' ' + w).trim().length > max) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; });
    if (cur.trim()) lines.push(cur.trim());
    const y0 = y - ((lines.length - 1) * size * lh) / 2;
    return `<text x="${x}" y="${y0}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}" dominant-baseline="middle">${lines.map((l, i) => `<tspan x="${x}" dy="${i ? size * lh : 0}">${e(l)}</tspan>`).join('')}</text>`;
  }
  function wrap(s, max) {
    const words = String(s).split(' '); const lines = []; let cur = '';
    words.forEach((w) => { if ((cur + ' ' + w).trim().length > max) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; });
    if (cur.trim()) lines.push(cur.trim()); return lines;
  }
  function box(x, y, w, h, title, sub, color = P[0], opts = {}) {
    const ts = opts.size || 14, ss = 11.5;
    const tl = wrap(title, opts.max || Math.floor(w / (ts * 0.58))), sl = sub ? wrap(sub, opts.subMax || Math.floor(w / (ss * 0.55))) : [];
    const total = tl.length * ts * 1.2 + (sl.length ? 6 + sl.length * ss * 1.25 : 0);
    let cy = y + h / 2 - total / 2;
    const t = tl.map((l) => { const yy = cy + ts * 0.6; cy += ts * 1.2; return `<text x="${x + w / 2}" y="${yy}" font-size="${ts}" font-weight="700" text-anchor="middle" dominant-baseline="middle" fill="currentColor">${e(l)}</text>`; }).join('');
    cy += 6;
    const u = sl.map((l) => { const yy = cy + ss * 0.62; cy += ss * 1.25; return `<text x="${x + w / 2}" y="${yy}" font-size="${ss}" text-anchor="middle" dominant-baseline="middle" fill="var(--muted)">${e(l)}</text>`; }).join('');
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${color}" fill-opacity=".12" stroke="${color}" stroke-width="1.5"/>` + t + u;
  }
  let arrowId = 0;
  function arrow(x1, y1, x2, y2, label, { color = 'var(--muted)', dash = false, lx, ly } = {}) {
    const id = 'ah' + (++arrowId);
    return `<defs><marker id="${id}" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${color}"/></marker></defs>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="1.8" ${dash ? 'stroke-dasharray="5 4"' : ''} marker-end="url(#${id})"/>` +
      (label ? txt(lx ?? (x1 + x2) / 2, ly ?? (y1 + y2) / 2 - 10, label, { size: 11.5, fill: 'var(--muted)', max: 24 }) : '');
  }
  const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" role="img" style="width:100%;height:auto">${inner}</svg>`;

  function barsH(rows, { unit = '', max, w = 680, label = 150, fmt = (v) => v } = {}) {
    const m = max || Math.max(...rows.map((r) => r.v)); const bh = 26, gap = 10, h = rows.length * (bh + gap) + 10;
    return svg(w, h, rows.map((r, i) => {
      const y = 6 + i * (bh + gap), bw = (w - label - 90) * r.v / m;
      return `<text x="${label - 10}" y="${y + bh / 2}" font-size="13" text-anchor="end" dominant-baseline="middle" fill="currentColor">${e(r.l)}</text>
        <rect x="${label}" y="${y}" width="${Math.max(bw, 2)}" height="${bh}" rx="6" fill="${r.c || P[0]}"/>
        <text x="${label + bw + 8}" y="${y + bh / 2}" font-size="13" font-weight="700" dominant-baseline="middle" fill="currentColor">${e(fmt(r.v))}${e(unit)}</text>`;
    }).join(''));
  }
  function line(points, { w = 680, h = 280, yMax, yUnit = '', notes = [], color = P[0] } = {}) {
    const x0 = 50, y0 = h - 34, x1 = w - 30, y1 = 32;
    const xs = points.map((p) => p[0]), xmin = Math.min(...xs), xmax = Math.max(...xs), ym = yMax || Math.max(...points.map((p) => p[1])) * 1.1;
    const X = (v) => x0 + (x1 - x0) * (v - xmin) / (xmax - xmin), Y = (v) => y0 - (y0 - y1) * v / ym;
    const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => { const v = Math.round(ym * f); return `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${x0 - 8}" y="${Y(v)}" font-size="11" text-anchor="end" dominant-baseline="middle" fill="var(--muted)">${v}${yUnit}</text>`; }).join('');
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ');
    const dots = points.map((p) => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4" fill="${color}"/><text x="${X(p[0])}" y="${y0 + 18}" font-size="11" text-anchor="middle" fill="var(--muted)">${e(p[2] ?? p[0])}</text><text x="${X(p[0])}" y="${Y(p[1]) - 11}" font-size="11.5" font-weight="700" text-anchor="middle" fill="currentColor">${e(p[3] ?? p[1])}</text>`).join('');
    const n = notes.map((a) => `<line x1="${X(a[0])}" x2="${X(a[0])}" y1="${y1}" y2="${y0}" stroke="${P[1]}" stroke-dasharray="4 4" opacity=".6"/><text x="${X(a[0]) + 4}" y="${y1 + 10}" font-size="11" fill="${P[1]}">${e(a[1])}</text>`).join('');
    return svg(w, h, grid + n + `<path d="${path}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>` + dots);
  }

  const D = {};

  D.axes = () => fig('Se situer sur deux axes', svg(680, 380,
    `<rect x="40" y="20" width="600" height="320" rx="14" fill="var(--accent)" fill-opacity=".04" stroke="var(--line)"/>
     <line x1="340" y1="20" x2="340" y2="340" stroke="var(--muted)" stroke-width="1.5"/><line x1="40" y1="180" x2="640" y2="180" stroke="var(--muted)" stroke-width="1.5"/>
     ${txt(110, 360, '◀ Plus d\'État, redistribution', { size: 12, weight: 700, fill: P[1], max: 40 })}${txt(570, 360, 'Plus de marché, moins d\'impôts ▶', { size: 12, weight: 700, fill: P[0], max: 40 })}
     ${txt(340, 10, '▲ Libertés individuelles, ouverture', { size: 12, weight: 700, fill: P[2], max: 50 })}
     ${txt(190, 100, 'Égalité + ouverture culturelle', { size: 13, weight: 700, max: 18 })}${txt(490, 100, 'Marché + ouverture culturelle', { size: 13, weight: 700, max: 18 })}
     ${txt(190, 260, 'Égalité + ordre, identité, frontières', { size: 13, weight: 700, max: 18 })}${txt(490, 260, 'Marché + ordre, identité, frontières', { size: 13, weight: 700, max: 18 })}
     ${txt(340, 330, '▼ Autorité, tradition, identité', { size: 12, weight: 700, fill: P[3], max: 50 })}`),
    'Schéma pédagogique : chaque électeur et chaque programme peut se placer dans un des quatre coins. Un troisième axe (Europe/mondialisation) complète le tableau.');

  D.presidentielle = () => {
    const ev = [['fin janv. → mars', 'Parrainages publiés'], ['début mars', 'Liste officielle des candidats'], ['29 mars', 'Campagne officielle'], ['11 avril', '1er tour'], ['25 avril', '2nd tour'], ['≤ 13 mai', 'Investiture'], ['juin ?', 'Législatives probables']];
    const step = 600 / (ev.length - 1);
    return fig('Le calendrier de la présidentielle 2027', svg(680, 200,
      `<line x1="40" y1="90" x2="640" y2="90" stroke="var(--line)" stroke-width="4" stroke-linecap="round"/>` +
      ev.map((a, i) => { const x = 40 + i * step, hot = i === 3 || i === 4; return `<circle cx="${x}" cy="90" r="${hot ? 11 : 8}" fill="${hot ? P[1] : P[0]}"/>${txt(x, i % 2 ? 140 : 46, a[1], { size: 12, weight: 700, max: 14 })}${txt(x, i % 2 ? 176 : 16, a[0], { size: 11, fill: 'var(--muted)', max: 16 })}`; }).join('')),
      'Dates prévues (décret de convocation à paraître au plus tard début février 2027).');
  };

  D.pouvoirs = () => fig('La séparation des pouvoirs', svg(680, 230,
    box(20, 20, 200, 110, 'Pouvoir législatif', 'Parlement : Assemblée nationale + Sénat — vote la loi, contrôle le gouvernement', P[0]) +
    box(240, 20, 200, 110, 'Pouvoir exécutif', 'Président + gouvernement — applique la loi, dirige l\'administration', P[1]) +
    box(460, 20, 200, 110, 'Pouvoir judiciaire', 'Juges indépendants — tranchent les litiges, sanctionnent', P[2]) +
    box(130, 160, 420, 56, 'Conseil constitutionnel', 'Vérifie que les lois respectent la Constitution', P[4], { max: 40, subMax: 60 })),
    '« Le pouvoir arrête le pouvoir » (Montesquieu). Chaque pouvoir limite les autres.');

  D.presidents = () => {
    const pr = [['de Gaulle', 1959, 1969], ['Pompidou', 1969, 1974], ['Giscard d\'Estaing', 1974, 1981], ['Mitterrand', 1981, 1995], ['Chirac', 1995, 2007], ['Sarkozy', 2007, 2012], ['Hollande', 2012, 2017], ['Macron', 2017, 2027]];
    const X = (y) => 150 + (y - 1959) * (460 / 68);
    return fig('Les présidents de la Ve République', svg(680, 300, pr.map((p, i) => { const y = 8 + i * 32;
      return `<text x="140" y="${y + 12}" font-size="13" text-anchor="end" dominant-baseline="middle" fill="currentColor">${e(p[0])}</text>
       <rect x="${X(p[1])}" y="${y}" width="${X(p[2]) - X(p[1])}" height="24" rx="6" fill="${P[i % P.length]}"/>
       <text x="${X(p[2]) + 6}" y="${y + 12}" font-size="11" dominant-baseline="middle" fill="var(--muted)">${p[1]}-${String(p[2]).slice(2)}</text>`; }).join('') +
      [1959, 1970, 1980, 1990, 2000, 2010, 2020, 2027].map((y) => `<text x="${X(y)}" y="290" font-size="10.5" text-anchor="middle" fill="var(--muted)">${y}</text>`).join('')),
      'Septennat jusqu\'en 2002, quinquennat depuis. Trois cohabitations : 1986-88, 1993-95, 1997-2002.');
  };

  D.secondsTours = () => fig('Score du vainqueur au 2nd tour', barsH([
    ['1965 de Gaulle', 55.2], ['1969 Pompidou', 58.2], ['1974 Giscard', 50.8], ['1981 Mitterrand', 51.8], ['1988 Mitterrand', 54.0], ['1995 Chirac', 52.6],
    ['2002 Chirac', 82.2], ['2007 Sarkozy', 53.1], ['2012 Hollande', 51.6], ['2017 Macron', 66.1], ['2022 Macron', 58.5]].map(([l, v], i) => ({ l, v, c: v > 60 ? P[1] : P[0] })),
    { unit: ' %', max: 100, label: 140, fmt: (v) => v.toFixed(1).replace('.', ',') }), 'En rouge : seconds tours face à l\'extrême droite marqués par le « front républicain ».');

  D.institutions = () => fig('Qui élit qui, qui contrôle qui ?', svg(680, 400,
    box(250, 10, 180, 56, 'Les citoyens', 'électeurs de 18 ans et plus', P[2]) +
    box(20, 140, 190, 70, 'Président', 'élu pour 5 ans, 2 mandats max', P[1]) +
    box(470, 140, 190, 70, 'Assemblée nationale', '577 députés, 5 ans', P[0]) +
    box(245, 270, 190, 70, 'Gouvernement', 'Premier ministre + ministres', P[3]) +
    box(470, 300, 190, 70, 'Sénat', '348 sénateurs, élus par les élus locaux', P[0]) +
    box(20, 300, 190, 70, 'Conseil constitutionnel', 'contrôle les lois', P[4]) +
    arrow(300, 66, 140, 138, 'élisent') + arrow(390, 66, 545, 138, 'élisent') +
    arrow(150, 210, 280, 268, 'nomme le PM') + arrow(540, 210, 400, 268, 'peut le renverser (censure)', { color: P[1] }) +
    arrow(210, 160, 468, 160, 'peut dissoudre', { color: P[1], ly: 150 }) +
    arrow(470, 335, 437, 315, '', { dash: true }) + arrow(210, 335, 243, 315, '', { dash: true })),
    'Le gouvernement doit avoir le soutien (ou la tolérance) d\'une majorité à l\'Assemblée : c\'est pourquoi les législatives comptent autant que la présidentielle.');

  D.art493 = () => fig('Le 49.3, étape par étape', svg(680, 250,
    box(10, 15, 170, 90, 'Le Premier ministre', 'engage la responsabilité du gouvernement sur un texte', P[3]) +
    box(255, 15, 170, 90, '48 heures', 'les députés peuvent déposer une motion de censure', P[0]) +
    box(500, 0, 170, 80, 'Censure adoptée', '≥ 289 voix : gouvernement renversé, texte rejeté', P[1]) +
    box(500, 110, 170, 80, 'Censure rejetée', 'le texte est adopté sans vote', P[2]) +
    arrow(180, 60, 253, 60) + arrow(425, 45, 498, 40, 'oui') + arrow(425, 80, 498, 145, 'non') +
    txt(340, 225, 'Limité à 1 texte par session (+ les budgets) depuis 2008', { size: 12, fill: 'var(--muted)', max: 70 })), '');

  D.navette = () => fig('Le parcours d\'une loi', svg(680, 260,
    box(10, 90, 130, 70, 'Projet ou proposition de loi', '', P[3], { size: 12.5, max: 16 }) +
    box(180, 20, 140, 70, 'Assemblée nationale', 'commission puis séance', P[0], { size: 13 }) +
    box(180, 170, 140, 70, 'Sénat', 'commission puis séance', P[0]) +
    box(370, 90, 140, 70, 'Adoption', 'même texte voté par les deux chambres', P[2]) +
    box(545, 90, 125, 70, 'Promulgation', 'par le président, au Journal officiel', P[1], { size: 13 }) +
    arrow(140, 115, 178, 60) + arrow(250, 90, 250, 168, 'navette') + arrow(320, 200, 368, 140) + arrow(320, 55, 368, 105) + arrow(510, 125, 543, 125) +
    txt(440, 22, 'Désaccord ? Commission mixte paritaire, puis dernier mot à l\'Assemblée', { size: 11, fill: 'var(--muted)', max: 38 }) +
    txt(605, 190, 'Saisine possible du Conseil constitutionnel avant', { size: 11, fill: 'var(--muted)', max: 22 })), '');

  D.ue = () => fig('Comment l\'Union européenne décide', svg(680, 250,
    box(250, 10, 180, 60, 'Conseil européen', '27 chefs d\'État : grandes orientations', P[4]) +
    box(20, 100, 180, 90, 'Commission européenne', 'propose les lois, veille aux traités', P[0]) +
    box(250, 100, 180, 90, 'Parlement européen', '720 députés élus', P[2]) +
    box(480, 100, 180, 90, 'Conseil de l\'UE', 'ministres des 27 États', P[3]) +
    box(250, 205, 180, 40, 'Cour de justice de l\'UE', '', P[5], { size: 12.5 }) +
    arrow(200, 145, 248, 145, 'propose') + arrow(430, 145, 478, 145, 'co-décident', { ly: 133 }) + arrow(340, 70, 340, 108, '', { dash: true })), 'La loi européenne est adoptée conjointement par le Parlement et le Conseil sur proposition de la Commission.');

  D.hemicycle = () => {
    const groups = [['NFP (gauche)', 182, P[1]], ['Ensemble (centre)', 168, '#f2a900'], ['LR et divers droite', 46, P[0]], ['Autres', 38, '#9aa0a6'], ['RN et alliés', 143, '#3b2a6b']];
    const order = [groups[0], groups[1], groups[3], groups[2], groups[4]];
    const seats = []; const rows = 9;
    for (let r = 0; r < rows; r++) { const rad = 110 + r * 18, n = Math.round(Math.PI * rad / 14.6); for (let i = 0; i < n; i++) seats.push({ a: Math.PI * (1 - i / (n - 1)), rad }); }
    seats.sort((a, b) => b.a - a.a || a.rad - b.rad);
    const total = seats.length; let k = 0; const colors = [];
    order.forEach((g) => { const n = Math.round(g[1] / 577 * total); for (let i = 0; i < n; i++) colors[k++] = g[2]; });
    const dots = seats.map((s, i) => `<circle cx="${340 + s.rad * Math.cos(s.a)}" cy="${280 - s.rad * Math.sin(s.a)}" r="6" fill="${colors[i] || order[order.length - 1][2]}"/>`).join('');
    let lx = 10; const legend = order.map((g) => { const x = lx; const label = `${g[0]} · ${g[1]}`; lx += 22 + label.length * 5.9; return `<rect x="${x}" y="300" width="12" height="12" rx="3" fill="${g[2]}"/><text x="${x + 16}" y="310" font-size="11.5" fill="currentColor">${e(label)}</text>`; }).join('');
    return fig('L\'Assemblée nationale élue en 2024', svg(680, 325, dots + txt(340, 262, 'Majorité absolue : 289', { size: 13, weight: 700 }) + legend),
      'Répartition approximative des 577 sièges à l\'issue des législatives de juillet 2024 : aucun bloc n\'approche la majorité.');
  };

  D.europeennes = () => fig('Européennes 2024 : résultats en France', barsH([
    ['RN (Bardella)', 31.4, '#3b2a6b'], ['Renaissance (Hayer)', 14.6, '#f2a900'], ['PS-Place publique', 13.8, '#e75480'], ['LFI (Aubry)', 9.9, P[1]],
    ['LR (Bellamy)', 7.2, P[0]], ['Écologistes', 5.5, P[2]], ['Reconquête', 5.5, '#5f6b7a']].map(([l, v, c]) => ({ l, v, c })),
    { unit: ' %', label: 160, fmt: (v) => v.toFixed(1).replace('.', ',') }), 'Scrutin du 9 juin 2024, qui a déclenché la dissolution de l\'Assemblée.');

  D.depenses = () => fig('Où vont 100 € de dépense publique ?', barsH([
    ['Protection sociale', 41, P[0]], ['Santé', 15, P[2]], ['Affaires économiques', 11, P[3]], ['Services généraux, dont intérêts', 10, '#9aa0a6'],
    ['Éducation', 9, P[4]], ['Défense et sécurité', 6, P[1]], ['Logement, culture, environnement', 8, P[5]]].map(([l, v, c]) => ({ l, v, c })),
    { unit: ' €', label: 240 }), 'Ordres de grandeur (classification européenne COFOG). Les retraites représentent à elles seules environ 25 € sur 100.');

  D.recettes = () => fig('Les principales recettes publiques', barsH([
    ['Cotisations sociales', 450, P[0]], ['TVA', 210, P[3]], ['CSG', 150, P[2]], ['Impôt sur le revenu', 90, P[4]], ['Impôt sur les sociétés', 60, P[1]]].map(([l, v, c]) => ({ l, v, c })),
    { unit: ' Md€', label: 170 }), 'Ordres de grandeur annuels, toutes administrations publiques.');

  D.dette = () => fig('La dette publique en % du PIB', line([[1980, 20.7, '1980', '21 %'], [1990, 35, '1990', '35 %'], [2000, 58.9, '2000', '59 %'], [2007, 64.5, '2007', '64 %'], [2010, 85, '2010', '85 %'],
    [2015, 95.6, '2015', '96 %'], [2019, 97.4, '', '97 %'], [2020, 114.6, '2020', '115 %'], [2023, 109.8, '2023', '110 %'], [2026, 119, 'mi-2026', '119 %']],
    { yMax: 120, yUnit: ' %', notes: [[2008, 'Crise 2008'], [2020, 'Covid']] }), 'Source : INSEE. Fin juin 2026 : 3 595 milliards d\'euros.');

  D.chomage = () => fig('Le taux de chômage (BIT)', line([[2008, 7.4, '2008', '7,4 %'], [2013, 10.3, '2013', '10,3 %'], [2015, 10.5, '2015', '10,5 %'], [2019, 8.4, '2019', '8,4 %'],
    [2022, 7.3, '2022', '7,3 %'], [2024, 7.4, '2024', '7,4 %'], [2026, 8.3, 'mi-2026', '8,3 %']], { yMax: 12, yUnit: ' %', color: P[1] }), 'Source : INSEE, France hors Mayotte.');

  D.repartition = () => fig('Les retraites par répartition', svg(680, 300,
    box(20, 30, 170, 70, 'Les actifs', 'paient des cotisations sur leur salaire', P[0]) +
    box(255, 30, 170, 70, 'Les caisses de retraite', 'CNAV, Agirc-Arrco…', P[3]) +
    box(490, 30, 170, 70, 'Les retraités', 'reçoivent leur pension le mois même', P[2]) +
    arrow(190, 65, 253, 65, 'cotisations') + arrow(425, 65, 488, 65, 'pensions') +
    txt(340, 135, 'Nombre de cotisants pour un retraité', { size: 13, weight: 700, max: 60 }) +
    [[1960, 4], [2000, 2], [2023, 1.7], [2070, 1.2]].map((d, i) => `<rect x="${90 + i * 140}" y="${270 - d[1] * 28}" width="80" height="${d[1] * 28}" rx="6" fill="${i === 3 ? '#9aa0a6' : P[0]}"/>
      <text x="${130 + i * 140}" y="${262 - d[1] * 28}" font-size="13" font-weight="700" text-anchor="middle" fill="currentColor">${String(d[1]).replace('.', ',')}</text>
      <text x="${130 + i * 140}" y="290" font-size="12" text-anchor="middle" fill="var(--muted)">${d[0]}${i === 3 ? ' (projection)' : ''}</text>`).join('')),
    'Source : Conseil d\'orientation des retraites (ordres de grandeur).');

  D.secu = () => fig('Les branches de la Sécurité sociale', svg(680, 200,
    box(240, 10, 200, 50, 'Sécurité sociale', '> 650 Md€ par an', P[0], { size: 14 }) +
    [['Maladie', 'soins, accidents du travail', P[1]], ['Vieillesse', 'retraites de base', P[3]], ['Famille', 'allocations, garde', P[2]], ['Autonomie', 'grand âge, handicap (2020)', P[4]], ['Recouvrement', 'Urssaf : collecte', P[5]]]
      .map((b, i) => box(10 + i * 134, 110, 124, 80, b[0], b[1], b[2], { size: 13, subMax: 18 }) + arrow(340, 60, 72 + i * 134, 108, '', { dash: true })).join('')), '');

  D.emissions = () => fig('D\'où viennent les gaz à effet de serre ?', barsH([
    ['Transports', 34, P[1]], ['Agriculture', 20, P[2]], ['Industrie', 17, P[3]], ['Bâtiments', 16, P[0]], ['Énergie', 9, P[4]], ['Déchets', 4, '#9aa0a6']].map(([l, v, c]) => ({ l, v, c })),
    { unit: ' %', label: 120 }), 'Part des émissions territoriales françaises par secteur (ordres de grandeur, 2023, Citepa).');

  D.mix = () => fig('D\'où vient notre électricité ?', barsH([
    ['Nucléaire', 67, P[3]], ['Hydraulique', 14, P[0]], ['Éolien', 9, P[5]], ['Solaire', 4.5, '#f2a900'], ['Gaz', 3.5, '#9aa0a6'], ['Bioénergies', 2, P[2]]].map(([l, v, c]) => ({ l, v, c })),
    { unit: ' %', label: 120, fmt: (v) => String(v).replace('.', ',') }), 'Production d\'électricité en France, ordres de grandeur 2024 (RTE). L\'électricité ne représente qu\'environ un quart de l\'énergie consommée.');

  D.blocs = () => fig('La tripartition de la vie politique', svg(680, 260,
    `<circle cx="190" cy="130" r="105" fill="${P[1]}" fill-opacity=".14" stroke="${P[1]}" stroke-width="2"/>
     <circle cx="340" cy="130" r="95" fill="#f2a900" fill-opacity=".16" stroke="#f2a900" stroke-width="2"/>
     <circle cx="490" cy="130" r="105" fill="#3b2a6b" fill-opacity=".16" stroke="#3b2a6b" stroke-width="2"/>` +
    txt(160, 120, 'Bloc de gauche', { size: 14, weight: 700 }) + txt(150, 155, 'LFI, PS-Place publique, Écologistes, PCF', { size: 11.5, fill: 'var(--muted)', max: 17 }) +
    txt(340, 110, 'Bloc central', { size: 14, weight: 700 }) + txt(340, 150, 'Renaissance, Horizons, MoDem', { size: 11.5, fill: 'var(--muted)', max: 13 }) +
    txt(520, 120, 'Bloc national', { size: 14, weight: 700 }) + txt(520, 150, 'RN et alliés, Reconquête', { size: 11.5, fill: 'var(--muted)', max: 18 })),
    'Trois blocs de poids comparables : au 2nd tour, tout dépend des reports de voix.');

  D.scenarios = () => fig('Après l\'élection : quatre scénarios', svg(680, 220,
    [['Majorité absolue', 'le président applique son programme', P[2]], ['Majorité relative', 'négociation texte par texte', P[3]],
      ['Coalition', 'accord écrit entre plusieurs partis', P[0]], ['Cohabitation', 'un PM d\'un autre camp gouverne', P[1]]]
      .map((s, i) => box(10 + (i % 2) * 335, 10 + Math.floor(i / 2) * 105, 325, 95, s[0], s[1], s[2], { size: 15, max: 30, subMax: 40 })).join('')),
    'Tout dépend des législatives qui suivront probablement la présidentielle (juin 2027).');

  /* Correspondance leçon → schémas */
  const MAP = {
    'm1-03': ['axes'], 'm1-06': ['presidentielle'], 'm10-15': ['presidentielle'], 'm1-08': ['pouvoirs'], 'm2-05': ['presidents'],
    'm2-14': ['secondsTours'], 'm3-01': ['institutions'], 'm3-02': ['institutions'], 'm3-04': ['art493'], 'm3-06': ['navette'],
    'm3-09': ['ue'], 'm3-10': ['hemicycle'], 'm9-06': ['europeennes', 'hemicycle'], 'm5-03': ['depenses'], 'm5-04': ['recettes'],
    'm5-05': ['dette'], 'm5-06': ['dette'], 'm5-08': ['chomage'], 'm5-10': ['repartition'], 'm5-11': ['repartition'], 'm5-19': ['secu'],
    'm7-01': ['emissions'], 'm7-02': ['mix'], 'm7-03': ['mix'], 'm10-01': ['blocs'], 'm10-18': ['scenarios'], 'm2-11': ['hemicycle'],
  };
  window.DIAGRAMS = { forLesson: (id) => (MAP[id] || []).map((k) => D[k]()).join(''), all: D };
})();
