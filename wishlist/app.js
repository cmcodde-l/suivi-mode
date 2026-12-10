// Wishlist : vitrine des envies et idées « dans le même esprit » chez d'autres marques.
// Même compte et mêmes données que Suivi mode (Supabase).

const CONFIG = {
  url: "https://omozmjjoswzmzypzpamf.supabase.co",
  cle: "sb_publishable_BBWDqY1cP0oHYxnTlQ1Z4w_C2X50XHU",
};

// Marques où chercher des idées. « auto » : lues par le serveur à chaque ajout.
// Les autres bloquent la lecture par un serveur : recherche automatique prévue dans l'app iPhone,
// en attendant un lien ouvre leur recherche avec les bons mots.
const MARQUES_IDEES = [
  { nom: "Promod", auto: true, recherche: (q) => `https://www.promod.fr/fr-fr/search?q=${encodeURIComponent(q)}` },
  { nom: "Mango", auto: false, recherche: (q) => `https://www.google.com/search?q=${encodeURIComponent(`${q} site:shop.mango.com`)}` },
  { nom: "Balzac Paris", auto: false, recherche: (q) => `https://balzac-paris.com/search?q=${encodeURIComponent(q)}&type=product` },
];

// ---------------------------------------------------------------- Outils

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const eurosRonds = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const prix = (n) => {
  const v = Number(n);
  return Number.isInteger(v) ? eurosRonds.format(v) : euros.format(v);
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
const listeFr = (l) => l.length <= 1 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} et ${l[l.length - 1]}`;
const jourCourt = (iso) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
const normaliser = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const ICONES = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  reglages: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>',
  fermer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  croix: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  idees: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
};

function toast(message) {
  const t = document.getElementById("toast");
  t.textContent = message;
  t.classList.add("visible");
  clearTimeout(toast.minuteur);
  toast.minuteur = setTimeout(() => t.classList.remove("visible"), 2800);
}

async function copier(texte) {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    const zone = document.createElement("textarea");
    zone.value = texte;
    zone.setAttribute("readonly", "");
    zone.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(zone);
    zone.select();
    zone.setSelectionRange(0, texte.length);
    const ok = document.execCommand("copy");
    zone.remove();
    return ok;
  }
}

// Mots de recherche quand le serveur n'en a pas encore calculé (lien de recherche manuel)
const TYPES = [
  [/\bgilets?\b|\bcardigans?\b/, "gilet"], [/\bpulls?\b|\bsweaters?\b/, "pull"], [/\brobes?\b/, "robe"],
  [/\bjupes?\b/, "jupe"], [/\bjeans?\b/, "jean"], [/\bpantalons?\b/, "pantalon"], [/\bchemises?\b|\bblouses?\b|\bchemisiers?\b/, "chemise"],
  [/\bt-?shirts?\b|\btee\b/, "t-shirt"], [/\bblazers?\b/, "blazer"], [/\btrench/, "trench"], [/\bmanteaux?\b/, "manteau"],
  [/\bvestes?\b|\bblousons?\b/, "veste"], [/\bbottines?\b|\bbottes?\b|\bboots?\b/, "bottines"], [/\bsacs?\b/, "sac"],
  [/\bbaskets?\b|\bsneakers?\b/, "baskets"], [/\bescarpins?\b/, "escarpins"], [/\bballerines?\b/, "ballerines"], [/\bmocassins?\b/, "mocassins"],
  [/\btops?\b|\bdebardeurs?\b/, "top"], [/\bsweats?\b/, "sweat"], [/\bshorts?\b/, "short"],
];
function requeteDe(w) {
  if (w.alternatives_bilan?.requete) return w.alternatives_bilan.requete;
  const texte = normaliser([w.titre, w.sous_categorie, w.categorie].join(" "));
  const type = TYPES.find(([re]) => re.test(texte));
  return type ? type[1] : String(w.titre ?? "").split(/\s+/)[0].toLowerCase();
}

// ---------------------------------------------------------------- Données

function apiSupabase() {
  const sb = window.supabase.createClient(CONFIG.url, CONFIG.cle, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "suivi-mode-auth" },
  });
  const ok = ({ data, error }) => {
    if (error) throw new Error(error.message?.includes("Invalid login") ? "E-mail ou mot de passe incorrect." : "Connexion au serveur impossible, réessaie.");
    return data;
  };
  let uid = null;
  return {
    async session() {
      const { data } = await sb.auth.getSession();
      uid = data.session?.user?.id ?? null;
      return data.session;
    },
    surAuth(cb) { sb.auth.onAuthStateChange((evt, s) => { uid = s?.user?.id ?? null; cb(evt, s); }); },
    async connexion(email, mdp) { ok(await sb.auth.signInWithPassword({ email, password: mdp })); },
    async deconnexion() { await sb.auth.signOut(); },
    async souhaits() { return ok(await sb.from("wishlist").select("*").order("created_at", { ascending: false })); },
    async idees() { return ok(await sb.from("wishlist_alternatives").select("*").order("score", { ascending: false })); },
    async parametres() { return ok(await sb.from("parametres").select("jeton_reception, marques_alternatives").maybeSingle()); },
    async majMarques(liste) { ok(await sb.from("parametres").update({ marques_alternatives: liste }).eq("user_id", uid)); },
    async enregistrer(champs) {
      const { id, ...reste } = champs;
      if (id) return ok(await sb.from("wishlist").update(reste).eq("id", id).select().single());
      return ok(await sb.from("wishlist").insert(reste).select().single());
    },
    async supprimer(id) { ok(await sb.from("wishlist").delete().eq("id", id)); },
    async retirerIdee(id) { ok(await sb.from("wishlist_alternatives").delete().eq("id", id)); },
    async chercherIdees(id, forcer) {
      const { data, error } = await sb.functions.invoke("wishlist-alternatives", { body: { id, forcer } });
      if (error) throw new Error("La recherche d’idées n’a pas abouti, réessaie plus tard.");
      return data;
    },
  };
}

const api = window.WISHLIST_DEMO_API ?? (window.supabase ? apiSupabase() : null);

const etat = {
  session: null,
  souhaits: [],
  idees: {},             // souhait_id → idées triées
  params: null,
  onglet: "envies",
  enCours: new Set(),    // recherches lancées depuis cette ouverture
  echecs: new Set(),
  feuille: null,         // { type, id }
  relectures: 0,
};

async function charger() {
  const [souhaits, idees, params] = await Promise.all([api.souhaits(), api.idees(), api.parametres()]);
  etat.souhaits = souhaits ?? [];
  etat.params = params ?? { marques_alternatives: MARQUES_IDEES.map((m) => m.nom) };
  etat.idees = {};
  for (const i of idees ?? []) (etat.idees[i.souhait_id] ??= []).push(i);
}

async function recharger() {
  try {
    await charger();
    rendre();
  } catch { /* hors connexion : on garde l'affichage */ }
}

// Recherche lancée côté serveur à l'ajout par le favori, pas encore terminée
const enCoursServeur = (w) => w.alternatives_bilan?.statut === "en_cours" && Date.now() - Date.parse(w.alternatives_bilan.debut) < 120_000;
const rechercheEnCours = (w) => etat.enCours.has(w.id) || enCoursServeur(w);

async function lancerRecherches() {
  const aFaire = etat.souhaits.filter((w) => !w.achete && w.url && !w.alternatives_le && !rechercheEnCours(w) && !etat.echecs.has(w.id));
  for (const w of aFaire.slice(0, 4)) await chercher(w.id, false);
  if (etat.souhaits.some(enCoursServeur)) planifierRelecture();
}

async function chercher(id, forcer) {
  etat.enCours.add(id);
  rendre();
  try {
    const r = await api.chercherIdees(id, forcer);
    if (r?.deja_en_cours) planifierRelecture();
  } catch (e) {
    etat.echecs.add(id);
    if (forcer) toast(e.message);
  } finally {
    etat.enCours.delete(id);
    await recharger();
  }
}

function planifierRelecture() {
  if (etat.relectures > 24) return;
  clearTimeout(planifierRelecture.minuteur);
  planifierRelecture.minuteur = setTimeout(async () => {
    etat.relectures++;
    await recharger();
    if (etat.souhaits.some(enCoursServeur)) planifierRelecture();
  }, 5000);
}

// ---------------------------------------------------------------- Rendu

const app = document.getElementById("app");
const feuille = document.getElementById("feuille");

function rendre() {
  if (!api) {
    app.innerHTML = `<div class="connexion"><p class="marque-app">Wishlist</p><p>Connexion au serveur impossible. Vérifie ta connexion internet puis recharge la page.</p></div>`;
    return;
  }
  app.innerHTML = etat.session ? vueListe() : vueConnexion();
  if (etat.feuille && feuille.open) rendreFeuille(false);
}

function vueConnexion() {
  return `<form class="connexion" id="form-connexion" novalidate>
    <h1 class="marque-app">Wishlist</h1>
    <p>Connecte-toi avec ton compte Suivi mode : tu retrouves les articles de ta wishlist.</p>
    <div class="groupe">
      <label class="champ"><span>E-mail</span><input name="email" type="email" autocomplete="email" autocapitalize="off" required></label>
      <label class="champ"><span>Mot de passe</span><input name="mdp" type="password" autocomplete="current-password" required></label>
    </div>
    <p class="erreur" id="erreur-connexion" role="alert"></p>
    <button class="btn btn-plein btn-large" type="submit">Me connecter</button>
  </form>`;
}

function vueListe() {
  const envies = etat.souhaits.filter((w) => !w.achete);
  const achetes = etat.souhaits.filter((w) => w.achete);
  const total = envies.reduce((s, w) => s + (Number(w.prix) || 0), 0);
  const nbIdees = envies.reduce((s, w) => s + (etat.idees[w.id]?.length ?? 0), 0);
  const liste = etat.onglet === "achetes" ? achetes : envies;
  const resume = envies.length
    ? `<strong>${pluriel(envies.length, "envie", "envies")}</strong> pour <strong>${eurosRonds.format(total)}</strong>${nbIdees ? `, ${pluriel(nbIdees, "idée", "idées")} ailleurs` : ""}`
    : "Rien en vue pour l’instant";
  return `<main class="page">
    <header class="entete">
      <div><h1 class="marque-app">Wishlist</h1><p class="resume">${resume}</p></div>
      <div class="outils">
        <button class="rond" type="button" data-action="reglages" aria-label="Réglages">${ICONES.reglages}</button>
        <button class="rond rond-plein" type="button" data-action="ajouter" aria-label="Ajouter un article">${ICONES.plus}</button>
      </div>
    </header>
    ${achetes.length ? `<div class="onglets" role="group" aria-label="Afficher">
      <button class="onglet" type="button" data-action="onglet" data-onglet="envies" aria-pressed="${etat.onglet === "envies"}">Mes envies</button>
      <button class="onglet" type="button" data-action="onglet" data-onglet="achetes" aria-pressed="${etat.onglet === "achetes"}">Achetés (${achetes.length})</button>
    </div>` : `<div class="onglets"></div>`}
    ${liste.length ? `<div class="grille">${liste.map(carteArticle).join("")}</div>` : vide()}
  </main>`;
}

function vide() {
  if (etat.onglet === "achetes") return `<div class="vide"><h2>Aucun article acheté</h2><p>Quand tu achètes une envie, touche « Je l’ai acheté » dans sa fiche.</p></div>`;
  return `<div class="vide"><h2>Ta vitrine est vide</h2>
    <p>Sur la page d’un article dans Safari, touche le favori « → Wishlist » : il arrive ici avec sa photo et son prix, et des idées dans le même esprit sont cherchées chez les marques que tu as choisies.</p>
    <button class="btn btn-plein" type="button" data-action="reglages" data-ancre="favori">Installer le favori</button></div>`;
}

function photo(w, classe = "photo") {
  const initiale = esc(String(w.titre ?? "?").trim().charAt(0).toUpperCase());
  return w.image
    ? `<div class="${classe}" data-initiale="${initiale}"><img src="${esc(w.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" draggable="false"></div>`
    : `<div class="${classe} photo-vide"><span aria-hidden="true">${initiale}</span></div>`;
}

function evolution(w) {
  if (w.prix == null || w.prix_initial == null) return null;
  const ecart = Math.round((Number(w.prix) - Number(w.prix_initial)) * 100) / 100;
  return ecart < 0 ? ecart : null;
}

function carteArticle(w) {
  const n = etat.idees[w.id]?.length ?? 0;
  const pastille = w.achete ? ""
    : rechercheEnCours(w) ? `<span class="pastille pastille-attente">Idées…</span>`
    : n ? `<span class="pastille">${ICONES.idees}${pluriel(n, "idée", "idées")}</span>` : "";
  const baisse = evolution(w);
  const prixHtml = w.prix == null ? ""
    : baisse ? `<p class="article-prix"><span class="prix-avant">${prix(w.prix_initial)}</span><span class="baisse">${prix(w.prix)}</span></p>`
    : `<p class="article-prix">${prix(w.prix)}</p>`;
  return `<button class="article" type="button" data-action="ouvrir" data-id="${esc(w.id)}">
    <div class="photo-cadre">${photo(w)}${pastille}${w.en_stock === false && !w.achete ? `<span class="epuise-badge">Épuisé</span>` : ""}</div>
    <div class="article-texte">
      ${w.marque ? `<p class="article-marque">${esc(w.marque)}</p>` : ""}
      <p class="article-titre">${esc(w.titre)}</p>
      ${prixHtml}
    </div>
  </button>`;
}

// ---------------------------------------------------------------- Feuilles

function ouvrirFeuille(type, id = null) {
  etat.feuille = { type, id };
  rendreFeuille(true);
  if (!feuille.open) feuille.showModal();
}

function rendreFeuille(premiere) {
  const { type, id } = etat.feuille;
  const w = id ? etat.souhaits.find((x) => x.id === id) : null;
  if (id && !w) {
    feuille.close();
    return;
  }
  // Ne pas écraser un formulaire en cours de saisie
  if (!premiere && type !== "fiche") return;
  const haut = feuille.scrollTop;
  feuille.innerHTML = type === "fiche" ? feuilleFiche(w)
    : type === "modifier" ? feuilleFormulaire(w)
    : type === "ajouter" ? feuilleAjout()
    : feuilleReglages();
  feuille.scrollTop = premiere ? 0 : haut;
  if (premiere && etat.feuille.ancre) feuille.querySelector(`#${etat.feuille.ancre}`)?.scrollIntoView();
}

