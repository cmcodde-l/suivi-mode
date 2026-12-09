// Suivi mode : achats et ventes de mode.
// Web app installable (PWA), données dans Supabase.

const CONFIG = {
  url: "https://omozmjjoswzmzypzpamf.supabase.co",
  cle: "sb_publishable_BBWDqY1cP0oHYxnTlQ1Z4w_C2X50XHU",
};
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
const PERIODES = [["mois", "Mois"], ["3", "3 mois"], ["6", "6 mois"], ["12", "12 mois"]];
const COLONNES_CSV = ["date", "type", "montant", "marque", "categorie", "sous_categorie", "offert", "vinted", "notes"];

// ---------------------------------------------------------------- Outils

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const eurosRonds = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const prix = (n) => euros.format(Number(n) || 0);
const prixRond = (n) => eurosRonds.format(Math.round(Number(n) || 0));
const signe = (n) => (n > 0 ? "+" : n < 0 ? "−" : "");
const prixSigne = (n) => signe(n) + euros.format(Math.abs(n));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const normaliser = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const somme = (liste, f) => liste.reduce((t, x) => t + (Number(f(x)) || 0), 0);
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
const classeSigne = (n) => (n > 0 ? "vente" : n < 0 ? "achat" : "");

const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const aujourdhui = () => isoDate(new Date());
const moisCourant = () => aujourdhui().slice(0, 7);
function decalerMois(m, n) {
  const [a, mo] = m.split("-").map(Number);
  return isoDate(new Date(a, mo - 1 + n, 1)).slice(0, 7);
}
function nomMois(m, court = false) {
  const [a, mo] = m.split("-").map(Number);
  const s = new Date(a, mo - 1, 1).toLocaleDateString("fr-FR", court ? { month: "short" } : { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function quand(iso) {
  const d = new Date(iso);
  const heure = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const jour = isoDate(d);
  if (jour === aujourdhui()) return `aujourd’hui à ${heure}`;
  if (jour === isoDate(new Date(Date.now() - 86400000))) return `hier à ${heure}`;
  return `le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} à ${heure}`;
}
const dateCourte = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
function lireMontant(s) {
  const n = parseFloat(String(s).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}
// Marque saisie librement → orthographe de la liste quand elle y figure
const marqueCanonique = (m) => (m ? MARQUES.find((x) => normaliser(x) === normaliser(m)) ?? String(m).trim() : null);

const ICONES = {
  accueil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/></svg>',
  operations: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>',
  ajout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 6v12M6 12h12"/></svg>',
  reglages: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  gauche: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',
  droite: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
  wishlist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/></svg>',
  cadeau: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5M12 8.5V21M12 8.5c-1.5-3-5-4-5.5-1.8C6 9 12 8.5 12 8.5zM12 8.5c1.5-3 5-4 5.5-1.8C18 9 12 8.5 12 8.5z"/></svg>',
};
const badgeOffert = `<span class="badge badge-offert" title="Offert" role="img" aria-label="Offert">${ICONES.cadeau}</span>`;
const badgeVinted = `<span class="badge badge-vinted" title="Vinted" role="img" aria-label="Vinted">V</span>`;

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
    async importerOperations(liste) {
      for (let i = 0; i < liste.length; i += 500) ok(await sb.from("operations").insert(liste.slice(i, i + 500)));
    },
    async supprimerOperation(id) { ok(await sb.from("operations").delete().eq("id", id)); },
    async parametres() { return ok(await sb.from("parametres").select("budget_defaut, ventes_deduites, jeton_reception, releve_le").maybeSingle()); },
    async regenererJeton() { return ok(await sb.rpc("regenerer_jeton")); },
    async majParametres(champs) { ok(await sb.from("parametres").update(champs).eq("user_id", uid)); },
    async budgets() { return ok(await sb.from("budgets").select("*")); },
    async wishlist() { return ok(await sb.from("wishlist").select("*").order("created_at", { ascending: false })); },
    async enregistrerSouhait(w) {
      const { id, ...champs } = w;
      if (id) return ok(await sb.from("wishlist").update(champs).eq("id", id).select().single());
      return ok(await sb.from("wishlist").insert(champs).select().single());
    },
    async supprimerSouhait(id) { ok(await sb.from("wishlist").delete().eq("id", id)); },
    // Relit le prix et le stock des articles de la wishlist (sites qui le permettent)
    async verifierWishlist() {
      const { data, error } = await sb.functions.invoke("wishlist-verif", { body: {} });
      if (error) throw traduire(error);
      return data;
    },
    async fixerBudget(mois, montant) {
      if (montant === null) return ok(await sb.from("budgets").delete().eq("mois", mois));
      ok(await sb.from("budgets").upsert({ mois, montant }, { onConflict: "user_id,mois" }));
    },
  };
}

const api = window.SUIVI_DEMO_API ?? (window.supabase ? apiSupabase() : null);

// ---------------------------------------------------------------- État

const etat = {
  session: null,
  vue: "accueil",
  mois: moisCourant(),
  periode: "mois",
  ouvertes: new Set(),
  filtre: "tout",
  recherche: "",
  modeAuth: "connexion",
  ops: [],
  params: null,
  budgets: [],
  wishlist: [],
  toutesMarques: false,
  voirAchetes: false,
  derniereVerif: 0,
  soldeAffiche: null,
  glissement: null,
  import: null,
};

async function charger() {
  const [ops, params, budgets, wishlist] = await Promise.all([api.operations(), api.parametres(), api.budgets(), api.wishlist()]);
  Object.assign(etat, { ops, params, budgets, wishlist });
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

const compte = (o) => !o.offert; // une opération offerte n'entre pas dans le solde
const opsDuMois = (m) => etat.ops.filter((o) => o.date.startsWith(m));
function bilanOps(liste) {
  const comptees = liste.filter(compte);
  const ventes = somme(comptees.filter((o) => o.type === "vente"), (o) => o.montant);
  const achats = somme(comptees.filter((o) => o.type === "achat"), (o) => o.montant);
  return {
    ventes, achats, solde: ventes - achats, offerts: liste.length - comptees.length,
    nbVentes: comptees.filter((o) => o.type === "vente").length,
    nbAchats: comptees.filter((o) => o.type === "achat").length,
  };
}
const bilan = (m) => bilanOps(opsDuMois(m));
function budgetDuMois(m) {
  const special = etat.budgets.find((b) => b.mois.startsWith(m));
  if (special) return { montant: Number(special.montant), special: true };
  const defaut = etat.params?.budget_defaut;
  return defaut == null ? null : { montant: Number(defaut), special: false };
}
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
  const debut = premier.slice(0, 4) === dernier.slice(0, 4) ? nomMois(premier).split(" ")[0] : nomMois(premier);
  return { titre: `${mois.length} derniers mois`, libelle: `Solde sur ${mois.length} mois`, plage: `${debut} à ${nomMois(dernier).toLowerCase()}` };
}
const soldeOp = (o) => (compte(o) ? (o.type === "vente" ? 1 : -1) * Number(o.montant) : 0);

// ---------------------------------------------------------------- Rendu

const app = document.getElementById("app");
const feuille = document.getElementById("feuille");

function rendre() {
  const y = window.scrollY;
  app.innerHTML = etat.session ? coque() : ecranConnexion();
  if (etat.session) window.scrollTo(0, etat.vueChangee ? 0 : y);
  etat.vueChangee = false;
  if (etat.session && etat.vue === "accueil") animerSolde();
}

function coque() {
  const vues = { accueil: vueAccueil, operations: vueOperations, wishlist: vueWishlist, reglages: vueReglages };
  const glisse = etat.glissement ? `glisse-${etat.glissement}` : "";
  etat.glissement = null;
  const onglet = (id, libelle) =>
    `<button class="onglet" data-action="vue" data-vue="${id}" ${etat.vue === id ? 'aria-current="page"' : ""}>${ICONES[id]}<span>${libelle}</span></button>`;
  return `<main class="page ${glisse}">${vues[etat.vue]()}</main>
  <nav class="onglets" aria-label="Navigation">
    ${onglet("accueil", "Accueil")}${onglet("operations", "Opérations")}
    <button class="onglet onglet-ajout" data-action="nouvelle"><span class="onglet-ajout-rond">${ICONES.ajout}</span><span>Ajouter</span></button>
    ${onglet("wishlist", "Wishlist")}${onglet("reglages", "Réglages")}
  </nav>`;
}

function ecranConnexion() {
  const inscr = etat.modeAuth === "inscription";
  return `<main class="connexion">
    <div class="marque-app"><img src="apple-touch-icon.png" alt="" width="64" height="64"><h1>Suivi mode</h1><p class="discret">Tes achats et ventes de mode, mois par mois.</p></div>
    <form id="form-auth" class="carte" novalidate>
      <h2>${inscr ? "Créer ton compte" : "Connexion"}</h2>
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
  const segment = PERIODES.map(([k, lib]) =>
    `<button data-action="periode" data-periode="${k}" aria-pressed="${etat.periode === k}">${lib}</button>`).join("");

  return `<header class="entete-accueil">
      <div class="segment" role="group" aria-label="Période">${segment}</div>
      <div class="mois-nav">
        ${parMois ? `<button class="icone-btn" data-action="mois" data-n="-1" aria-label="Mois précédent">${ICONES.gauche}</button>` : ""}
        <div class="titre-periode"><h1>${esc(t.titre)}</h1>${t.plage ? `<p class="discret">${esc(t.plage)}</p>` : ""}</div>
        ${parMois ? `<button class="icone-btn" data-action="mois" data-n="1" aria-label="Mois suivant" ${etat.mois === moisCourant() ? "disabled" : ""}>${ICONES.droite}</button>` : ""}
      </div>
    </header>

    ${carteSolde(b, t)}

    ${blocBudget(b)}

    <section class="bloc"><h2>Évolution du solde</h2>${graphique()}</section>

    <section class="bloc">
      <div class="bloc-tete"><h2>Par catégorie</h2></div>
      ${ops.length ? resumeCategories(ops)
        : `<div class="vide"><strong>Aucune opération sur cette période</strong>Ajoute un achat ou une vente avec le bouton Ajouter, ou importe ton historique depuis Réglages.</div>`}
    </section>

    ${ops.length ? `<section class="bloc"><div class="bloc-tete"><h2>Par marque</h2></div>${resumeMarques(ops)}</section>` : ""}

    ${ops.length ? `<section class="bloc">
      <div class="bloc-tete"><h2>Dernières opérations</h2>${ops.length > 5 ? `<button class="btn-lien" data-action="vue" data-vue="operations">Tout voir</button>` : ""}</div>
      <div class="liste">${ops.slice(0, 5).map((o) => ligneOperation(o)).join("")}</div>
    </section>` : ""}`;
}

// Solde : gros chiffre, part des ventes et des achats, nombre d'articles
function montantSolde(v) {
  const [entier, cents] = euros.format(Math.abs(v)).replace(/\s?€/, "").split(",");
  return `<span class="cs-signe">${v > 0 ? "+" : v < 0 ? "−" : ""}</span>${entier}<span class="cs-cents">,${cents ?? "00"}\u00a0€</span>`;
}

function phraseSolde(b) {
  if (!b.ventes && !b.achats) return b.offerts ? "Que des cadeaux sur cette période." : "Rien d’acheté ni de vendu sur cette période.";
  if (!b.achats) return "Que des ventes : tout est bénéfice.";
  if (!b.ventes) return "Pas encore de vente pour compenser tes achats.";
  if (b.ventes >= b.achats) return "Tes ventes ont couvert tous tes achats.";
  return `Tes ventes couvrent ${Math.round((b.ventes / b.achats) * 100)} % de tes achats.`;
}

function carteSolde(b, t) {
  const humeur = b.solde > 0 ? "positif" : b.solde < 0 ? "negatif" : "nul";
  const article = (n) => pluriel(n, "article", "articles");
  const vide = !b.ventes && !b.achats;
  return `<section class="carte-solde ${humeur}" aria-label="${esc(t.libelle)}">
      <span class="cs-libelle">${esc(t.libelle)}</span>
      <p class="cs-montant" data-solde="${b.solde}" aria-label="${prixSigne(b.solde)}">${montantSolde(b.solde)}</p>
      <p class="cs-phrase">${esc(phraseSolde(b))}</p>
      <div class="cs-barre ${vide ? "vide" : ""}" role="img" aria-label="Ventes ${prixRond(b.ventes)}, achats ${prixRond(b.achats)}">
        ${vide ? "" : `<span class="cs-seg vente" style="flex-grow:${b.ventes}"></span><span class="cs-seg achat" style="flex-grow:${b.achats}"></span>`}
      </div>
      <div class="cs-cols">
        <div class="cs-col vente"><span class="cs-lib">Ventes</span><strong>${prixRond(b.ventes)}</strong><span class="cs-nb">${article(b.nbVentes)}</span></div>
        <div class="cs-col achat"><span class="cs-lib">Achats</span><strong>${prixRond(b.achats)}</strong><span class="cs-nb">${article(b.nbAchats)}</span></div>
      </div>
      ${b.offerts ? `<p class="cs-offerts">${badgeOffert}${pluriel(b.offerts, "article offert", "articles offerts")}, hors solde</p>` : ""}
    </section>`;
}

// Le solde défile jusqu'à sa nouvelle valeur quand il change (mois, période, opération)
function animerSolde() {
  const el = app.querySelector(".cs-montant");
  if (!el) return;
  const cible = Number(el.dataset.solde);
  const cle = `${etat.periode}|${etat.mois}|${cible}`;
  const avant = etat.soldeAffiche;
  etat.soldeAffiche = { cle, valeur: cible };
  if (avant?.cle === cle) return;
  el.closest(".carte-solde").classList.add("anime");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const depart = avant ? avant.valeur : 0;
  if (depart === cible) return;
  const t0 = performance.now(), duree = 650;
  const pas = (t) => {
    if (!el.isConnected) return;
    const k = Math.min(1, Math.max(0, (t - t0) / duree));
    const v = depart + (cible - depart) * (1 - Math.pow(1 - k, 3));
    el.innerHTML = montantSolde(k < 1 ? Math.round(v * 100) / 100 : cible);
    if (k < 1) requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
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
  const libelle = parMois ? `Budget du mois : ${prixRond(total)}` : `Budget sur ${mois.length} mois : ${prixRond(total)}`;
  const notes = !parMois && budgets.length < mois.length ? `Budget défini pour ${budgets.length} mois sur ${mois.length}.` : "";
  const balise = parMois ? "button" : "div";
  return `<${balise} class="budget ${depasse ? "depasse" : ""}" ${parMois ? 'data-action="budget"' : ""}>
    <span class="budget-libelle">${libelle}</span>
    <span class="budget-ligne"><strong>${depasse ? `Dépassé de ${prixRond(-reste)}` : `${prixRond(reste)} restants`}</strong><span class="discret">${prixRond(Math.max(depense, 0))} dépensés</span></span>
    <span class="jauge" role="img" aria-label="${Math.round(p)} % du budget utilisé"><span class="jauge-rempli" style="--p:${p.toFixed(1)}%"></span></span>
    ${notes ? `<span class="budget-note">${notes}</span>` : ""}
  </${balise}>`;
}

// Courbe du solde mensuel (ventes − achats, hors offerts)
function graphique() {
  const fin = etat.periode === "mois" ? etat.mois : moisCourant();
  const n = etat.periode === "12" ? 12 : 6;
  const mois = Array.from({ length: n }, (_, i) => decalerMois(fin, i - n + 1));
  const dans = new Set(moisDeLaPeriode());
  const pts = mois.map((m) => ({ m, v: bilan(m).solde }));
  const haut = Math.max(0, ...pts.map((p) => p.v)), bas = Math.min(0, ...pts.map((p) => p.v));
  const ecart = haut - bas || 1;
  const L = 320, H = 156, gauche = 14, droite = 306, yHaut = 24, yBas = 112;
  const x = (i) => gauche + (i * (droite - gauche)) / (n - 1);
  const y = (v) => yHaut + ((haut - v) / ecart) * (yBas - yHaut);
  const y0 = y(0);
  const chemin = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(" ");
  const police = n > 6 ? 10 : 12;
  const points = pts.map((p, i) => {
    const actif = dans.has(p.m);
    const couleur = p.v > 0 ? "var(--vente)" : p.v < 0 ? "var(--achat)" : "var(--encre-2)";
    const etiquette = n <= 6 && p.v !== 0
      ? `<text x="${x(i).toFixed(1)}" y="${(p.v >= 0 ? y(p.v) - 9 : y(p.v) + 17).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="${couleur}">${signe(p.v)}${eurosRonds.format(Math.abs(p.v))}</text>` : "";
    return `<g opacity="${actif ? 1 : 0.4}"><title>${esc(nomMois(p.m))} : ${prixSigne(p.v)}</title>
      <circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${actif ? 4.5 : 3.5}" fill="${couleur}" stroke="var(--surface)" stroke-width="2"/>${etiquette}
      <text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="${police}" fill="var(--encre)" font-weight="${actif ? 650 : 400}">${esc(nomMois(p.m, true).replace(".", ""))}</text></g>`;
  }).join("");
  return `<div class="graphique"><svg viewBox="0 0 ${L} ${H}" role="img" aria-label="Solde mensuel">
      <line x1="${gauche - 6}" x2="${droite + 6}" y1="${y0.toFixed(1)}" y2="${y0.toFixed(1)}" stroke="var(--trait)" stroke-width="1.5" stroke-dasharray="4 4"/>
      <path d="${chemin}" fill="none" stroke="var(--encre)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
      ${points}</svg>
    <p class="legende">Solde de chaque mois : ventes moins achats, hors articles offerts.</p></div>`;
}

