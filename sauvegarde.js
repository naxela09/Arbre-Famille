// ======================================================================
// Sauvegarde des données (téléchargement d'un fichier JSON)
// ----------------------------------------------------------------------
// - LECTURE SEULE : ce fichier ne fait que des « select » dans Supabase,
//   il n'écrit, ne modifie et n'efface jamais rien.
// - Toutes les clés de la table kv_store sont prises, sauf les codes PIN.
// - Chaque valeur est gardée exactement telle qu'elle est dans Supabase
//   (texte brut), pour permettre plus tard une restauration fidèle.
// Ce fichier est chargé AVANT app.js : les constantes de app.js (INK, PAPER…)
// ne sont lues qu'à l'usage. supabaseClient vient de index.html.
// ======================================================================

const SAUV_TAILLE_PAGE = 500; // Supabase limite le nombre de lignes par requête

// pin_code, trauma_pin_code, impression_pin_code et tout futur « xxx_pin_xxx ».
// Les lieux « geo:Épinal… » ou « geo:Capinghem… » ne sont pas des codes.
function sauvEstCodePin(cle) {
  return !cle.startsWith("geo:") && /(^|[^a-z])pin([^a-z]|$)/i.test(cle);
}

async function sauvLireTout() {
  if (!supabaseClient) throw new Error("Supabase non configuré");
  const lignes = [];
  let total = null;
  do {
    const { data, error, count } = await supabaseClient
      .from("kv_store")
      .select("id, value, updated_at", { count: "exact" })
      .order("id")
      .range(lignes.length, lignes.length + SAUV_TAILLE_PAGE - 1);
    if (error) throw error;
    total = count;
    if (!data || data.length === 0) break;
    lignes.push(...data);
  } while (lignes.length < total);
  if (lignes.length === 0) throw new Error("Aucune donnée reçue");
  if (lignes.length !== total) throw new Error(`Lecture incomplète : ${lignes.length} sur ${total}`);
  return lignes;
}

function sauvDecoder(valeur) {
  if (typeof valeur !== "string") return valeur;
  try { return JSON.parse(valeur); } catch (e) { return valeur; }
}

function sauvCompter(cle, contenu) {
  if (cle.startsWith("geo:")) return 1; // un lieu = une entrée
  if (Array.isArray(contenu)) return contenu.length;
  if (contenu && typeof contenu === "object") return Object.keys(contenu).length;
  return 1;
}

function sauvConstruire(lignes, maintenant) {
  const donnees = {}, modifieLe = {}, nombreParCle = {};
  const personnes = new Set();
  let nombreEntrees = 0;
  lignes.filter((l) => !sauvEstCodePin(l.id)).forEach((l) => {
    const contenu = sauvDecoder(l.value);
    donnees[l.id] = l.value;
    modifieLe[l.id] = l.updated_at;
    nombreParCle[l.id] = sauvCompter(l.id, contenu);
    nombreEntrees += nombreParCle[l.id];
    if (["biographies", "modifications", "personnes_ajoutees"].includes(l.id) && contenu && typeof contenu === "object") {
      Object.keys(contenu).forEach((id) => personnes.add(id));
    }
  });
  const deux = (n) => String(n).padStart(2, "0");
  const jour = `${maintenant.getFullYear()}-${deux(maintenant.getMonth() + 1)}-${deux(maintenant.getDate())}`;
  return {
    nomFichier: `sauvegarde-arbre-${jour}.json`,
    contenu: {
      format: "sauvegarde-arbre",
      version: 1,
      dateSauvegarde: maintenant.toISOString(),
      dateHeureLocale: `${jour} ${deux(maintenant.getHours())}:${deux(maintenant.getMinutes())}:${deux(maintenant.getSeconds())}`,
      nombrePersonnes: personnes.size,
      nombreEntrees,
      nombreEntreesParCle: nombreParCle,
      modifieLe,
      donnees,
    },
  };
}

function sauvTelecharger(nomFichier, texte) {
  const url = URL.createObjectURL(new Blob([texte], { type: "application/json" }));
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Protégé par le code de modification existant (pin_code), demandé à chaque fois.
// Si ce code n'a pas pu être lu, la sauvegarde est refusée : on ne propose jamais
// d'en créer un ici (ce fichier n'écrit rien).
// Bouton discret en bas de la page d'accueil, avec son message de résultat.
function BoutonSauvegarde({ fs, pinExistant }) {
  const h = React.createElement;
  const [enCours, setEnCours] = React.useState(false);
  const [resultat, setResultat] = React.useState(null);
  const [codeDemande, setCodeDemande] = React.useState(false);
  const demander = () => {
    setResultat(null);
    if (pinExistant) setCodeDemande(true);
    else setResultat({ ok: false, sansCode: true });
  };
  const lancer = async () => {
    setEnCours(true);
    setResultat(null);
    try {
      const { nomFichier, contenu } = sauvConstruire(await sauvLireTout(), new Date());
      const texte = JSON.stringify(contenu, null, 2);
      JSON.parse(texte); // contrôle : le fichier doit pouvoir être relu
      sauvTelecharger(nomFichier, texte);
      setResultat({ ok: true, nomFichier, personnes: contenu.nombrePersonnes, entrees: contenu.nombreEntrees });
    } catch (e) {
      console.error("Erreur de sauvegarde :", e);
      setResultat({ ok: false });
    }
    setEnCours(false);
  };
  const boite = (fond) => ({ background: fond, color: "#fff", borderRadius: 14, padding: "18px 22px", marginTop: 16, fontSize: fs(20), lineHeight: 1.5 });
  const titre = { fontSize: fs(24), fontWeight: 700 };
  return h("div", { style: { maxWidth: 620, margin: "48px auto 0", paddingTop: 20, borderTop: `1px solid ${INK_SOFT}`, textAlign: "center" } },
    h("button", { type: "button", className: "btn-big", style: { padding: "12px 24px", fontSize: fs(20) }, disabled: enCours || pinExistant === undefined, onClick: demander },
      enCours ? "Sauvegarde en cours…" : "Sauvegarde des données"),
    codeDemande && pinExistant && h("div", { style: { textAlign: "left" } }, h(PinModal, {
      fs, pinExistant,
      texteValidation: "Entrez votre code à 4 chiffres pour télécharger la sauvegarde.",
      onFermer: () => setCodeDemande(false),
      onValider: (code) => {
        if (code !== pinExistant) return false;
        setCodeDemande(false);
        lancer();
        return true;
      },
    })),
    resultat && resultat.ok && h("div", { role: "status", style: boite("#1E5631") },
      h("div", { style: titre }, "Sauvegarde téléchargée"),
      h("div", null, `${resultat.personnes} personnes et ${resultat.entrees} entrées.`),
      h("div", { style: { overflowWrap: "anywhere" } }, `Fichier : ${resultat.nomFichier}`)),
    resultat && !resultat.ok && h("div", { role: "alert", style: boite("#B3261E") },
      h("div", { style: titre }, "La sauvegarde a échoué"),
      h("div", null, resultat.sansCode
        ? "Votre code n'a pas pu être vérifié. Rechargez la page, puis réessayez."
        : "Aucun fichier n'a été téléchargé. Vos données ne sont pas touchées. Vérifiez la connexion Internet, puis réessayez.")));
}
