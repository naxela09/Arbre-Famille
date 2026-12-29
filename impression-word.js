// ======================================================================
// Impression de l'arbre en document Word
// ----------------------------------------------------------------------
// - Les ancêtres directs sont inclus automatiquement, jusqu'au nombre de
//   générations choisi.
//   Les ancêtres encore plus lointains peuvent être ajoutés sous forme de liste.
// - On choisit, dans l'écran d'impression, les autres personnes à
//   ajouter : descendants, frères et sœurs, oncles, conjoints…
//   Ces marques restent uniquement sur cet appareil (localStorage).
// - On choisit la personne au centre du cercle (l'arbre montre alors ses
//   ancêtres), ou toute la famille avec les branches (les 8 lignes) à inclure.
// - Le document Word contient : en couverture l'arbre en cercle (roue des
//   ancêtres), puis une page A4 par personne, comme la fiche de l'app.
// Ce fichier est chargé AVANT app.js : il ne fait que définir des fonctions,
// les constantes de app.js (PAPER, INK, ARBRES…) ne sont lues qu'à l'usage.
// ======================================================================

const IMPR_JSZIP_URL = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
const IMPR_APERCU_URL = "https://cdn.jsdelivr.net/npm/docx-preview@0.4.1/dist/docx-preview.min.js";
const IMPR_CLE_MARQUES = "arbre_impression_marques";
const IMPR_CLE_LIGNES = "arbre_impression_lignes";
const IMPR_CLE_RACINE = "arbre_impression_racine";
const IMPR_CLE_GENERATIONS = "arbre_impression_generations";
const IMPR_GENERATIONS_DEFAUT = 5; // anneaux autour du centre (parents = 1, grands-parents = 2…)
const IMPR_CLE_SEXES = "arbre_impression_sexes";
const IMPR_CERCLE_MAX = 6; // au-delà, les noms du cercle sont illisibles sur une page A4
const IMPR_GENERATIONS_LIMITE = 40; // garde-fou (numéros Sosa exacts jusqu'à 2^53)
const IMPR_CLE_LISTE = "arbre_impression_liste";
const IMPR_DOCX_URL = "https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js";
// Les 8 lignes, dans l'ordre des numéros d'ancêtres (Sosa 8 à 15) :
// pour chaque grand-parent (Sosa 4 à 7), la ligne de son père puis celle de sa mère.
const IMPR_GROUPES = [["bareau_pere", "bareau_mere"], ["baranowski_pere", "baranowski_mere"], ["monsigny_pere", "monsigny_mere"], ["pillon_pere", "pillon_mere"]];
const IMPR_TOUTES_LIGNES = IMPR_GROUPES.flat();
const IMPR_ETOILE_FOND = "#F3D98B";
const IMPR_ETOILE_BORD = "#8B6F47";

// ---------- Personnes ajoutées (uniquement sur cet appareil) ----------
let imprMarquesCache = null;
const imprAbonnes = new Set();
function lireMarquesImpression() {
  if (imprMarquesCache) return imprMarquesCache;
  let ids = [];
  try {
    const v = JSON.parse(window.localStorage.getItem(IMPR_CLE_MARQUES) || "[]");
    if (Array.isArray(v)) ids = v.filter((x) => typeof x === "string");
  } catch (e) { /* stockage indisponible : aucune marque */ }
  imprMarquesCache = new Set(ids);
  return imprMarquesCache;
}
function ecrireMarquesImpression(ensemble) {
  imprMarquesCache = new Set(ensemble);
  try { window.localStorage.setItem(IMPR_CLE_MARQUES, JSON.stringify([...imprMarquesCache])); } catch (e) { /* ignoré */ }
  imprAbonnes.forEach((f) => f());
}
function estMarqueImpression(id) { return lireMarquesImpression().has(id); }
function basculerMarqueImpression(id) {
  const s = new Set(lireMarquesImpression());
  if (s.has(id)) s.delete(id); else s.add(id);
  ecrireMarquesImpression(s);
}
function useMarquesImpression() {
  const [, forcer] = React.useState(0);
  React.useEffect(() => {
    const f = () => forcer((n) => n + 1);
    imprAbonnes.add(f);
    return () => { imprAbonnes.delete(f); };
  }, []);
  return lireMarquesImpression();
}
function imprLireLignes() {
  try {
    const v = JSON.parse(window.localStorage.getItem(IMPR_CLE_LIGNES) || "null");
    if (Array.isArray(v)) return v.filter((c) => IMPR_TOUTES_LIGNES.includes(c));
  } catch (e) { /* ignoré */ }
  return [...IMPR_TOUTES_LIGNES];
}
function imprEcrireLignes(lignes) {
  try { window.localStorage.setItem(IMPR_CLE_LIGNES, JSON.stringify(lignes)); } catch (e) { /* ignoré */ }
}

// Personne au centre du cercle (null = toute la famille).
function imprLireRacine() {
  try { return window.localStorage.getItem(IMPR_CLE_RACINE) || null; } catch (e) { return null; }
}
function imprEcrireRacine(id) {
  try { if (id) window.localStorage.setItem(IMPR_CLE_RACINE, id); else window.localStorage.removeItem(IMPR_CLE_RACINE); } catch (e) { /* ignoré */ }
}

function imprLireGenerations() {
  try {
    const n = parseInt(window.localStorage.getItem(IMPR_CLE_GENERATIONS), 10);
    if (n >= 1 && n <= IMPR_GENERATIONS_LIMITE) return n;
  } catch (e) { /* ignoré */ }
  return IMPR_GENERATIONS_DEFAUT;
}
function imprEcrireGenerations(n) {
  try { window.localStorage.setItem(IMPR_CLE_GENERATIONS, String(n)); } catch (e) { /* ignoré */ }
}

// Liste des ancêtres plus lointains : oui par défaut.
function imprLireListe() {
  try { return window.localStorage.getItem(IMPR_CLE_LISTE) !== "non"; } catch (e) { return true; }
}
function imprEcrireListe(oui) {
  try { window.localStorage.setItem(IMPR_CLE_LISTE, oui ? "oui" : "non"); } catch (e) { /* ignoré */ }
}
// Homme (H) / femme (F), choisi à la main quand les données ne le disent pas.
function imprLireSexes() {
  try {
    const v = JSON.parse(window.localStorage.getItem(IMPR_CLE_SEXES) || "{}");
    if (v && typeof v === "object" && !Array.isArray(v)) return v;
  } catch (e) { /* ignoré */ }
  return {};
}
function imprEcrireSexes(v) {
  try { window.localStorage.setItem(IMPR_CLE_SEXES, JSON.stringify(v)); } catch (e) { /* ignoré */ }
}

// ---------- Petits outils ----------
function imprGen(s) { let g = 0; while (s > 1) { s = Math.floor(s / 2); g++; } return g; }
// Lignes (parmi les 8) situées « au-dessus » d'une case Sosa.
function imprLignesDeSlot(s) {
  const g = imprGen(s);
  if (g >= 3) return [IMPR_TOUTES_LIGNES[Math.floor(s / Math.pow(2, g - 3)) - 8]];
  const n = Math.pow(2, 3 - g);
  const debut = s * n - 8;
  return IMPR_TOUTES_LIGNES.slice(debut, debut + n);
}
function imprHex(c) { return String(c || "#000000").replace("#", "").toUpperCase(); }
function imprMelanger(c1, c2, t) {
  const a = imprHex(c1), b = imprHex(c2);
  const v = (x, i) => parseInt(x.slice(i, i + 2), 16);
  const m = [0, 2, 4].map((i) => Math.round(v(a, i) * (1 - t) + v(b, i) * t).toString(16).padStart(2, "0"));
  return "#" + m.join("");
}
function imprAnneesCourtes(p) {
  const n = p?.naissance?.annee, d = p?.deces?.annee;
  if (n && d) return `${n}–${d}`;
  if (n) return `né(e) ${n}`;
  if (d) return `† ${d}`;
  return "";
}
function imprInitiales(p) { return `${(p.prenom || "?")[0] || "?"}${(p.nom || "")[0] || ""}`; }
function imprExtraireAnnee(txt) { const m = String(txt || "").match(/(\d{4})/); return m ? parseInt(m[1], 10) : null; }
function imprTrierParAnnee(a, b) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

// ---------- Modèle : qui va où dans le cercle, quelles fiches ----------
function imprConstruireModele({ personnes, modifications, marques, lignes, racineId, generations, sexes, liste }) {
  const parId = new Map();
  (personnes || []).forEach((p) => { if (p && !p.supprime) parId.set(p.id, p); });
  // Ancêtres au-delà des 6 générations du diagramme (« Voyage dans le temps »).
  if (typeof LIGNES_COMPLETES !== "undefined") {
    Object.values(LIGNES_COMPLETES).forEach((pool) => Object.values(pool || {}).forEach((base) => {
      if (!base) return;
      const connu = parId.get(base.id);
      if (connu) {
        // Au bord du diagramme, les parents ne sont indiqués que dans LIGNES_COMPLETES :
        // on complète le lien (sauf s'il a été modifié dans l'app), sinon l'arbre s'arrête là.
        const modif = (modifications && modifications[base.id]) || {};
        const ajout = {};
        ["pereId", "mereId"].forEach((c) => { if (!connu[c] && base[c] && modif[c] === undefined) ajout[c] = base[c]; });
        if (Object.keys(ajout).length) parId.set(base.id, { ...connu, ...ajout });
        return;
      }
      const f = modifications && modifications[base.id] ? { ...base, ...modifications[base.id] } : base;
      if (f.supprime) return;
      parId.set(f.id, f.generation !== undefined ? f : { ...f, generation: 7 });
    }));
  }
  const tous = [...parId.values()];
  const trouverP = (id) => (id ? parId.get(id) || trouverOuFabriquerPersonne(tous, id) : null);
  const lignesSet = new Set(lignes);

  const sosa = new Map(); // numéro Sosa -> id
  const sosasDe = new Map(); // id -> [numéros]
  const poser = (s, id) => { sosa.set(s, id); if (!sosasDe.has(id)) sosasDe.set(id, []); sosasDe.get(id).push(s); };
  IMPR_GROUPES.forEach((paire, i) => {
    const racine = ARBRES_GRAPHIQUES[paire[0]]?.racineId;
    if (racine && parId.has(racine)) poser(4 + i, racine);
  });
  // Si les parents / la personne centrale ont été ajoutés dans l'app, on les utilise.
  const enfantDirect = (a, b) => (a && b ? tous.find((k) => k.pereId === a && k.mereId === b && !k.estFratrie) : null);
  const pereC = enfantDirect(sosa.get(4), sosa.get(5));
  const mereC = enfantDirect(sosa.get(6), sosa.get(7));
  if (pereC) poser(2, pereC.id);
  if (mereC) poser(3, mereC.id);
  const centre = pereC && mereC ? enfantDirect(pereC.id, mereC.id) : null;
  if (centre) poser(1, centre.id);
  const file = [...sosa.entries()].filter(([s]) => s >= 4);
  while (file.length) {
    const [s, id] = file.shift();
    const p = parId.get(id);
    if (!p || imprGen(s) >= IMPR_GENERATIONS_LIMITE) continue;
    [[p.pereId, 2 * s], [p.mereId, 2 * s + 1]].forEach(([pid, ps]) => {
      if (pid && parId.has(pid)) { poser(ps, pid); file.push([ps, pid]); }
    });
  }

  const poids = (s) => imprLignesDeSlot(s).filter((l) => lignesSet.has(l)).length;
  const lignesPersonne = (id, prof) => {
    const res = new Set();
    (sosasDe.get(id) || []).forEach((s) => imprLignesDeSlot(s).forEach((l) => res.add(l)));
    if (res.size || prof > 3) return [...res];
    const p = trouverP(id);
    if (!p) return [];
    [p.pereId, p.mereId].forEach((pid) => { if (pid) lignesPersonne(pid, prof + 1).forEach((l) => res.add(l)); });
    if (!res.size) (p.mariages || []).forEach((m) => { if (m.partnerId) lignesPersonne(m.partnerId, 4).forEach((l) => res.add(l)); });
    if (!res.size) tous.forEach((k) => { if (k.pereId === id || k.mereId === id) lignesPersonne(k.id, 4).forEach((l) => res.add(l)); });
    if (!res.size && p._arbreKey) {
      const obj = {}; parId.forEach((v, k) => { obj[k] = v; });
      const cle = calculerCleGraphiqueRecursif(id, p._arbreKey, obj, 0);
      if (cle && IMPR_TOUTES_LIGNES.includes(cle)) res.add(cle);
      else { res.add(`${p._arbreKey}_pere`); res.add(`${p._arbreKey}_mere`); }
    }
    return [...res];
  };

  const racine = racineId ? parId.get(racineId) : null;
  if (racine) return imprModeleDepuisRacine({ racine, parId, tous, trouverP, marques, lignesPersonne, generations, sexes, liste });

  // Ancêtres directs des branches choisies, jusqu'à la génération voulue.
  const ancetres = [...sosa.keys()].filter((s) => poids(s) > 0);
  const generationsMax = Math.max(2, ...ancetres.map(imprGen));
  const limite = Math.min(Math.max(2, generations || IMPR_GENERATIONS_DEFAUT), generationsMax);
  const slots = ancetres.filter((s) => imprGen(s) <= limite);
  const ancetresIds = new Set(slots.map((s) => sosa.get(s)));

  // Personnes ajoutées en plus (un ancêtre plus lointain que la limite a sa fiche, mais pas de case).
  const autres = [];
  const comptesParLigne = {};
  let horsBranches = 0;
  [...marques].forEach((id) => {
    const p = trouverP(id);
    if (!p || ancetresIds.has(id)) return;
    const lp = lignesPersonne(id, 0);
    lp.forEach((l) => { comptesParLigne[l] = (comptesParLigne[l] || 0) + 1; });
    if (lp.some((l) => lignesSet.has(l))) autres.push(p);
    else horsBranches++;
  });

  // Cases à afficher : les ancêtres + le chemin qui les relie au centre.
  const inclus = new Set();
  const D = Math.min(liste ? generationsMax : limite, IMPR_CERCLE_MAX); // anneaux dessinés
  ancetres.filter((s) => imprGen(s) <= D).forEach((t) => { let s = t; while (s >= 1) { inclus.add(s); s = Math.floor(s / 2); } });

  // Ordre des fiches : ancêtres par numéro Sosa, puis les autres par ligne et année.
  const vus = new Set();
  const fiches = [];
  [...slots].sort((a, b) => a - b).forEach((s) => {
    const id = sosa.get(s);
    if (!vus.has(id)) { vus.add(id); fiches.push(trouverP(id)); }
  });
  const rangLigne = (p) => Math.min(99, ...lignesPersonne(p.id, 0).map((l) => IMPR_TOUTES_LIGNES.indexOf(l)).filter((i) => i >= 0));
  autres.sort((a, b) => rangLigne(a) - rangLigne(b) || imprTrierParAnnee(a.naissance?.annee ?? null, b.naissance?.annee ?? null));
  autres.forEach((p) => { if (!vus.has(p.id)) { vus.add(p.id); fiches.push(p); } });

  const lointains = liste ? imprListerLointains({ sosa, slots: ancetres, limite, ancetresIds, trouverP }) : [];
  return { sosa, inclus, ancetresIds, generationsMax, limite, lointains, D, poids, lignes: IMPR_TOUTES_LIGNES.filter((l) => lignesSet.has(l)), fiches, autres, horsBranches, comptesParLigne, trouverP, tous, centre };
}

