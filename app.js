// Suivi mode : achats et ventes de mode, dressing Vinted.
// Web app installable (PWA), données dans Supabase.

const CONFIG = {
  url: "https://omozmjjoswzmzypzpamf.supabase.co",
  cle: "sb_publishable_BBWDqY1cP0oHYxnTlQ1Z4w_C2X50XHU",
};
const FONCTIONS = CONFIG.url + "/functions/v1";
const HOTE = CONFIG.url.replace("https://", "");
const TAXONOMIE = {
  "Hauts": ["T-shirts", "Chemises et blouses", "Tops et débardeurs", "Sweats"],
  "Pulls et gilets": ["Pulls", "Gilets", "Pulls sans manches"],
  "Robes": ["Robes courtes", "Robes midi", "Robes longues", "Combinaisons"],
  "Jupes": ["Jupes courtes", "Jupes midi", "Jupes longues"],
  "Pantalons et jeans": ["Jeans", "Pantalons", "Shorts", "Leggings"],
  "Vestes et manteaux": ["Vestes", "Blazers", "Manteaux", "Trenchs", "Doudounes"],
  "Chaussures": ["Baskets", "Bottes et bottines", "Sandales", "Escarpins", "Ballerines", "Mocassins"],
  "Sacs": ["Sacs à main", "Sacs bandoulière", "Cabas", "Pochettes", "Sacs à dos"],
  "Accessoires": ["Ceintures", "Écharpes et foulards", "Bijoux", "Chapeaux et bonnets", "Lunettes de soleil"],
  "Autre": [],
};
const MARQUES = ["Sézane", "Mango", "Promod", "Petit Bateau", "Zara", "H&M", "Octobre Éditions", "Monoprix"]
  .sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));

// ---------------------------------------------------------------- Outils

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const prix = (n) => euros.format(Number(n) || 0);
const prixSigne = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + euros.format(Math.abs(n));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const normaliser = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const somme = (liste, f) => liste.reduce((t, x) => t + (Number(f(x)) || 0), 0);
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