// Résumé par catégorie (solde et nombre d'achats), dépliable en sous-catégories
function regrouper(ops, cle) {
  const groupes = new Map();
  for (const o of ops) {
    const nom = cle(o);
    if (!groupes.has(nom)) groupes.set(nom, { nom, solde: 0, achats: 0, ventes: 0, depense: 0, ops: [] });
    const g = groupes.get(nom);
    g.solde += soldeOp(o);
    if (o.type === "achat") { g.achats += 1; if (compte(o)) g.depense += Number(o.montant); } else g.ventes += 1;
    g.ops.push(o);
  }
  return [...groupes.values()].sort((a, b) => Math.abs(b.solde) - Math.abs(a.solde) || b.achats - a.achats || a.nom.localeCompare(b.nom, "fr"));
}

function ligneGroupe(g, max, sous = false) {
  const largeur = ((Math.abs(g.solde) / max) * 100).toFixed(1);
  return `<span class="ligne-txt"><span class="ligne-titre">${esc(g.nom)}</span>
      <span class="ligne-meta">${g.achats ? pluriel(g.achats, "achat", "achats") : "Aucun achat"}</span>
      <span class="barre" aria-hidden="true"><span class="barre-rempli ${classeSigne(g.solde)}" style="width:${largeur}%"></span></span></span>
    <span class="ligne-droite"><span class="montant ${classeSigne(g.solde)} ${sous ? "petit" : ""}">${prixSigne(g.solde)}</span></span>`;
}

function resumeCategories(ops) {
  const categories = regrouper(ops, (o) => o.categorie || "Sans catégorie");
  const max = Math.max(1, ...categories.map((g) => Math.abs(g.solde)));
  return `<div class="liste">${categories.map((g) => {
    const sous = regrouper(g.ops, (o) => o.sous_categorie || "Sans sous-catégorie");
    const depliable = g.nom !== "Sans catégorie";
    const ouverte = depliable && etat.ouvertes.has(g.nom);
    return `<div class="categorie ${ouverte ? "ouverte" : ""}">
      ${depliable
        ? `<button class="ligne" type="button" data-action="categorie" data-cat="${esc(g.nom)}" aria-expanded="${ouverte}">${ligneGroupe(g, max)}<span class="chevron" aria-hidden="true">${ICONES.droite}</span></button>`
        : `<div class="ligne">${ligneGroupe(g, max)}<span class="chevron chevron-vide"></span></div>`}
      ${ouverte ? `<div class="sous-liste">${sous.map((s) => `<div class="ligne ligne-sous">${ligneGroupe(s, max, true)}<span class="chevron chevron-vide"></span></div>`).join("")}</div>` : ""}
    </div>`;
  }).join("")}</div>`;
}