// ---------- Lien de parenté avec la personne centrale ----------
// Le sexe n'est connu que pour les pères et mères des données ; sinon on utilise le choix
// fait à l'écran, ou les deux formes (« Oncle / Tante »). On ne devine jamais d'après le prénom.
function imprCreerParente({ racine, parId, tous, sosasDe, conjoints, sexes }) {
  const peres = new Set(), meres = new Set();
  tous.forEach((k) => { if (k.pereId) peres.add(k.pereId); if (k.mereId) meres.add(k.mereId); });
  const sexeConnu = (id) => (peres.has(id) ? "H" : meres.has(id) ? "F" : null);
  const sexeDe = (id) => sexeConnu(id) || (sexes && (sexes[id] === "H" || sexes[id] === "F") ? sexes[id] : null);
  const arriere = (n) => "arrière-".repeat(Math.max(0, n));
  const maj = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  // Distances (en générations) entre une personne et chacun de ses ancêtres, elle-même comprise.
  const remonter = (id) => {
    const d = new Map([[id, 0]]);
    const file = [id];
    while (file.length) {
      const x = file.shift();
      const p = parId.get(x);
      if (!p || d.get(x) >= IMPR_GENERATIONS_LIMITE) continue;
      [p.pereId, p.mereId].forEach((y) => { if (y && !d.has(y)) { d.set(y, d.get(x) + 1); file.push(y); } });
    }
    return d;
  };
  const distRacine = remonter(racine.id);
  // a = générations de la personne centrale à l'ancêtre commun, b = de l'autre personne à cet ancêtre.
  const lienDeSang = (id) => {
    let m = null;
    remonter(id).forEach((b, x) => {
      const a = distRacine.get(x);
      if (a !== undefined && (!m || a + b < m.a + m.b || (a + b === m.a + m.b && a < m.a))) m = { a, b, commun: x };
    });
    if (!m) {
      fratrieDe(tous, parId.get(id) || {}).forEach((g) => {
        const a = distRacine.get(g.id);
        if (a !== undefined && (!m || a + 1 < m.a)) m = { a: a + 1, b: 1, commun: null, viaFratrie: g.id };
      });
    }
    return m;
  };
  const cotes = (id) => {
    const c = new Set((sosasDe.get(id) || []).filter((s) => s > 1).map((s) => { while (s > 3) s = Math.floor(s / 2); return s; }));
    return c.size === 1 ? (c.has(2) ? "paternel" : "maternel") : c.size === 2 ? "deux" : null;
  };
  const precisionCote = (c) => (c === "deux" ? "côtés paternel et maternel" : c ? `côté ${c}` : null);

  const nommerSang = (id, l) => {
    const sx = sexeDe(id);
    const t = (h, f, neutre) => (sx === "H" ? h : sx === "F" ? f : neutre || `${h} / ${f}`);
    const { a, b } = l;
    const cote = a >= 2 ? cotes(l.commun || l.viaFratrie) : null;
    if (b === 0) {
      if (a === 1) return { lien: t("père", "mère") };
      if (a === 2 && cote && cote !== "deux") return { lien: t(`grand-père ${cote}`, `grand-mère ${cote}le`) };
      if (a <= 5) return { lien: t(`${arriere(a - 2)}grand-père`, `${arriere(a - 2)}grand-mère`), precision: precisionCote(cote) };
      return { lien: `ancêtre à la ${a}e génération`, precision: precisionCote(cote) };
    }
    if (a === 0) {
      if (b === 1) return { lien: t("fils", "fille", "enfant") };
      return { lien: t(`${arriere(b - 2)}petit-fils`, `${arriere(b - 2)}petite-fille`, `${arriere(b - 2)}petit-enfant`) };
    }
    if (a === 1 && b === 1) {
      const p = parId.get(id);
      const memePere = p.pereId && p.pereId === racine.pereId, memeMere = p.mereId && p.mereId === racine.mereId;
      if (memePere && !memeMere) return { lien: t("demi-frère", "demi-sœur"), precision: "par le père" };
      if (memeMere && !memePere) return { lien: t("demi-frère", "demi-sœur"), precision: "par la mère" };
      return { lien: t("frère", "sœur") };
    }
    if (a === 1) return b === 2 ? { lien: t("neveu", "nièce") } : { lien: t(`${arriere(b - 3)}petit-neveu`, `${arriere(b - 3)}petite-nièce`) };
    if (b === 1) return { lien: a === 2 ? t("oncle", "tante") : t(`${arriere(a - 3)}grand-oncle`, `${arriere(a - 3)}grand-tante`), precision: precisionCote(cote) };
    if (a === 2 && b === 2) return { lien: t("cousin germain", "cousine germaine"), precision: precisionCote(cote) };
    const c = l.commun && parId.get(l.commun);
    return { lien: t("cousin", "cousine"), precision: c ? `ancêtre commun : ${c.prenom || ""} ${c.nom || ""}`.trim() : null };
  };

  const nomCourt = (p) => `${(p.prenom || "").trim().split(/\s+/)[0]} ${(p.nom || "").trim()}`.trim();
  const de = (nom) => (/^[aeiouyhœæ]/i.test(nom.normalize("NFD")) ? `d'${nom}` : `de ${nom}`);

  const calculer = (id) => {
    if (id === racine.id) return { court: "Personne au centre de l'arbre", complet: "Personne au centre de l'arbre", sexeUtile: false };
    const sx = sexeDe(id);
    const t = (h, f, neutre) => (sx === "H" ? h : sx === "F" ? f : neutre || `${h} / ${f}`);
    let res = null;
    const sang = lienDeSang(id);
    if (sang) res = nommerSang(id, sang);
    else {
      let m = null;
      const p = parId.get(id);
      if (p) conjoints(p).forEach((y) => { const l = lienDeSang(y); if (l && (!m || l.a + l.b < m.l.a + m.l.b)) m = { y, l }; });
      if (!m) return null;
      const { a, b } = m.l;
      const conjoint = t("conjoint", "conjointe", "conjoint(e)");
      if (a === 0 && b === 0) res = { lien: conjoint };
      else if (a === 0 && b === 1) res = { lien: t("gendre", "belle-fille") };
      else if (a === 1 && b === 0) res = { lien: t("beau-père", "belle-mère"), precision: `${conjoint} ${de(nomCourt(parId.get(m.y)))}` };
      else if (a === 1 && b === 1) res = { lien: t("beau-frère", "belle-sœur") };
      else if (a === 2 && b === 1) res = { lien: t("oncle par alliance", "tante par alliance") };
      else {
        const l = nommerSang(m.y, m.l).lien;
        const texte = `${conjoint} ${de(nomCourt(parId.get(m.y)))}`;
        return { court: maj(texte), complet: `${maj(texte)}, ${l} ${de(nomCourt(racine))}`, sexeUtile: !sexeConnu(id) };
      }
    }
    const fin = res.precision ? ` (${res.precision})` : "";
    return { court: maj(res.lien) + fin, complet: `${maj(res.lien)} ${de(nomCourt(racine))}${fin}`, sexeUtile: !sexeConnu(id) && !/^ancêtre/.test(res.lien) };
  };
  const cache = new Map();
  return (id) => { if (!cache.has(id)) cache.set(id, calculer(id)); return cache.get(id); };
}