function aujourdhui() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const moisCourant = () => aujourdhui().slice(0, 7);
function decalerMois(m, n) {
  const [a, mo] = m.split("-").map(Number);
  const d = new Date(a, mo - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function nomMois(m, court = false) {
  const [a, mo] = m.split("-").map(Number);
  const s = new Date(a, mo - 1, 1).toLocaleDateString("fr-FR", court ? { month: "short" } : { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const dateCourte = (iso) => new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
const dateHeure = (iso) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
function depuis(iso) {
  const j = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (j <= 0) return "aujourd’hui";
  if (j === 1) return "hier";
  return `il y a ${j} jours`;
}
function lireMontant(s) {
  const n = parseFloat(String(s).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

const ICONES = {
  accueil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/></svg>',
  operations: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>',
  ajout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  dressing: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M12 6.5a1.8 1.8 0 1 1 1.8-1.8c0 1-1.8 1.4-1.8 2.6M12 7.3 3.5 13.5c-.9.7-.4 2 .7 2h15.6c1.1 0 1.6-1.3.7-2L12 7.3z"/><path d="M6 15.5V19h12v-3.5"/></svg>',
  reglages: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  gauche: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',
  droite: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
};

// ---------------------------------------------------------------- Accès aux données

function traduire(err) {
  const m = String(err?.message ?? err ?? "");
  const table = [
    [/invalid login credentials/i, "E-mail ou mot de passe incorrect."],
    [/email not confirmed/i, "Confirme d’abord ton adresse e-mail avec le lien reçu par mail, puis reconnecte-toi."],
    [/already registered|already been registered/i, "Ce compte existe déjà : connecte-toi."],
    [/database error saving new user|inscriptions sont fermées/i, "Un compte existe déjà pour cette app : connecte-toi avec celui-ci."],
    [/password should be at least|at least 6/i, "Le mot de passe doit contenir au moins 6 caractères."],
    [/rate limit|too many/i, "Trop d’essais. Réessaie dans quelques minutes."],
    [/failed to fetch|network|load failed/i, "Pas de connexion au serveur. Vérifie ta connexion internet."],
    [/unable to validate email|invalid email/i, "Adresse e-mail invalide."],
  ];
  for (const [re, txt] of table) if (re.test(m)) return new Error(txt);
  return new Error(m || "Une erreur est survenue.");
}

function apiSupabase() {
  const sb = window.supabase.createClient(CONFIG.url, CONFIG.cle, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "suivi-mode-auth" },
  });
  const ok = ({ data, error }) => {
    if (error) throw traduire(error);
    return data;
  };
  let uid = null;
  return {
    async session() {
      const { data } = await sb.auth.getSession();
      uid = data.session?.user?.id ?? null;
      return data.session;
    },
    surAuth(cb) {
      sb.auth.onAuthStateChange((evt, s) => {
        uid = s?.user?.id ?? null;
        cb(evt, s);
      });
    },
    async connexion(email, mdp) { ok(await sb.auth.signInWithPassword({ email, password: mdp })); },
    async inscription(email, mdp) {
      const d = ok(await sb.auth.signUp({ email, password: mdp, options: { emailRedirectTo: location.origin + location.pathname } }));
      return Boolean(d.session);
    },
    async deconnexion() { await sb.auth.signOut(); },
    async operations() {
      return ok(await sb.from("operations").select("*").order("date", { ascending: false }).order("created_at", { ascending: false }));
    },
    async enregistrerOperation(op) {
      const { id, ...champs } = op;
      if (id) return ok(await sb.from("operations").update(champs).eq("id", id).select().single());
      return ok(await sb.from("operations").insert(champs).select().single());
    },
    async supprimerOperation(id) { ok(await sb.from("operations").delete().eq("id", id)); },
    async parametres() { return ok(await sb.from("parametres").select("*").maybeSingle()); },
    async majParametres(champs) { ok(await sb.from("parametres").update(champs).eq("user_id", uid)); },
    async regenererJeton() { return ok(await sb.rpc("regenerer_jeton")); },
    async budgets() { return ok(await sb.from("budgets").select("*")); },
    async fixerBudget(mois, montant) {
      if (montant === null) return ok(await sb.from("budgets").delete().eq("mois", mois));
      ok(await sb.from("budgets").upsert({ mois, montant }, { onConflict: "user_id,mois" }));
    },
    async annonces() {
      return ok(await sb.from("annonces_vinted").select("*").order("derniere_vue", { ascending: false }));
    },
    async lierAnnonce(vintedId, operationId) {
      ok(await sb.from("annonces_vinted").update({ operation_id: operationId }).eq("vinted_id", vintedId));
    },
    async effacerAnnonce(vintedId) { ok(await sb.from("annonces_vinted").delete().eq("vinted_id", vintedId)); },
    async importerDressing(annonces, complet) {
      return ok(await sb.rpc("importer_dressing", { p_annonces: annonces, p_complet: complet }));
    },
    async emails() {
      return ok(await sb.from("emails_recus").select("id, recu_le, expediteur, sujet, resultat, detail, operation_id")
        .order("recu_le", { ascending: false }).limit(25));
    },
  };
}

const api = window.SUIVI_DEMO_API ?? (window.supabase ? apiSupabase() : null);

// ---------------------------------------------------------------- État

const etat = {
  session: null,
  vue: "accueil",
  mois: moisCourant(),
  filtre: "tout",
  recherche: "",
  filtreDressing: "en_ligne",
  periode: "mois",
  ouvertes: new Set(),
  modeAuth: "connexion",
  ops: [],
  params: null,
  budgets: [],
  annonces: [],
  emails: [],
  premierAffichage: true,
};

async function charger() {
  const [ops, params, budgets, annonces, emails] = await Promise.all([
    api.operations(), api.parametres(), api.budgets(), api.annonces(), api.emails(),
  ]);
  Object.assign(etat, { ops, params, budgets, annonces, emails });
}

async function recharger() {
  try {
    await charger();
  } catch (e) {
    toast(traduire(e).message);
  }
  rendre();
}

// ---------------------------------------------------------------- Calculs

const PERIODES = [["mois", "Mois"], ["3", "3 mois"], ["6", "6 mois"], ["12", "12 mois"]];
const opsDuMois = (m) => etat.ops.filter((o) => o.date.startsWith(m));
function bilanOps(liste) {
  const ventes = somme(liste.filter((o) => o.type === "vente"), (o) => o.montant);
  const achats = somme(liste.filter((o) => o.type === "achat"), (o) => o.montant);
  return { ventes, achats, solde: ventes - achats, nombre: liste.length };
}
const bilan = (m) => bilanOps(opsDuMois(m));
function budgetDuMois(m) {
  const special = etat.budgets.find((b) => b.mois.startsWith(m));
  if (special) return { montant: Number(special.montant), special: true };
  const defaut = etat.params?.budget_defaut;
  return defaut == null ? null : { montant: Number(defaut), special: false };
}
// Mois couverts par la période choisie sur l'accueil (le mois affiché, ou les N derniers mois)
function moisDeLaPeriode() {
  if (etat.periode === "mois") return [etat.mois];
  const n = Number(etat.periode);
  return Array.from({ length: n }, (_, i) => decalerMois(moisCourant(), i - n + 1));
}
function opsDeLaPeriode() {
  const mois = new Set(moisDeLaPeriode());
  return etat.ops.filter((o) => mois.has(o.date.slice(0, 7)));
}
function titrePeriode() {
  if (etat.periode === "mois") {
    return { titre: nomMois(etat.mois), libelle: `Solde de ${nomMois(etat.mois).split(" ")[0].toLowerCase()}`, plage: "" };
  }
  const mois = moisDeLaPeriode();
  const premier = mois[0], dernier = mois[mois.length - 1];
  const memeAnnee = premier.slice(0, 4) === dernier.slice(0, 4);
  const debut = memeAnnee ? nomMois(premier).split(" ")[0] : nomMois(premier);
  const plage = `${debut} à ${nomMois(dernier).toLowerCase()}`;
  return { titre: `${mois.length} derniers mois`, libelle: `Solde sur ${mois.length} mois`, plage };
}
const enLigne = () => etat.annonces.filter((a) => a.en_ligne);
const horsLigne = () => etat.annonces.filter((a) => !a.en_ligne)
  .sort((a, b) => String(b.retiree_le).localeCompare(String(a.retiree_le)));

// ---------------------------------------------------------------- Rendu

const app = document.getElementById("app");
const feuille = document.getElementById("feuille");

function rendre() {
  const y = window.scrollY;
  app.innerHTML = etat.session ? coque() : ecranConnexion();
  if (etat.session) window.scrollTo(0, etat.vueChangee ? 0 : y);
  etat.vueChangee = false;
  etat.premierAffichage = false;
}

function coque() {
  const vues = { accueil: vueAccueil, operations: vueOperations, dressing: vueDressing, reglages: vueReglages };
  const onglet = (id, libelle) =>
    `<button class="onglet" data-action="vue" data-vue="${id}" ${etat.vue === id ? 'aria-current="page"' : ""}>${ICONES[id]}<span>${libelle}</span></button>`;
  return `<main class="page">${vues[etat.vue]()}</main>
  <nav class="onglets" aria-label="Navigation">
    ${onglet("accueil", "Accueil")}${onglet("operations", "Opérations")}
    <button class="onglet-ajout" data-action="nouvelle" aria-label="Ajouter un achat ou une vente">${ICONES.ajout}</button>
    ${onglet("dressing", "Dressing")}${onglet("reglages", "Réglages")}
  </nav>`;
}

function ecranConnexion() {
  const inscr = etat.modeAuth === "inscription";
  return `<main class="connexion">
    <div class="etiquette-zone"><div class="etiquette etiquette--accueil ${etat.premierAffichage ? "entree" : ""}" aria-hidden="true">
      <div class="etiquette-corps"><span class="etiquette-marque">Suivi mode</span><span class="etiquette-libelle">Achats, ventes et dressing Vinted</span></div>
    </div></div>
    <form id="form-auth" class="carte" novalidate>
      <h1>${inscr ? "Créer ton compte" : "Connexion"}</h1>
      <p class="discret">${inscr ? "Un seul compte peut être créé sur cette app : le tien." : "Connecte-toi pour retrouver tes achats et ventes."}</p>
      <label class="champ">Adresse e-mail<input type="email" name="email" autocomplete="email" inputmode="email" required></label>
      <label class="champ">Mot de passe<input type="password" name="mdp" autocomplete="${inscr ? "new-password" : "current-password"}" minlength="6" required></label>
      <p class="erreur" id="auth-erreur" role="alert"></p>
      <div class="feuille-actions">
        <button class="btn btn-principal btn-large" type="submit">${inscr ? "Créer mon compte" : "Se connecter"}</button>
        <button class="btn-lien" type="button" data-action="basculer-auth">${inscr ? "J’ai déjà un compte" : "Première fois ? Créer mon compte"}</button>
      </div>
    </form>
  </main>`;
}

// ----- Accueil

function vueAccueil() {
  const ops = opsDeLaPeriode();
  const b = bilanOps(ops);
  const t = titrePeriode();
  const parMois = etat.periode === "mois";
  const enCours = etat.mois === moisCourant();
  const segment = PERIODES.map(([k, lib]) =>
    `<button data-action="periode" data-periode="${k}" aria-pressed="${etat.periode === k}">${lib}</button>`).join("");

  return `<header class="entete-accueil">
      <div class="segment" role="group" aria-label="Période">${segment}</div>
      <div class="mois-nav">
        ${parMois ? `<button class="icone-btn" data-action="mois" data-n="-1" aria-label="Mois précédent">${ICONES.gauche}</button>` : ""}
        <div class="titre-periode"><h1>${esc(t.titre)}</h1>${t.plage ? `<p class="discret">${esc(t.plage)}</p>` : ""}</div>
        ${parMois ? `<button class="icone-btn" data-action="mois" data-n="1" aria-label="Mois suivant" ${enCours ? "disabled" : ""}>${ICONES.droite}</button>` : ""}
      </div>
    </header>

    <section class="etiquette-zone" aria-label="${esc(t.libelle)}">
      <div class="etiquette ${etat.premierAffichage ? "entree" : ""}">
        <div class="etiquette-corps">
          <span class="etiquette-libelle">${esc(t.libelle)}</span>
          <span class="etiquette-montant">${prixSigne(b.solde)}</span>
          <dl class="etiquette-detail">
            <div><dt>Ventes</dt><dd>${prix(b.ventes)}</dd></div>
            <div><dt>Achats</dt><dd>${prix(b.achats)}</dd></div>
          </dl>
        </div>
      </div>
    </section>

    ${blocBudget(b)}

    <section class="bloc">
      <div class="bloc-tete"><h2>Par catégorie</h2>${ops.length ? `<span class="discret">${pluriel(ops.length, "opération", "opérations")}</span>` : ""}</div>
      ${ops.length ? resumeCategories(ops)
        : `<div class="vide"><strong>Aucune opération sur cette période</strong>Ajoute un achat ou une vente avec le bouton +. Les ventes et achats Vinted reçus par e-mail arrivent ici tout seuls.</div>`}
    </section>

    <section class="bloc"><h2>Évolution</h2>${graphique()}</section>

    <section class="bloc">
      <div class="bloc-tete"><h2>Dressing Vinted</h2>
        <span class="discret">${etat.params?.dressing_maj_le ? "Mis à jour " + depuis(etat.params.dressing_maj_le) : "Jamais mis à jour"}</span></div>
      ${chiffresDressing(true)}
    </section>

    ${ops.length ? `<section class="bloc">
      <div class="bloc-tete"><h2>Dernières opérations</h2>${ops.length > 5 ? `<button class="btn-lien" data-action="vue" data-vue="operations">Tout voir</button>` : ""}</div>
      <div class="liste">${ops.slice(0, 5).map(ligneOperation).join("")}</div>
    </section>` : ""}`;
}

function blocBudget(b) {
  const mois = moisDeLaPeriode();
  const parMois = etat.periode === "mois";
  const budgets = mois.map(budgetDuMois).filter(Boolean);
  if (!budgets.length) {
    return parMois ? `<button class="budget budget-vide" data-action="budget">Fixer un budget pour ce mois</button>` : "";
  }
  const total = somme(budgets, (x) => x.montant);
  const deduites = Boolean(etat.params?.ventes_deduites);
  const depense = b.achats - (deduites ? b.ventes : 0);
  const reste = total - depense;
  const p = total > 0 ? Math.min(100, Math.max(0, (depense / total) * 100)) : depense > 0 ? 100 : 0;
  const depasse = reste < 0;
  const libelle = parMois ? `Budget du mois : ${prix(total)}` : `Budget sur ${mois.length} mois : ${prix(total)}`;
  const notes = [
    deduites ? "Les ventes sont déduites des achats." : "",
    !parMois && budgets.length < mois.length ? `Budget défini pour ${budgets.length} mois sur ${mois.length}.` : "",
  ].filter(Boolean).join(" ");
  const balise = parMois ? "button" : "div";
  return `<${balise} class="budget ${depasse ? "depasse" : ""}" ${parMois ? 'data-action="budget"' : ""}>
    <span class="budget-libelle">${libelle}</span>
    <span class="budget-ligne"><strong>${depasse ? `Dépassé de ${prix(-reste)}` : `${prix(reste)} restants`}</strong><span class="discret">${prix(Math.max(depense, 0))} dépensés</span></span>
    <span class="jauge" role="img" aria-label="${Math.round(p)} % du budget utilisé"><span class="jauge-rempli" style="--p:${p.toFixed(1)}%"></span></span>
    ${notes ? `<span class="budget-note">${notes}</span>` : ""}
  </${balise}>`;
}

// Résumé par catégorie, dépliable en sous-catégories
function regrouper(ops, cle) {
  const groupes = new Map();
  for (const o of ops) {
    const nom = cle(o);
    if (!groupes.has(nom)) groupes.set(nom, { nom, achats: 0, ventes: 0, nombre: 0, ops: [] });
    const g = groupes.get(nom);
    g[o.type === "vente" ? "ventes" : "achats"] += Number(o.montant) || 0;
    g.nombre += 1;
    g.ops.push(o);
  }
  return [...groupes.values()].sort((a, b) => (b.achats + b.ventes) - (a.achats + a.ventes) || a.nom.localeCompare(b.nom, "fr"));
}

function montantsGroupe(g) {
  return `<span class="ligne-droite">
    ${g.ventes ? `<span class="montant vente">+${prix(g.ventes)}</span>` : ""}
    ${g.achats ? `<span class="montant achat">−${prix(g.achats)}</span>` : ""}
    ${!g.ventes && !g.achats ? `<span class="montant">${prix(0)}</span>` : ""}
  </span>`;
}

function barreGroupe(g, max) {
  const v = (g.ventes / max) * 100, a = (g.achats / max) * 100;
  return `<span class="barre" aria-hidden="true"><span class="barre-vente" style="width:${v.toFixed(1)}%"></span><span class="barre-achat" style="width:${a.toFixed(1)}%"></span></span>`;
}

function resumeCategories(ops) {
  const categories = regrouper(ops, (o) => o.categorie || "Sans catégorie");
  const max = Math.max(1, ...categories.map((g) => g.achats + g.ventes));
  return `<div class="liste">${categories.map((g) => {
    const sous = regrouper(g.ops, (o) => o.sous_categorie || "Sans sous-catégorie");
    const depliable = g.nom !== "Sans catégorie" && !(sous.length === 1 && sous[0].nom === "Sans sous-catégorie");
    const ouverte = depliable && etat.ouvertes.has(g.nom);
    const tete = `<span class="ligne-txt"><span class="ligne-titre">${esc(g.nom)}</span>
        <span class="ligne-meta">${pluriel(g.nombre, "opération", "opérations")}</span>${barreGroupe(g, max)}</span>
      ${montantsGroupe(g)}`;
    return `<div class="categorie ${ouverte ? "ouverte" : ""}">
      ${depliable
        ? `<button class="ligne" data-action="categorie" data-cat="${esc(g.nom)}" aria-expanded="${ouverte}">${tete}<span class="chevron" aria-hidden="true">${ICONES.droite}</span></button>`
        : `<div class="ligne">${tete}<span class="chevron chevron-vide"></span></div>`}
      ${ouverte ? `<div class="sous-liste">${sous.map((s) => `<div class="ligne ligne-sous">
          <span class="ligne-txt"><span class="ligne-titre">${esc(s.nom)}</span>
          <span class="ligne-meta">${pluriel(s.nombre, "opération", "opérations")}</span>${barreGroupe(s, max)}</span>
          ${montantsGroupe(s)}<span class="chevron chevron-vide"></span></div>`).join("")}</div>` : ""}
    </div>`;
  }).join("")}</div>`;
}

function graphique() {
  const fin = etat.periode === "mois" ? etat.mois : moisCourant();
  const n = etat.periode === "12" ? 12 : 6;
  const mois = Array.from({ length: n }, (_, i) => decalerMois(fin, i - n + 1));
  const dans = new Set(moisDeLaPeriode());
  const donnees = mois.map((m) => ({ m, ...bilan(m) }));
  const max = Math.max(1, ...donnees.flatMap((d) => [d.ventes, d.achats]));
  const L = 320, H = 132, base = 108, haut = 92, pas = L / n;
  const lb = Math.min(14, pas * 0.32), police = n > 6 ? 10 : 12;
  const barres = donnees.map((d, i) => {
    const x = i * pas + pas / 2;
    const hv = (d.ventes / max) * haut, ha = (d.achats / max) * haut;
    const actif = dans.has(d.m);
    return `<g opacity="${actif ? 1 : 0.35}"><title>${esc(nomMois(d.m))} : ventes ${prix(d.ventes)}, achats ${prix(d.achats)}</title>
      <rect x="${(x - lb - 1).toFixed(1)}" y="${(base - hv).toFixed(1)}" width="${lb.toFixed(1)}" height="${Math.max(hv, d.ventes ? 2 : 0).toFixed(1)}" rx="3" fill="var(--vente)"/>
      <rect x="${(x + 1).toFixed(1)}" y="${(base - ha).toFixed(1)}" width="${lb.toFixed(1)}" height="${Math.max(ha, d.achats ? 2 : 0).toFixed(1)}" rx="3" fill="var(--achat)"/>
      <text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="${police}" fill="var(--encre)" font-weight="${actif ? 650 : 400}">${esc(nomMois(d.m, true).replace(".", ""))}</text></g>`;
  }).join("");
  return `<div class="graphique"><svg viewBox="0 0 ${L} ${H}" role="img" aria-label="Ventes et achats par mois">
      <line x1="0" x2="${L}" y1="${base + 0.5}" y2="${base + 0.5}" stroke="var(--trait)"/>${barres}</svg>
    <div class="legende"><span class="l-vente">Ventes</span><span class="l-achat">Achats</span><span style="margin-left:auto">max ${prix(max)}</span></div></div>`;
}

function chiffresDressing(lien) {
  const en = enLigne();
  const contenu = `
    <span><span class="chiffre-val">${en.length}</span><span class="chiffre-lib">en ligne</span></span>
    <span><span class="chiffre-val">${euros.format(somme(en, (a) => a.prix)).replace(/,00/, "")}</span><span class="chiffre-lib">valeur affichée</span></span>
    <span><span class="chiffre-val">${somme(en, (a) => a.favoris)}</span><span class="chiffre-lib">favoris</span></span>`;
  return lien ? `<button class="chiffres" data-action="vue" data-vue="dressing" aria-label="Voir le dressing">${contenu}</button>` : `<div class="chiffres">${contenu}</div>`;
}

function titreOperation(o) {
  return o.sous_categorie || o.categorie || o.article || (o.type === "vente" ? "Vente" : "Achat");
}

function ligneOperation(o) {
  const meta = [o.marque, dateCourte(o.date)].filter(Boolean).join(", ");
  return `<button class="ligne" data-action="editer" data-id="${esc(o.id)}">
    <span class="ligne-txt"><span class="ligne-titre">${esc(titreOperation(o))}</span><span class="ligne-meta">${esc(meta)}</span></span>
    <span class="ligne-droite"><span class="montant ${o.type}">${o.type === "vente" ? "+" : "−"}${prix(o.montant)}</span></span>
  </button>`;
}

// ----- Opérations

function vueOperations() {
  const f = (id, lib) => `<button data-action="filtre" data-filtre="${id}" aria-pressed="${etat.filtre === id}">${lib}</button>`;
  return `<header class="entete"><h1>Opérations</h1></header>
    <div class="segment" role="group" aria-label="Filtrer">${f("tout", "Tout")}${f("achat", "Achats")}${f("vente", "Ventes")}</div>
    <input class="recherche" type="search" id="recherche" placeholder="Rechercher une catégorie, une marque" value="${esc(etat.recherche)}" aria-label="Rechercher">
    <div id="liste-ops">${listeOperations()}</div>`;
}

function listeOperations() {
  const q = normaliser(etat.recherche);
  const liste = etat.ops.filter((o) => {
    if ((etat.filtre === "achat" || etat.filtre === "vente") && o.type !== etat.filtre) return false;
    if (q && !normaliser([o.categorie, o.sous_categorie, o.marque, o.article, o.notes].join(" ")).includes(q)) return false;
    return true;
  });
  if (!liste.length) {
    if (!etat.ops.length) return `<div class="vide" style="margin-top:16px"><strong>Aucune opération pour l’instant</strong>Ajoute ton premier achat ou ta première vente avec le bouton +.</div>`;
    return `<div class="vide" style="margin-top:16px"><strong>Aucun résultat</strong>Essaie un autre filtre ou une autre recherche.</div>`;
  }
  const groupes = new Map();
  for (const o of liste) {
    const m = o.date.slice(0, 7);
    if (!groupes.has(m)) groupes.set(m, []);
    groupes.get(m).push(o);
  }
  return [...groupes].map(([m, ops]) => {
    const net = somme(ops, (o) => (o.type === "vente" ? 1 : -1) * o.montant);
    return `<div class="groupe-mois"><h2>${nomMois(m)}</h2><span class="discret">${prixSigne(net)}</span></div>
      <div class="liste">${ops.map(ligneOperation).join("")}</div>`;
  }).join("");
}

// ----- Dressing

function vueDressing() {
  const p = etat.params ?? {};
  const f = (id, lib) => `<button data-action="filtre-dressing" data-filtre="${id}" aria-pressed="${etat.filtreDressing === id}">${lib}</button>`;
  const en = enLigne(), hors = horsLigne(), reservees = en.filter((a) => a.reservee);
  const favoriPret = Boolean(p.jeton_reception);

  let contenu;
  if (!etat.annonces.length) {
    contenu = `<div class="vide"><strong>Ton dressing n’est pas encore importé</strong>Suis les deux étapes ci-dessus depuis Safari sur ton iPhone : tes annonces en vente apparaîtront ici avec leur prix, leurs favoris et leurs vues.</div>`;
  } else if (etat.filtreDressing === "hors_ligne") {
    contenu = hors.length
      ? `<p class="note" style="margin:0 0 10px">Annonces absentes lors de la dernière mise à jour complète : vendues, supprimées ou masquées.</p>
         <div class="liste">${hors.map(ligneHorsLigne).join("")}</div>`
      : `<div class="vide"><strong>Aucune annonce sortie du dressing</strong>Quand une annonce disparaît de ton profil (vendue ou supprimée), elle apparaît ici pour que tu enregistres la vente.</div>`;
  } else {
    const liste = etat.filtreDressing === "reservees" ? reservees : en;
    contenu = liste.length ? `<div class="grille">${liste.map(carteAnnonce).join("")}</div>`
      : `<div class="vide"><strong>Aucune annonce réservée</strong>Les annonces réservées pour un acheteur s’affichent ici.</div>`;
  }

  return `<header class="entete"><h1>Dressing Vinted</h1></header>
    ${chiffresDressing(false)}
    <p class="note">${p.dressing_maj_le ? `Dernière mise à jour le ${dateHeure(p.dressing_maj_le)}.` : "Pas encore de mise à jour."}${en.some((a) => a.vues != null) ? ` ${somme(en, (a) => a.vues)} vues au total.` : ""}</p>

    <section class="carte" style="margin-top:14px">
      <h3>Mettre à jour depuis ton profil</h3>
      <ol class="etapes">
        <li>Ouvre ton profil Vinted dans Safari${p.vinted_profil_url ? "" : " (adresse en vinted.fr/member/…)"}.</li>
        <li>Touche le favori « → Suivi mode » dans tes signets.</li>
      </ol>
      <div class="rangee">
        ${p.vinted_profil_url ? `<button class="btn btn-petit" data-action="copier" data-texte="${esc(p.vinted_profil_url)}">Copier le lien du profil</button>` : ""}
        ${favoriPret ? `<button class="btn btn-petit" data-action="vue" data-vue="reglages" data-ancre="favori">Installer le favori</button>` : ""}
        <button class="btn btn-petit" data-action="coller-import">Coller un import</button>
      </div>
    </section>

    <div class="segment" role="group" aria-label="Afficher" style="margin-top:22px">
      ${f("en_ligne", `En ligne (${en.length})`)}${f("reservees", `Réservées (${reservees.length})`)}${f("hors_ligne", `Sorties (${hors.length})`)}
    </div>
    <div style="margin-top:14px">${contenu}</div>`;
}

function carteAnnonce(a) {
  const meta = [a.marque, a.taille].filter(Boolean).join(", ");
  const stats = [a.favoris != null ? pluriel(a.favoris, "favori", "favoris") : null, a.vues != null ? pluriel(a.vues, "vue", "vues") : null].filter(Boolean).join(", ");
  const photo = a.photo ? `<img src="${esc(a.photo)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : "";
  const balise = a.url ? "a" : "div";
  const attrs = a.url ? `href="${esc(a.url)}" target="_blank" rel="noopener noreferrer"` : "";
  return `<${balise} class="annonce" ${attrs}>
    <span class="annonce-photo">${photo}${a.prix != null ? `<span class="pastille">${prix(a.prix)}</span>` : ""}${a.reservee ? '<span class="reservee">Réservée</span>' : ""}</span>
    <span class="annonce-txt"><span class="annonce-titre">${esc(a.titre)}</span>
      ${meta ? `<span class="annonce-meta" style="display:block">${esc(meta)}</span>` : ""}
      ${stats ? `<span class="annonce-meta" style="display:block">${esc(stats)}</span>` : ""}</span>
  </${balise}>`;
}

function ligneHorsLigne(a) {
  const photo = a.photo ? `<img src="${esc(a.photo)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="sans-photo"></span>';
  const op = a.operation_id ? etat.ops.find((o) => o.id === a.operation_id) : null;
  return `<div class="retiree">${photo}
    <span class="ligne-txt"><span class="ligne-titre">${esc(a.titre)}</span>
      <span class="ligne-meta">${a.prix != null ? prix(a.prix) + ", " : ""}sortie ${a.retiree_le ? "le " + dateCourte(a.retiree_le) : ""}</span>
      ${op ? `<span class="ligne-meta">Vente enregistrée : ${prix(op.montant)} le ${dateCourte(op.date)}</span>` : ""}</span>
    ${op ? "" : `<span class="ligne-droite">
      <button class="btn btn-petit btn-principal" data-action="vendue" data-id="${a.vinted_id}">C’est vendu</button>
      <button class="btn-lien" style="font-size:13px;padding:2px 0" data-action="effacer-annonce" data-id="${a.vinted_id}">Effacer</button></span>`}
  </div>`;
}

// ----- Réglages

function adresseReception(jeton) {
  return `https://vinted:${jeton}@${HOTE}/functions/v1/vinted-email`;
}

function codeFavori(jeton) {
  // Exécuté dans Safari sur la page de profil Vinted : lit les annonces via la même API
  // que la page elle-même, puis les envoie à Suivi mode (ou propose de les copier).
  const src = String.raw`(async()=>{
const T="__T__",U="__U__";
const m=location.pathname.match(/\/member\/(\d+)/);
if(!/(^|\.)vinted\.[a-z.]+$/.test(location.hostname)||!m){alert("Suivi mode : ouvre d'abord ta page de profil Vinted (adresse en vinted.fr/member/...).");return;}
const id=m[1],o=location.origin,att=ms=>new Promise(r=>setTimeout(r,ms));
const vendu=i=>i.is_closed===true||i.is_sold===true||i.item_closing_action==="sold";
const norm=i=>{const p=i.price&&typeof i.price==="object"?i.price.amount:i.price;const ph=i.photo&&(i.photo.url||i.photo.full_size_url)||i.photos&&i.photos[0]&&i.photos[0].url||"";return{id:String(i.id),titre:i.title||"",prix:p==null?null:String(p).replace(",","."),devise:i.price&&i.price.currency_code||i.currency||"EUR",marque:i.brand_title||i.brand&&i.brand.title||"",taille:i.size_title||"",etat:typeof i.status==="string"?i.status:"",photo:ph,url:i.url&&/^https:/.test(i.url)?i.url:o+"/items/"+i.id,favoris:i.favourite_count!=null?i.favourite_count:null,vues:i.view_count!=null?i.view_count:null,reservee:!!i.is_reserved};};
let a=[],complet=false;
for(const chemin of ["/api/v2/wardrobe/"+id+"/items?order=relevance&","/api/v2/users/"+id+"/items?"]){
a=[];let p=1,tp=1;
try{do{const r=await fetch(o+chemin+"page="+p+"&per_page=96",{credentials:"include",headers:{accept:"application/json"}});
if(!r.ok)throw new Error("HTTP "+r.status);const j=await r.json();if(!Array.isArray(j.items))throw new Error("format");
j.items.forEach(i=>{if(!vendu(i))a.push(norm(i));});
tp=j.pagination&&j.pagination.total_pages||1;p++;if(p<=tp)await att(400);
}while(p<=tp&&p<=40);
complet=p>tp;break;
}catch(e){if(a.length){complet=false;break;}}
}
if(!a.length){
document.querySelectorAll('[data-testid^="product-item-id-"]').forEach(el=>{const k=(el.getAttribute("data-testid").match(/product-item-id-(\d+)/)||[])[1];if(!k||a.some(x=>x.id===k))return;const im=el.querySelector("img"),li=el.querySelector('a[href*="/items/"]'),tx=el.innerText||"",pm=tx.match(/(\d+(?:[.,]\d{1,2})?)\s*€/);a.push({id:k,titre:im&&im.alt||li&&li.title||"",prix:pm?pm[1].replace(",","."):null,photo:im&&/^https:/.test(im.src)?im.src:"",url:li?li.href:o+"/items/"+k});});
complet=false;
}
if(!a.length){alert("Suivi mode : aucune annonce trouvée sur cette page.");return;}
try{
const r=await fetch(U,{method:"POST",headers:{"content-type":"application/json","x-ingest-token":T},body:JSON.stringify({annonces:a,complet:complet,profil:o+"/member/"+id})});
const j=await r.json();if(!r.ok)throw new Error(j.erreur||("HTTP "+r.status));
alert("Suivi mode : "+j.recues+" annonces importées, dont "+j.nouvelles+" nouvelles."+(j.retirees?" "+j.retirees+(j.retirees>1?" ne sont":" n'est")+" plus en ligne.":"")+(complet?"":" Import partiel : les annonces absentes n'ont pas été retirées."));
}catch(e){
const b=document.createElement("div");
b.style.cssText="position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483647;background:#1D2433;color:#fff;padding:16px;border-radius:14px;font:15px/1.4 -apple-system,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)";
b.textContent="Envoi direct impossible ("+(e.message||e)+"). Copie les annonces, puis colle-les dans Suivi mode, onglet Dressing.";
const c=document.createElement("button");c.textContent="Copier "+a.length+" annonces";
c.style.cssText="display:block;margin-top:12px;width:100%;padding:12px;border:0;border-radius:10px;background:#D9B877;color:#1D2433;font:600 16px -apple-system,system-ui,sans-serif";
c.onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify({suivimode:1,annonces:a,complet:complet}));c.textContent="Copié. Ouvre Suivi mode, Dressing, Coller un import.";setTimeout(()=>b.remove(),5000);}catch(x){c.textContent="Copie refusée par le navigateur.";}};
b.appendChild(c);document.body.appendChild(b);
}
})();`;
  const code = src.replace("__T__", jeton).replace("__U__", `${FONCTIONS}/vinted-dressing`).replace(/\n/g, "");
  return "javascript:" + encodeURIComponent(code);
}

function vueReglages() {
  const p = etat.params ?? {};
  const jeton = p.jeton_reception ?? "";
  const installee = window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches;
  const etatsEmail = { operation: "Opération créée", ignore: "Ignoré", doublon: "Déjà enregistré", erreur: "Erreur", en_attente: "En cours" };

  return `<div class="reglages"><header class="entete"><h1>Réglages</h1></header>

  ${installee ? "" : `<section class="carte">
    <h3>Installer l’app sur ton iPhone</h3>
    <ol class="etapes"><li>Ouvre cette page dans Safari.</li><li>Touche le bouton Partager, puis « Sur l’écran d’accueil ».</li><li>Ouvre Suivi mode depuis son icône et connecte-toi une fois.</li></ol>
  </section>`}

  <section class="carte">
    <h3>Budget</h3>
    <form id="form-budget">
      <label class="champ">Budget mensuel par défaut (€)<input name="budget" inputmode="decimal" placeholder="Aucun" value="${p.budget_defaut != null ? esc(String(p.budget_defaut).replace(".", ",")) : ""}"></label>
      <label class="bascule"><span>Déduire les ventes des achats dans le budget</span><input type="checkbox" name="deduites" ${p.ventes_deduites ? "checked" : ""}></label>
      <div class="rangee"><button class="btn btn-petit btn-principal" type="submit">Enregistrer le budget</button></div>
    </form>
    <p class="note">Tu peux aussi fixer un budget différent pour un mois précis depuis l’accueil.</p>
  </section>

  <section class="carte">
    <h3>Profil Vinted</h3>
    <form id="form-profil">
      <label class="champ">Lien de ton profil<input name="profil" type="url" inputmode="url" placeholder="https://www.vinted.fr/member/123456789-pseudo" value="${esc(p.vinted_profil_url ?? "")}"></label>
      <div class="rangee"><button class="btn btn-petit btn-principal" type="submit">Enregistrer le lien</button></div>
    </form>
    <p class="note">Sur Vinted : ton profil, bouton Partager, « Copier le lien ».</p>
  </section>

  <section class="carte" id="favori">
    <h3>Favori « → Suivi mode » (dressing)</h3>
    <p>Ce favori Safari envoie les annonces de ton profil Vinted vers l’app.</p>
    <ol class="etapes">
      <li>Touche « Copier le code du favori ».</li>
      <li>Dans Safari, ajoute n’importe quelle page à tes signets (Partager, « Ajouter un signet »), nomme-le « → Suivi mode ».</li>
      <li>Ouvre tes signets, touche Modifier, puis ce signet : remplace l’adresse par le code copié.</li>
      <li>Sur ton profil Vinted dans Safari, ouvre tes signets et touche « → Suivi mode ».</li>
    </ol>
    <div class="rangee"><button class="btn btn-petit btn-principal" data-action="copier" data-texte="${esc(codeFavori(jeton))}" ${jeton ? "" : "disabled"}>Copier le code du favori</button></div>
    <p class="note">Si l’app Vinted s’ouvre à la place de Safari, colle le lien de ton profil directement dans la barre d’adresse de Safari.</p>
  </section>

  <section class="carte">
    <h3>E-mails Vinted depuis Outlook</h3>
    <p>Outlook transfère tes e-mails Vinted vers une adresse de réception gratuite (CloudMailin), qui les envoie à l’app. Les ventes et achats y sont ajoutés automatiquement.</p>
    <ol class="etapes">
      <li>Crée un compte gratuit sur cloudmailin.com et une nouvelle adresse.</li>
      <li>Comme URL de destination, colle l’adresse ci-dessous, format « JSON (Normalized) ».</li>
      <li>Note l’adresse e-mail en …@cloudmailin.net que CloudMailin te donne.</li>
      <li>Sur outlook.com : Paramètres, Courrier, Règles, « Ajouter une nouvelle règle ». Condition « L’adresse de l’expéditeur inclut » : vinted. Action « Transférer à » : l’adresse CloudMailin.</li>
      <li>Transfère un ancien e-mail de vente Vinted à l’adresse CloudMailin pour tester : il doit apparaître ci-dessous.</li>
    </ol>
    <div class="copie"><input readonly value="${esc(jeton ? adresseReception(jeton) : "")}" aria-label="Adresse de réception"><button class="btn btn-petit" data-action="copier" data-texte="${esc(jeton ? adresseReception(jeton) : "")}">Copier</button></div>
    <h3 style="margin-top:18px">Derniers e-mails reçus</h3>
    ${etat.emails.length ? `<div>${etat.emails.map((e) => `<div class="e-mail">
        <div class="e-mail-sujet">${esc(e.sujet || "(sans objet)")}</div>
        <div class="e-mail-detail"><span class="etat-email ${esc(e.resultat)}">${esc(etatsEmail[e.resultat] ?? e.resultat)}</span> ${esc(dateHeure(e.recu_le))}${e.detail ? ", " + esc(e.detail) : ""}</div>
      </div>`).join("")}</div>` : `<p class="note">Aucun e-mail reçu pour l’instant.</p>`}
  </section>

  <section class="carte">
    <h3>Sécurité</h3>
    <p class="note" style="margin-top:0">L’adresse de réception et le favori contiennent une clé personnelle. Si tu l’as partagée par erreur, change-la : il faudra ensuite recopier l’adresse dans CloudMailin et le code du favori.</p>
    <div class="rangee"><button class="btn btn-petit btn-danger" data-action="regenerer">Changer la clé personnelle</button></div>
  </section>

  <section class="carte">
    <h3>Données</h3>
    <div class="rangee"><button class="btn btn-petit" data-action="export">Exporter les opérations (CSV)</button></div>
  </section>

  <section class="carte">
    <h3>Compte</h3>
    <p class="discret">${esc(etat.session?.user?.email ?? "")}</p>
    <div class="rangee"><button class="btn btn-petit" data-action="deconnexion">Se déconnecter</button></div>
  </section></div>`;
}

// ---------------------------------------------------------------- Feuilles (formulaires)

function ouvrirFeuille(titre, corps) {
  feuille.innerHTML = `<div class="feuille-tete"><h2 id="feuille-titre">${esc(titre)}</h2>
    <button class="btn btn-petit" data-action="fermer" type="button">Fermer</button></div>
    <div class="feuille-corps">${corps}</div>`;
  if (!feuille.open) feuille.showModal();
}
const fermerFeuille = () => feuille.open && feuille.close();
feuille.addEventListener("close", () => { feuille.innerHTML = ""; });

function optionsMarques(valeur) {
  const autre = valeur && !MARQUES.includes(valeur);
  return `<option value="">Choisir</option>` +
    MARQUES.map((m) => `<option ${m === valeur ? "selected" : ""}>${esc(m)}</option>`).join("") +
    `<option value="__autre" ${autre ? "selected" : ""}>Autre</option>`;
}

function optionsCategories(valeur) {
  const inconnue = valeur && !(valeur in TAXONOMIE) ? `<option selected>${esc(valeur)}</option>` : "";
  return `<option value="">Choisir</option>` +
    Object.keys(TAXONOMIE).map((c) => `<option ${c === valeur ? "selected" : ""}>${esc(c)}</option>`).join("") + inconnue;
}

function optionsSous(categorie, valeur) {
  const liste = TAXONOMIE[categorie] ?? [];
  const inconnue = valeur && !liste.includes(valeur) ? `<option selected>${esc(valeur)}</option>` : "";
  return `<option value="">Non précisée</option>` +
    liste.map((s) => `<option ${s === valeur ? "selected" : ""}>${esc(s)}</option>`).join("") + inconnue;
}

function feuilleOperation(op, annonce = null) {
  const nouveau = !op.id;
  const type = op.type ?? "achat";
  const correspondance = annonce ? trouverVenteExistante(annonce) : null;
  const autreMarque = op.marque && !MARQUES.includes(op.marque);
  const aSous = (TAXONOMIE[op.categorie]?.length ?? 0) > 0 || Boolean(op.sous_categorie);
  const libelle = nouveau ? (type === "vente" ? "Ajouter la vente" : "Ajouter l’achat") : "Enregistrer";
  const info = [
    op.origine === "email" ? "Reçue par e-mail Vinted : vérifie le montant." : "",
    op.article ? `Article Vinted : ${op.article}` : "",
  ].filter(Boolean);

  ouvrirFeuille(nouveau ? (annonce ? "Enregistrer la vente" : "Nouvelle opération") : "Modifier l’opération", `
    <form id="form-op" data-id="${esc(op.id ?? "")}" data-annonce="${annonce ? esc(annonce.vinted_id) : ""}"
      data-site="${esc(op.site ?? "")}" data-article="${esc(op.article ?? "")}" novalidate>
      ${correspondance ? `<div class="encart">Une vente proche existe déjà : <strong>${esc(titreOperation(correspondance))}</strong>, ${prix(correspondance.montant)}, ${dateCourte(correspondance.date)}
        <button class="btn btn-petit" type="button" data-action="lier-existante" data-op="${esc(correspondance.id)}" data-annonce="${esc(annonce.vinted_id)}">Lier à cette vente</button></div>` : ""}

      <div class="segment segment-type" role="radiogroup" aria-label="Type d’opération">
        <label><input type="radio" name="type" value="achat" ${type === "achat" ? "checked" : ""}><span>Achat</span></label>
        <label><input type="radio" name="type" value="vente" ${type === "vente" ? "checked" : ""}><span>Vente</span></label>
      </div>

      <label class="carte-montant"><span class="carte-montant-lib">Montant</span>
        <span class="carte-montant-saisie"><input name="montant" inputmode="decimal" autocomplete="off" required
          value="${op.montant != null ? esc(String(op.montant).replace(".", ",")) : ""}" placeholder="0,00"><span aria-hidden="true">€</span></span></label>

      <div class="groupe">
        <label class="rangee-champ"><span>Date</span><input type="date" name="date" required value="${esc(op.date ?? aujourdhui())}"></label>
        <label class="rangee-champ"><span>Marque</span><select name="marque">${optionsMarques(op.marque ?? "")}</select></label>
        <label class="rangee-champ" id="ligne-autre-marque" ${autreMarque ? "" : "hidden"}><span>Nom de la marque</span>
          <input name="marque_autre" autocomplete="off" placeholder="Écrire la marque" value="${autreMarque ? esc(op.marque) : ""}"></label>
        <label class="rangee-champ"><span>Catégorie</span><select name="categorie">${optionsCategories(op.categorie ?? "")}</select></label>
        <label class="rangee-champ" id="ligne-sous" ${aSous ? "" : "hidden"}><span>Sous-catégorie</span>
          <select name="sous_categorie">${optionsSous(op.categorie, op.sous_categorie ?? "")}</select></label>
      </div>

      <div class="groupe"><label class="sr" for="op-notes">Notes</label>
        <textarea id="op-notes" name="notes" class="groupe-notes" placeholder="Notes (facultatif)">${esc(op.notes ?? "")}</textarea></div>

      ${info.length ? `<p class="note">${info.map(esc).join("<br>")}</p>` : ""}
      <p class="erreur" id="op-erreur" role="alert"></p>
      <div class="feuille-actions">
        <button class="btn btn-principal btn-large" type="submit">${libelle}</button>
        ${nouveau ? "" : `<button class="btn btn-danger btn-large" type="button" data-action="supprimer" data-id="${esc(op.id)}">Supprimer</button>`}
      </div>
    </form>`);
}

function trouverVenteExistante(annonce) {
  const dejaLiees = new Set(etat.annonces.map((a) => a.operation_id).filter(Boolean));
  const t = normaliser(annonce.titre);
  return etat.ops.find((o) => {
    if (o.type !== "vente" || dejaLiees.has(o.id) || !o.article) return false;
    const a = normaliser(o.article);
    return a === t || (a.length >= 4 && t.includes(a)) || (t.length >= 4 && a.includes(t));
  }) ?? null;
}

function feuilleBudget() {
  const m = etat.mois;
  const bud = budgetDuMois(m);
  ouvrirFeuille(`Budget de ${nomMois(m).toLowerCase()}`, `
    <form id="form-budget-mois" novalidate>
      <label class="carte-montant"><span class="carte-montant-lib">Montant du budget</span>
        <span class="carte-montant-saisie"><input name="montant" inputmode="decimal" autocomplete="off"
          value="${bud ? esc(String(bud.montant).replace(".", ",")) : ""}" placeholder="0,00"><span aria-hidden="true">€</span></span></label>
      <p class="note">${etat.params?.budget_defaut != null ? `Budget par défaut : ${prix(etat.params.budget_defaut)} (modifiable dans Réglages).` : "Aucun budget par défaut : tu peux en fixer un dans Réglages."}</p>
      <p class="erreur" id="budget-erreur" role="alert"></p>
      <div class="feuille-actions">
        <button class="btn btn-principal btn-large" type="submit">Enregistrer pour ce mois</button>
        ${bud?.special ? `<button class="btn btn-large" type="button" data-action="budget-defaut">Revenir au budget par défaut</button>` : ""}
      </div>
    </form>`);
}

function feuilleCollerImport(texte = "") {
  ouvrirFeuille("Coller un import", `
    <form id="form-import" novalidate>
      <p class="note" style="margin-top:0">Si le favori n’a pas pu envoyer ton dressing directement, il te propose de copier les annonces. Colle-les ici.</p>
      <label class="champ">Contenu copié<textarea name="contenu" rows="6" placeholder="Colle ici">${esc(texte)}</textarea></label>
      <p class="erreur" id="import-erreur" role="alert"></p>
      <div class="feuille-actions"><button class="btn btn-principal btn-large" type="submit">Importer</button></div>
    </form>`);
}

// ---------------------------------------------------------------- Actions

function toast(message) {
  const t = document.getElementById("toast");
  t.textContent = message;
  t.classList.add("visible");
  clearTimeout(toast.minuteur);
  toast.minuteur = setTimeout(() => t.classList.remove("visible"), 3200);
}

async function copier(texte) {
  try {
    await navigator.clipboard.writeText(texte);
    toast("Copié");
  } catch {
    const zone = document.createElement("textarea");
    zone.value = texte;
    document.body.appendChild(zone);
    zone.select();
    const ok = document.execCommand("copy");
    zone.remove();
    toast(ok ? "Copié" : "Copie impossible : sélectionne le texte à la main.");
  }
}

function changerVue(vue, ancre) {
  etat.vue = vue;
  etat.vueChangee = true;
  rendre();
  if (ancre) document.getElementById(ancre)?.scrollIntoView({ block: "start" });
}

const actions = {
  vue: (el) => { fermerFeuille(); changerVue(el.dataset.vue, el.dataset.ancre); },
  mois: (el) => {
    const n = Number(el.dataset.n);
    const suivant = decalerMois(etat.mois, n);
    if (suivant > moisCourant()) return;
    etat.mois = suivant;
    rendre();
  },
  periode: (el) => {
    etat.periode = el.dataset.periode;
    if (etat.periode !== "mois") etat.mois = moisCourant();
    rendre();
  },
  categorie: (el) => {
    const nom = el.dataset.cat;
    if (etat.ouvertes.has(nom)) etat.ouvertes.delete(nom); else etat.ouvertes.add(nom);
    rendre();
  },
  filtre: (el) => { etat.filtre = el.dataset.filtre; rendre(); },
  "filtre-dressing": (el) => { etat.filtreDressing = el.dataset.filtre; rendre(); },
  nouvelle: () => feuilleOperation({ type: "achat" }),
  editer: (el) => {
    const op = etat.ops.find((o) => o.id === el.dataset.id);
    if (op) feuilleOperation(op);
  },
  fermer: fermerFeuille,
  budget: feuilleBudget,
  "budget-defaut": async () => {
    try {
      await api.fixerBudget(etat.mois + "-01", null);
      fermerFeuille();
      toast("Budget par défaut rétabli");
      await recharger();
    } catch (e) { toast(traduire(e).message); }
  },
  supprimer: async (el) => {
    if (el.dataset.confirme !== "1") {
      el.dataset.confirme = "1";
      el.textContent = "Confirmer la suppression";
      return;
    }
    try {
      await api.supprimerOperation(el.dataset.id);
      fermerFeuille();
      toast("Opération supprimée");
      await recharger();
    } catch (e) { toast(traduire(e).message); }
  },
  vendue: (el) => {
    const a = etat.annonces.find((x) => String(x.vinted_id) === el.dataset.id);
    if (!a) return;
    feuilleOperation({ type: "vente", site: "Vinted", montant: a.prix, article: a.titre, marque: a.marque, date: aujourdhui() }, a);
  },
  "lier-existante": async (el) => {
    try {
      await api.lierAnnonce(el.dataset.annonce, el.dataset.op);
      fermerFeuille();
      toast("Annonce liée à la vente");
      await recharger();
    } catch (e) { toast(traduire(e).message); }
  },
  "effacer-annonce": async (el) => {
    if (el.dataset.confirme !== "1") {
      el.dataset.confirme = "1";
      el.textContent = "Confirmer";
      return;
    }
    try {
      await api.effacerAnnonce(el.dataset.id);
      toast("Annonce effacée de la liste");
      await recharger();
    } catch (e) { toast(traduire(e).message); }
  },
  copier: (el) => copier(el.dataset.texte),
  "coller-import": async () => {
    let texte = "";
    try { texte = await navigator.clipboard.readText(); } catch { /* lecture refusée : collage manuel */ }
    feuilleCollerImport(texte.includes('"suivimode"') ? texte : "");
  },
  regenerer: async (el) => {
    if (el.dataset.confirme !== "1") {
      el.dataset.confirme = "1";
      el.textContent = "Confirmer : l’ancienne clé cessera de marcher";
      return;
    }
    try {
      await api.regenererJeton();
      toast("Nouvelle clé créée : recopie l’adresse et le favori");
      await recharger();
    } catch (e) { toast(traduire(e).message); }
  },
  export: async () => {
    const entetes = ["date", "type", "montant", "marque", "categorie", "sous_categorie", "article", "site", "origine", "notes"];
    const cellule = (v) => {
      const s = String(v ?? "");
      return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lignes = etat.ops.map((o) => entetes.map((k) => cellule(k === "montant" ? String(o.montant).replace(".", ",") : o[k])).join(";"));
    const csv = "﻿" + [entetes.join(";"), ...lignes].join("\n");
    const nom = `suivi-mode-${aujourdhui()}.csv`;
    const fichier = new File([csv], nom, { type: "text/csv" });
    if (navigator.canShare?.({ files: [fichier] })) {
      try { await navigator.share({ files: [fichier], title: nom }); return; } catch { /* partage annulé */ }
    }
    const url = URL.createObjectURL(fichier);
    const a = Object.assign(document.createElement("a"), { href: url, download: nom });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },
  deconnexion: async () => {
    await api.deconnexion();
    etat.session = null;
    rendre();
  },
  "basculer-auth": () => {
    etat.modeAuth = etat.modeAuth === "connexion" ? "inscription" : "connexion";
    rendre();
  },
};

function surClic(e) {
  const el = e.target.closest("[data-action]");
  if (!el || el.disabled) return;
  const f = actions[el.dataset.action];
  if (f) {
    e.preventDefault();
    f(el, e);
  }
}
app.addEventListener("click", surClic);
feuille.addEventListener("click", (e) => {
  if (e.target === feuille) return fermerFeuille(); // toucher le fond ferme la feuille
  surClic(e);
});

// Formulaire d'opération : libellé du bouton, marque « Autre », sous-catégories
feuille.addEventListener("change", (e) => {
  const form = e.target.closest("#form-op");
  if (!form) return;
  const champ = e.target.name;
  if (champ === "type" && !form.dataset.id) {
    form.querySelector('button[type="submit"]').textContent = e.target.value === "vente" ? "Ajouter la vente" : "Ajouter l’achat";
  }
  if (champ === "marque") {
    const ligne = form.querySelector("#ligne-autre-marque");
    ligne.hidden = e.target.value !== "__autre";
    if (!ligne.hidden) ligne.querySelector("input").focus();
  }
  if (champ === "categorie") {
    form.querySelector('[name="sous_categorie"]').innerHTML = optionsSous(e.target.value, "");
    form.querySelector("#ligne-sous").hidden = !(TAXONOMIE[e.target.value]?.length);
  }
});

app.addEventListener("input", (e) => {
  if (e.target.id !== "recherche") return;
  etat.recherche = e.target.value;
  document.getElementById("liste-ops").innerHTML = listeOperations();
});

async function soumettre(e) {
  const form = e.target;
  e.preventDefault();
  const d = new FormData(form);
  const bouton = form.querySelector('button[type="submit"]');
  const erreur = (id, msg) => { const p = document.getElementById(id); if (p) p.textContent = msg; };
  bouton && (bouton.disabled = true);
  try {
    switch (form.id) {
      case "form-auth": {
        const email = String(d.get("email")).trim();
        const mdp = String(d.get("mdp"));
        if (!email || mdp.length < 6) throw new Error("Renseigne ton e-mail et un mot de passe d’au moins 6 caractères.");
        if (etat.modeAuth === "inscription") {
          const connecte = await api.inscription(email, mdp);
          if (!connecte) {
            etat.modeAuth = "connexion";
            rendre();
            toast("Compte créé. Confirme ton adresse avec le lien reçu par mail, puis connecte-toi.");
            return;
          }
        } else {
          await api.connexion(email, mdp);
        }
        etat.session = await api.session();
        await charger();
        etat.vueChangee = true;
        rendre();
        return;
      }
      case "form-op": {
        const montant = lireMontant(d.get("montant"));
        if (!(montant >= 0)) throw new Error("Indique un montant, par exemple 18,50.");
        const date = String(d.get("date"));
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Indique une date.");
        const texte = (k) => String(d.get(k) ?? "").trim() || null;
        const choixMarque = texte("marque");
        const marque = choixMarque === "__autre" ? texte("marque_autre") : choixMarque;
        if (choixMarque === "__autre" && !marque) throw new Error("Écris le nom de la marque, ou choisis-en une dans la liste.");
        const categorie = texte("categorie");
        const op = {
          type: d.get("type"), montant, date, marque, categorie,
          sous_categorie: categorie && !form.querySelector("#ligne-sous").hidden ? texte("sous_categorie") : null,
          notes: texte("notes"),
        };
        if (form.dataset.id) {
          op.id = form.dataset.id;
          op.statut = "valide";
        } else {
          op.site = form.dataset.site || null;
          op.article = form.dataset.article || null;
        }
        const enregistree = await api.enregistrerOperation(op);
        if (form.dataset.annonce) await api.lierAnnonce(form.dataset.annonce, enregistree.id);
        fermerFeuille();
        toast(form.dataset.id ? "Opération enregistrée" : op.type === "vente" ? "Vente ajoutée" : "Achat ajouté");
        if (!form.dataset.id && etat.periode === "mois" && op.date.slice(0, 7) <= moisCourant()) etat.mois = op.date.slice(0, 7);
        await recharger();
        return;
      }
      case "form-budget": {
        const brut = String(d.get("budget")).trim();
        const budget = brut === "" ? null : lireMontant(brut);
        if (budget !== null && !(budget >= 0)) throw new Error("Budget invalide.");
        await api.majParametres({ budget_defaut: budget, ventes_deduites: d.get("deduites") === "on" });
        toast("Budget enregistré");
        await recharger();
        return;
      }
      case "form-budget-mois": {
        const brut = String(d.get("montant")).trim();
        const montant = brut === "" ? null : lireMontant(brut);
        if (montant !== null && !(montant >= 0)) throw new Error("Montant invalide.");
        await api.fixerBudget(etat.mois + "-01", montant);
        fermerFeuille();
        toast("Budget enregistré");
        await recharger();
        return;
      }
      case "form-profil": {
        const url = String(d.get("profil")).trim().split(/[?#]/)[0];
        if (url && !/^https:\/\/(www\.)?vinted\.[a-z.]+\/member\/\d+/i.test(url)) {
          throw new Error("Le lien doit ressembler à https://www.vinted.fr/member/123456789-pseudo");
        }
        await api.majParametres({ vinted_profil_url: url || null });
        toast("Lien du profil enregistré");
        await recharger();
        return;
      }
      case "form-import": {
        let donnees;
        try { donnees = JSON.parse(String(d.get("contenu"))); } catch { throw new Error("Ce contenu n’est pas un import du favori « → Suivi mode »."); }
        if (!Array.isArray(donnees?.annonces) || !donnees.annonces.length) throw new Error("Aucune annonce dans ce contenu.");
        const r = await api.importerDressing(donnees.annonces, donnees.complet === true);
        fermerFeuille();
        toast(`${r.recues} annonces importées${r.retirees ? `, ${r.retirees} sorties du dressing` : ""}`);
        etat.filtreDressing = "en_ligne";
        await recharger();
        return;
      }
    }
  } catch (err) {
    const msg = traduire(err).message;
    const cible = { "form-auth": "auth-erreur", "form-op": "op-erreur", "form-budget-mois": "budget-erreur", "form-import": "import-erreur" }[form.id];
    if (cible) erreur(cible, msg); else toast(msg);
  } finally {
    if (bouton) bouton.disabled = false;
  }
}
app.addEventListener("submit", soumettre);
feuille.addEventListener("submit", soumettre);

// ---------------------------------------------------------------- Démarrage

async function demarrer() {
  if (!api) {
    app.innerHTML = `<p class="chargement">Un fichier de l’app est introuvable (supabase.js).<br>Vérifie qu’il est bien en ligne à côté d’index.html, puis recharge la page.</p>`;
    return;
  }
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    // Nouvelle version publiée : le service worker se met à jour et la page se recharge toute seule
    const avaitControleur = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.register("sw.js").then((r) => r.update()).catch(() => {});
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (avaitControleur && !feuille.open) location.reload();
    });
  }
  api.surAuth?.((evt, s) => {
    if (evt === "SIGNED_OUT") {
      etat.session = null;
      rendre();
    } else if (s && evt === "TOKEN_REFRESHED") {
      etat.session = s;
    }
  });
  try {
    etat.session = await api.session();
    if (etat.session) await charger();
  } catch (e) {
    toast(traduire(e).message);
  }
  rendre();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
    if (etat.session && !feuille.open) recharger();
  });
}

demarrer();