feuille.addEventListener("close", () => { etat.feuille = null; });
feuille.addEventListener("click", (e) => { if (e.target === feuille) feuille.close(); });

function barre(titre = "", droite = "") {
  return `<div class="barre">
    <button class="rond" type="button" data-action="fermer" aria-label="Fermer">${ICONES.fermer}</button>
    <span class="barre-titre">${titre}</span>
    <span>${droite}</span>
  </div>`;
}

function feuilleFiche(w) {
  const baisse = evolution(w);
  const stock = w.achete || w.en_stock == null ? ""
    : `<span class="etat ${w.en_stock ? "etat-ok" : "etat-epuise"}">${w.en_stock ? "En stock" : "Épuisé"}</span>`;
  return `${barre("", `<button class="btn-lien" type="button" data-action="modifier" data-id="${esc(w.id)}">Modifier</button>`)}
  <div class="corps">
    ${photo(w, "fiche-photo")}
    <div class="fiche-tete">
      ${w.marque ? `<p class="fiche-marque">${esc(w.marque)}</p>` : ""}
      <h2 class="fiche-titre">${esc(w.titre)}</h2>
      <div class="fiche-prix">
        ${w.prix != null ? `<span class="${baisse ? "baisse" : ""}">${prix(w.prix)}</span>` : ""}
        ${baisse ? `<span class="note">au lieu de ${prix(w.prix_initial)} à l’ajout</span>` : ""}
        ${stock}
      </div>
    </div>
    <div class="fiche-actions">
      ${w.url ? `<a class="btn btn-plein" href="${esc(w.url)}" target="_blank" rel="noopener noreferrer">Voir sur le site</a>` : ""}
      <button class="btn" type="button" data-action="achete" data-id="${esc(w.id)}" ${w.url ? "" : `style="grid-column:1/-1"`}>${w.achete ? "Remettre en envie" : "Je l’ai acheté"}</button>
    </div>
    ${w.achete ? "" : sectionIdees(w)}
    ${w.notes ? `<p class="notes-fiche">${esc(w.notes)}</p>` : ""}
    <div class="fiche-bas">
      <button class="btn btn-danger btn-large" type="button" data-action="supprimer" data-id="${esc(w.id)}">Retirer de la wishlist</button>
    </div>
  </div>`;
}