// Variante : le cercle part d'une personne choisie (Sosa 1) et montre ses ancêtres.
function imprModeleDepuisRacine({ racine, parId, tous, trouverP, marques, lignesPersonne, generations, sexes, liste }) {
  const sosa = new Map([[1, racine.id]]);
  const sosasDe = new Map([[racine.id, [1]]]);
  const file = [[1, racine.id]];
  while (file.length) {
    const [s, id] = file.shift();
    const p = parId.get(id);
    if (!p || imprGen(s) >= IMPR_GENERATIONS_LIMITE) continue;
    [[p.pereId, 2 * s], [p.mereId, 2 * s + 1]].forEach(([pid, ps]) => {
      if (!pid || !parId.has(pid)) return;
      sosa.set(ps, pid);
      if (!sosasDe.has(pid)) sosasDe.set(pid, []);
      sosasDe.get(pid).push(ps);
      file.push([ps, pid]);
    });
  }

  const generationsMax = Math.max(1, ...[...sosa.keys()].map(imprGen));
  const limite = Math.min(Math.max(1, generations || IMPR_GENERATIONS_DEFAUT), generationsMax);
  const slots = [...sosa.keys()].filter((s) => imprGen(s) <= limite).sort((a, b) => a - b);
  const ancetresIds = new Set(slots.map((s) => sosa.get(s)));

  // Personnes ajoutées en plus : descendants, frères et sœurs, oncles, cousins… et conjoints.
  const monte = (id, test, prof) => {
    const p = id && prof < IMPR_GENERATIONS_LIMITE ? parId.get(id) : null;
    return !!p && [p.pereId, p.mereId].some((x) => x && (test(x) || monte(x, test, prof + 1)));
  };
  const parent = (id) => sosasDe.has(id) || monte(id, (x) => sosasDe.has(x), 0)
    || fratrieDe(tous, parId.get(id) || {}).some((g) => sosasDe.has(g.id));
  const conjoints = (p) => [
    ...(p.mariages || []).map((m) => m.partnerId),
    ...tous.filter((k) => (k.mariages || []).some((m) => m.partnerId === p.id)).map((k) => k.id),
    ...tous.filter((k) => k.pereId === p.id || k.mereId === p.id).map((k) => (k.pereId === p.id ? k.mereId : k.pereId)),
  ].filter((id) => id && parId.has(id));

  const autres = [];
  let horsBranches = 0;
  [...marques].forEach((id) => {
    const p = trouverP(id);
    if (!p || ancetresIds.has(id)) return;
    if (parent(id) || conjoints(p).some(parent)) autres.push(p);
    else horsBranches++;
  });

  const D = Math.min(liste ? generationsMax : limite, IMPR_CERCLE_MAX); // anneaux dessinés
  const inclus = new Set([...sosa.keys()].filter((s) => imprGen(s) <= D));
  const lointains = liste ? imprListerLointains({ sosa, slots: [...sosa.keys()], limite, ancetresIds, trouverP }) : [];
  const fiches = [...ancetresIds].map(trouverP);
  autres.sort((a, b) => imprTrierParAnnee(a.naissance?.annee ?? null, b.naissance?.annee ?? null));
  fiches.push(...autres);

  // Couleurs des 8 lignes de l'app ; une case sans personne connue prend celle de son descendant.
  const lignesDe = new Map();
  const lignesDuSlot = (s) => {
    while (!sosa.has(s)) s = Math.floor(s / 2);
    const id = sosa.get(s);
    if (!lignesDe.has(id)) lignesDe.set(id, lignesPersonne(id, 0));
    return lignesDe.get(id);
  };
  const couleurSlot = (s) => {
    const ls = lignesDuSlot(s);
    if (ls.length === 1) return LIGNES_HUIT_COULEURS[ls[0]] || PAPER_DARK;
    if (ls.length === 2) return imprMelanger(LIGNES_HUIT_COULEURS[ls[0]], LIGNES_HUIT_COULEURS[ls[1]], 0.5);
    return "#E8DCCB";
  };
  const presentes = new Set();
  inclus.forEach((s) => { if (s > 1 || inclus.size === 1) lignesDuSlot(s).forEach((l) => presentes.add(l)); });

  return { racine, sosa, inclus, ancetresIds, generationsMax, limite, lointains, D, poids: () => 1, couleurSlot, lignes: IMPR_TOUTES_LIGNES.filter((l) => presentes.has(l)), fiches, autres, horsBranches, comptesParLigne: {}, trouverP, tous, centre: racine, parente: imprCreerParente({ racine, parId, tous, sosasDe, conjoints, sexes }) };
}

// ---------- Liste des ancêtres plus lointains (au-delà des fiches) ----------
// Une entrée numérotée par personne, par génération puis dans l'ordre du cercle.
function imprListerLointains({ sosa, slots, limite, ancetresIds, trouverP }) {
  const vus = new Set();
  const liste = [];
  slots.filter((s) => imprGen(s) > limite).sort((a, b) => a - b).forEach((s) => {
    const id = sosa.get(s);
    if (vus.has(id) || ancetresIds.has(id)) return;
    vus.add(id);
    liste.push({ numero: liste.length + 1, slot: s, gen: imprGen(s), personne: trouverP(id) });
  });
  const numeros = new Map(liste.map((e) => [e.personne.id, e.numero]));
  liste.forEach((e) => {
    const parent = (id) => {
      const p = id ? trouverP(id) : null;
      return p ? `${p.prenom || ""} ${p.nom || ""}`.trim() + (numeros.has(id) ? ` (n° ${numeros.get(id)})` : "") : null;
    };
    const nomPere = parent(e.personne.pereId), mere = parent(e.personne.mereId);
    const pere = nomPere && precisionPereLegal(e.personne) ? `${nomPere} (${libellePere(e.personne).toLowerCase()})` : nomPere;
    e.parents = pere && mere ? `parents : ${pere} et ${mere}` : pere ? `père : ${pere}` : mere ? `mère : ${mere}` : "parents inconnus";
  });
  return liste;
}
// Répartit la liste en pages A4 (les sauts de page sont fixés ici, pour que
// l'aperçu, le nombre de pages annoncé et Word soient d'accord).
const IMPR_LISTE_PT = 8.5;
let imprCtxMesure = null;
function imprPaginerListe(lointains) {
  if (!lointains.length) return [];
  if (!imprCtxMesure) imprCtxMesure = document.createElement("canvas").getContext("2d");
  const largeur = (txt, gras) => { imprCtxMesure.font = `${gras ? "700 " : ""}${IMPR_LISTE_PT}px Verdana, sans-serif`; return imprCtxMesure.measureText(txt).width; };
  const dispo = (IMPR_LARGEUR / 20 - 34) * 0.95; // moins le retrait du numéro, avec une réserve
  const MAX = 690, TITRE = 70, SOUS_TITRE = 30;
  const pages = [[]];
  let h = TITRE, gen = null;
  lointains.forEach((e) => {
    const p = e.personne;
    const nom = `${p.prenom || ""} ${p.nom || ""}`.trim();
    const annees = imprAnneesCourtes(p) ? ` (${imprAnneesCourtes(p)})` : "";
    const lignes = Math.ceil((largeur(nom, true) + largeur(`${annees} — ${e.parents}`)) / dispo);
    const hauteur = lignes * IMPR_LISTE_PT * 1.22 + 2.5;
    const nouvelle = e.gen !== gen;
    if (h + hauteur + (nouvelle ? SOUS_TITRE + 14 : 0) > MAX) { pages.push([]); h = SOUS_TITRE; pages[pages.length - 1].push({ titre: e.gen, suite: !nouvelle }); }
    else if (nouvelle) { pages[pages.length - 1].push({ titre: e.gen, suite: false }); h += SOUS_TITRE; }
    gen = e.gen;
    pages[pages.length - 1].push({ ...e, nom, annees });
    h += hauteur;
  });
  return pages;
}
// Ordre du document : couverture (page 1), liste des ancêtres plus lointains, puis les fiches.
function imprPagination(modele) {
  if (!modele.pagination) {
    const liste = imprPaginerListe(modele.lointains);
    const pageDe = new Map(); // id -> { page, numero } (numero : seulement dans la liste)
    modele.fiches.forEach((p, i) => pageDe.set(p.id, { page: 2 + liste.length + i }));
    liste.forEach((page, i) => page.forEach((e) => { if (e.personne && !pageDe.has(e.personne.id)) pageDe.set(e.personne.id, { page: 2 + i, numero: e.numero }); }));
    modele.pagination = { liste, pageDe, total: 1 + liste.length + modele.fiches.length };
  }
  return modele.pagination;
}
function imprListeDocx(D, modele) {
  const { T, P } = imprOutilsDocx(D);
  const pt = IMPR_LISTE_PT;
  const blocs = [];
  const comptes = {};
  modele.lointains.forEach((e) => { comptes[e.gen] = (comptes[e.gen] || 0) + 1; });
  imprPagination(modele).liste.forEach((page, i) => {
    if (i > 0) blocs.push(P(T("", { pt: 1 }), { sautAvant: true }));
    if (i === 0) {
      blocs.push(P(T("Ancêtres plus lointains", { police: "Georgia", pt: 20, gras: true }), { centre: true, apres: 60 }));
      blocs.push(P(T("Les numéros entre parenthèses renvoient aux parents, plus loin dans cette liste.", { pt: 9, couleur: INK_SOFT }), { centre: true, apres: 60 }));
    }
    page.forEach((e) => {
      if (e.titre) {
        blocs.push(P(T(`${e.titre}e génération${e.suite ? " (suite)" : ` · ${comptes[e.titre]} personne${comptes[e.titre] > 1 ? "s" : ""}`}`, { police: "Georgia", pt: 12, gras: true, couleur: IMPR_ETOILE_BORD }), { avant: 160, apres: 80, garderAvecSuivant: true }));
        return;
      }
      blocs.push(new D.Paragraph({
        indent: { left: 680, hanging: 680 },
        tabStops: [{ type: D.TabStopType.LEFT, position: 680 }],
        spacing: { before: 0, after: 50 },
        children: [
          T("■ ", { pt, couleur: imprInfoSlot(modele, e.slot).base }), T(`${e.numero}\t`, { pt, couleur: INK_SOFT }),
          T(e.nom, { pt, gras: true }), T(e.annees, { pt }), T(` — ${e.parents}`, { pt, couleur: INK_SOFT }),
        ],
      }));
    });
  });
  return blocs;
}

// ---------- Le cercle (roue des ancêtres), dessiné sur un canvas ----------
function imprCalculerAngles(modele) {
  const angles = new Map();
  const rec = (s, a0, a1, gauche) => {
    angles.set(s, [a0, a1]);
    const g = imprGen(s);
    if (g >= modele.D) return;
    // À gauche (côté paternel) on place la mère d'abord, à droite le père d'abord :
    // ainsi les lignes des pères se retrouvent en haut, de part et d'autre.
    const enfants = gauche ? [2 * s + 1, 2 * s] : [2 * s, 2 * s + 1];
    const w = enfants.map((c) => (g + 1 <= 3 ? modele.poids(c) : 1));
    const total = w[0] + w[1];
    if (!total) return;
    let a = a0;
    enfants.forEach((c, i) => {
      const part = ((a1 - a0) * w[i]) / total;
      if (w[i] > 0 && (g + 1 <= 7 || modele.inclus.has(c))) rec(c, a, a + part, s === 1 ? c === 2 : gauche);
      a += part;
    });
  };
  // Départ en bas, sens horaire : moitié gauche = lignée paternelle, droite = maternelle.
  rec(1, Math.PI / 2, Math.PI / 2 + 2 * Math.PI, false);
  return angles;
}

function imprInfoSlot(modele, s) {
  const g = imprGen(s);
  const id = modele.sosa.get(s);
  const p = id ? modele.trouverP(id) : null;
  const marque = !!(id && modele.ancetresIds.has(id));
  const inclus = modele.inclus.has(s);
  let base;
  if (modele.couleurSlot && g >= 1) base = modele.couleurSlot(s);
  else if (g >= 3) base = LIGNES_HUIT_COULEURS[imprLignesDeSlot(s)[0]] || PAPER_DARK;
  else if (g === 2) { const ls = imprLignesDeSlot(s); base = imprMelanger(LIGNES_HUIT_COULEURS[ls[0]], LIGNES_HUIT_COULEURS[ls[1]], 0.5); }
  else if (g === 1) base = s === 2 ? "#E8DCCB" : "#D9E1EA";
  else base = PAPER;
  let fond;
  if (g === 0 || (g === 1 && !modele.couleurSlot)) fond = marque ? imprMelanger(base, INK, 0.12) : base;
  else fond = marque ? base : inclus ? imprMelanger(base, PAPER, 0.55) : imprMelanger(base, PAPER, 0.84);
  // → : dernier anneau, la lignée continue à la page indiquée.
  const suite = !!(p && g === modele.D && (modele.lointains.length || modele.limite > modele.D) && (modele.sosa.has(2 * s) || modele.sosa.has(2 * s + 1)));
  let pageSuite = null;
  if (suite) {
    const pages = imprPagination(modele).pageDe;
    const ici = pages.get(id);
    // Dans la liste, l'entrée de la personne renvoie à ses parents ; sinon, la page d'un parent.
    const cible = ici && ici.numero ? ici : pages.get(modele.sosa.get(2 * s)) || pages.get(modele.sosa.get(2 * s + 1));
    pageSuite = cible ? cible.page : null;
  }
  return { g, p, marque, inclus, suite, pageSuite, base, fond, texte: estCouleurSombre(fond) ? "#FFFFFF" : INK };
}

