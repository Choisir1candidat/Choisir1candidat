/* Personnages du site : les mêmes que dans les vidéos (dessin repris de l’outil vidéo personnes.mjs).
   window.PERSO.svg(nom, options) renvoie un dessin SVG animable (yeux, tête, bras). */
(function () {

const INK = "#1d1b2e", MOUTH = "#7a2e2e";
const PEAU = {
  claire: ["#f3c9a5", "#e0a882"], rosee: ["#f6d2bd", "#e6b39a"], mate: ["#dcaa7e", "#c48e62"],
  olive: ["#c9946a", "#ad7850"], brune: ["#a56b46", "#8a5434"], foncee: ["#7a4b30", "#633b24"], ebene: ["#553424", "#43281b"],
};

function visage(id, peauD, o) {
  const brow = o.sourcils || "#2a1a12";
  const rides = o.age ? `<path d="M156 214 Q150 222 156 230" stroke="${peauD}" stroke-width="3" fill="none"/><path d="M244 214 Q250 222 244 230" stroke="${peauD}" stroke-width="3" fill="none"/>
        <path d="M172 276 Q200 286 228 276" stroke="${peauD}" stroke-width="3" fill="none" opacity=".7"/>` : "";
  return `
      <g id="${id}-visage">
        <g id="${id}-sourcils">
          <rect x="163" y="194" width="28" height="7" rx="3.5" fill="${brow}"/>
          <rect x="209" y="194" width="28" height="7" rx="3.5" fill="${brow}"/>
        </g>
        <g id="${id}-yeux">
          <ellipse cx="178" cy="222" rx="8" ry="11" fill="${INK}"/><circle cx="181" cy="218" r="2.6" fill="#fff"/>
          <ellipse cx="222" cy="222" rx="8" ry="11" fill="${INK}"/><circle cx="225" cy="218" r="2.6" fill="#fff"/>
        </g>
        ${o.cils ? `<path d="M168 212 l-6 -5 M232 212 l6 -5" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>` : ""}
        <path d="M197 230 Q207 244 195 248" stroke="${peauD}" stroke-width="5" fill="none" stroke-linecap="round"/>
        <circle cx="163" cy="250" r="11" fill="#f08f86" opacity="${o.joues ?? 0.4}"/><circle cx="237" cy="250" r="11" fill="#f08f86" opacity="${o.joues ?? 0.4}"/>
        ${rides}
        ${o.barbe ? `<path d="M138 232 Q140 300 200 304 Q260 300 262 232 Q250 268 228 268 Q200 258 172 268 Q150 268 138 232 Z" fill="${o.barbe}"/>
        <path d="M178 256 Q200 248 222 256 Q200 262 178 256 Z" fill="${o.barbe}"/>` : ""}
        <path id="${id}-bf" d="M187 264 Q200 272 213 264" stroke="${MOUTH}" stroke-width="5.5" fill="none" stroke-linecap="round"/>
        <ellipse id="${id}-bo" cx="200" cy="267" rx="11" ry="10" fill="${MOUTH}" opacity="0"/>
        <path id="${id}-bs" d="M182 259 Q200 284 218 259 Z" fill="${MOUTH}" opacity="0"/>
      </g>`;
}

// Cheveux : [derrière la tête, devant]
function cheveux(style, c, c2) {
  const d = c2 || c;
  switch (style) {
    case "court": return ["", `<path d="M134 214 Q130 150 196 146 Q266 142 270 206 Q252 178 226 184 Q214 160 186 176 Q160 170 150 200 Q140 200 134 214 Z" fill="${c}"/>`];
    case "rase": return ["", `<path d="M138 206 Q140 156 200 152 Q260 156 262 206 Q250 176 200 172 Q150 176 138 206 Z" fill="${c}" opacity=".9"/>`];
    case "degrade": return ["", `<path d="M136 210 Q132 146 200 140 Q268 146 264 210 Q258 170 230 172 Q200 156 170 172 Q142 170 136 210 Z" fill="${c}"/>`];
    case "long": return [`<path d="M126 200 Q124 132 200 128 Q276 132 274 200 L282 392 Q240 408 200 404 Q160 408 118 392 Z" fill="${d}"/>`,
      `<path d="M134 230 Q128 146 200 140 Q272 146 266 230 Q258 186 236 172 Q206 192 168 178 Q142 196 134 230 Z" fill="${c}"/>`];
    case "carre": return [`<path d="M128 204 Q126 134 200 130 Q274 134 272 204 L276 300 Q240 312 200 310 Q160 312 124 300 Z" fill="${d}"/>`,
      `<path d="M136 220 Q130 146 200 142 Q270 146 264 220 Q262 190 250 184 L150 184 Q138 190 136 220 Z" fill="${c}"/>`];
    case "queue": return [`<path d="M250 170 Q320 190 300 300 Q292 360 262 390 Q290 320 262 220 Z" fill="${d}"/>`,
      `<path d="M134 214 Q130 148 200 144 Q270 148 266 214 Q252 176 200 174 Q148 176 134 214 Z" fill="${c}"/>`];
    case "chignon": return [`<circle cx="200" cy="140" r="36" fill="${d}"/>`,
      `<path d="M134 216 Q130 152 200 148 Q270 152 266 216 Q252 182 226 178 Q200 186 174 178 Q148 182 134 216 Z" fill="${c}"/>`];
    case "afro": return [`<circle cx="200" cy="196" r="104" fill="${d}"/><circle cx="130" cy="232" r="44" fill="${d}"/><circle cx="270" cy="232" r="44" fill="${d}"/>`,
      `<path d="M136 206 Q140 150 200 146 Q260 150 264 206 Q240 182 200 180 Q160 182 136 206 Z" fill="${c}"/>`];
    case "boucles": return [`<g fill="${d}"><circle cx="146" cy="200" r="30"/><circle cx="254" cy="200" r="30"/><circle cx="136" cy="250" r="26"/><circle cx="264" cy="250" r="26"/><circle cx="140" cy="296" r="22"/><circle cx="260" cy="296" r="22"/></g>`,
      `<g fill="${c}"><circle cx="160" cy="168" r="28"/><circle cx="200" cy="154" r="30"/><circle cx="240" cy="168" r="28"/><circle cx="142" cy="196" r="20"/><circle cx="258" cy="196" r="20"/></g>`];
    case "frises": return ["", `<g fill="${c}"><circle cx="164" cy="172" r="22"/><circle cx="200" cy="160" r="24"/><circle cx="236" cy="172" r="22"/><circle cx="146" cy="198" r="16"/><circle cx="254" cy="198" r="16"/></g>`];
    case "tresses": return [`<g fill="${d}"><rect x="122" y="180" width="30" height="210" rx="15"/><rect x="248" y="180" width="30" height="210" rx="15"/><rect x="140" y="190" width="26" height="190" rx="13"/><rect x="234" y="190" width="26" height="190" rx="13"/></g>`,
      `<path d="M134 214 Q130 148 200 144 Q270 148 266 214 Q252 176 200 174 Q148 176 134 214 Z" fill="${c}"/><path d="M160 150 L168 188 M200 144 L200 178 M240 150 L232 188" stroke="${d}" stroke-width="4"/>`];
    case "chauve": return ["", `<path d="M136 236 Q134 214 140 204 L150 206 Q146 222 148 240 Z" fill="${c}"/><path d="M264 236 Q266 214 260 204 L250 206 Q254 222 252 240 Z" fill="${c}"/>`];
    default: return ["", ""];
  }
}

// Haut du corps
function haut(type, c, c2, peau) {
  const d = c2 || c;
  const corps = `<path d="M140 300 Q200 286 260 300 Q282 420 272 556 Q200 572 128 556 Q118 420 140 300 Z" fill="${c}"/>`;
  switch (type) {
    case "sweat": return corps + `<path d="M150 470 L250 470 L246 528 L154 528 Z" fill="${d}" opacity=".6"/>
      <path d="M168 296 Q200 330 232 296" stroke="${d}" stroke-width="14" fill="none" stroke-linecap="round"/>
      <rect x="186" y="318" width="5" height="60" rx="2" fill="#fff"/><rect x="209" y="318" width="5" height="60" rx="2" fill="#fff"/>`;
    case "pull": return corps + `<path d="M172 298 Q200 322 228 298" stroke="${d}" stroke-width="12" fill="none"/>
      <path d="M134 540 Q200 556 266 540" stroke="${d}" stroke-width="12" fill="none"/>`;
    case "gilet": return `<path d="M176 298 L224 298 L230 556 L170 556 Z" fill="${d}"/>` +
      `<path d="M140 300 Q170 292 182 298 L176 562 Q150 560 128 556 Q118 420 140 300 Z" fill="${c}"/><path d="M260 300 Q230 292 218 298 L224 562 Q250 560 272 556 Q282 420 260 300 Z" fill="${c}"/>
      <circle cx="186" cy="380" r="5" fill="#fff"/><circle cx="186" cy="430" r="5" fill="#fff"/><circle cx="186" cy="480" r="5" fill="#fff"/>`;
    case "chemise": return corps + `<path d="M180 296 L200 330 L220 296 L232 312 L200 340 L168 312 Z" fill="#fff" opacity=".85"/>
      <line x1="200" y1="340" x2="200" y2="550" stroke="${d}" stroke-width="4"/><circle cx="200" cy="380" r="4" fill="#fff"/><circle cx="200" cy="430" r="4" fill="#fff"/><circle cx="200" cy="480" r="4" fill="#fff"/>`;
    case "tshirt": return corps + `<path d="M176 298 Q200 318 224 298" stroke="${d}" stroke-width="8" fill="none"/>
      <rect x="168" y="380" width="64" height="54" rx="10" fill="${d}" opacity=".5"/>`;
    case "costume": case "tailleur": return corps + `<path d="M178 298 L222 298 L214 420 L200 436 L186 420 Z" fill="${type === "costume" ? "#ffffff" : "#f4efe6"}"/>
      ${type === "costume" ? `<path d="M194 306 L206 306 L210 400 L200 416 L190 400 Z" fill="#8a8f9c"/>` : `<circle cx="200" cy="330" r="7" fill="#e6b33a"/>`}
      <path d="M178 298 L200 380 L160 330 Z" fill="${d}"/><path d="M222 298 L200 380 L240 330 Z" fill="${d}"/>
      <circle cx="200" cy="470" r="5" fill="${d}"/><circle cx="200" cy="510" r="5" fill="${d}"/>`;
    default: return corps;
  }
}

function personne(id, o = {}) {
  const [peau, peauD] = PEAU[o.peau || "claire"];
  const [hDos, hFront] = cheveux(o.cheveux || "court", o.cCheveux || "#2a1a12", o.cCheveux2);
  const cHaut = o.cHaut || "#ff6b4a", cHaut2 = o.cHaut2 || "#e04f30";
  const bas = o.cBas || "#2b4c7e", chauss = o.cChauss || "#ffffff";
  const jambe = (x, sx) => o.jupe
    ? `<rect x="${x + 6}" y="600" width="30" height="122" rx="14" fill="${o.collant || peauD}"/><ellipse cx="${sx}" cy="730" rx="28" ry="12" fill="${chauss === "#ffffff" ? INK : chauss}"/>`
    : `<rect x="${x}" y="520" width="42" height="205" rx="18" fill="${bas}"/>
      <path d="M${x - 14} 712 Q${x + 16} 700 ${x + 44} 712 L${x + 44} 738 L${x - 14} 738 Z" fill="${chauss}"/><rect x="${x - 14}" y="732" width="58" height="8" rx="3" fill="rgba(0,0,0,.18)"/>`;
  const manche = (x, cote) => `
    <g id="${id}-b${cote}">
      <rect x="${x}" y="306" width="46" height="196" rx="23" fill="${o.haut === "gilet" ? cHaut : cHaut}"/>
      <rect x="${x}" y="478" width="46" height="22" rx="10" fill="${cHaut2}"/>
      ${cote === "d" && o.tel !== false ? `<g id="${id}-tel"><rect x="228" y="468" width="46" height="84" rx="10" fill="${INK}"/><rect id="${id}-ecran" x="233" y="474" width="36" height="70" rx="6" fill="#7fb2ff"/></g>` : ""}
      <circle cx="${x + 23}" cy="518" r="22" fill="${peau}"/>
    </g>`;
  return `<svg class="perso-svg" viewBox="0 0 400 760" width="100%" overflow="visible" aria-hidden="true" focusable="false">
  <ellipse cx="200" cy="745" rx="100" ry="13" fill="rgba(0,0,0,.2)"/>
  <g id="${id}-corps">
    <g id="${id}-jg">${jambe(160, 176)}</g>
    <g id="${id}-jd">${jambe(198, 226)}</g>
    ${o.jupe ? `<path d="M132 540 L268 540 L292 640 Q200 660 108 640 Z" fill="${o.jupe}"/>` : ""}
    ${haut(o.haut || "sweat", cHaut, cHaut2, peau)}
    ${manche(124, "g")}
    ${manche(230, "d")}
    <g id="${id}-tete">
      ${hDos}
      <rect x="185" y="268" width="30" height="40" rx="10" fill="${peauD}"/>
      <circle cx="200" cy="226" r="64" fill="${peau}"/>
      <circle cx="136" cy="232" r="14" fill="${peau}"/><circle cx="264" cy="232" r="14" fill="${peau}"/>
      ${o.boucles ? `<circle cx="134" cy="252" r="6" fill="#e6b33a"/><circle cx="266" cy="252" r="6" fill="#e6b33a"/>` : ""}
      ${visage(id, peauD, o)}
      ${hFront}
      ${o.lunettes ? `<g fill="none" stroke="${o.lunettes === true ? INK : o.lunettes}" stroke-width="5"><circle cx="178" cy="224" r="20"/><circle cx="222" cy="224" r="20"/><path d="M198 222 L202 222"/></g>` : ""}
    </g>
  </g>
</svg>`;
}

// La distribution : chaque vidéo a son personnage principal (héros), un ou une élue, et un second personnage.
const CAST = {
  lea:     { peau: "rosee", cheveux: "queue", cCheveux: "#b5562a", cCheveux2: "#9c4520", haut: "sweat", cHaut: "#6c5ce7", cHaut2: "#5546c9", cBas: "#2b4c7e", cils: true, boucles: true },
  moussa:  { peau: "foncee", cheveux: "frises", cCheveux: "#1a1210", haut: "sweat", cHaut: "#f2b53a", cHaut2: "#d39a22", cBas: "#3a3f4b" },
  jeanne:  { peau: "claire", cheveux: "chignon", cCheveux: "#d9d6d0", cCheveux2: "#c4c0b8", haut: "gilet", cHaut: "#8e5aa8", cHaut2: "#f4efe6", jupe: "#3e4a6b", age: true, lunettes: "#8a6d3b", sourcils: "#b9b3a8", cils: true },
  sacha:   { peau: "mate", cheveux: "degrade", cCheveux: "#2a8f7b", haut: "sweat", cHaut: "#3ecfb2", cHaut2: "#2aa892", cBas: "#1d1b3a", boucles: true },
  karim:   { peau: "olive", cheveux: "boucles", cCheveux: "#1d1410", haut: "chemise", cHaut: "#2f6fd6", cHaut2: "#1f55aa", cBas: "#2d2a26", barbe: "#2a1d16" },
  awa:     { peau: "ebene", cheveux: "afro", cCheveux: "#17100c", haut: "pull", cHaut: "#2e9d62", cHaut2: "#22804e", cBas: "#2b3a55", cils: true, boucles: true },
  bernard: { peau: "claire", cheveux: "chauve", cCheveux: "#cfcac2", haut: "pull", cHaut: "#a0522d", cHaut2: "#864220", cBas: "#4a4f5c", age: true, barbe: "#d9d4cc", lunettes: true, sourcils: "#c4beb4" },
  linh:    { peau: "mate", cheveux: "carre", cCheveux: "#111018", haut: "tshirt", cHaut: "#ff8fab", cHaut2: "#e86b8c", cBas: "#2b4c7e", cils: true },
  ines:    { peau: "brune", cheveux: "tresses", cCheveux: "#1d1410", haut: "sweat", cHaut: "#ff6b4a", cHaut2: "#e04f30", cBas: "#334155", cils: true, boucles: true },
  thomas:  { peau: "claire", cheveux: "court", cCheveux: "#6b4a2b", haut: "chemise", cHaut: "#e9e4d8", cHaut2: "#c9c2b0", cBas: "#2b3a55", lunettes: true },
  fatima:  { peau: "olive", cheveux: "long", cCheveux: "#2a1a12", cCheveux2: "#22150f", haut: "pull", cHaut: "#c0392b", cHaut2: "#9e2c20", cBas: "#2b2b38", age: true, cils: true, sourcils: "#3a2a20" },
  // élus et élues (costume ou tailleur neutres)
  eluA: { peau: "claire", cheveux: "degrade", cCheveux: "#4a3426", haut: "costume", cHaut: "#2f3b52", cHaut2: "#222b3d", cBas: "#222b3d", cChauss: "#1d1b2e" },
  eluB: { peau: "ebene", cheveux: "chignon", cCheveux: "#17100c", haut: "tailleur", cHaut: "#3d4f7a", cHaut2: "#2c3b5e", jupe: "#2c3b5e", cils: true, boucles: true },
  eluC: { peau: "olive", cheveux: "court", cCheveux: "#1d1410", haut: "costume", cHaut: "#3a3a46", cHaut2: "#2a2a34", cBas: "#2a2a34", cChauss: "#1d1b2e", barbe: "#2a1d16" },
  eluD: { peau: "rosee", cheveux: "carre", cCheveux: "#c9b28a", haut: "tailleur", cHaut: "#5b4a6e", cHaut2: "#463857", cBas: "#463857", cChauss: "#1d1b2e", cils: true, age: true, lunettes: true },
  eluE: { peau: "foncee", cheveux: "rase", cCheveux: "#1a1210", haut: "costume", cHaut: "#2f3b52", cHaut2: "#222b3d", cBas: "#222b3d", cChauss: "#1d1b2e" },
};
let n = 0;
// svg('lea') ou svg('lea', { tel: false }) : identifiants uniques pour pouvoir en afficher plusieurs.
function svg(nom, o = {}) { n += 1; return personne('pz' + n, Object.assign({}, CAST[nom] || CAST.lea, o)); }
// tete('jeanne') : le même dessin cadré sur le visage (petites pastilles).
function tete(nom, o = {}) { return svg(nom, Object.assign({ tel: false }, o)).replace('viewBox="0 0 400 760"', 'viewBox="96 104 208 208"').replace(' overflow="visible"', ''); }
window.PERSO = { personne, CAST, PEAU, svg, tete };
})();