function sectionIdees(w) {
  const choisies = MARQUES_IDEES.filter((m) => (etat.params?.marques_alternatives ?? []).includes(m.nom) && normaliser(m.nom) !== normaliser(w.marque));
  const auto = choisies.filter((m) => m.auto);
  const manuelles = choisies.filter((m) => !m.auto);
  const idees = etat.idees[w.id] ?? [];
  const requete = requeteDe(w);
  if (!choisies.length) {
    return `<section class="esprit"><h2>Dans le même esprit</h2>
      <div class="esprit-vide">Choisis dans les réglages les marques où chercher des idées.
      <br><button class="btn-lien" type="button" data-action="reglages" data-ancre="marques">Choisir les marques</button></div></section>`;
  }
  let contenu;
  if (rechercheEnCours(w)) {
    contenu = `<div class="rangee" aria-label="Recherche en cours">${[1, 2, 3].map(() => `<div class="idee"><div class="photo squelette"></div><div class="squelette squelette-ligne" style="width:50%"></div><div class="squelette squelette-ligne" style="width:85%"></div></div>`).join("")}</div>
      <p class="esprit-sous">Recherche chez ${esc(listeFr(auto.map((m) => m.nom)))}…</p>`;
  } else if (idees.length) {
    contenu = `<div class="rangee">${idees.map((i) => carteIdee(i, w)).join("")}</div>`;
  } else if (!auto.length) {
    contenu = "";
  } else if (!w.url && !w.alternatives_le) {
    contenu = `<div class="esprit-vide">Ajoute le lien de l’article pour lancer la recherche d’idées.</div>`;
  } else if (w.alternatives_le) {
    const bilan = w.alternatives_bilan?.marques ?? [];
    const enPanne = bilan.filter((b) => b.mode === "auto" && (b.statut === "bloque" || b.statut === "erreur")).map((b) => b.marque);
    contenu = `<div class="esprit-vide">${enPanne.length
      ? `${esc(listeFr(enPanne))} n’a pas répondu cette fois. Réessaie un peu plus tard.`
      : `Rien d’assez proche chez ${esc(listeFr(auto.map((m) => m.nom)))} pour cet article.`}</div>`;
  } else {
    contenu = `<div class="esprit-vide">La recherche d’idées démarre…</div>`;
  }
  const iphone = manuelles.length ? `<div class="marques-iphone">
      <p>${esc(listeFr(manuelles.map((m) => m.nom)))} ${manuelles.length > 1 ? "bloquent" : "bloque"} la lecture par un serveur : la recherche y sera automatique dans l’app iPhone. En attendant, ouvre leur recherche avec « ${esc(requete)} ».</p>
      <div class="liens-recherche">${manuelles.map((m) => `<a class="puce-lien" href="${esc(m.recherche(requete))}" target="_blank" rel="noopener noreferrer">Chercher chez ${esc(m.nom)}</a>`).join("")}</div>
    </div>` : "";
  const pied = auto.length && w.alternatives_le && !rechercheEnCours(w) ? `<div class="esprit-pied">
      <span>Idées cherchées le ${jourCourt(w.alternatives_le)}</span>
      <button class="btn-lien" type="button" data-action="chercher" data-id="${esc(w.id)}">Chercher à nouveau</button></div>` : "";
  return `<section class="esprit">
    <h2>Dans le même esprit</h2>
    <p class="esprit-sous">Chez ${esc(listeFr(choisies.map((m) => m.nom)))}</p>
    ${contenu}${iphone}${pied}
  </section>`;
}