function imprPlacerTexte(ctx, c, { variantes, r0, r1, a0, a1, couleur, radial, maxPolice, centre }) {
  const span = a1 - a0;
  const rm = centre ? 0 : (r0 + r1) / 2;
  const theta = (a0 + a1) / 2;
  let maxW, maxH;
  if (centre) { maxW = r1 * 1.8; maxH = r1 * 1.3; }
  else if (radial) { maxW = (r1 - r0) * 0.9; maxH = span * (r0 + (r1 - r0) * 0.3) * 0.86; }
  else {
    const arc = span >= Math.PI * 1.99 ? Infinity : span * rm * 0.88;
    maxW = Math.min(arc, 2 * Math.sqrt(Math.max(0, r1 * r1 - rm * rm)) * 0.9);
    maxH = (r1 - r0) * 0.8;
  }
  if (maxW < 12 || maxH < 8) return;
  const police = (l, t) => `${l.poids || "700"} ${Math.max(1, t * (l.echelle || 1)).toFixed(1)}px ${l.police || "'Atkinson Hyperlegible', Verdana, sans-serif"}`;
  const hauteur = (lignes, t) => lignes.reduce((h, l) => h + t * (l.echelle || 1) * 1.15, 0);
  // Texte droit dans un anneau courbe : les coins de chaque ligne doivent rester dans la case.
  const versLeCentre = Math.sin(theta) > 0.0001; // texte retourné : la 1re ligne est côté centre
  const tientDansAnneau = (lignes, t) => {
    if (radial) return true;
    const marge = (r1 - r0) * 0.04;
    let y = -hauteur(lignes, t) / 2;
    return lignes.every((l) => {
      const h = t * (l.echelle || 1) * 1.15;
      ctx.font = police(l, t);
      const demi = ctx.measureText(l.t).width / 2;
      const bord = centre ? Math.max(Math.abs(y), Math.abs(y + h)) : rm + (versLeCentre ? y + h : -y);
      y += h;
      return Math.hypot(bord, demi) <= r1 - marge;
    });
  };
  const ajuster = (lignes) => {
    let t = Math.min(maxPolice, maxH / hauteur(lignes, 1));
    for (; t >= 8; t -= 0.5) {
      if (lignes.every((l) => { ctx.font = police(l, t); return ctx.measureText(l.t).width <= maxW; }) && tientDansAnneau(lignes, t)) break;
    }
    return Math.max(t, 8);
  };
  let meilleur = null;
  variantes.forEach((lignes) => {
    const lignesNonVides = lignes.filter((l) => l.t);
    if (!lignesNonVides.length || hauteur(lignesNonVides, 8) > maxH) return;
    const t = ajuster(lignesNonVides);
    if (!meilleur || t > meilleur.t * 1.15) meilleur = { lignes: lignesNonVides, t };
  });
  if (!meilleur) return;
  const { lignes, t } = meilleur;
  ctx.save();
  ctx.translate(c + rm * Math.cos(theta), c + rm * Math.sin(theta));
  let rot;
  if (radial) { rot = theta; if (Math.cos(theta) < 0) rot += Math.PI; }
  else { rot = theta + Math.PI / 2; if (Math.sin(theta) > 0.0001) rot -= Math.PI; }
  ctx.rotate(rot);
  ctx.fillStyle = couleur;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let y = -hauteur(lignes, t) / 2;
  lignes.forEach((l) => {
    const h = t * (l.echelle || 1) * 1.15;
    ctx.font = police(l, t);
    let txt = l.t;
    while (txt.length > 1 && ctx.measureText(txt).width > maxW) txt = txt.slice(0, -2) + "…";
    ctx.fillText(txt, 0, y + h / 2);
    y += h;
  });
  ctx.restore();
}

async function imprChargerPolices() {
  if (!document.fonts || !document.fonts.load) return;
  try {
    await Promise.all(["700 40px Fraunces", "700 40px 'Atkinson Hyperlegible'", "400 40px 'Atkinson Hyperlegible'"].map((f) => document.fonts.load(f)));
  } catch (e) { /* polices de secours */ }
}

async function imprDessinerCercle(canvas, modele, taille) {
  await imprChargerPolices();
  canvas.width = taille;
  canvas.height = taille;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, taille, taille);
  const c = taille / 2;
  const R = taille / 2 - taille * 0.01;
  const angles = imprCalculerAngles(modele);
  const parentsConnus = modele.sosa.has(2) || modele.sosa.has(3);
  // Les anneaux avec peu de personnes affichées sont plus étroits : plus de place pour les noms.
  const inclusParGen = {};
  modele.inclus.forEach((s) => { const g = imprGen(s); inclusParGen[g] = (inclusParGen[g] || 0) + 1; });
  const remplissage = (g) => 0.55 + 0.45 * Math.min(1, (inclusParGen[g] || 0) / 4);
  const poidsAnneau = (g) => (g === 0 ? 1 : g === 1 ? (parentsConnus ? 0.62 : 0.42) : g <= 2 ? 0.72 : (g <= 4 ? 0.72 : g <= 7 ? 1 : 0.85) * remplissage(g));
  let total = 0;
  for (let g = 0; g <= modele.D; g++) total += poidsAnneau(g);
  const u = R / total;
  const rayons = [];
  let r = 0;
  for (let g = 0; g <= modele.D; g++) { const r0 = r; r += poidsAnneau(g) * u; rayons.push([r0, r]); }
  const trait = Math.max(1.2, taille / 1000);

  const infos = new Map();
  angles.forEach(([a0, a1], s) => {
    const info = imprInfoSlot(modele, s);
    infos.set(s, info);
    if (info.g === 0) return;
    const [r0, r1] = rayons[info.g];
    ctx.beginPath();
    ctx.arc(c, c, r1, a0, a1);
    ctx.arc(c, c, r0, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = info.fond;
    ctx.fill();
    ctx.lineWidth = trait * 2.2;
    ctx.strokeStyle = PAPER;
    ctx.stroke();
  });
  // Liseré foncé autour des personnes connues, pour qu'elles ressortent.
  angles.forEach(([a0, a1], s) => {
    const info = infos.get(s);
    if (!info.marque || info.g === 0) return;
    const [r0, r1] = rayons[info.g];
    const e = trait * 1.1;
    ctx.beginPath();
    ctx.arc(c, c, r1 - e, a0 + e / r1, a1 - e / r1);
    ctx.arc(c, c, r0 + e, a1 - e / Math.max(r0, 1), a0 + e / Math.max(r0, 1), true);
    ctx.closePath();
    ctx.lineWidth = trait * 1.4;
    ctx.strokeStyle = imprMelanger(info.fond, INK, 0.45);
    ctx.stroke();
  });
  // Centre
  const rc = rayons[0][1];
  ctx.beginPath();
  ctx.arc(c, c, rc, 0, Math.PI * 2);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = trait * 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const infoCentre = infos.get(1);
  if (infoCentre && infoCentre.p) {
    imprPlacerTexte(ctx, c, { variantes: imprVariantesTexte(infoCentre.p), r0: 0, r1: rc, a0: -Math.PI, a1: 0, centre: true, couleur: INK, radial: false, maxPolice: rc * 0.3 });
  } else {
    const tt = rc * 0.3;
    ctx.font = `700 ${tt}px Fraunces, Georgia, serif`;
    ctx.fillText("Notre", c, c - tt * 0.55);
    ctx.fillText("famille", c, c + tt * 0.55);
  }
  // Textes des cases incluses
  angles.forEach(([a0, a1], s) => {
    const info = infos.get(s);
    if (info.g === 0 || !info.inclus) return;
    const [r0, r1] = rayons[info.g];
    let variantes;
    if (info.p) variantes = imprVariantesTexte(info.p, info.pageSuite);
    else if (info.g === 1) variantes = [[{ t: s === 2 ? "Lignée paternelle" : "Lignée maternelle", police: "Fraunces, Georgia, serif" }]];
    else return;
    imprPlacerTexte(ctx, c, { variantes, r0, r1, a0, a1, couleur: info.texte, radial: info.g >= 5, maxPolice: Math.max(14, (r1 - r0) * 0.24) });
  });
}

function imprVariantesTexte(p, pageSuite) {
  const prenom = (p.prenom || "").trim();
  const premier = prenom.split(/\s+/)[0] || prenom;
  const nom = (p.nom || "").trim();
  const annees = imprAnneesCourtes(p);
  const a = { t: annees, poids: "400", echelle: 0.85 };
  const variantes = [
    [{ t: prenom }, { t: nom }, a],
    [{ t: premier }, { t: nom }, a],
    [{ t: premier }, { t: nom }],
    [{ t: premier + " " + nom }],
  ];
  // Renvoi vers la suite de la lignée : toujours visible, quitte à retirer les années.
  return pageSuite ? variantes.map((l) => [...l, { t: `→ p. ${pageSuite}`, echelle: 0.9 }]) : variantes;
}