function resumeMarques(ops) {
  const marques = regrouper(ops, (o) => marqueCanonique(o.marque) || "Sans marque")
    .sort((a, b) => (a.nom === "Sans marque") - (b.nom === "Sans marque"));
  const max = Math.max(1, ...marques.map((g) => Math.abs(g.solde)));
  const visibles = etat.toutesMarques ? marques : marques.slice(0, 6);
  const lignes = visibles.map((g) => {
    const meta = [g.achats ? pluriel(g.achats, "achat", "achats") : "", g.ventes ? pluriel(g.ventes, "vente", "ventes") : ""].filter(Boolean).join(", ");
    const largeur = ((Math.abs(g.solde) / max) * 100).toFixed(1);
    return `<div class="ligne"><span class="ligne-txt"><span class="ligne-titre">${esc(g.nom)}</span>
        <span class="ligne-meta">${meta}${g.depense ? `, ${prixRond(g.depense)} dépensés` : ""}</span>
        <span class="barre" aria-hidden="true"><span class="barre-rempli ${classeSigne(g.solde)}" style="width:${largeur}%"></span></span></span>
      <span class="ligne-droite"><span class="montant ${classeSigne(g.solde)}">${prixSigne(g.solde)}</span></span></div>`;
  }).join("");
  const reste = marques.length - visibles.length;
  return `<div class="liste">${lignes}</div>${marques.length > 6
    ? `<button class="btn-lien" data-action="toutes-marques">${reste ? `Voir les ${reste} autres marques` : "Voir moins de marques"}</button>` : ""}`;
}

function titreOperation(o) {
  return o.sous_categorie || o.categorie || o.article || (o.type === "vente" ? "Vente" : "Achat");
}

function ligneOperation(o, statique = false) {
  const meta = [o.marque, dateCourte(o.date)].filter(Boolean).join(", ");
  const montant = o.offert
    ? `<span class="montant offert">${Number(o.montant) ? prix(o.montant) : "Offert"}</span>`
    : `<span class="montant ${o.type}">${o.type === "vente" ? "+" : "−"}${prix(o.montant)}</span>`;
  const contenu = `<span class="ligne-txt"><span class="ligne-titre">${esc(titreOperation(o))}</span><span class="ligne-meta">${esc(meta)}</span></span>
    ${o.offert || o.vinted ? `<span class="ligne-badges">${o.offert ? badgeOffert : ""}${o.vinted ? badgeVinted : ""}</span>` : ""}
    <span class="ligne-droite">${montant}</span>`;
  return statique ? `<div class="ligne">${contenu}</div>`
    : `<button class="ligne" type="button" data-action="editer" data-id="${esc(o.id)}">${contenu}</button>`;
}

// ----- Opérations

function vueOperations() {
  const f = (id, lib) => `<button data-action="filtre" data-filtre="${id}" aria-pressed="${etat.filtre === id}">${lib}</button>`;
  return `<header class="entete"><h1>Opérations</h1></header>
    <div class="segment" role="group" aria-label="Filtrer">${f("tout", "Tout")}${f("achat", "Achats")}${f("vente", "Ventes")}</div>
    <input class="recherche" type="search" id="recherche" placeholder="Rechercher une catégorie, une marque" value="${esc(etat.recherche)}" aria-label="Rechercher">
    <p class="legende-badges">${badgeOffert} Offert, non compté dans le solde ${badgeVinted} Vinted</p>
    <div id="liste-ops">${listeOperations()}</div>`;
}

function listeOperations() {
  const q = normaliser(etat.recherche);
  const liste = etat.ops.filter((o) => {
    if ((etat.filtre === "achat" || etat.filtre === "vente") && o.type !== etat.filtre) return false;
    if (q && !normaliser([o.categorie, o.sous_categorie, o.marque, o.article, o.notes, o.offert ? "offert" : "", o.vinted ? "vinted" : ""].join(" ")).includes(q)) return false;
    return true;
  });
  if (!liste.length) {
    if (!etat.ops.length) return `<div class="vide"><strong>Aucune opération pour l’instant</strong>Ajoute ton premier achat avec le bouton Ajouter, ou importe ton historique depuis Réglages.</div>`;
    return `<div class="vide"><strong>Aucun résultat</strong>Essaie un autre filtre ou une autre recherche.</div>`;
  }
  const groupes = new Map();
  for (const o of liste) {
    const m = o.date.slice(0, 7);
    if (!groupes.has(m)) groupes.set(m, []);
    groupes.get(m).push(o);
  }
  return [...groupes].map(([m, ops]) => {
    const net = somme(ops, soldeOp);
    return `<div class="groupe-mois"><h2>${nomMois(m)}</h2><span class="montant ${classeSigne(net)}">${prixSigne(net)}</span></div>
      <div class="liste">${ops.map((o) => ligneOperation(o)).join("")}</div>`;
  }).join("");
}

// ----- Wishlist

function vueWishlist() {
  const aAcheter = etat.wishlist.filter((w) => !w.achete);
  const achetes = etat.wishlist.filter((w) => w.achete);
  const total = somme(aAcheter, (w) => w.prix);
  return `<header class="entete"><h1>Wishlist</h1>
      <button class="btn-plus" type="button" data-action="souhait-manuel" aria-label="Ajouter un article à la main">${ICONES.ajout}</button></header>
    <div class="bloc-tete"><h2>À acheter</h2>${aAcheter.length ? `<span class="discret">${pluriel(aAcheter.length, "article", "articles")}, ${prixRond(total)}</span>` : ""}</div>
    ${aAcheter.length ? `<div class="liste">${aAcheter.map((w) => ligneSouhait(w)).join("")}</div>
      <p class="legende">Touche un article pour ouvrir sa page, appui long pour le modifier.${etat.params?.releve_le
        ? ` Prix et stock relevés par ton iPhone ${quand(etat.params.releve_le)}.` : ""}</p>
      ${etat.params?.releve_le ? "" : `<button class="btn-lien" data-action="vue" data-vue="reglages" data-ancre="raccourci">Suivre le prix et le stock chaque jour</button>`}`
      : `<div class="vide"><strong>Ta wishlist est vide</strong>Partage un article depuis l’app d’une marque avec « Ajouter à ma wishlist », ou ajoute-le à la main avec le bouton +.
        <button class="btn-lien" data-action="vue" data-vue="reglages" data-ancre="partage">Installer le partage depuis les apps</button></div>`}
    ${achetes.length ? `<button class="btn-lien" data-action="voir-achetes">${etat.voirAchetes ? "Masquer" : "Voir"} ${pluriel(achetes.length, "article acheté", "articles achetés")}</button>
      ${etat.voirAchetes ? `<div class="liste achetes">${achetes.map((w) => ligneSouhait(w)).join("")}</div>` : ""}` : ""}`;
}

// Évolution du prix depuis l'ajout : null si inconnue ou inchangée
function evolutionPrix(w) {
  if (w.prix == null || w.prix_initial == null) return null;
  const ecart = Math.round((Number(w.prix) - Number(w.prix_initial)) * 100) / 100;
  return ecart ? { ecart, sens: ecart < 0 ? "baisse" : "hausse" } : null;
}

function ligneSouhait(w) {
  const meta = [w.marque, w.sous_categorie || w.categorie].filter(Boolean).join(", ") || w.site || "";
  const vignette = w.image
    ? `<img class="vignette" src="${esc(w.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" draggable="false">`
    : `<span class="vignette vignette-vide">${ICONES.wishlist}</span>`;
  const evo = w.achete ? null : evolutionPrix(w);
  const stock = w.achete || w.en_stock == null ? ""
    : `<span class="stock ${w.en_stock ? "en-stock" : "epuise"}">${w.en_stock ? "En stock" : "Épuisé"}</span>`;
  const prixHtml = w.prix == null ? ""
    : evo ? `<span class="prix-avant">${prix(w.prix_initial)}</span>
        <span class="montant prix-${evo.sens}" aria-label="Prix en ${evo.sens} : ${prix(w.prix)}"><span aria-hidden="true">${evo.sens === "baisse" ? "▼" : "▲"}</span> ${prix(w.prix)}</span>`
    : `<span class="montant">${prix(w.prix)}</span>`;
  const contenu = `${vignette}
    <span class="ligne-txt"><span class="ligne-titre">${esc(w.titre)}</span><span class="ligne-meta">${esc(meta)}</span>${stock}</span>
    <span class="ligne-droite">${prixHtml}</span>`;
  // Toucher ouvre la page de l'article ; appui long (ou clic droit) ouvre la fiche
  return w.url && !w.achete
    ? `<a class="ligne ligne-souhait" href="${esc(w.url)}" target="_blank" rel="noopener noreferrer" data-souhait="${esc(w.id)}">${contenu}</a>`
    : `<button class="ligne ligne-souhait" type="button" data-action="souhait" data-souhait="${esc(w.id)}" data-id="${esc(w.id)}">${contenu}</button>`;
}