function carteIdee(i, w) {
  let ecart = "";
  if (i.prix != null && w.prix != null) {
    const d = Math.round(Number(w.prix) - Number(i.prix));
    ecart = d > 0 ? `<span class="idee-ecart">${eurosRonds.format(d)} de moins</span>`
      : d < 0 ? `<span class="idee-ecart plus">${eurosRonds.format(-d)} de plus</span>` : `<span class="idee-ecart plus">Même prix</span>`;
  }
  return `<div class="idee">
    <a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">
      ${photo(i)}
      <p class="idee-marque">${esc(i.marque)}</p>
      <p class="idee-titre">${esc(i.titre)}</p>
      ${i.prix != null ? `<p class="idee-prix">${prix(i.prix)}${ecart}</p>` : ""}
    </a>
    <button class="retirer-idee" type="button" data-action="retirer-idee" data-idee="${esc(i.id)}" aria-label="Retirer cette idée">${ICONES.croix}</button>
  </div>`;
}

function feuilleFormulaire(w) {
  const nouveau = !w?.id;
  w ??= {};
  return `${barre(nouveau ? "Nouvel article" : "Modifier")}
  <form class="corps" id="form-article" data-id="${esc(w.id ?? "")}" novalidate>
    <div class="groupe">
      <label class="champ"><span>Lien de l’article</span><input name="url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="https://…" value="${esc(w.url ?? "")}"></label>
      <label class="champ"><span>Nom</span><input name="titre" autocomplete="off" placeholder="Pull col large en maille" value="${esc(w.titre ?? "")}"></label>
      <label class="champ"><span>Marque</span><input name="marque" autocomplete="off" placeholder="Sézane" value="${esc(w.marque ?? "")}"></label>
      <label class="champ"><span>Prix</span><input name="prix" inputmode="decimal" autocomplete="off" placeholder="0,00 €" value="${w.prix != null ? esc(String(w.prix).replace(".", ",")) : ""}"></label>
      <label class="champ"><span>Lien de la photo</span><input name="image" type="url" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="https://… (facultatif)" value="${esc(w.image ?? "")}"></label>
      <label class="champ"><span>Notes</span><textarea name="notes" placeholder="Taille, couleur… (facultatif)">${esc(w.notes ?? "")}</textarea></label>
    </div>
    <p class="erreur" id="erreur-article" role="alert"></p>
    <button class="btn btn-plein btn-large" type="submit">${nouveau ? "Ajouter à ma wishlist" : "Enregistrer"}</button>
  </form>`;
}