// ---------- Images pour Word ----------
function imprCanvasVersOctets(canvas) {
  return new Promise((ok, ko) => {
    try {
      canvas.toBlob((blob) => {
        if (!blob) { ko(new Error("image vide")); return; }
        blob.arrayBuffer().then((buf) => ok(new Uint8Array(buf)), ko);
      }, "image/png");
    } catch (e) { ko(e); }
  });
}
function imprChargerImage(url) {
  return new Promise((ok) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const minuterie = setTimeout(() => ok(null), 10000);
    img.onload = () => { clearTimeout(minuterie); ok(img); };
    img.onerror = () => { clearTimeout(minuterie); ok(null); };
    img.src = url;
  });
}
// Pastille ronde comme dans la fiche : la photo, sinon les initiales sur la couleur de génération.
async function imprPastille(p, taille) {
  const dessiner = async (avecPhoto) => {
    const cv = document.createElement("canvas");
    cv.width = taille; cv.height = taille;
    const ctx = cv.getContext("2d");
    const bord = taille * 0.028;
    const r = taille / 2 - bord / 2;
    let photoOk = false;
    if (avecPhoto && p.photoUrl) {
      const img = await imprChargerImage(p.photoUrl);
      if (img && img.naturalWidth) {
        const cote = Math.min(img.naturalWidth, img.naturalHeight);
        ctx.save();
        ctx.beginPath(); ctx.arc(taille / 2, taille / 2, r, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(img, (img.naturalWidth - cote) / 2, (img.naturalHeight - cote) / 2, cote, cote, 0, 0, taille, taille);
        ctx.restore();
        photoOk = true;
      }
    }
    if (!photoOk) {
      const fond = FARBEN[p.generation] || PAPER_DARK;
      ctx.beginPath(); ctx.arc(taille / 2, taille / 2, r, 0, Math.PI * 2);
      ctx.fillStyle = fond; ctx.fill();
      ctx.fillStyle = estCouleurSombre(fond) ? PAPER : INK;
      ctx.font = `700 ${taille * 0.33}px Fraunces, Georgia, serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(imprInitiales(p), taille / 2, taille / 2 + taille * 0.02);
    }
    ctx.beginPath(); ctx.arc(taille / 2, taille / 2, r, 0, Math.PI * 2);
    ctx.lineWidth = bord; ctx.strokeStyle = INK; ctx.stroke();
    return imprCanvasVersOctets(cv);
  };
  try { return await dessiner(true); }
  catch (e) { return dessiner(false); } // photo d'un autre site qui refuse la copie : initiales
}

// ---------- Document Word ----------
function imprChargerScript(url) {
  return new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = url;
    s.onload = ok;
    s.onerror = () => ko(new Error("Impossible de charger l'outil Word (vérifiez la connexion internet)."));
    document.head.appendChild(s);
  });
}
async function imprChargerDocx() {
  if (window.docx) return window.docx;
  await imprChargerScript(IMPR_DOCX_URL);
  if (!window.docx) throw new Error("L'outil Word n'a pas pu être chargé.");
  return window.docx;
}
// Outil d'aperçu : il s'installe lui aussi sous le nom window.docx, on remet donc
// l'outil de création à sa place juste après le chargement.
let imprOutilApercu = null;
async function imprChargerApercu() {
  if (imprOutilApercu) return imprOutilApercu;
  if (!window.JSZip) await imprChargerScript(IMPR_JSZIP_URL);
  const createur = window.docx;
  window.docx = undefined;
  try {
    await imprChargerScript(IMPR_APERCU_URL);
    if (!window.docx || !window.docx.renderAsync) throw new Error("L'aperçu n'a pas pu être chargé.");
    imprOutilApercu = window.docx;
  } finally { window.docx = createur; }
  return imprOutilApercu;
}

const IMPR_LARGEUR = 10204; // largeur utile A4 en twips (21 cm − 2 × 1,5 cm)

function imprOutilsDocx(D) {
  const T = (text, o = {}) => new D.TextRun({
    text: String(text ?? ""), font: o.police || "Verdana", size: Math.round((o.pt || 11) * 2), bold: !!o.gras, italics: !!o.italique,
    color: imprHex(o.couleur || INK), allCaps: !!o.majuscules, characterSpacing: o.espacement,
    shading: o.surligne ? { type: D.ShadingType.CLEAR, color: "auto", fill: imprHex(o.surligne) } : undefined,
  });
  const P = (enfants, o = {}) => new D.Paragraph({
    alignment: o.centre ? D.AlignmentType.CENTER : D.AlignmentType.LEFT,
    spacing: { before: o.avant || 0, after: o.apres || 0, line: o.interligne },
    keepNext: !!o.garderAvecSuivant,
    pageBreakBefore: !!o.sautAvant,
    children: Array.isArray(enfants) ? enfants : [enfants],
  });
  const bord = (couleur, taille) => ({ style: D.BorderStyle.SINGLE, size: taille, color: imprHex(couleur) });
  const aucun = { style: D.BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const bordures4 = (b) => ({ top: b, bottom: b, left: b, right: b });
  const cellule = (enfants, { fond, bordure, largeur, marges }) => new D.TableCell({
    children: enfants.length ? enfants : [new D.Paragraph({})],
    width: { size: largeur, type: D.WidthType.DXA },
    shading: fond ? { type: D.ShadingType.CLEAR, color: "auto", fill: imprHex(fond) } : undefined,
    borders: bordures4(bordure || aucun),
    margins: marges || { top: 0, bottom: 0, left: 0, right: 0 },
  });
  // Boîte = tableau d'une seule case (fond + bordure), comme les cartes de l'app.
  const boite = (enfants, { fond, couleurBord, epaisseur, marges, largeur }) => {
    const l = largeur || IMPR_LARGEUR;
    return new D.Table({
      width: { size: l, type: D.WidthType.DXA },
      columnWidths: [l],
      borders: { ...bordures4(aucun), insideHorizontal: aucun, insideVertical: aucun },
      rows: [new D.TableRow({ children: [cellule(enfants, { fond, bordure: bord(couleurBord, epaisseur), largeur: l, marges })] })],
    });
  };
  return { T, P, bord, aucun, bordures4, cellule, boite };
}

// Reprend exactement le contenu de la fiche de l'app (CardView), sans les boutons.
function imprFicheDocx(D, p, { tous, notes, pastille, parente, renvoi }) {
  const { T, P, bord, aucun, bordures4, cellule, boite } = imprOutilsDocx(D);
  const pere = p.pereId ? trouverOuFabriquerPersonne(tous, p.pereId) : null;
  const mere = p.mereId ? trouverOuFabriquerPersonne(tous, p.mereId) : null;
  const mariagesListe = [...(p.mariages || [])].sort((a, b) => imprTrierParAnnee(imprExtraireAnnee(a.date), imprExtraireAnnee(b.date)));
  const enfants = enfantsDe(tous, p);
  const idsMaries = new Set(mariagesListe.map((m) => m.partnerId).filter(Boolean));
  const implicites = Array.from(new Set(enfants.map((k) => (k.pereId === p.id ? k.mereId : k.pereId)).filter((id) => id && !idsMaries.has(id))))
    .map((id) => ({ implicite: true, personne: trouver(tous, id) })).filter((pp) => pp.personne);
  const partenaires = [...mariagesListe.map((m) => ({ personne: m.partnerId ? trouverOuFabriquerPersonne(tous, m.partnerId) : null })), ...implicites].filter((pp) => pp.personne);
  const autresParents = new Set(enfants.map((k) => (k.pereId === p.id ? k.mereId : k.pereId)).filter(Boolean));
  const fratrie = [...fratrieDe(tous, p)].sort((a, b) => imprTrierParAnnee(a.naissance?.annee ?? null, b.naissance?.annee ?? null));
  const naissanceTxt = p.naissance?.date || p.naissance?.annee ? `${p.naissance.date || p.naissance.annee}${p.naissance.lieu ? `, ${p.naissance.lieu}` : ""}` : p.naissance?.lieu || null;
  const decesTxt = p.deces && (p.deces.date || p.deces.annee || p.deces.lieu) ? `${p.deces.date || p.deces.annee || "?"}${p.deces.lieu ? `, ${p.deces.lieu}` : ""}` : null;
  const domiciles = [...(p.domiciles || [])].sort((a, b) => imprTrierParAnnee(imprExtraireAnnee(a.date), imprExtraireAnnee(b.date)));
  const texteMariage = (m) => {
    const morceaux = [];
    const nomC = m.prenom || m.nom ? `${m.prenom || ""} ${m.nom || ""}`.trim() : null;
    if (nomC) morceaux.push(`avec ${nomC}`);
    if (m.date) morceaux.push(`le ${m.date}`);
    if (m.lieu) morceaux.push(m.lieu);
    const base = morceaux.length ? morceaux.join(", ") : null;
    const divorce = m.dateDivorce ? `divorcé(e) le ${m.dateDivorce}` : null;
    if (base && divorce) return `${base} (${divorce})`;
    return base || divorce;
  };
  const texteNote = notes && notes[p.id] !== undefined ? notes[p.id] : p.remarque || "";
  const brancheNom = p._arbreNom || ARBRES[p._arbreKey]?.nom;

  const decedes = enfants.filter((k) => k.deces?.annee);
  const jeunes = decedes.filter((k) => { const a = ageAuDeces(k); return a !== null && a < 18; });
  const adultes = decedes.filter((k) => { const a = ageAuDeces(k); return a !== null && a >= 18 && p.deces?.annee && k.deces.annee <= p.deces.annee; });
  const infos = [];
  const ligneInfo = (label, valeur) => { if (valeur) infos.push([label, valeur]); };
  ligneInfo("Naissance", naissanceTxt);
  ligneInfo("Décès", decesTxt);
  ligneInfo("Cimetière", p.deces?.cimetiere);
  ligneInfo("Profession", p.profession?.metier || null);
  ligneInfo("Religion", p.religion || null);
  ligneInfo("Armoiries", p.armoiriesDescription || null);
  const liensWeb = (p.liensSources || []).filter((l) => l && l.url);
  liensWeb.forEach((l, i) => ligneInfo(liensWeb.length > 1 ? `Source Internet (${i + 1}/${liensWeb.length})` : "Source Internet", l.titre ? `${l.titre} : ${l.url}` : l.url));
  domiciles.forEach((d, i) => ligneInfo(domiciles.length > 1 ? `Domicile (${i + 1}/${domiciles.length})` : "Domicile", d.lieu ? `${d.lieu}${d.date ? ` (${d.date})` : ""}` : null));
  mariagesListe.forEach((m, i) => ligneInfo(mariagesListe.length > 1 ? `Mariage (${i + 1}/${mariagesListe.length})` : "Mariage", texteMariage(m)));

  // Relations (mêmes libellés, couleurs et ordre que les boutons de la fiche)
  const relations = [];
  const ajouterRel = (label, personne, extra = {}) => { if (personne) relations.push({ label, personne, ...extra }); };
  const pereLegal = precisionPereLegal(p);
  ajouterRel(libellePere(p), pere, { sousTitre: [pereLegal, pere && renvoi ? renvoi(pere.id) : null].filter(Boolean).join(" — ") || null });
  ajouterRel("Mère", mere, { sousTitre: mere && renvoi ? renvoi(mere.id) : null });
  partenaires.forEach((pp, i) => ajouterRel(partenaires.length > 1 ? `Conjoint(e) ${i + 1}` : "Conjoint(e)", pp.personne, { couleur: COULEURS_RELATIONS["Conjoint(e)"], sousTitre: pp.implicite ? "parent des enfants communs — union non renseignée" : null }));
  fratrie.forEach((g) => {
    const memePere = g.pereId && p.pereId && g.pereId === p.pereId;
    const memeMere = g.mereId && p.mereId && g.mereId === p.mereId;
    let label = "Frère / Sœur";
    if (memePere && !memeMere) label = "Demi-frère / Demi-sœur (par le père)";
    else if (memeMere && !memePere) label = "Demi-frère / Demi-sœur (par la mère)";
    ajouterRel(label, g);
  });
  [...enfants].sort((a, b) => imprTrierParAnnee(a.naissance?.annee ?? null, b.naissance?.annee ?? null)).forEach((k) => {
    const autreId = k.pereId === p.id ? k.mereId : k.pereId;
    const viaArbre = autreId ? trouver(tous, autreId) : null;
    const viaMariage = autreId ? mariagesListe.find((m) => m.partnerId === autreId) : null;
    const nomAutre = viaArbre ? `${viaArbre.prenom} ${viaArbre.nom}` : viaMariage ? `${viaMariage.prenom} ${viaMariage.nom}` : null;
    const sousTitre = [autresParents.size > 1 ? (nomAutre ? `avec ${nomAutre}` : "avec un autre parent (non documenté)") : null, k.pereId === p.id ? precisionPereLegal(k) : null].filter(Boolean).join(" — ") || null;
    ajouterRel("Enfant", k, { ligneDirecte: !k.estFratrie, sousTitre });
  });
  const colonnes = relations.length > 6 ? 2 : 1; // au-delà de 6 : deux colonnes pour tenir sur la page

  // Construit la fiche à l'échelle s (1 = taille normale) et estime sa hauteur
  // en points, pour choisir la plus grande échelle qui tient sur une page A4.
  const construire = (s) => {
    let h = 0;
    const tw = (v) => Math.round(v * s); // espacements (twips) à l'échelle
    const lignes = (txt, pt, largeurPt) => Math.max(1, Math.ceil(String(txt || "").length * pt * 0.6 / largeurPt));
    const largeurCartePt = (IMPR_LARGEUR - 2 * 420) / 20;
    const carte = [];
    const ajouter = (para, hauteurPt) => { carte.push(para); h += hauteurPt; };
    if (brancheNom) ajouter(P(T(`🌳 Branche : ${brancheNom}`, { pt: 8.5 * s, couleur: INK_SOFT, majuscules: true, espacement: 10 }), { centre: true, apres: tw(140) }), 8.5 * s * 1.25 + 7 * s);
    if (pastille) ajouter(P(new D.ImageRun({ data: pastille, transformation: { width: Math.round(120 * s), height: Math.round(120 * s) } }), { centre: true, apres: tw(160) }), 90 * s + 8 * s + 4);
    const nomComplet = `${p.prenom || ""} ${p.nom || ""}`.trim();
    ajouter(P(T(nomComplet, { police: "Georgia", pt: 24 * s, gras: true }), { centre: true, apres: tw(60) }), lignes(nomComplet, 24 * s * 0.92, largeurCartePt) * 24 * s * 1.2 + 3 * s);
    ajouter(P(T(AnneesTxt(p), { pt: 12 * s, couleur: INK_SOFT }), { centre: true, apres: tw(120) }), 12 * s * 1.25 + 6 * s);
    if (parente) ajouter(P(T(parente.complet, { pt: 12 * s, gras: true, couleur: IMPR_ETOILE_BORD }), { centre: true, apres: tw(120) }), lignes(parente.complet, 12 * s * 1.12, largeurCartePt) * 12 * s * 1.25 + 6 * s);
    if (jeunes.length || adultes.length) {
      ajouter(P(T(jeunes.map(() => "🕊️").join("") + adultes.map(() => "🕯️").join(""), { pt: 15 * s }), { centre: true }), 15 * s * 1.35);
      const morceaux = [];
      if (jeunes.length) morceaux.push(`${jeunes.length} enfant${jeunes.length > 1 ? "s" : ""} décédé${jeunes.length > 1 ? "s" : ""} avant l'âge adulte`);
      if (adultes.length) morceaux.push(`${adultes.length} enfant${adultes.length > 1 ? "s" : ""} décédé${adultes.length > 1 ? "s" : ""} à l'âge adulte`);
      ajouter(P(T(morceaux.join(" · "), { pt: 9 * s, couleur: INK_SOFT }), { centre: true, apres: tw(120) }), 9 * s * 1.25 + 6 * s);
    }
    // Fiche très remplie : libellé et valeur sur la même ligne pour gagner de la place.
    const compact = s < 0.8;
    infos.forEach(([label, valeur]) => {
      if (compact) {
        ajouter(P([T(label + "  ", { pt: 8.5 * s, couleur: INK_SOFT, majuscules: true, espacement: 10 }), T(valeur, { pt: 12 * s })], { avant: tw(90) }), lignes(label + "   " + valeur, 12 * s, largeurCartePt) * 12 * s * 1.22 + 4.5 * s);
        return;
      }
      ajouter(P(T(label, { pt: 8.5 * s, couleur: INK_SOFT, majuscules: true, espacement: 10 }), { avant: tw(150), garderAvecSuivant: true }), 7.5 * s + 8.5 * s * 1.25);
      ajouter(P(T(valeur, { pt: 12 * s }), { apres: tw(30) }), lignes(valeur, 12 * s, largeurCartePt) * 12 * s * 1.22 + 1.5 * s);
    });
    ajouter(P(T("Notes", { pt: 8.5 * s, couleur: INK_SOFT, majuscules: true, espacement: 10 }), { avant: tw(260), apres: tw(90), garderAvecSuivant: true }), 17.5 * s + 8.5 * s * 1.25);
    const largeurInterne = IMPR_LARGEUR - 2 * 420;
    const largeurNotePt = (largeurInterne - 2 * 220) / 20;
    let noteParas;
    if (texteNote) {
      const morceaux = String(texteNote).split(/\r?\n/);
      // Interligne aéré (1,4) en taille normale, un peu resserré (1,2) quand la fiche doit être réduite.
      const interligne = s < 0.99 ? 288 : 336;
      noteParas = morceaux.map((l) => P(T(l, { pt: 12 * s }), { interligne }));
      // interligne = facteur × l'interligne simple de Verdana (≈ 1,22 em)
      morceaux.forEach((l) => { h += lignes(l, 12 * s, largeurNotePt) * 12 * s * 1.22 * (interligne / 240); });
    } else {
      noteParas = [P(T("Aucune note enregistrée pour l'instant.", { pt: 11 * s, italique: true, couleur: INK_SOFT }))];
      h += 11 * s * 1.25;
    }
    ajouter(boite(noteParas, { fond: PAPER_DARK, couleurBord: INK, epaisseur: 12, largeur: largeurInterne, marges: { top: tw(160), bottom: tw(160), left: 220, right: 220 } }), 16 * s + 2);
    ajouter(P(T("", { pt: 2 })), 3);

    const blocs = [boite(carte, { fond: PAPER_DARK, couleurBord: INK, epaisseur: 18, marges: { top: tw(300), bottom: tw(200), left: 420, right: 420 } })];
    h += 25 * s + 4;

    if (relations.length) {
      blocs.push(P(T("", { pt: 2 }), { apres: tw(160) }));
      h += 3 + 8 * s;
      const ecart = 160;
      const largeurCase = colonnes === 2 ? Math.floor((IMPR_LARGEUR - ecart) / 2) : IMPR_LARGEUR;
      const largeurCasePt = (largeurCase - 320) / 20;
      const taille = (colonnes === 2 ? 9.5 : 10.5) * s;
      const texteRel = (r) => `${r.label}${r.ligneDirecte ? " ⭐ (votre ligne directe)" : ""} : ${r.personne.prenom || ""} ${r.personne.nom || ""} — ${AnneesTxt(r.personne)}`;
      const hauteurRel = (r) => (r ? lignes(texteRel(r), taille, largeurCasePt) * taille * 1.22 + (r.sousTitre ? lignes(r.sousTitre, taille - 2 * s, largeurCasePt) * (taille - 2 * s) * 1.22 + 1 : 0) + 7 * s + 1.5 : 0);
      const contenuRel = (r) => {
        const paras = [P([
          T(`${r.label}${r.ligneDirecte ? " ⭐ (votre ligne directe)" : ""} : `, { pt: taille, couleur: INK_SOFT }),
          T(`${r.personne.prenom || ""} ${r.personne.nom || ""}`, { pt: taille, gras: true }),
          T(` — ${AnneesTxt(r.personne)}`, { pt: taille - 1.5 * s, couleur: INK_SOFT }),
        ])];
        if (r.sousTitre) paras.push(P(T(r.sousTitre, { pt: taille - 2 * s, couleur: INK_SOFT }), { avant: 20 }));
        return paras;
      };
      const caseRel = (r) => cellule(contenuRel(r), {
        fond: r.couleur || COULEURS_RELATIONS[r.label] || PAPER,
        bordure: r.ligneDirecte ? bord(IMPR_ETOILE_BORD, 18) : bord(INK, 12),
        largeur: largeurCase,
        marges: { top: tw(70), bottom: tw(70), left: 160, right: 160 },
      });
      const vide = (l) => cellule([], { largeur: l });
      const rangees = [];
      for (let i = 0; i < relations.length; i += colonnes) {
        if (i > 0) { rangees.push(new D.TableRow({ height: { value: 90, rule: D.HeightRule.EXACT }, children: colonnes === 2 ? [vide(largeurCase), vide(ecart), vide(largeurCase)] : [vide(largeurCase)] })); h += 4.5; }
        const cases = [caseRel(relations[i])];
        if (colonnes === 2) { cases.push(vide(ecart)); cases.push(relations[i + 1] ? caseRel(relations[i + 1]) : vide(largeurCase)); }
        rangees.push(new D.TableRow({ cantSplit: true, children: cases }));
        h += Math.max(hauteurRel(relations[i]), colonnes === 2 ? hauteurRel(relations[i + 1]) : 0);
      }
      blocs.push(new D.Table({
        width: { size: IMPR_LARGEUR, type: D.WidthType.DXA },
        columnWidths: colonnes === 2 ? [largeurCase, ecart, largeurCase] : [largeurCase],
        borders: { ...bordures4(aucun), insideHorizontal: aucun, insideVertical: aucun },
        rows: rangees,
      }));
    }
    return { blocs, h };
  };
  // Hauteur utile d'une page A4 (marges de 1,5 cm) ≈ 756 pt ; on garde une petite réserve.
  let choix = null;
  for (let s = 1; s >= 0.62; s -= 0.04) {
    choix = construire(s);
    if (choix.h <= 690) break;
  }
  return choix.blocs;
}

async function imprCreerDocumentWord(modele, { notes, onProgres }) {
  const progres = onProgres || (() => {});
  progres("Chargement de l'outil Word…");
  const D = await imprChargerDocx();
  const { T, P } = imprOutilsDocx(D);

  progres("Dessin de l'arbre en cercle…");
  const cv = document.createElement("canvas");
  await imprDessinerCercle(cv, modele, 2600);
  const imageCercle = await imprCanvasVersOctets(cv);

  const dateTxt = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const toutes = modele.lignes.length === IMPR_TOUTES_LIGNES.length;
  const nomsLignes = modele.lignes.map((l) => ARBRES_GRAPHIQUES[l]?.label || l);
  const sousTitre = modele.racine
    ? `Les ancêtres de ${modele.racine.prenom || ""} ${modele.racine.nom || ""}${imprAnneesCourtes(modele.racine) ? ` (${imprAnneesCourtes(modele.racine)})` : ""}`
    : toutes ? "Toutes les branches" : `Branche${nomsLignes.length > 1 ? "s" : ""} : ${nomsLignes.join(" · ")}`;
  const infosCercle = [...modele.inclus].map((s) => imprInfoSlot(modele, s));
  const legende = ["Case vide : ancêtre inconnu",
    infosCercle.some((x) => x.p && !x.marque) ? "teinte claire : dans la liste, à partir de la page 2" : null,
    infosCercle.some((x) => x.suite) ? "→ p. : la lignée continue à cette page" : null].filter(Boolean).join("   ·   ");
  const couverture = [
    P(T("Notre arbre de famille", { police: "Georgia", pt: 30, gras: true }), { centre: true, apres: 60 }),
    P(T(sousTitre, { pt: 10.5, couleur: INK_SOFT }), { centre: true, apres: 40 }),
    P(T(`${modele.fiches.length} fiche${modele.fiches.length > 1 ? "s" : ""} · imprimé le ${dateTxt}`, { pt: 10, couleur: INK_SOFT }), { centre: true, apres: 200 }),
    P(new D.ImageRun({ data: imageCercle, transformation: { width: 650, height: 650 } }), { centre: true, apres: 200 }),
    P(modele.lignes.flatMap((l) => [T("■ ", { pt: 13, couleur: LIGNES_HUIT_COULEURS[l] }), T(`${(ARBRES_GRAPHIQUES[l]?.label || l).replace(/ /g, " ")}     `, { pt: 9.5 })]), { centre: true, apres: 80 }),
    P([T(legende, { pt: 9, couleur: INK_SOFT })], { centre: true, apres: 120 }),
  ];
  if (modele.autres.length) {
    // La couverture doit tenir sur une page, sinon les renvois « → p. » seraient décalés.
    const noms = [];
    let longueur = 0;
    modele.autres.forEach((p) => {
      const lien = modele.parente && modele.parente(p.id);
      const txt = `${p.prenom} ${p.nom}${imprAnneesCourtes(p) ? ` (${imprAnneesCourtes(p)})` : ""}${lien ? `, ${lien.court.replace(/^./, (c) => c.toLowerCase())}` : ""}`;
      longueur += txt.length + 3;
      if (longueur <= 750) noms.push(txt);
    });
    const reste = modele.autres.length - noms.length;
    if (reste) noms.push(`et ${reste} autre${reste > 1 ? "s" : ""} personne${reste > 1 ? "s" : ""}`);
    couverture.push(P([
      T("Également dans ce document : ", { pt: 9.5, gras: true }),
      T(noms.join(" · "), { pt: 9.5 }),
    ], { centre: true }));
  }

  const pagination = imprPagination(modele);
  const renvoi = (id) => { const x = pagination.pageDe.get(id); return x && x.numero ? `voir la liste, n° ${x.numero}, page ${x.page}` : null; };
  const fiches = imprListeDocx(D, modele);
  for (let i = 0; i < modele.fiches.length; i++) {
    const p = modele.fiches[i];
    progres(`Fiche ${i + 1} / ${modele.fiches.length} : ${p.prenom} ${p.nom}`);
    const pastille = await imprPastille(p, 360).catch(() => null);
    if (fiches.length) fiches.push(P(T("", { pt: 1 }), { sautAvant: true }));
    imprFicheDocx(D, p, { tous: modele.tous, notes, pastille, renvoi, parente: modele.parente ? modele.parente(p.id) : null }).forEach((b) => fiches.push(b));
  }

  const page = { size: { width: 11906, height: 16838 }, margin: { top: 851, bottom: 851, left: 851, right: 851, footer: 400 } };
  const doc = new D.Document({
    creator: "Notre arbre généalogique",
    title: "Notre arbre de famille",
    background: { color: imprHex(PAPER) },
    styles: { default: { document: { run: { font: "Verdana", size: 22, color: imprHex(INK) } } } },
    sections: [
      { properties: { page }, children: couverture },
      {
        properties: { page },
        footers: {
          default: new D.Footer({
            children: [P([T("Notre arbre de famille · page ", { pt: 8, couleur: INK_SOFT }), new D.TextRun({ children: [D.PageNumber.CURRENT], font: "Verdana", size: 16, color: imprHex(INK_SOFT) })], { centre: true })],
          }),
        },
        children: fiches,
      },
    ],
  });
  progres("Assemblage du document…");
  return D.Packer.toBlob(doc);
}

// ---------- Boutons pour l'app ----------
// Ligne directe de la personne au centre (ou de toute la famille) : toujours imprimée,
// donc ni bouton ni étoile pour ces personnes. Résultat gardé tant que rien ne change.
const imprCacheDirecte = new WeakMap();
function estLigneDirecteImpression(id, personnes) {
  if (!personnes) return false;
  const racineId = imprLireRacine();
  let c = imprCacheDirecte.get(personnes);
  if (!c || c.racineId !== racineId) {
    const modele = imprConstruireModele({ personnes, marques: new Set(), lignes: IMPR_TOUTES_LIGNES, racineId });
    c = { racineId, ids: new Set(modele.sosa.values()) };
    imprCacheDirecte.set(personnes, c);
  }
  return c.ids.has(id);
}

// Recherche, dans l'écran d'impression, des personnes à ajouter (hors ligne directe).
function ChoixPersonnesImpression({ fs, personnes, exclus }) {
  const h = React.createElement;
  const [texte, setTexte] = React.useState("");
  const requete = sansAccents(texte.trim());
  const vus = new Set();
  const resultats = requete.length < 2 ? [] : (personnes || []).filter((p) => {
    if (!p || vus.has(p.id) || exclus.has(p.id)) return false;
    if (!sansAccents(`${p.prenom || ""} ${p.nom || ""}`).includes(requete)) return false;
    vus.add(p.id); return true;
  }).slice(0, 15);
  return h("div", { style: { marginBottom: 12 } },
    h("input", { value: texte, onChange: (e) => setTexte(e.target.value), placeholder: "Ajouter une personne : prénom ou nom…", "aria-label": "Chercher une personne à ajouter",
      style: { width: "100%", fontSize: fs(15), padding: "9px 11px", borderRadius: 10, border: `2px solid ${INK}`, boxSizing: "border-box", fontFamily: "'Atkinson Hyperlegible', Verdana, sans-serif" } }),
    resultats.length > 0 && h("div", { style: { marginTop: 6, maxHeight: 260, overflowY: "auto" } },
      resultats.map((p) => h("button", { key: p.id, type: "button", className: "btn-big", style: { display: "block", width: "100%", textAlign: "left", padding: "8px 10px", marginBottom: 6, fontSize: fs(14) },
        onClick: () => { basculerMarqueImpression(p.id); setTexte(""); } },
        h("div", { style: { fontWeight: 700 } }, "+ ", p.prenom, " ", p.nom),
        h("div", { style: { fontSize: fs(12), color: INK_SOFT, fontWeight: 400 } }, AnneesTxt(p), p._arbreNom ? ` — ${p._arbreNom}` : "")))),
    requete.length >= 2 && resultats.length === 0 && h("p", { style: { fontSize: fs(13), color: INK_SOFT } }, "Aucune personne trouvée (les ancêtres directs et les personnes déjà ajoutées n'apparaissent pas)."));
}

function BoutonOuvrirImpression({ fs, onClick, verrouille, indisponible, personnes }) {
  const marques = useMarquesImpression();
  const nbAjouts = [...marques].filter((id) => !estLigneDirecteImpression(id, personnes)).length;
  return React.createElement("button", { className: "btn-big", style: { padding: "10px 20px", fontSize: fs(18), opacity: indisponible ? 0.5 : 1 }, onClick },
    verrouille ? "🔒 Imprimer l'arbre" : "🖨️ Imprimer l'arbre", nbAjouts > 0 ? ` (+${nbAjouts})` : "");
}

// ---------- Aperçu : le vrai document Word, affiché page par page ----------
function ApercuImpression({ fs, blob, onTelecharger, onFermer }) {
  const h = React.createElement;
  const cadreRef = React.useRef(null);
  const pagesRef = React.useRef(null);
  const [etat, setEtat] = React.useState({ pret: false, pages: 0, erreur: null });
  React.useEffect(() => {
    let annule = false;
    const ajuster = () => {
      // Sur petit écran, les pages A4 sont réduites à la largeur disponible.
      if (cadreRef.current && pagesRef.current) pagesRef.current.style.zoom = Math.min(1, cadreRef.current.clientWidth / 830);
    };
    (async () => {
      try {
        const outil = await imprChargerApercu();
        if (annule) return;
        const tampon = document.createElement("div");
        await outil.renderAsync(blob, tampon, tampon, { className: "apercu-docx", inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: true, useBase64URL: true });
        if (annule || !pagesRef.current) return;
        const pages = [...tampon.querySelectorAll("section.apercu-docx")];
        // L'outil d'aperçu ne calcule pas les numéros de page : on les ajoute.
        pages.forEach((page, i) => { const pied = page.querySelector("footer p"); if (pied) (pied.querySelector("span:last-of-type") || pied).append(String(i + 1)); });
        // Lignes d'espacement du tableau : sans texte, elles gardent leur petite hauteur comme dans Word.
        tampon.querySelectorAll("td > p:only-child").forEach((p) => { if (!p.textContent && !p.querySelector("img")) { p.style.lineHeight = "0"; p.style.minHeight = "0"; p.style.fontSize = "0"; } });
        pagesRef.current.replaceChildren(tampon);
        ajuster();
        setEtat({ pret: true, pages: pages.length, erreur: null });
      } catch (e) {
        console.error("Erreur d'aperçu :", e);
        if (!annule) setEtat({ pret: false, pages: 0, erreur: `L'aperçu n'a pas pu être affiché : ${e.message || e}` });
      }
    })();
    window.addEventListener("resize", ajuster);
    return () => { annule = true; window.removeEventListener("resize", ajuster); };
  }, [blob]);
  return h("div", { role: "dialog", "aria-label": "Aperçu avant impression", style: { position: "fixed", inset: 0, background: PAPER_DARK, zIndex: 90, display: "flex", flexDirection: "column" } },
    h("style", null, ".apercu-docx-wrapper{background:transparent!important;padding:20px 16px!important} .apercu-docx-wrapper>section.apercu-docx{background:" + PAPER + "!important;margin-bottom:24px!important}"),
    h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 20px", borderBottom: `3px solid ${INK}`, background: DEGRADE_ENTETE, flexWrap: "wrap", gap: 10 } },
      h("div", { style: { fontFamily: "'Fraunces', Georgia, serif", fontSize: fs(22), fontWeight: 700 } }, `👁️ Aperçu${etat.pret ? ` (${etat.pages} page${etat.pages > 1 ? "s" : ""})` : ""}`),
      h("div", { style: { display: "flex", gap: 10, flexWrap: "wrap" } },
        h("button", { className: "btn-big btn-primary", style: { padding: "10px 18px", fontSize: fs(16) }, onClick: onTelecharger }, "📄 Créer le document Word"),
        h("button", { className: "btn-big", style: { padding: "10px 18px", fontSize: fs(16) }, onClick: onFermer }, "← Retour"))),
    h("div", { ref: cadreRef, style: { flex: 1, overflow: "auto" } },
      !etat.pret && h("p", { role: "status", style: { textAlign: "center", fontSize: fs(16), padding: 30 } }, etat.erreur || "⏳ Préparation de l'aperçu…"),
      h("div", { ref: pagesRef })));
}