function feuilleSouhait(w, info = "") {
  const nouveau = !w.id;
  const marque = marqueCanonique(w.marque);
  const autreMarque = marque && !MARQUES.includes(marque);
  const sous = etatSous(w.categorie, w.sous_categorie ?? "");
  ouvrirFeuille(nouveau ? "Ajouter à la wishlist" : "Article de la wishlist", `
    <form id="form-souhait" data-id="${esc(w.id ?? "")}" data-image="${esc(w.image ?? "")}" data-site="${esc(w.site ?? "")}" novalidate>
      ${info ? `<p class="encart">${esc(info)}</p>` : ""}
      ${w.image ? `<img class="souhait-image" src="${esc(w.image)}" alt="" referrerpolicy="no-referrer">` : ""}
      ${nouveau ? "" : suiviSouhait(w)}
      <div class="groupe"><label class="rangee-champ"><span>Titre</span>
        <input name="titre" autocomplete="off" placeholder="Robe midi en lin" value="${esc(w.titre ?? "")}"></label></div>
      <label class="carte-montant"><span class="carte-montant-lib">Prix</span>
        <span class="carte-montant-saisie"><input name="prix" inputmode="decimal" autocomplete="off"
          value="${w.prix != null ? esc(String(w.prix).replace(".", ",")) : ""}" placeholder="0,00"><span aria-hidden="true">€</span></span></label>
      <div class="groupe">
        <label class="rangee-champ"><span>Marque</span><select name="marque">${optionsMarques(marque ?? "")}</select></label>
        <label class="rangee-champ" id="ligne-autre-marque" ${autreMarque ? "" : "hidden"}><span>Nom de la marque</span>
          <input name="marque_autre" autocomplete="off" placeholder="Écrire la marque" value="${autreMarque ? esc(marque) : ""}"></label>
        <label class="rangee-champ"><span>Catégorie</span><select name="categorie">${optionsCategories(w.categorie ?? "")}</select></label>
        <label class="rangee-champ ${sous.actif ? "" : "inactive"}" id="ligne-sous"><span>Sous-catégorie</span>
          <select name="sous_categorie" ${sous.actif ? "" : "disabled"}>${sous.html}</select></label>
        <label class="rangee-champ"><span>Lien</span><input name="url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="https://…" value="${esc(w.url ?? "")}"></label>
      </div>
      <div class="groupe"><label class="sr" for="souhait-notes">Notes</label>
        <textarea id="souhait-notes" name="notes" class="groupe-notes" placeholder="Notes : taille, couleur… (facultatif)">${esc(w.notes ?? "")}</textarea></div>
      <p class="erreur" id="souhait-erreur" role="alert"></p>
      <div class="feuille-actions">
        <button class="btn btn-principal btn-large" type="submit">${nouveau ? "Ajouter à la wishlist" : "Enregistrer"}</button>
        ${!nouveau && !w.achete ? `<button class="btn btn-large" type="button" data-action="souhait-achete" data-id="${esc(w.id)}">Je l’ai acheté</button>` : ""}
        ${!nouveau && w.url ? `<a class="btn btn-large" href="${esc(w.url)}" target="_blank" rel="noopener noreferrer">Ouvrir le lien</a>` : ""}
        ${nouveau ? "" : `<button class="btn btn-danger btn-large" type="button" data-action="souhait-supprimer" data-id="${esc(w.id)}">Retirer de la wishlist</button>`}
      </div>
    </form>`);
}

function suiviSouhait(w) {
  const evo = evolutionPrix(w);
  const lignes = [];
  if (w.prix_initial != null) {
    lignes.push(evo
      ? `Prix à l’ajout : ${prix(w.prix_initial)}, ${evo.sens === "baisse" ? "en baisse" : "en hausse"} de ${prix(Math.abs(evo.ecart))}.`
      : `Prix à l’ajout : ${prix(w.prix_initial)}, inchangé.`);
  }
  if (w.en_stock != null) lignes.push(w.en_stock ? "En stock lors de la dernière vérification." : "Épuisé lors de la dernière vérification.");
  if (w.verifie_le) {
    lignes.push(`Vérifié ${quand(w.verifie_le)}.`);
  }
  if (w.url && w.verif_statut === "bloque") {
    lignes.push("Ce site a refusé la dernière lecture automatique. Touche le favori « → Wishlist » sur la page de l’article pour mettre à jour le prix et le stock.");
  } else if (w.url && w.verif_statut === "erreur") {
    lignes.push("La dernière lecture de la page n’a trouvé ni le prix ni le stock.");
  }
  return lignes.length ? `<div class="suivi-souhait">${lignes.map((l) => `<p>${esc(l)}</p>`).join("")}</div>` : "";
}

// Favori Safari « → Wishlist » : lit la page de l'article dans Safari (titre, prix, photo
// affichés) et l'envoie directement dans la wishlist, sans ouvrir l'app.
function codeFavoriWishlist(jeton) {
  const src = String.raw`(async()=>{
const T="__T__",U="__U__";
if(!/^https?:$/.test(location.protocol)){alert("Suivi mode : ouvre d'abord la page d'un article, puis touche le favori.");return;}
const bulle=(t,duree)=>{let b=document.getElementById("suivi-mode-bulle");if(!b){b=document.createElement("div");b.id="suivi-mode-bulle";b.onclick=()=>b.remove();document.documentElement.appendChild(b);}b.textContent=t;b.style.cssText="position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top) + 12px);z-index:2147483647;background:#1D2433;color:#fff;padding:16px 18px;border-radius:16px;font:600 16px/1.4 -apple-system,system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.45);text-align:center;transform:none;opacity:1";clearTimeout(b._t);if(duree)b._t=setTimeout(()=>b.remove(),duree);};
bulle("Ajout à ta wishlist…",0);
const q=s=>document.querySelector(s);
const m=n=>{const e=q('meta[property="'+n+'"],meta[name="'+n+'"],meta[itemprop="'+n+'"]');return e?e.getAttribute("content"):null;};
let p=null,fil=null;
const parcourir=(j,f)=>{if(!j||typeof j!=="object")return;if(Array.isArray(j)){j.forEach(x=>parcourir(x,f));return;}f(j);if(j["@graph"])parcourir(j["@graph"],f);if(j.mainEntity)parcourir(j.mainEntity,f);};
const est=(n,t)=>[].concat(n["@type"]||[]).some(x=>String(x).toLowerCase()===t);
document.querySelectorAll('script[type="application/ld+json"]').forEach(s=>{try{parcourir(JSON.parse(s.textContent),n=>{if(!p&&(est(n,"product")||est(n,"productgroup")))p=n;if(!fil&&est(n,"breadcrumblist")&&Array.isArray(n.itemListElement))fil=n.itemListElement.map(e=>(e&&e.item&&e.item.name)||(e&&e.name)).filter(Boolean).join(" > ");});}catch(e){}});
const nom=v=>!v?null:typeof v==="string"?v:Array.isArray(v)?nom(v[0]):(v.name||null);
const img=v=>!v?null:typeof v==="string"?v:Array.isArray(v)?img(v[0]):(v.url||v.contentUrl||null);
const o=p?[].concat(p.offers||(Array.isArray(p.hasVariant)&&p.hasVariant[0]&&p.hasVariant[0].offers)||[])[0]:null;
let prix=o?(o.price||o.lowPrice||(o.priceSpecification&&o.priceSpecification.price)):null;
prix=prix||m("product:price:amount")||m("og:price:amount")||m("price");
if(!prix){const e=q('[itemprop="price"]');if(e)prix=e.getAttribute("content")||e.textContent;}
if(!prix){for(const e of document.querySelectorAll('[class*="price" i],[data-testid*="price" i],[id*="price" i]')){const t=(e.textContent||"").match(/\d+(?:[.,\s]\d{3})*(?:[.,]\d{1,2})?\s?€/);if(t){prix=t[0];break;}}}
const dispos=[];const ajoutDispo=x=>{if(!x)return;dispos.push(x.availability);[].concat(x.offers||[]).forEach(y=>dispos.push(y&&y.availability));};
if(p){[].concat(p.offers||[]).forEach(ajoutDispo);if(Array.isArray(p.hasVariant))p.hasVariant.forEach(v=>[].concat((v&&v.offers)||[]).forEach(ajoutDispo));}
const ia=q('[itemprop="availability"]');
const dispo=[...new Set(dispos.filter(Boolean).map(String))].join(" ").slice(0,2000)||m("product:availability")||m("og:availability")||m("availability")||(ia&&(ia.getAttribute("href")||ia.getAttribute("content")||ia.textContent))||null;
const h1=q("h1");
const d={url:location.href.split("#")[0],titre:(p&&p.name)||m("og:title")||(h1&&h1.textContent.trim())||document.title,marque:nom(p&&p.brand)||m("product:brand")||m("og:brand"),prix:prix==null?null:String(prix),devise:(o&&o.priceCurrency)||m("product:price:currency")||m("og:price:currency"),image:img(p&&p.image)||m("og:image"),categorie:(p&&typeof p.category==="string"&&p.category)||fil,site:m("og:site_name")||location.hostname,dispo:dispo};
if(d.image){try{d.image=new URL(d.image,location.href).href;}catch(e){d.image=null;}}
let j=null;
try{const r=await fetch(U,{method:"POST",headers:{"content-type":"application/json","x-ingest-token":T},body:JSON.stringify(d)});j=await r.json();}
catch(e){const s=btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");location.href=U+"?t="+T+"&d="+s;return;}
if(!j||!j.ok){const b=document.getElementById("suivi-mode-bulle");if(b)b.remove();alert("Suivi mode : "+((j&&j.erreur)||"ajout impossible, réessaie."));return;}
const px=v=>String(v).replace(".",",")+" €";
let msg="✓ "+(j.doublon?"Déjà dans ta wishlist, mis à jour":"Ajouté à ta wishlist")+" : "+j.titre;
if(j.prix!=null)msg+=", "+px(j.prix);
if(j.doublon&&j.prix_initial!=null&&j.prix!=null&&Number(j.prix_initial)!==Number(j.prix))msg+=" (au départ "+px(j.prix_initial)+")";
if(j.en_stock===false)msg+=", épuisé";
bulle(msg,5000);
})();`;
  const code = src.replace("__T__", jeton).replace("__U__", `${CONFIG.url}/functions/v1/wishlist-ajout`).replace(/\n/g, "");
  return "javascript:" + encodeURIComponent(code);
}

// ----- Réglages