function feuilleAjout() {
  return `${barre("Ajouter")}
  <div class="corps">
    <section class="section" style="margin-top:8px">
      <h3>Depuis Safari</h3>
      <p>Sur la page d’un article, touche le favori « → Wishlist » : photo, prix et stock arrivent tout seuls, puis les idées dans le même esprit.</p>
      <button class="btn btn-large" type="button" data-action="reglages" data-ancre="favori" style="margin-top:14px">Installer ou mettre à jour le favori</button>
    </section>
    <section class="section">
      <h3>À la main</h3>
      <p>Pour un article vu en boutique ou dans une app.</p>
      <button class="btn btn-plein btn-large" type="button" data-action="manuel" style="margin-top:14px">Saisir un article</button>
    </section>
  </div>`;
}

function feuilleReglages() {
  const choisies = etat.params?.marques_alternatives ?? [];
  const installee = window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches;
  const jeton = etat.params?.jeton_reception;
  return `${barre("Réglages")}
  <div class="corps">
    ${installee ? "" : `<section class="section" style="margin-top:8px"><h3>Sur ton écran d’accueil</h3>
      <ol class="etapes"><li>Ouvre cette page dans Safari.</li><li>Touche Partager, puis « Sur l’écran d’accueil ».</li><li>Ouvre Wishlist depuis son icône et connecte-toi une fois.</li></ol></section>`}
    <section class="section" id="marques" ${installee ? `style="margin-top:8px"` : ""}>
      <h3>Où chercher des idées</h3>
      <p>Pour chaque nouvel article, 2 ou 3 pièces proches sont cherchées chez ces marques.</p>
      <div class="choix">${MARQUES_IDEES.map((m) => `<label>
        <input type="checkbox" name="marque-idee" value="${esc(m.nom)}" ${choisies.includes(m.nom) ? "checked" : ""}>
        <span class="choix-texte"><span class="choix-nom">${esc(m.nom)}</span>
          <span class="choix-mode ${m.auto ? "auto" : ""}">${m.auto ? "Recherche automatique" : "Automatique dans l’app iPhone, lien de recherche en attendant"}</span></span>
      </label>`).join("")}</div>
    </section>
    <section class="section" id="favori">
      <h3>Le favori « → Wishlist »</h3>
      <p>Il lit la page de l’article dans Safari, même sur les sites qui bloquent les robots, comme Sézane.</p>
      <ol class="etapes">
        <li>Touche « Copier le code du favori ».</li>
        <li>Dans Safari, mets n’importe quelle page en favori (Partager, puis « Ajouter un signet ») et nomme-le « → Wishlist ».</li>
        <li>Ouvre tes signets, touche « Modifier », choisis « → Wishlist » et remplace son adresse en collant le code.</li>
      </ol>
      <p class="encart">Si tu as déjà le favori de Suivi mode, recolle ce nouveau code : il envoie aussi la description de l’article, pour des idées plus justes.</p>
      <button class="btn btn-plein btn-large" type="button" data-action="copier-favori" ${jeton ? "" : "disabled"} style="margin-top:14px">Copier le code du favori</button>
    </section>
    <section class="section">
      <h3>Compte</h3>
      <p>${esc(etat.session?.user?.email ?? "")}</p>
      <div class="fiche-bas" style="margin-top:14px">
        <a class="btn btn-large" href="../">Ouvrir Suivi mode</a>
        <button class="btn btn-danger btn-large" type="button" data-action="deconnexion">Me déconnecter</button>
      </div>
    </section>
  </div>`;
}