// ---------- Écran « Imprimer l'arbre (Word) » ----------
function PanneauImpressionWord({ fs, personnes, notes, modifications, onFermer, onOuvrirFiche }) {
  const h = React.createElement;
  const marques = useMarquesImpression();
  const [lignes, setLignesEtat] = React.useState(imprLireLignes);
  const [racineId, setRacineEtat] = React.useState(imprLireRacine);
  const choisirRacine = (p) => { setRacineEtat(p ? p.id : null); imprEcrireRacine(p ? p.id : null); };
  const [generations, setGenerationsEtat] = React.useState(imprLireGenerations);
  const setGenerations = (n) => { setGenerationsEtat(n); imprEcrireGenerations(n); };
  const [liste, setListeEtat] = React.useState(imprLireListe);
  const setListe = (oui) => { setListeEtat(oui); imprEcrireListe(oui); };
  const [sexes, setSexesEtat] = React.useState(imprLireSexes);
  const choisirSexe = (id, v) => { const n = { ...sexes }; if (v) n[id] = v; else delete n[id]; setSexesEtat(n); imprEcrireSexes(n); };
  const [etat, setEtat] = React.useState({ enCours: false, message: null, erreur: null });
  const canvasRef = React.useRef(null);
  const setLignes = (l) => { const triees = IMPR_TOUTES_LIGNES.filter((x) => l.includes(x)); setLignesEtat(triees); imprEcrireLignes(triees); };
  const modele = React.useMemo(() => imprConstruireModele({ personnes, modifications, marques, lignes, racineId, generations, sexes, liste }), [personnes, modifications, marques, lignes, racineId, generations, sexes, liste]);
  const pagesListe = React.useMemo(() => imprPagination(modele).liste.length, [modele]);
  const racine = modele.racine || null;
  const cercleVide = !racine && !modele.lignes.length;

  React.useEffect(() => {
    let annule = false;
    const cv = canvasRef.current;
    if (!cv || cercleVide) return;
    const tmp = document.createElement("canvas");
    imprDessinerCercle(tmp, modele, 1100).then(() => {
      if (annule || !canvasRef.current) return;
      cv.width = tmp.width; cv.height = tmp.height;
      cv.getContext("2d").drawImage(tmp, 0, 0);
    });
    return () => { annule = true; };
  }, [modele]);

  const basculerLigne = (cle) => setLignes(lignes.includes(cle) ? lignes.filter((x) => x !== cle) : [...lignes, cle]);
  const basculerGroupe = (paire) => {
    const tout = paire.every((c) => lignes.includes(c));
    setLignes(tout ? lignes.filter((x) => !paire.includes(x)) : [...new Set([...lignes, ...paire])]);
  };
  const [apercu, setApercu] = React.useState(null); // document Word affiché en aperçu
  const creer = async () => {
    setEtat({ enCours: true, message: "Préparation du document…", erreur: null });
    try {
      return await imprCreerDocumentWord(modele, { notes, onProgres: (m) => setEtat((s) => ({ ...s, message: m })) });
    } catch (e) {
      console.error("Erreur de création du document Word :", e);
      setEtat({ enCours: false, message: null, erreur: `Le document n'a pas pu être créé : ${e.message || e}` });
      return null;
    }
  };
  const telecharger = (blob) => {
    const nomFichier = `Arbre-de-famille-${new Date().toISOString().slice(0, 10)}.docx`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = nomFichier;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setEtat({ enCours: false, message: `✅ Document Word créé : ${nomFichier}`, erreur: null });
  };
  const generer = async () => { const blob = await creer(); if (blob) telecharger(blob); };
  const ouvrirApercu = async () => {
    const blob = await creer();
    if (blob) { setEtat({ enCours: false, message: null, erreur: null }); setApercu(blob); }
  };

  const titreSection = (txt) => h("div", { style: { fontFamily: "'Fraunces', Georgia, serif", fontSize: fs(20), fontWeight: 700, margin: "26px 0 10px" } }, txt);
  const carteStyle = { background: PAPER_DARK, border: `2px solid ${INK}`, borderRadius: 16, padding: 16 };
  const peutGenerer = modele.fiches.length > 0 && !cercleVide && !etat.enCours;

  return h("div", { style: { position: "fixed", inset: 0, background: PAPER, zIndex: 80, display: "flex", flexDirection: "column" } },
    apercu && h(ApercuImpression, { fs, blob: apercu, onFermer: () => setApercu(null), onTelecharger: () => { telecharger(apercu); setApercu(null); } }),
    h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 20px", borderBottom: `3px solid ${INK}`, background: DEGRADE_ENTETE, flexWrap: "wrap", gap: 10 } },
      h("div", { style: { fontFamily: "'Fraunces', Georgia, serif", fontSize: fs(22), fontWeight: 700 } }, "🖨️ Imprimer l'arbre (Word)"),
      h("div", { style: { display: "flex", gap: 10, flexWrap: "wrap" } },
        h("button", { className: "btn-big", style: { padding: "10px 18px", fontSize: fs(16), opacity: peutGenerer ? 1 : 0.5 }, disabled: !peutGenerer, onClick: ouvrirApercu }, "👁️ Aperçu"),
        h("button", { className: "btn-big btn-primary", style: { padding: "10px 18px", fontSize: fs(16), opacity: peutGenerer ? 1 : 0.5 }, disabled: !peutGenerer, onClick: generer }, etat.enCours ? "⏳ Création…" : "📄 Créer le document Word"),
        h("button", { className: "btn-big", style: { padding: "10px 18px", fontSize: fs(16) }, onClick: onFermer }, "✕ Fermer"))),
    h("div", { style: { flex: 1, overflow: "auto", padding: "10px 16px 60px" } },
      h("div", { style: { maxWidth: 860, margin: "0 auto" } },
        (etat.message || etat.erreur) && h("div", { role: "status", style: { marginTop: 16, padding: "12px 16px", borderRadius: 12, border: `2px solid ${etat.erreur ? "#8B3A3A" : INK}`, background: etat.erreur ? "#F2DCE0" : PAPER_DARK, fontSize: fs(15) } }, etat.erreur || etat.message),
        h("p", { style: { fontSize: fs(15), color: INK_SOFT, marginTop: 16, lineHeight: 1.5 } },
          "Le document contient l'arbre en cercle sur la page de couverture, puis une page A4 par personne. Les ancêtres directs sont inclus automatiquement. Pour ajouter quelqu'un d'autre (descendant, frère ou sœur, oncle, conjoint…), cherchez-le plus bas dans « Personnes ajoutées » : cette personne aura sa page, mais pas de case dans le cercle."),

        titreSection("1. Qui est au centre du cercle ?"),
        h("div", { style: carteStyle },
          h("p", { style: { margin: "0 0 10px", fontSize: fs(15), color: INK_SOFT, lineHeight: 1.5 } },
            racine ? "L'arbre commence par cette personne et montre ses ancêtres tout autour." : "Pour l'instant : toute la famille. Cherchez une personne pour que l'arbre commence par elle."),
          h(PersonSelecteurCarte, { fs, personnes, personneChoisie: racine, onChoisir: choisirRacine }),
          racine && h("div", { style: { display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 } },
            h("button", { className: "btn-big", style: { padding: "10px 20px", fontSize: fs(16) }, onClick: () => choisirRacine(null) }, "↩ Toute la famille"))),

        !racine && titreSection("2. Quelles branches ?"),
        !racine && h("div", { style: { display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12 } },
          h("button", { className: "btn-big", style: { padding: "8px 16px", fontSize: fs(15), minHeight: 44 }, onClick: () => setLignes([...IMPR_TOUTES_LIGNES]) }, "Toutes les branches"),
          h("button", { className: "btn-big", style: { padding: "8px 16px", fontSize: fs(15), minHeight: 44 }, onClick: () => setLignes([]) }, "Aucune")),
        !racine && h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 } },
          IMPR_GROUPES.map((paire, i) => {
            const tout = paire.every((c) => lignes.includes(c));
            const partiel = !tout && paire.some((c) => lignes.includes(c));
            const nomGroupe = ARBRES[paire[0].replace(/_pere$/, "")]?.nom || paire[0];
            return h("div", { key: i, style: carteStyle },
              h("label", { style: { display: "flex", alignItems: "center", gap: 10, fontFamily: "'Fraunces', Georgia, serif", fontWeight: 700, fontSize: fs(18), cursor: "pointer", marginBottom: 8 } },
                h("input", { type: "checkbox", checked: tout, ref: (el) => { if (el) el.indeterminate = partiel; }, onChange: () => basculerGroupe(paire), style: { width: 22, height: 22 } }),
                `Branche ${nomGroupe}`),
              paire.map((cle) => h("label", { key: cle, style: { display: "flex", alignItems: "center", gap: 10, padding: "6px 0 6px 8px", fontSize: fs(16), cursor: "pointer" } },
                h("input", { type: "checkbox", checked: lignes.includes(cle), onChange: () => basculerLigne(cle), style: { width: 20, height: 20 } }),
                h("span", { style: { display: "inline-block", width: 18, height: 18, borderRadius: 5, background: LIGNES_HUIT_COULEURS[cle], border: `1px solid ${INK}` } }),
                h("span", { style: { flex: 1 } }, ARBRES_GRAPHIQUES[cle]?.label || cle, h("span", { style: { color: INK_SOFT, fontSize: fs(13) } }, cle.endsWith("_pere") ? " (ligne du père)" : " (ligne de la mère)")),
                modele.comptesParLigne[cle] ? h("span", { style: { fontSize: fs(13), color: IMPR_ETOILE_BORD, fontWeight: 700 } }, `+${modele.comptesParLigne[cle]}`) : null)));
          })),

        titreSection(`${racine ? 2 : 3}. Combien de générations avec une page par personne ?`),
        h("div", { style: carteStyle },
          h("div", { role: "group", "aria-label": "Nombre de générations", style: { display: "flex", gap: 8, flexWrap: "wrap" } },
            Array.from({ length: modele.generationsMax }, (_, k) => k + 1).filter((n) => racine || n >= 2).map((n) => h("button", {
              key: n, className: `btn-big${n === modele.limite ? " btn-primary" : ""}`, "aria-pressed": n === modele.limite,
              style: { padding: "8px 16px", fontSize: fs(17), minHeight: 48, minWidth: 52 }, onClick: () => setGenerations(n),
            }, n))),
          h("p", { style: { margin: "12px 0 0", fontSize: fs(15), lineHeight: 1.5 } },
            h("b", null, `${modele.fiches.length + 1 + pagesListe} pages`), ` : la couverture, ${modele.ancetresIds.size} ${racine ? "pour cette personne et ses ancêtres directs" : "pour les ancêtres directs"}${modele.autres.length ? `, ${modele.autres.length} pour les personnes ajoutées` : ""}${pagesListe ? `, ${pagesListe} pour la liste des ancêtres plus lointains` : ""}.`),
          h("p", { style: { margin: "6px 0 0", fontSize: fs(14), color: INK_SOFT } }, "1 = parents, 2 = grands-parents, 3 = arrière-grands-parents…"),
          modele.limite < modele.generationsMax && h("label", { style: { display: "flex", alignItems: "center", gap: 10, marginTop: 14, fontSize: fs(16), cursor: "pointer" } },
            h("input", { type: "checkbox", checked: liste, onChange: () => setListe(!liste), style: { width: 22, height: 22, flexShrink: 0 } }),
            h("span", null, "Ajouter après le cercle la liste des ancêtres plus lointains", liste ? ` (${modele.lointains.length} personnes)` : "")),
          modele.generationsMax > IMPR_CERCLE_MAX && h("p", { style: { margin: "10px 0 0", fontSize: fs(14), color: INK_SOFT } }, `Le cercle montre ${IMPR_CERCLE_MAX} générations au maximum, pour que les noms restent lisibles.`)),

        titreSection(`${racine ? 3 : 4}. Personnes ajoutées (${modele.autres.length})`),
        h(ChoixPersonnesImpression, { fs, personnes, exclus: new Set([...modele.sosa.values(), ...marques]) }),
        modele.autres.length === 0
          ? h("div", { style: { ...carteStyle, fontStyle: "italic", color: INK_SOFT, fontSize: fs(15) } }, "Aucune personne ajoutée : seuls les ancêtres directs seront imprimés.")
          : h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8 } },
              modele.autres.map((p) => {
                const lien = modele.parente ? modele.parente(p.id) : null;
                return h("span", { key: p.id, style: { display: "inline-flex", alignItems: "center", gap: 6, background: IMPR_ETOILE_FOND, border: `2px solid ${IMPR_ETOILE_BORD}`, borderRadius: 20, padding: "4px 6px 4px 12px", fontSize: fs(15) } },
                  h("span", { style: { cursor: onOuvrirFiche ? "pointer" : "default" }, onClick: onOuvrirFiche ? () => onOuvrirFiche(p) : undefined }, p.prenom, " ", p.nom, h("span", { style: { color: INK_SOFT, fontSize: fs(13) } }, imprAnneesCourtes(p) ? ` (${imprAnneesCourtes(p)})` : ""),
                    lien && h("span", { style: { display: "block", fontSize: fs(13), fontWeight: 700 } }, lien.court)),
                  lien && lien.sexeUtile && h("select", { value: sexes[p.id] || "", onChange: (e) => choisirSexe(p.id, e.target.value), "aria-label": `Homme ou femme : ${p.prenom} ${p.nom}`, style: { fontSize: fs(14), padding: "6px 4px", borderRadius: 8, border: `1px solid ${IMPR_ETOILE_BORD}`, background: PAPER, color: INK } },
                    h("option", { value: "" }, "homme / femme ?"), h("option", { value: "H" }, "homme"), h("option", { value: "F" }, "femme")),
                  h("button", { onClick: () => basculerMarqueImpression(p.id), "aria-label": `Retirer ${p.prenom} ${p.nom}`, style: { border: "none", background: "transparent", cursor: "pointer", fontSize: fs(16), color: INK, padding: "2px 6px" } }, "✕"));
              })),
        modele.horsBranches > 0 && h("p", { style: { fontSize: fs(14), color: INK_SOFT, marginTop: 10 } },
          `${modele.horsBranches} autre${modele.horsBranches > 1 ? "s" : ""} personne${modele.horsBranches > 1 ? "s" : ""} marquée${modele.horsBranches > 1 ? "s" : ""} ${racine ? "sans lien de parenté avec cette personne" : "dans des branches non choisies"} (non incluse${modele.horsBranches > 1 ? "s" : ""}).`),
        marques.size > 0 && h("button", { className: "btn-big", style: { marginTop: 12, padding: "8px 16px", fontSize: fs(15), minHeight: 44 }, onClick: () => { if (window.confirm("Retirer toutes les personnes ajoutées sur cet appareil ?")) ecrireMarquesImpression(new Set()); } }, "Tout désélectionner"),

        titreSection(`${racine ? 4 : 5}. Aperçu de la couverture`),
        cercleVide
          ? h("div", { style: { ...carteStyle, fontStyle: "italic", color: INK_SOFT } }, "Choisissez au moins une branche.")
          : h("div", { style: { ...carteStyle, background: PAPER, textAlign: "center" } },
              h("div", { style: { fontFamily: "'Fraunces', Georgia, serif", fontSize: fs(22), fontWeight: 700, marginBottom: 10 } }, "Notre arbre de famille"),
              h("canvas", { ref: canvasRef, style: { width: "100%", maxWidth: 560, aspectRatio: "1 / 1", display: "block", margin: "0 auto" } }),
              h("div", { style: { display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "6px 16px", marginTop: 12, fontSize: fs(13) } },
                modele.lignes.map((l) => h("span", { key: l, style: { display: "inline-flex", alignItems: "center", gap: 6 } },
                  h("span", { style: { width: 14, height: 14, borderRadius: 4, background: LIGNES_HUIT_COULEURS[l], display: "inline-block" } }), ARBRES_GRAPHIQUES[l]?.label || l)))))));
}