function vueReglages() {
  const p = etat.params ?? {};
  const installee = window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches;
  return `<div class="reglages"><header class="entete"><h1>Réglages</h1></header>

  ${installee ? "" : `<section class="carte">
    <h3>Installer l’app sur ton iPhone</h3>
    <ol class="etapes"><li>Ouvre cette page dans Safari.</li><li>Touche le bouton Partager, puis « Sur l’écran d’accueil ».</li><li>Ouvre Suivi mode depuis son icône et connecte-toi une fois.</li></ol>
  </section>`}

  <section class="carte">
    <h3>Budget</h3>
    <form id="form-budget">
      <label class="champ">Budget mensuel par défaut (€)<input name="budget" inputmode="decimal" placeholder="Aucun" value="${p.budget_defaut != null ? esc(String(p.budget_defaut).replace(".", ",")) : ""}"></label>
      <label class="bascule"><span>Déduire les ventes des achats dans le budget</span><input type="checkbox" class="interrupteur" name="deduites" ${p.ventes_deduites ? "checked" : ""}></label>
      <div class="rangee"><button class="btn btn-petit btn-principal" type="submit">Enregistrer le budget</button></div>
    </form>
    <p class="note">Tu peux aussi fixer un budget différent pour un mois précis depuis l’accueil.</p>
  </section>

  <section class="carte" id="partage">
    <h3>Ajouter depuis l’app d’une marque</h3>
    <p>Dans l’app Mango, Sézane ou une autre, touche Partager sur un article puis « Ajouter à ma wishlist ». L’article arrive dans ta wishlist avec son prix et sa photo, sans ouvrir Safari ni cette app.</p>
    <h4>Créer le raccourci (une seule fois)</h4>
    <p class="note">Pour ajouter une action, touche la barre « Rechercher des actions » en bas de l’écran, tape son nom puis touche-la.</p>
    <ol class="etapes">
      <li>Touche « Copier l’adresse de partage » ci-dessous.</li>
      <li>Ouvre l’app Raccourcis, touche + et nomme le raccourci « Ajouter à ma wishlist ».</li>
      <li>Touche ⓘ en bas de l’écran et active « Afficher dans la feuille de partage ».</li>
      <li>Ajoute « Obtenir le contenu de l’URL ». Touche « URL » et choisis « Entrée du raccourci ».</li>
      <li>Ajoute de nouveau « Obtenir le contenu de l’URL » et colle l’adresse copiée à la place de « URL ». Touche la flèche › : méthode « POST », ajoute un en-tête <code>x-article-url</code> avec la valeur « Entrée du raccourci », puis corps de la requête « Fichier » avec « Contenu de l’URL ».</li>
      <li>Ajoute « Afficher la notification » et remplace son texte par « Contenu de l’URL ».</li>
    </ol>
    <h4>L’utiliser</h4>
    <ol class="etapes">
      <li>Dans l’app d’une marque, touche Partager sur un article, puis « Ajouter à ma wishlist » en bas de la liste. Une notification confirme l’ajout et le prix.</li>
      <li>Pour l’avoir en haut de la liste : touche « Modifier les actions » tout en bas, puis + à côté de « Ajouter à ma wishlist ».</li>
    </ol>
    <div class="rangee">
      <button class="btn btn-petit btn-principal" data-action="copier" data-texte="${esc(p.jeton_reception ? `${CONFIG.url}/functions/v1/wishlist-ajout?t=${p.jeton_reception}` : "")}" ${p.jeton_reception ? "" : "disabled"}>Copier l’adresse de partage</button>
    </div>
    <p class="note">L’adresse contient ta clé personnelle, comme le favori. Si un site ne laisse pas lire sa page, l’article est quand même ajouté avec son lien et sa marque : tu pourras compléter le prix dans l’app.</p>
  </section>

  <section class="carte" id="raccourci">
    <h3>Suivi du prix et du stock, chaque jour</h3>
    <p>Un raccourci sur ton iPhone ouvre chaque jour les pages de ta wishlist, comme tu le ferais, et envoie le prix et le stock à l’app. Ça marche aussi pour les sites qui refusent la lecture depuis le serveur, comme Sézane. Plus besoin de repasser par Safari.</p>
    <p class="statut-raccourci ${p.releve_le ? "actif" : ""}">${p.releve_le ? `Dernier passage du raccourci : ${quand(p.releve_le)}.` : "Raccourci pas encore installé."}</p>
    <h4>Créer le raccourci (une seule fois)</h4>
    <p class="note">Pour ajouter une action, touche la barre « Rechercher des actions » en bas de l’écran, tape son nom puis touche-la.</p>
    <ol class="etapes">
      <li>Touche « Copier l’adresse du raccourci » ci-dessous.</li>
      <li>Ouvre l’app Raccourcis, touche + et nomme le raccourci « Suivi wishlist ».</li>
      <li>Ajoute « Obtenir le contenu de l’URL » et colle l’adresse à la place de « URL ».</li>
      <li>Ajoute « Répéter avec chaque » : il se remplit tout seul avec « Contenu de l’URL ». Deux blocs apparaissent, « Répéter avec chaque élément » et « Fin de la répétition ».</li>
      <li>Entre ces deux blocs, ajoute deux actions (si une action arrive sous « Fin de la répétition », fais-la glisser au-dessus) :
        <ul>
          <li>« Obtenir le contenu de l’URL », avec « Élément répété » comme URL ;</li>
          <li>« Obtenir le contenu de l’URL », avec l’adresse copiée. Touche la flèche ›  : méthode « POST », ajoute un en-tête <code>x-article-url</code> avec la valeur « Élément répété », puis corps de la requête « Fichier » avec « Contenu de l’URL » (celui de l’action juste au-dessus).</li>
        </ul></li>
      <li>Touche ▶ pour l’essayer. Raccourcis demande l’accès à chaque site : choisis « Toujours autoriser ». Reviens ici : l’heure du passage s’affiche en haut.</li>
    </ol>
    <h4>Le lancer tout seul chaque jour</h4>
    <ol class="etapes">
      <li>Dans Raccourcis, onglet « Automatisation », touche + puis « Heure de la journée ».</li>
      <li>Choisis une heure, « Quotidiennement », puis « Exécuter immédiatement ».</li>
      <li>Choisis le raccourci « Suivi wishlist ».</li>
    </ol>
    <div class="rangee">
      <button class="btn btn-petit btn-principal" data-action="copier" data-texte="${esc(p.jeton_reception ? `${CONFIG.url}/functions/v1/wishlist-releve?t=${p.jeton_reception}` : "")}" ${p.jeton_reception ? "" : "disabled"}>Copier l’adresse du raccourci</button>
    </div>
    <p class="note">L’adresse contient ta clé personnelle, comme le favori. Si un site refuse aussi le raccourci, l’article l’indique dans sa fiche : le favori reste alors la solution pour ce site. Après un article ajouté depuis un nouveau site, lance le raccourci une fois à la main pour autoriser ce site.</p>
  </section>

  <section class="carte" id="favori">
    <h3>Favori Safari « → Wishlist »</h3>
    <p>Sur la page d’un article dans Safari, ce favori l’ajoute directement à ta wishlist : titre, prix, photo, marque et catégorie. Rien à faire dans l’app. Il marche aussi sur les sites qui bloquent la lecture des liens, comme Sézane.</p>
    <ol class="etapes">
      <li>Touche « Copier le code du favori ».</li>
      <li>Dans Safari, ajoute n’importe quelle page à tes signets (Partager, « Ajouter un signet ») et nomme-le « → Wishlist ».</li>
      <li>Ouvre tes signets, touche « Modifier », choisis ce signet et remplace son adresse par le code copié.</li>
      <li>Sur la page d’un article, ouvre tes signets et touche « → Wishlist ». Une bulle confirme l’ajout.</li>
    </ol>
    <div class="rangee">
      <button class="btn btn-petit btn-principal" data-action="copier" data-texte="${esc(p.jeton_reception ? codeFavoriWishlist(p.jeton_reception) : "")}" ${p.jeton_reception ? "" : "disabled"}>Copier le code du favori</button>
      <button class="btn btn-petit" data-action="regenerer">Changer la clé</button>
    </div>
    <p class="note">Le code contient une clé personnelle. Si tu l’as partagé par erreur, change la clé puis recopie le favori.</p>
  </section>

  <section class="carte">
    <h3>Importer un historique</h3>
    <p>Ajoute d’un coup des achats et ventes passés depuis un fichier CSV ou Excel (.xlsx). Tu choisis ensuite quelle colonne correspond à la date, au montant, à la marque… Les lignes déjà présentes dans l’app sont ignorées.</p>
    <div class="rangee">
      <button class="btn btn-petit btn-principal" type="button" data-action="choisir-fichier">Choisir un fichier</button>
      <button class="btn btn-petit" data-action="modele">Télécharger le modèle</button>
    </div>
    <p class="note">Le modèle contient les colonnes attendues et deux exemples : remplis-le dans Excel, Numbers ou Google Sheets, puis importe-le. Un fichier exporté depuis l’app peut aussi être réimporté.</p>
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
feuille.addEventListener("close", () => { feuille.innerHTML = ""; etat.import = null; });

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

// Liste des sous-catégories : toujours affichée, active dès qu'une catégorie en a
function etatSous(categorie, valeur) {
  const liste = TAXONOMIE[categorie] ?? [];
  if (!categorie) return { actif: false, html: `<option value="">Choisis la catégorie</option>` };
  if (!liste.length && !valeur) return { actif: false, html: `<option value="">Aucune</option>` };
  const inconnue = valeur && !liste.includes(valeur) ? `<option selected>${esc(valeur)}</option>` : "";
  return {
    actif: true,
    html: `<option value="">Non précisée</option>` + liste.map((s) => `<option ${s === valeur ? "selected" : ""}>${esc(s)}</option>`).join("") + inconnue,
  };
}

function feuilleOperation(op, options = {}) {
  const nouveau = !op.id;
  const type = op.type ?? "achat";
  const marque = marqueCanonique(op.marque);
  const autreMarque = marque && !MARQUES.includes(marque);
  const sous = etatSous(op.categorie, op.sous_categorie ?? "");
  const libelle = nouveau ? (type === "vente" ? "Ajouter la vente" : "Ajouter l’achat") : "Enregistrer";
  const infos = [op.origine === "email" ? "Reçue par e-mail Vinted." : "", op.origine === "import" ? "Importée depuis un fichier." : "",
    op.article ? `Article : ${op.article}` : ""].filter(Boolean);

  ouvrirFeuille(nouveau ? "Nouvelle opération" : "Modifier l’opération", `
    <form id="form-op" data-id="${esc(op.id ?? "")}" data-souhait="${esc(options.souhait ?? "")}" novalidate>
      <div class="segment segment-type" role="radiogroup" aria-label="Type d’opération">
        <label><input type="radio" name="type" value="achat" ${type === "achat" ? "checked" : ""}><span>Achat</span></label>
        <label><input type="radio" name="type" value="vente" ${type === "vente" ? "checked" : ""}><span>Vente</span></label>
      </div>

      <label class="carte-montant"><span class="carte-montant-lib" id="lib-montant">${op.offert ? "Valeur (facultatif)" : "Montant"}</span>
        <span class="carte-montant-saisie"><input name="montant" inputmode="decimal" autocomplete="off"
          value="${op.montant != null ? esc(String(op.montant).replace(".", ",")) : ""}" placeholder="0,00"><span aria-hidden="true">€</span></span></label>

      <div class="groupe">
        <label class="rangee-champ"><span>Date</span><input type="date" name="date" required value="${esc(op.date ?? aujourdhui())}"></label>
        <label class="rangee-champ"><span>Marque</span><select name="marque">${optionsMarques(marque ?? "")}</select></label>
        <label class="rangee-champ" id="ligne-autre-marque" ${autreMarque ? "" : "hidden"}><span>Nom de la marque</span>
          <input name="marque_autre" autocomplete="off" placeholder="Écrire la marque" value="${autreMarque ? esc(marque) : ""}"></label>
        <label class="rangee-champ"><span>Catégorie</span><select name="categorie">${optionsCategories(op.categorie ?? "")}</select></label>
        <label class="rangee-champ ${sous.actif ? "" : "inactive"}" id="ligne-sous"><span>Sous-catégorie</span>
          <select name="sous_categorie" ${sous.actif ? "" : "disabled"}>${sous.html}</select></label>
      </div>

      <div class="groupe">
        <label class="rangee-champ rangee-bascule"><span class="rb-txt">${badgeOffert}<span>Offert<small>Non compté dans le solde</small></span></span>
          <input type="checkbox" class="interrupteur" name="offert" ${op.offert ? "checked" : ""}></label>
        <label class="rangee-champ rangee-bascule"><span class="rb-txt">${badgeVinted}<span>Vinted<small>Acheté ou vendu sur Vinted</small></span></span>
          <input type="checkbox" class="interrupteur" name="vinted" ${op.vinted ? "checked" : ""}></label>
      </div>

      <div class="groupe"><label class="sr" for="op-notes">Notes</label>
        <textarea id="op-notes" name="notes" class="groupe-notes" placeholder="Notes (facultatif)">${esc(op.notes ?? "")}</textarea></div>

      ${infos.length ? `<p class="note">${infos.map(esc).join("<br>")}</p>` : ""}
      <p class="erreur" id="op-erreur" role="alert"></p>
      <div class="feuille-actions">
        <button class="btn btn-principal btn-large" type="submit">${libelle}</button>
        ${nouveau ? "" : `<button class="btn btn-danger btn-large" type="button" data-action="supprimer" data-id="${esc(op.id)}">Supprimer</button>`}
      </div>
    </form>`);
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

// ---------------------------------------------------------------- Import d'un historique (CSV ou Excel)

const CHAMPS_IMPORT = [
  ["date", "Date", /date|jour/],
  ["montant", "Montant", /montant|prix|amount|total|somme|valeur|€/],
  ["type", "Achat ou vente", /^type|sens|nature|operation/],
  ["marque", "Marque", /marque|brand/],
  ["categorie", "Catégorie", /^cat/],
  ["sous_categorie", "Sous-catégorie", /sous/],
  ["offert", "Offert", /offert|cadeau/],
  ["vinted", "Vinted", /vinted|plateforme|site/],
  ["notes", "Notes", /note|comment|article|description|titre|libelle/],
];
const MOIS_FR = ["jan", "fev", "mar", "avr", "mai", "juin", "juil", "aou", "sep", "oct", "nov", "dec"];

function lireCSV(texte) {
  texte = texte.replace(/^﻿/, "");
  const premiere = texte.split(/\r?\n/)[0] ?? "";
  const sep = [";", ",", "\t"].map((s) => [s, premiere.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const lignes = [];
  let ligne = [], champ = "", guillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guillemets) {
      if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; } else if (c === '"') guillemets = false; else champ += c;
    } else if (c === '"') guillemets = true;
    else if (c === sep) { ligne.push(champ); champ = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texte[i + 1] === "\n") i++;
      ligne.push(champ); lignes.push(ligne); ligne = []; champ = "";
    } else champ += c;
  }
  if (champ !== "" || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes.filter((l) => l.some((x) => String(x).trim() !== ""));
}

// Lecture minimale d'un classeur .xlsx (première feuille), sans bibliothèque externe
async function lireXLSX(tampon) {
  const v = new DataView(tampon), octets = new Uint8Array(tampon), dec = new TextDecoder();
  let fin = -1;
  for (let i = tampon.byteLength - 22; i >= Math.max(0, tampon.byteLength - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  }
  if (fin < 0) throw new Error("Ce fichier Excel est illisible. Enregistre-le en CSV et réessaie.");
  const fichiers = {};
  let p = v.getUint32(fin + 16, true);
  for (let k = 0, n = v.getUint16(fin + 10, true); k < n && v.getUint32(p, true) === 0x02014b50; k++) {
    const methode = v.getUint16(p + 10, true), taille = v.getUint32(p + 20, true);
    const ln = v.getUint16(p + 28, true), le = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const nom = dec.decode(octets.subarray(p + 46, p + 46 + ln));
    p += 46 + ln + le + lc;
    if (!/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(nom)) continue;
    const debut = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const brut = octets.subarray(debut, debut + taille);
    if (methode === 0) fichiers[nom] = dec.decode(brut);
    else if (methode === 8) {
      const flux = new Blob([brut]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      fichiers[nom] = await new Response(flux).text();
    }
  }
  const feuilles = Object.keys(fichiers).filter((k) => k.includes("worksheets/")).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
  if (!feuilles.length) throw new Error("Aucune feuille trouvée dans ce fichier Excel.");
  const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
  const tous = (noeud, nom) => [...noeud.getElementsByTagNameNS("*", nom)];
  const partages = fichiers["xl/sharedStrings.xml"]
    ? tous(xml(fichiers["xl/sharedStrings.xml"]), "si").map((si) => tous(si, "t").map((t) => t.textContent).join("")) : [];
  const lignes = [];
  for (const row of tous(xml(fichiers[feuilles[0]]), "row")) {
    const ligne = [];
    for (const c of tous(row, "c")) {
      const ref = c.getAttribute("r") ?? "";
      const lettres = ref.replace(/\d+/g, "");
      const col = lettres ? [...lettres].reduce((t, ch) => t * 26 + ch.charCodeAt(0) - 64, 0) - 1 : ligne.length;
      const t = c.getAttribute("t");
      const val = tous(c, "v")[0]?.textContent ?? "";
      let valeur;
      if (t === "s") valeur = partages[Number(val)] ?? "";
      else if (t === "inlineStr") valeur = tous(c, "t").map((x) => x.textContent).join("");
      else if (t === "b") valeur = val === "1" ? "oui" : "non";
      else if (t === "str" || t === "e") valeur = val;
      else valeur = val === "" ? "" : Number(val);
      ligne[col] = valeur;
    }
    lignes.push(Array.from(ligne, (x) => x ?? ""));
  }
  return lignes.filter((l) => l.some((x) => String(x).trim() !== ""));
}

async function lireFichier(fichier) {
  if (/\.xlsx$/i.test(fichier.name)) return lireXLSX(await fichier.arrayBuffer());
  if (/\.(xls|numbers)$/i.test(fichier.name)) throw new Error("Ce format n’est pas lu directement. Enregistre le fichier en .xlsx ou en CSV, puis réessaie.");
  const tampon = await fichier.arrayBuffer();
  let texte = new TextDecoder("utf-8").decode(tampon);
  if (texte.includes("�")) texte = new TextDecoder("windows-1252").decode(tampon); // CSV d'Excel sous Windows
  return lireCSV(texte);
}

function lireDate(v) {
  const fmt = (a, m, j) => {
    const d = new Date(Number(a), Number(m) - 1, Number(j));
    return d.getFullYear() === Number(a) && d.getMonth() === Number(m) - 1 && d.getDate() === Number(j) ? isoDate(d) : null;
  };
  if (typeof v === "number" || /^\d{5}(\.\d+)?$/.test(String(v).trim())) {
    const n = Number(v); // date Excel : nombre de jours depuis le 30/12/1899
    if (n > 20000 && n < 80000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 86400000);
      return fmt(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }
    return null;
  }
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return fmt(m[1], m[2], m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) return fmt(m[3].length === 2 ? "20" + m[3] : m[3], m[2], m[1]);
  m = normaliser(s).match(/^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})/);
  if (m) {
    const i = MOIS_FR.findIndex((p) => m[2].startsWith(p));
    if (i >= 0) return fmt(m[3], i + 1, m[1]);
  }
  return null;
}

function lireNombre(v) {
  if (typeof v === "number") return v;
  let s = String(v ?? "").trim().replace(/[€\s  ]|eur(os?)?$/gi, "").replace(/[−–]/g, "-");
  const parentheses = /^\(.*\)$/.test(s);
  s = s.replace(/[()]/g, "");
  if (!s) return NaN;
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); else s = s.replace(/,/g, "");
  const n = parseFloat(s);
  return Number.isFinite(n) ? (parentheses ? -Math.abs(n) : n) : NaN;
}

function lireType(v) {
  const t = normaliser(v);
  if (!t) return null;
  if (t === "a" || /^(achat|depense|sortie|debit|achete)/.test(t)) return "achat";
  if (t === "v" || /^(vente|recette|entree|credit|vendu)/.test(t)) return "vente";
  return null;
}
const lireOui = (v) => { const t = normaliser(v); return t.includes("vinted") || /^(oui|o|yes|y|x|1|vrai|true|offert|cadeau)$/.test(t); };

function trouverCategorie(cat, sous) {
  const c = normaliser(cat), s = normaliser(sous);
  let categorie = c ? Object.keys(TAXONOMIE).find((k) => normaliser(k) === c) ?? String(cat).trim() : null;
  let sousCategorie = null;
  if (s) {
    const dans = (k) => TAXONOMIE[k]?.find((x) => normaliser(x) === s);
    if (categorie && dans(categorie)) sousCategorie = dans(categorie);
    else if (!categorie) {
      const k = Object.keys(TAXONOMIE).find((x) => dans(x));
      if (k) { categorie = k; sousCategorie = dans(k); }
    } else sousCategorie = String(sous).trim();
  }
  return { categorie, sous_categorie: sousCategorie };
}

const cleOp = (o) => [o.date, o.type, Number(o.montant).toFixed(2), normaliser(o.marque), normaliser(o.categorie)].join("|");

function convertirImport() {
  const { lignes, colonnes, typeDefaut } = etat.import;
  const val = (ligne, champ) => (colonnes[champ] === "" || colonnes[champ] == null ? "" : ligne[Number(colonnes[champ])] ?? "");
  const existantes = new Set(etat.ops.map(cleOp));
  const pretes = [], illisibles = [];
  let doublons = 0;
  lignes.forEach((ligne, i) => {
    const date = lireDate(val(ligne, "date"));
    const brut = lireNombre(val(ligne, "montant"));
    const offert = colonnes.offert !== "" && lireOui(val(ligne, "offert"));
    if (!date || (!Number.isFinite(brut) && !offert)) { illisibles.push(i); return; }
    const montant = Number.isFinite(brut) ? Math.round(Math.abs(brut) * 100) / 100 : 0;
    const type = lireType(val(ligne, "type")) ?? (typeDefaut === "signe" ? (brut < 0 ? "achat" : "vente") : typeDefaut);
    const op = {
      date, type, montant, offert,
      vinted: colonnes.vinted !== "" && lireOui(val(ligne, "vinted")),
      marque: marqueCanonique(String(val(ligne, "marque")).trim() || null),
      ...trouverCategorie(val(ligne, "categorie"), val(ligne, "sous_categorie")),
      notes: String(val(ligne, "notes")).trim() || null,
      origine: "import",
    };
    if (existantes.has(cleOp(op))) doublons++; else pretes.push(op);
  });
  return { pretes, illisibles, doublons };
}

function devinerColonnes(entetes) {
  const colonnes = {}, prises = new Set();
  for (const [champ, , motif] of CHAMPS_IMPORT) {
    const i = entetes.findIndex((h, k) => !prises.has(k) && motif.test(normaliser(h)));
    colonnes[champ] = i >= 0 ? String(i) : "";
    if (i >= 0) prises.add(i);
  }
  return colonnes;
}

function ouvrirImport(nom, tableau) {
  if (!tableau.length) throw new Error("Ce fichier ne contient aucune ligne.");
  // La première ligne sert d'en-têtes si elle ne contient ni date ni montant
  const avecEntetes = !tableau[0].some((x) => lireDate(x) || (typeof x === "number"));
  const largeur = Math.max(...tableau.map((l) => l.length));
  const entetes = avecEntetes
    ? Array.from({ length: largeur }, (_, i) => String(tableau[0][i] ?? "").trim() || `Colonne ${i + 1}`)
    : Array.from({ length: largeur }, (_, i) => `Colonne ${String.fromCharCode(65 + (i % 26))}`);
  const lignes = avecEntetes ? tableau.slice(1) : tableau;
  const colonnes = devinerColonnes(entetes);
  const montants = colonnes.montant === "" ? [] : lignes.map((l) => lireNombre(l[Number(colonnes.montant)]));
  const typeDefaut = colonnes.type === "" && montants.some((n) => n < 0) ? "signe" : "achat";
  etat.import = { nom, entetes, lignes, colonnes, typeDefaut };
  rendreImport();
}

function rendreImport() {
  const imp = etat.import;
  const choix = (champ) => `<option value="">Ignorer</option>` +
    imp.entetes.map((h, i) => `<option value="${i}" ${imp.colonnes[champ] === String(i) ? "selected" : ""}>${esc(h)}</option>`).join("");
  ouvrirFeuille("Importer un historique", `
    <form id="form-import-fichier" novalidate>
      <p class="note" style="margin-top:0">${esc(imp.nom)} : ${pluriel(imp.lignes.length, "ligne", "lignes")}. Indique quelle colonne correspond à quoi.</p>
      <div class="groupe">
        ${CHAMPS_IMPORT.map(([champ, libelle]) => `<label class="rangee-champ"><span>${libelle}${champ === "date" || champ === "montant" ? " *" : ""}</span>
          <select name="${champ}" data-import="colonne">${choix(champ)}</select></label>`).join("")}
      </div>
      <div class="groupe">
        <label class="rangee-champ"><span>Sans type indiqué</span><select name="typeDefaut" data-import="type">
          <option value="achat" ${imp.typeDefaut === "achat" ? "selected" : ""}>Achat</option>
          <option value="vente" ${imp.typeDefaut === "vente" ? "selected" : ""}>Vente</option>
          <option value="signe" ${imp.typeDefaut === "signe" ? "selected" : ""}>Selon le signe (− = achat)</option>
        </select></label>
      </div>
      <div id="apercu-import">${apercuImport()}</div>
    </form>`);
}

function apercuImport() {
  const { pretes, illisibles, doublons } = convertirImport();
  const details = [
    illisibles.length ? `${pluriel(illisibles.length, "ligne ignorée", "lignes ignorées")} (date ou montant illisible, ligne${illisibles.length > 1 ? "s" : ""} ${illisibles.slice(0, 5).map((i) => i + 2).join(", ")}${illisibles.length > 5 ? "…" : ""})` : "",
    doublons ? `${pluriel(doublons, "ligne déjà présente", "lignes déjà présentes")} dans l’app` : "",
  ].filter(Boolean);
  return `<h3 class="titre-apercu">Aperçu</h3>
    ${pretes.length ? `<div class="liste apercu">${pretes.slice(0, 4).map((o) => ligneOperation(o, true)).join("")}</div>` : `<div class="vide">Aucune ligne lisible avec ces colonnes : vérifie la date et le montant.</div>`}
    ${details.length ? `<p class="note">${details.map(esc).join("<br>")}</p>` : ""}
    <p class="erreur" id="import-erreur" role="alert"></p>
    <div class="feuille-actions"><button class="btn btn-principal btn-large" type="submit" ${pretes.length ? "" : "disabled"}>Importer ${pluriel(pretes.length, "opération", "opérations")}</button></div>`;
}

function telecharger(nom, contenu) {
  const fichier = new File(["﻿" + contenu], nom, { type: "text/csv" });
  if (navigator.canShare?.({ files: [fichier] })) {
    return navigator.share({ files: [fichier], title: nom }).catch(() => {});
  }
  const url = URL.createObjectURL(fichier);
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
const celluleCSV = (v) => { const s = String(v ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

// ---------------------------------------------------------------- Actions

function toast(message) {
  const t = document.getElementById("toast");
  t.textContent = message;
  t.classList.add("visible");
  clearTimeout(toast.minuteur);
  toast.minuteur = setTimeout(() => t.classList.remove("visible"), 3200);
}

function changerVue(vue, ancre) {
  etat.vue = vue;
  etat.vueChangee = true;
  rendre();
  if (ancre) document.getElementById(ancre)?.scrollIntoView({ block: "start" });
  if (vue === "wishlist") actualiserWishlist().then(verifierWishlist);
}

// Au plus une vérification toutes les 10 minutes ; le serveur ne relit chaque article que toutes les 6 heures
async function verifierWishlist() {
  if (!api.verifierWishlist || Date.now() - etat.derniereVerif < 10 * 60_000) return;
  if (!etat.wishlist.some((w) => w.url && !w.achete)) return;
  etat.derniereVerif = Date.now();
  try {
    const bilanVerif = await api.verifierWishlist();
    if (bilanVerif?.verifies) await actualiserWishlist();
  } catch { /* hors connexion : on réessaiera à la prochaine ouverture */ }
}

// Les articles envoyés par le favori Safari arrivent côté serveur : on relit la liste
async function actualiserWishlist() {
  try {
    const liste = await api.wishlist();
    const avant = etat.wishlist.map((w) => w.id + w.updated_at).join();
    etat.wishlist = liste;
    if (etat.vue === "wishlist" && !feuille.open && liste.map((w) => w.id + w.updated_at).join() !== avant) rendre();
  } catch { /* hors connexion : on garde la liste affichée */ }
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
    toast(ok ? "Copié" : "Copie impossible : réessaie.");
  }
}

const actions = {
  "choisir-fichier": () => entreeFichier.click(),
  vue: (el) => { fermerFeuille(); changerVue(el.dataset.vue, el.dataset.ancre); },
  copier: (el) => copier(el.dataset.texte),
  regenerer: async (el) => {
    if (el.dataset.confirme !== "1") {
      el.dataset.confirme = "1";
      el.textContent = "Confirmer : l’ancien favori et les raccourcis cesseront de marcher";
      return;
    }
    try {
      await api.regenererJeton();
      toast("Nouvelle clé créée : recopie le favori et les adresses des raccourcis");
      await recharger();
    } catch (e) { toast(traduire(e).message); }
  },
  mois: (el) => changerMois(Number(el.dataset.n)),
  "toutes-marques": () => { etat.toutesMarques = !etat.toutesMarques; rendre(); },
  "voir-achetes": () => { etat.voirAchetes = !etat.voirAchetes; rendre(); },
  "souhait-manuel": () => feuilleSouhait({}),
  souhait: (el) => {
    const w = etat.wishlist.find((x) => x.id === el.dataset.id);
    if (w) feuilleSouhait(w);
  },
  "souhait-achete": (el) => {
    const w = etat.wishlist.find((x) => x.id === el.dataset.id);
    if (!w) return;
    feuilleOperation({ type: "achat", montant: w.prix, marque: w.marque, categorie: w.categorie, sous_categorie: w.sous_categorie, notes: w.titre, date: aujourdhui() }, { souhait: w.id });
  },
  "souhait-supprimer": async (el) => {
    if (el.dataset.confirme !== "1") {
      el.dataset.confirme = "1";
      el.textContent = "Confirmer le retrait";
      return;
    }
    try {
      await api.supprimerSouhait(el.dataset.id);
      fermerFeuille();
      toast("Article retiré de la wishlist");
      await recharger();
    } catch (e) { toast(traduire(e).message); }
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
  modele: () => telecharger("modele-suivi-mode.csv", [
    COLONNES_CSV.join(";"),
    "09/12/2026;achat;28,00;Sézane;Robes;Robes midi;non;non;",
    "05/12/2026;vente;18,00;Zara;Hauts;T-shirts;non;oui;Vendu sur Vinted",
  ].join("\n")),
  export: () => {
    const lignes = etat.ops.map((o) => COLONNES_CSV.map((k) => celluleCSV(
      k === "montant" ? String(o.montant).replace(".", ",") : k === "offert" || k === "vinted" ? (o[k] ? "oui" : "non") : o[k],
    )).join(";"));
    telecharger(`suivi-mode-${aujourdhui()}.csv`, [COLONNES_CSV.join(";"), ...lignes].join("\n"));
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

feuille.addEventListener("change", (e) => {
  // Import : nouvelle correspondance de colonnes → nouvel aperçu
  if (e.target.dataset.import) {
    if (e.target.dataset.import === "colonne") etat.import.colonnes[e.target.name] = e.target.value;
    else etat.import.typeDefaut = e.target.value;
    document.getElementById("apercu-import").innerHTML = apercuImport();
    return;
  }
  const form = e.target.closest("#form-op, #form-souhait");
  if (!form) return;
  const champ = e.target.name;
  if (champ === "type" && form.id === "form-op" && !form.dataset.id) {
    form.querySelector('button[type="submit"]').textContent = e.target.value === "vente" ? "Ajouter la vente" : "Ajouter l’achat";
  }
  if (champ === "marque") {
    const ligne = form.querySelector("#ligne-autre-marque");
    ligne.hidden = e.target.value !== "__autre";
    if (!ligne.hidden) ligne.querySelector("input").focus();
  }
  if (champ === "categorie") {
    const sous = etatSous(e.target.value, "");
    const select = form.querySelector('[name="sous_categorie"]');
    select.innerHTML = sous.html;
    select.disabled = !sous.actif;
    form.querySelector("#ligne-sous").classList.toggle("inactive", !sous.actif);
  }
  if (champ === "offert") {
    form.querySelector("#lib-montant").textContent = e.target.checked ? "Valeur (facultatif)" : "Montant";
  }
});

app.addEventListener("input", (e) => {
  if (e.target.id !== "recherche") return;
  etat.recherche = e.target.value;
  document.getElementById("liste-ops").innerHTML = listeOperations();
});

// Sélecteur de fichier placé hors de l'écran redessiné : au retour du sélecteur d'iOS, l'app se
// rafraîchit ; un champ pris dans ce rafraîchissement perdait le fichier choisi.
const entreeFichier = Object.assign(document.createElement("input"), {
  type: "file", id: "fichier-import", className: "sr", tabIndex: -1,
  accept: ".csv,.txt,.xlsx,text/csv,text/comma-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
});
entreeFichier.setAttribute("aria-hidden", "true");
document.body.appendChild(entreeFichier);
entreeFichier.addEventListener("change", async () => {
  const fichier = entreeFichier.files?.[0];
  entreeFichier.value = "";
  if (!fichier) return;
  try {
    ouvrirImport(fichier.name, await lireFichier(fichier));
  } catch (err) {
    toast(err.message || "Fichier illisible.");
  }
});

async function soumettre(e) {
  const form = e.target;
  e.preventDefault();
  const d = new FormData(form);
  const bouton = form.querySelector('button[type="submit"]');
  const erreur = (id, msg) => { const p = document.getElementById(id); if (p) p.textContent = msg; };
  const texte = (k) => String(d.get(k) ?? "").trim() || null;
  const lireMarque = () => {
    const choix = texte("marque");
    const m = choix === "__autre" ? marqueCanonique(texte("marque_autre")) : choix;
    if (choix === "__autre" && !m) throw new Error("Écris le nom de la marque, ou choisis-en une dans la liste.");
    return m;
  };
  if (bouton) bouton.disabled = true;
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
        const offert = d.get("offert") === "on";
        const brut = String(d.get("montant") ?? "").trim();
        const montant = brut === "" && offert ? 0 : lireMontant(brut);
        if (!(montant >= 0)) throw new Error("Indique un montant, par exemple 18,50.");
        const date = String(d.get("date"));
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Indique une date.");
        const marque = lireMarque();
        const categorie = texte("categorie");
        const op = {
          type: d.get("type"), montant, date, marque, categorie,
          sous_categorie: categorie ? texte("sous_categorie") : null,
          offert, vinted: d.get("vinted") === "on", notes: texte("notes"),
        };
        if (form.dataset.id) {
          op.id = form.dataset.id;
          op.statut = "valide";
        }
        await api.enregistrerOperation(op);
        if (form.dataset.souhait) await api.enregistrerSouhait({ id: form.dataset.souhait, achete: true });
        fermerFeuille();
        toast(form.dataset.id ? "Opération enregistrée" : op.type === "vente" ? "Vente ajoutée" : "Achat ajouté");
        if (!form.dataset.id && etat.periode === "mois" && date.slice(0, 7) <= moisCourant()) etat.mois = date.slice(0, 7);
        await recharger();
        return;
      }
      case "form-souhait": {
        const titre = texte("titre");
        if (!titre) throw new Error("Donne un titre à l’article.");
        const brutPrix = texte("prix");
        const prixSouhait = brutPrix ? lireMontant(brutPrix) : null;
        if (brutPrix && !(prixSouhait >= 0)) throw new Error("Prix invalide, par exemple 49,90.");
        const url = texte("url");
        if (url && !/^https?:\/\/\S+$/i.test(url)) throw new Error("Le lien doit commencer par https://");
        const categorie = texte("categorie");
        const w = {
          titre, prix: prixSouhait, marque: lireMarque(), categorie,
          sous_categorie: categorie ? texte("sous_categorie") : null,
          url, notes: texte("notes"), image: form.dataset.image || null, site: form.dataset.site || null,
        };
        if (form.dataset.id) {
          w.id = form.dataset.id;
          const avant = etat.wishlist.find((x) => x.id === w.id);
          if (avant && avant.prix_initial == null && prixSouhait != null) w.prix_initial = prixSouhait;
        }
        await api.enregistrerSouhait(w);
        fermerFeuille();
        toast(form.dataset.id ? "Article enregistré" : "Ajouté à la wishlist");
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
      case "form-import-fichier": {
        const { pretes } = convertirImport();
        if (!pretes.length) throw new Error("Aucune opération à importer.");
        await api.importerOperations(pretes);
        fermerFeuille();
        toast(`${pluriel(pretes.length, "opération importée", "opérations importées")}`);
        etat.periode = "12";
        etat.vueChangee = true;
        etat.vue = "accueil";
        await recharger();
        return;
      }
    }
  } catch (err) {
    const msg = traduire(err).message;
    const cible = { "form-auth": "auth-erreur", "form-op": "op-erreur", "form-budget-mois": "budget-erreur", "form-import-fichier": "import-erreur", "form-souhait": "souhait-erreur" }[form.id];
    if (cible) erreur(cible, msg); else toast(msg);
  } finally {
    if (bouton && document.body.contains(bouton)) bouton.disabled = false;
  }
}
app.addEventListener("submit", soumettre);
feuille.addEventListener("submit", soumettre);

// Accueil en mode Mois : glisser vers la gauche ou la droite change de mois
function changerMois(n) {
  const suivant = decalerMois(etat.mois, n);
  if (suivant > moisCourant()) return;
  etat.mois = suivant;
  etat.glissement = n > 0 ? "suivant" : "precedent";
  rendre();
}
let toucher = null;
app.addEventListener("touchstart", (e) => {
  toucher = etat.session && etat.vue === "accueil" && etat.periode === "mois" && e.touches.length === 1
    ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null;
}, { passive: true });
app.addEventListener("touchend", (e) => {
  if (!toucher) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - toucher.x, dy = t.clientY - toucher.y, duree = Date.now() - toucher.t;
  toucher = null;
  if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5 || duree > 900) return;
  changerMois(dx < 0 ? 1 : -1);
}, { passive: true });

// Wishlist : appui long (ou clic droit) sur un article → fiche de modification
let appui = null;
let ignorerClic = 0;
function ouvrirFicheSouhait(el) {
  const w = etat.wishlist.find((x) => x.id === el.dataset.souhait);
  if (w) feuilleSouhait(w);
}
app.addEventListener("touchstart", (e) => {
  const el = e.target.closest(".ligne-souhait");
  if (!el || e.touches.length !== 1) return;
  clearTimeout(appui?.minuteur);
  const t = e.touches[0];
  appui = { el, x: t.clientX, y: t.clientY, long: false };
  appui.minuteur = setTimeout(() => {
    appui.long = true;
    el.classList.remove("appui");
    navigator.vibrate?.(12);
    ouvrirFicheSouhait(el);
  }, 480);
  el.classList.add("appui");
}, { passive: true });
app.addEventListener("touchmove", (e) => {
  if (!appui || appui.long) return;
  const t = e.touches[0];
  if (Math.hypot(t.clientX - appui.x, t.clientY - appui.y) > 10) {
    clearTimeout(appui.minuteur);
    appui.el.classList.remove("appui");
    appui = null;
  }
}, { passive: true });
const finAppui = (e) => {
  if (!appui) return;
  clearTimeout(appui.minuteur);
  appui.el.classList.remove("appui");
  const long = appui.long;
  appui = null;
  if (!long) return;
  if (e.cancelable) e.preventDefault(); // pas d'ouverture du lien après un appui long
  ignorerClic = Date.now();
};
app.addEventListener("touchend", finAppui);
app.addEventListener("touchcancel", finAppui);
app.addEventListener("click", (e) => {
  if (Date.now() - ignorerClic < 700 && e.target.closest(".ligne-souhait")) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}, true);
app.addEventListener("contextmenu", (e) => {
  const el = e.target.closest(".ligne-souhait");
  if (!el) return;
  e.preventDefault();
  if (!appui?.long && Date.now() - ignorerClic > 700) ouvrirFicheSouhait(el);
});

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
  let dernierRetour = 0;
  const auRetour = () => {
    if (document.visibilityState !== "visible" || Date.now() - dernierRetour < 2000) return;
    dernierRetour = Date.now();
    navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
    if (etat.session && !feuille.open) recharger().then(() => { if (etat.vue === "wishlist") verifierWishlist(); });
  };
  document.addEventListener("visibilitychange", auRetour);
  window.addEventListener("pageshow", auRetour);
  window.addEventListener("focus", auRetour);
}

demarrer();