// Favori Safari : lit la page de l'article (titre, prix, photo, description) et l'envoie à la wishlist
function codeFavori(jeton) {
  const src = String.raw`(async()=>{
const T="__T__",U="__U__";
if(!/^https?:$/.test(location.protocol)){alert("Wishlist : ouvre d'abord la page d'un article, puis touche le favori.");return;}
const bulle=(t,duree)=>{let b=document.getElementById("wishlist-bulle");if(!b){b=document.createElement("div");b.id="wishlist-bulle";b.onclick=()=>b.remove();document.documentElement.appendChild(b);}b.textContent=t;b.style.cssText="position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top) + 12px);z-index:2147483647;background:#1D1724;color:#fff;padding:16px 18px;border-radius:18px;font:600 16px/1.4 -apple-system,system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.45);text-align:center;transform:none;opacity:1";clearTimeout(b._t);if(duree)b._t=setTimeout(()=>b.remove(),duree);};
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
const texte=v=>v?String(v).replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim():null;
let desc=texte(p&&p.description)||texte(m("og:description"))||texte(m("description"));
const zd=q('[class*="description" i],[data-testid*="description" i],[id*="description" i]');
if(zd){const t=texte(zd.textContent);if(t&&(!desc||t.length>desc.length))desc=t;}
const coul=(p&&(nom(p.color)||(Array.isArray(p.hasVariant)&&p.hasVariant[0]&&nom(p.hasVariant[0].color))))||m("product:color")||null;
const d={url:location.href.split("#")[0],titre:(p&&p.name)||m("og:title")||(h1&&h1.textContent.trim())||document.title,marque:nom(p&&p.brand)||m("product:brand")||m("og:brand"),prix:prix==null?null:String(prix),devise:(o&&o.priceCurrency)||m("product:price:currency")||m("og:price:currency"),image:img(p&&p.image)||m("og:image"),categorie:(p&&typeof p.category==="string"&&p.category)||fil,site:m("og:site_name")||location.hostname,dispo:dispo,description:desc?desc.slice(0,1500):null,couleur:coul?String(coul).slice(0,60):null};
if(d.image){try{d.image=new URL(d.image,location.href).href;}catch(e){d.image=null;}}
let j=null;
try{const r=await fetch(U,{method:"POST",headers:{"content-type":"application/json","x-ingest-token":T},body:JSON.stringify(d)});j=await r.json();}
catch(e){const s=btoa(unescape(encodeURIComponent(JSON.stringify(Object.assign({},d,{description:d.description&&d.description.slice(0,400)}))))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");location.href=U+"?t="+T+"&d="+s;return;}
if(!j||!j.ok){const b=document.getElementById("wishlist-bulle");if(b)b.remove();alert("Wishlist : "+((j&&j.erreur)||"ajout impossible, réessaie."));return;}
const px=v=>String(v).replace(".",",")+" €";
let msg="✓ "+(j.doublon?"Déjà dans ta wishlist, mis à jour":"Ajouté à ta wishlist")+" : "+j.titre;
if(j.prix!=null)msg+=", "+px(j.prix);
if(j.doublon&&j.prix_initial!=null&&j.prix!=null&&Number(j.prix_initial)!==Number(j.prix))msg+=" (au départ "+px(j.prix_initial)+")";
if(j.en_stock===false)msg+=", épuisé";
if(!j.doublon)msg+=". Les idées arrivent dans l'app.";
bulle(msg,5000);
})();`;
  const code = src.replace("__T__", jeton).replace("__U__", `${CONFIG.url}/functions/v1/wishlist-ajout`).replace(/\n/g, "");
  return "javascript:" + encodeURIComponent(code);
}

// ---------------------------------------------------------------- Actions

function lirePrix(v) {
  const t = String(v ?? "").replace(/\s|€/g, "").replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
}

const confirmations = new Map();

document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;
  const id = el.dataset.id;
  if (action === "ajouter") ouvrirFeuille("ajouter");
  else if (action === "manuel") ouvrirFeuille("modifier", null);
  else if (action === "reglages") {
    etat.feuille = { type: "reglages", id: null, ancre: el.dataset.ancre };
    rendreFeuille(true);
    if (!feuille.open) feuille.showModal();
  } else if (action === "fermer") feuille.close();
  else if (action === "onglet") { etat.onglet = el.dataset.onglet; rendre(); }
  else if (action === "ouvrir") ouvrirFeuille("fiche", id);
  else if (action === "modifier") ouvrirFeuille("modifier", id);
  else if (action === "achete") {
    const w = etat.souhaits.find((x) => x.id === id);
    if (!w) return;
    try {
      await api.enregistrer({ id, achete: !w.achete });
      toast(w.achete ? "Remis dans tes envies" : "Bravo, article acheté");
      await recharger();
    } catch (err) { toast(err.message); }
  } else if (action === "supprimer") {
    if (!confirmations.has(id)) {
      confirmations.set(id, true);
      el.textContent = "Toucher encore pour confirmer";
      setTimeout(() => confirmations.delete(id), 4000);
      return;
    }
    confirmations.delete(id);
    try {
      await api.supprimer(id);
      feuille.close();
      toast("Article retiré de la wishlist");
      await recharger();
    } catch (err) { toast(err.message); }
  } else if (action === "chercher") {
    chercher(id, true);
  } else if (action === "retirer-idee") {
    e.preventDefault();
    try {
      await api.retirerIdee(el.dataset.idee);
      toast("Idée retirée");
      await recharger();
    } catch (err) { toast(err.message); }
  } else if (action === "copier-favori") {
    if (await copier(codeFavori(etat.params.jeton_reception))) toast("Code copié : colle-le comme adresse du favori");
    else toast("Copie impossible sur cet appareil");
  } else if (action === "deconnexion") {
    feuille.close();
    await api.deconnexion();
  }
});

document.addEventListener("change", async (e) => {
  if (e.target.name !== "marque-idee") return;
  const liste = [...feuille.querySelectorAll('input[name="marque-idee"]:checked')].map((i) => i.value);
  try {
    await api.majMarques(liste);
    etat.params.marques_alternatives = liste;
    toast("Marques enregistrées");
    rendre();
  } catch (err) { toast(err.message); }
});

document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.id === "form-connexion") {
    const err = document.getElementById("erreur-connexion");
    const email = form.email.value.trim();
    const mdp = form.mdp.value;
    if (!email || !mdp) { err.textContent = "Saisis ton e-mail et ton mot de passe."; return; }
    err.textContent = "";
    try { await api.connexion(email, mdp); } catch (x) { err.textContent = x.message; }
  } else if (form.id === "form-article") {
    const err = document.getElementById("erreur-article");
    const champs = Object.fromEntries(new FormData(form));
    const p = lirePrix(champs.prix);
    if (Number.isNaN(p)) { err.textContent = "Le prix doit être un nombre, par exemple 49,90."; return; }
    if (!champs.titre.trim() && !champs.url.trim()) { err.textContent = "Indique au moins un nom ou un lien."; return; }
    let url = champs.url.trim() || null;
    if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;
    const image = /^https:\/\//i.test(champs.image.trim()) ? champs.image.trim() : null;
    const id = form.dataset.id || null;
    const avant = id ? etat.souhaits.find((x) => x.id === id) : null;
    const donnees = {
      titre: champs.titre.trim() || (url ? new URL(url).hostname.replace(/^www\./, "") : "Article"),
      marque: champs.marque.trim() || null, prix: p, url, image, notes: champs.notes.trim() || null,
    };
    if (!id) donnees.prix_initial = p;
    // Nouveau lien ou nouveau nom : les idées seront recherchées à nouveau
    if (avant && (avant.url !== url || avant.titre !== donnees.titre)) { donnees.alternatives_le = null; donnees.alternatives_bilan = null; }
    try {
      const w = await api.enregistrer({ id, ...donnees });
      toast(id ? "Article enregistré" : "Ajouté à ta wishlist");
      await charger();
      ouvrirFeuille("fiche", w.id);
      rendre();
      lancerRecherches();
    } catch (x) { err.textContent = x.message; }
  }
});

// Photo introuvable : on affiche l'initiale à la place (pas de gestionnaire en ligne, CSP oblige)
document.addEventListener("error", (e) => {
  const img = e.target;
  if (img.tagName !== "IMG" || !img.parentElement) return;
  const cadre = img.parentElement;
  cadre.classList.add("photo-vide");
  cadre.innerHTML = `<span aria-hidden="true">${esc(cadre.dataset.initiale || "")}</span>`;
}, true);

// Retour au premier plan (après un ajout par le favori dans Safari) : on relit et on cherche
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && etat.session) recharger().then(lancerRecherches);
});

// ---------------------------------------------------------------- Démarrage

async function demarrer() {
  if (!api) { rendre(); return; }
  try {
    etat.session = await api.session();
    if (etat.session) await charger();
  } catch { /* affichage de la connexion */ }
  rendre();
  if (etat.session) lancerRecherches();
  api.surAuth(async (evt, s) => {
    const avant = Boolean(etat.session);
    etat.session = s;
    if (s && !avant) { await recharger(); lancerRecherches(); }
    else if (!s && avant) { etat.souhaits = []; etat.idees = {}; rendre(); }
  });
}

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {});
}

demarrer();
