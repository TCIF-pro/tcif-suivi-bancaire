import type { SupabaseClient } from "@supabase/supabase-js";
import { deltaPourCompte, type AccountKind } from "./accounts/balance";
import { comptePrincipal, dateCourte, type CompteV4 } from "./accueil-v4";
import { metaAVenir } from "./entrees-v4";
import { iconeCategorie, sansAccents, type IconeCategorie } from "./ajout-v4";
import { addDaysToDateString, addMonthsToDateString, daysBetween, startOfMonthDateString } from "./dates";
import { formatHeure } from "./format";
import { relationName } from "./supabase/relations";
import { nextOccurrence, typeDeTransaction, type SubscriptionFrequency } from "./subscriptions/compute";

// Page Opérations de la V4 (chantier 5) : un compte, un mois.
//
// Le montant d'une ligne est ce qu'elle change au solde du compte affiché
// (deltaPourCompte, la règle du solde) : un virement vers le livret est en
// moins sur Perso et en plus sur le livret.
// Un virement d'épargne n'est ni une entrée ni une dépense : il reste hors des
// totaux du mois (sauf sur un livret, où il n'y a que ça) et du total du jour.

// ---------------------------------------------------------------------------
// Petits calculs, testés (operations-v4.test.ts)
// ---------------------------------------------------------------------------

export type FiltreOperations = "tout" | "avenir" | "depense" | "entree" | "virement" | "applepay" | "especes";

export const FILTRES: { id: FiltreOperations; nom: string }[] = [
  { id: "tout", nom: "Tout" },
  { id: "avenir", nom: "À venir" },
  { id: "depense", nom: "Dépenses" },
  { id: "entree", nom: "Entrées" },
  { id: "virement", nom: "Virements" },
  { id: "applepay", nom: "Apple Pay" },
  { id: "especes", nom: "Espèces" },
];

export type IconeOperation = IconeCategorie | "entree" | "virement" | "especes" | "depense";
type TypeOperation = "expense" | "income" | "savings";

export interface OperationV4 {
  /** Pour un prélèvement prévu : « abo-<abonnement>-<date> ». */
  id: string;
  date: string;
  libelle: string;
  /** Signé : ce que la ligne change au solde du compte affiché. */
  montant: number;
  type: TypeOperation;
  categorie: string | null;
  applePay: boolean;
  especes: boolean;
  /** Datée après aujourd'hui : pas encore dans le solde. */
  aVenir: boolean;
  /** Prélèvement prévu d'un abonnement : pas encore une opération. */
  prelevement: boolean;
  /** Ligne grise sous le libellé (téléphone). */
  meta: string;
  /** Colonne « Source » du tableau (PC). */
  source: string;
  icone: IconeOperation;
  /** De quoi ouvrir le détail ; null pour un prélèvement prévu (pas encore une opération). */
  detail: DetailOperation | null;
  /** Entrée « Me demander » prévue (étape F) : montrée, mais comptée nulle part (pas dans la courbe). */
  aConfirmer?: true;
}

export interface DetailOperation {
  /** Montant enregistré, positif. */
  montant: number;
  categorieId: string | null;
  compteId: string | null;
  versId: string | null;
  notes: string | null;
  /** apple_pay, subscription, manual, invoice… */
  origine: string | null;
  creeLe: string;
}

/** Espèces : une dépense dont le libellé ou la catégorie parle d'espèces (« Retrait espèces »). */
export function estEspeces(type: string, libelle: string, categorie: string | null): boolean {
  return type === "expense" && sansAccents(`${libelle} ${categorie ?? ""}`).includes("espece");
}

/** Une ligne passe-t-elle le filtre ? « À venir » à part : les autres filtres ne montrent que le passé. */
export function garde(filtre: FiltreOperations, op: OperationV4): boolean {
  if (filtre === "tout") return true;
  if (filtre === "avenir") return op.aVenir;
  if (op.aVenir) return false;
  if (filtre === "depense") return op.type === "expense";
  if (filtre === "entree") return op.type === "income";
  if (filtre === "virement") return op.type === "savings";
  if (filtre === "applepay") return op.applePay;
  return op.especes;
}

/**
 * Titre d'un jour : « AUJOURD'HUI · JEU 18 », « HIER · MER 17 », « LUN 14 ».
 * `avecMois` (recherche, plusieurs mois) : « LUN 14.11 », « MAR 05.01.2025 ».
 */
export function titreJour(date: string, today: string, avecMois = false): string {
  const jour = avecMois
    ? `${dateCourte(date, true)}${date.slice(0, 4) === today.slice(0, 4) ? "" : `.${date.slice(0, 4)}`}`
    : `${dateCourte(date, true).slice(0, 3)} ${Number(date.slice(8))}`;
  const ecart = daysBetween(date, today);
  if (ecart === 0) return `AUJOURD'HUI · ${jour}`;
  if (ecart === 1) return `HIER · ${jour}`;
  return jour;
}

export interface GroupeOperations {
  cle: string;
  titre: string;
  /** Dépenses du groupe (négatif), virements exclus. */
  total: number;
  operations: OperationV4[];
}

/**
 * Les lignes groupées dans l'ordre reçu : « À VENIR » d'un bloc, puis un
 * groupe par jour. Total en centimes : il tombe juste.
 */
export function parJour(ops: OperationV4[], today: string, avecMois = false): GroupeOperations[] {
  const groupes: (GroupeOperations & { centimes: number })[] = [];
  for (const op of ops) {
    const cle = op.aVenir ? "avenir" : op.date;
    let groupe = groupes.at(-1);
    if (groupe?.cle !== cle) {
      groupe = { cle, titre: op.aVenir ? "À VENIR" : titreJour(op.date, today, avecMois), total: 0, centimes: 0, operations: [] };
      groupes.push(groupe);
    }
    groupe.operations.push(op);
    if (op.type === "expense") groupe.centimes += Math.round(op.montant * 100);
  }
  return groupes.map(({ centimes, ...g }) => ({ ...g, total: centimes / 100 }));
}

/**
 * Carte du mois, à venir exclu. Compte courant : entrées et sorties, sans les
 * virements d'épargne. Livret : tout ce qui est versé et retiré.
 */
export function totauxDuMois(ops: OperationV4[], nature: AccountKind): { entrees: number; sorties: number } {
  let entrees = 0;
  let sorties = 0;
  for (const op of ops) {
    if (op.aVenir || (nature === "checking" && op.type === "savings")) continue;
    const centimes = Math.round(op.montant * 100);
    if (centimes > 0) entrees += centimes;
    else sorties += centimes;
  }
  return { entrees: entrees / 100, sorties: sorties / 100 };
}

export interface DetailCategories {
  /** « Dépensé du 1er au 18 déc. » */
  periode: string;
  /** Dépensé (négatif) : les « Sorties » de la carte du mois. */
  total: number;
  parJour: number;
  nombre: number;
  plusGrosse: { montant: number; libelle: string; jour: number } | null;
  /** De la plus grosse à la plus petite ; `part` en % du total. */
  categories: { nom: string; montant: number; nombre: number; part: number }[];
}

/**
 * « Détail par catégorie » d'un compte courant : les mêmes lignes que les
 * « Sorties » de la carte du mois (totauxDuMois : passé, hors virements),
 * toutes les catégories. Par jour : jusqu'à aujourd'hui pour le mois en
 * cours, sur tout le mois sinon. Calcul en centimes.
 */
export function detailParCategorie(ops: OperationV4[], mois: string, today: string): DetailCategories {
  const fin = mois === startOfMonthDateString(today) ? today : addDaysToDateString(addMonthsToDateString(mois, 1), -1);
  const jours = Number(fin.slice(8));
  const parNom = new Map<string, { centimes: number; nombre: number }>();
  let total = 0;
  let plusGrosse: OperationV4 | null = null;
  for (const op of ops) {
    const centimes = Math.round(op.montant * 100);
    if (op.aVenir || op.type === "savings" || centimes >= 0) continue;
    total += centimes;
    const nom = op.categorie ?? "Sans catégorie";
    const c = parNom.get(nom) ?? { centimes: 0, nombre: 0 };
    parNom.set(nom, { centimes: c.centimes + centimes, nombre: c.nombre + 1 });
    if (!plusGrosse || op.montant < plusGrosse.montant) plusGrosse = op;
  }
  const moisCourt = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" }).format(new Date(`${mois}T00:00:00Z`));
  return {
    periode: `Dépensé du 1er au ${jours} ${moisCourt}`,
    total: total / 100,
    parJour: Math.round(total / jours) / 100,
    nombre: [...parNom.values()].reduce((n, c) => n + c.nombre, 0),
    plusGrosse: plusGrosse && { montant: plusGrosse.montant, libelle: plusGrosse.libelle, jour: Number(plusGrosse.date.slice(8)) },
    categories: [...parNom]
      .sort((a, b) => a[1].centimes - b[1].centimes || a[0].localeCompare(b[0], "fr"))
      .map(([nom, c]) => ({ nom, montant: c.centimes / 100, nombre: c.nombre, part: Math.round((c.centimes / total) * 100) })),
  };
}

export const MAX_RESULTATS = 100;

/** Texte cherché, sans accents ni majuscules ; null sous 2 caractères. */
export function texteRecherche(q: string | undefined): string | null {
  const texte = sansAccents((q ?? "").trim());
  return texte.length >= 2 ? texte : null;
}

/**
 * Recherche (`cherche` : texteRecherche) dans le libellé, les notes et la
 * catégorie, accents ignorés (« cafe » trouve « Café »). Un nombre cherche
 * aussi le montant : « 23 » trouve 23,00 à 23,99 ; « 23,4 » trouve 23,40.
 */
export function correspond(op: OperationV4, cherche: string): boolean {
  if (sansAccents(`${op.libelle} ${op.detail?.notes ?? ""} ${op.categorie ?? ""}`).includes(cherche)) return true;
  const nombre = /^\d+([.,]\d{1,2})?$/.exec(cherche);
  if (!nombre) return false;
  const montant = Math.abs(op.montant);
  return nombre[1]
    ? Math.round(montant * 100) === Math.round(Number(cherche.replace(",", ".")) * 100)
    : Math.trunc(montant) === Number(cherche);
}

/**
 * Mois affiché (son 1er jour) : celui de l'adresse (« 2026-11 »), ramené entre
 * le premier mois du compte et le mois en cours. Le mois en cours sinon.
 */
export function moisAffiche(demande: string | undefined, today: string, premier: string): string {
  const courant = startOfMonthDateString(today);
  if (!demande || !/^\d{4}-(0[1-9]|1[0-2])$/.test(demande)) return courant;
  const mois = `${demande}-01`;
  const plusAncien = startOfMonthDateString(premier < today ? premier : today);
  return mois < plusAncien ? plusAncien : mois > courant ? courant : mois;
}

/** « décembre 2026 » */
export const nomMois = (debut: string) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${debut}T00:00:00Z`),
  );

function iconeDe(type: TypeOperation, categorie: string | null, especes: boolean): IconeOperation {
  if (type === "savings") return "virement";
  if (especes) return "especes";
  const icone = categorie ? iconeCategorie(categorie) : "autre";
  if (icone !== "autre") return icone;
  return type === "income" ? "entree" : "depense";
}

const parseType = (type: string): TypeOperation => (type === "income" || type === "savings" ? type : "expense");

/** Une opération enregistrée, vue depuis le compte `compteId`. */
export function operationV4(
  t: {
    id: string;
    type: string;
    amount: number | string;
    label: string;
    occurred_on: string;
    created_at: string;
    source: string | null;
    account_id: string | null;
    transfer_account_id: string | null;
    categorie: string | null;
    category_id?: string | null;
    notes?: string | null;
  },
  compteId: string,
  today: string,
): OperationV4 {
  const type = parseType(t.type);
  const montant = deltaPourCompte(t, compteId);
  const aVenir = t.occurred_on > today;
  const applePay = t.source === "apple_pay";
  const especes = estEspeces(type, t.label, t.categorie);
  // L'argent d'un abonnement « Entrée » arrive : ce n'est pas un prélèvement.
  const prelevementOuAbonnement = type === "income" ? "Abonnement" : "Prélèvement";
  const nature =
    t.source === "subscription"
      ? prelevementOuAbonnement
      : type === "savings"
        ? montant > 0 && !aVenir
          ? "Virement reçu"
          : "Virement"
        : (t.categorie ?? (type === "income" ? "Entrée" : especes ? "Espèces" : "Dépense"));
  return {
    id: t.id,
    date: t.occurred_on,
    libelle: t.label,
    montant,
    type,
    categorie: t.categorie,
    applePay,
    especes,
    aVenir,
    prelevement: false,
    meta: aVenir
      ? `${nature} · le ${dateCourte(t.occurred_on)}`
      : applePay
        ? `Apple Pay · ${formatHeure(t.created_at)}`
        : nature,
    source: aVenir
      ? "À venir"
      : applePay
        ? "Apple Pay"
        : t.source === "subscription"
          ? prelevementOuAbonnement
          : t.source === "invoice"
            ? "Facture"
            : type === "savings"
              ? "Virement"
              : especes
                ? "Espèces"
                : "Saisie",
    icone: iconeDe(type, t.categorie, especes),
    detail: {
      montant: Number(t.amount),
      categorieId: t.category_id ?? null,
      compteId: t.account_id,
      versId: t.transfer_account_id,
      notes: t.notes ?? null,
      origine: t.source,
      creeLe: t.created_at,
    },
  };
}

export interface AbonnementPrevu {
  id: string;
  name: string;
  amount: number | string;
  frequency: SubscriptionFrequency;
  next_billing_date: string;
  jour_prelevement: number | null;
  is_savings: boolean | null;
  /** 'income' pour un abonnement « Entrée » (0035) ; absent ou 'expense' sinon. */
  sens?: string | null;
  /** Entrée « Me demander » (0037, étape F). */
  confirmer?: boolean | null;
  account_id: string | null;
  transfer_account_id: string | null;
  categorie: string | null;
}

/**
 * Prélèvements des abonnements actifs d'ici `jours` jours, vus depuis le
 * compte `compteId` : les mêmes échéances que la prévision de l'accueil
 * (nextOccurrence, jour de prélèvement d'origine).
 */
export function prelevementsAVenir(abos: AbonnementPrevu[], compteId: string, today: string, jours = 30): OperationV4[] {
  const limite = addDaysToDateString(today, jours);
  const prevus: OperationV4[] = [];
  for (const a of abos) {
    const type: TypeOperation = typeDeTransaction(a);
    const montant = deltaPourCompte({ type, amount: a.amount, account_id: a.account_id, transfer_account_id: a.transfer_account_id }, compteId);
    const aConfirmer = type === "income" && a.confirmer === true;
    let date = a.next_billing_date;
    // Garde-fou : 60 tours au plus, même pour une date restée très en arrière.
    for (let i = 0; i < 60 && date <= limite; i++) {
      // Entrée « Me demander » : celle du jour attend sa réponse (carte de l'accueil), rien ici avant.
      if ((aConfirmer ? date > today : date >= today) && montant !== 0) {
        prevus.push({
          id: `abo-${a.id}-${date}`,
          date,
          libelle: a.name,
          montant,
          type,
          categorie: a.categorie,
          applePay: false,
          especes: false,
          aVenir: true,
          prelevement: true,
          meta: aConfirmer ? metaAVenir(date) : `${type === "income" ? "Abonnement" : "Prélèvement"} · le ${dateCourte(date)}`,
          source: "À venir",
          icone: iconeDe(type, a.categorie, false),
          detail: null,
          ...(aConfirmer ? { aConfirmer: true as const } : {}),
        });
      }
      date = nextOccurrence(date, a.frequency, a.jour_prelevement ?? undefined);
    }
  }
  return prevus;
}

// ---------------------------------------------------------------------------
// Courbe de l'argent sur le compte (étape B)
// ---------------------------------------------------------------------------

/**
 * Solde à la fin de chaque jour, de la date de départ (index 0) à `jusquau`.
 * Même règle que le solde affiché (soldeDuCompte) : le solde de départ, puis
 * chaque mouvement daté APRÈS la date de départ. Calcul en centimes.
 */
export function soldeJourParJour(
  depart: { date: string; solde: number },
  mouvements: { date: string; montant: number }[],
  jusquau: string,
): number[] {
  const jours = daysBetween(depart.date, jusquau) + 1;
  if (jours <= 0) return [];
  const parJour = new Array<number>(jours).fill(0);
  for (const m of mouvements) {
    const i = daysBetween(depart.date, m.date);
    if (i >= 1 && i < jours) parJour[i] += Math.round(m.montant * 100);
  }
  let centimes = Math.round(depart.solde * 100);
  return parJour.map((c) => (centimes += c) / 100);
}

export type Duree = "1S" | "1M" | "3M" | "1A" | "TOUT";
export const DUREES: Duree[] = ["1S", "1M", "3M", "1A", "TOUT"];

export interface SerieSoldes {
  /** Date du premier solde : la date de départ du compte. */
  debut: string;
  soldes: number[];
}

export interface PointCourbe {
  date: string;
  solde: number;
  /** Ce qui a bougé ce jour-là (cette semaine-là en 1A et TOUT). */
  mouvement: number;
  prevu: boolean;
}

export interface Courbe {
  points: PointCourbe[];
  /** Solde juste avant la période : le départ du trait. */
  avant: number;
  /** Index du dernier point passé (aujourd'hui, ou la fin d'un mois passé). */
  dernierPasse: number;
  semaine: boolean;
  /** Passé seulement : dernier point passé moins le solde d'avant. */
  variation: number;
}

const ecart = (a: number, b: number) => Math.round((a - b) * 100) / 100;

/**
 * Les points d'une durée. 1M : le mois affiché, jusqu'à sa fin (prévu en
 * pointillés pour le mois en cours). 1S, 3M : jour par jour jusqu'à
 * aujourd'hui. 1A, TOUT : une semaine par point. Null : rien à dessiner
 * (mois d'avant la date de départ).
 */
export function courbeDe(serie: SerieSoldes, duree: Duree, mois: string, today: string): Courbe | null {
  const index = (date: string) => daysBetween(serie.debut, date);
  const dernier = serie.soldes.length - 1;
  const aujourdhui = Math.min(index(today), dernier);
  const semaine = duree === "1A" || duree === "TOUT";
  const pas = semaine ? 7 : 1;

  let a: number;
  let b = aujourdhui;
  if (duree === "1M") {
    a = index(mois);
    b = Math.min(index(addDaysToDateString(addMonthsToDateString(mois, 1), -1)), dernier);
  } else {
    a = duree === "TOUT" ? 0 : aujourdhui - { "1S": 6, "3M": 90, "1A": 364 }[duree];
  }
  a = Math.max(a, 0);
  if (b < a || aujourdhui < 0) return null;

  const indices: number[] = [];
  for (let i = b; i >= a; i -= pas) indices.unshift(i);
  const solde = (i: number) => serie.soldes[Math.max(i, 0)];
  const points = indices.map((i) => ({
    date: addDaysToDateString(serie.debut, i),
    solde: solde(i),
    mouvement: ecart(solde(i), solde(i - pas)),
    prevu: i > aujourdhui,
  }));
  const avant = solde(indices[0] - pas);
  const dernierPasse = points.findLastIndex((p) => !p.prevu);
  return { points, avant, dernierPasse, semaine, variation: ecart(points[dernierPasse].solde, avant) };
}

// ---------------------------------------------------------------------------
// Lecture en base
// ---------------------------------------------------------------------------

export interface DonneesOperationsV4 {
  compte: { id: string; nom: string; nature: AccountKind };
  comptes: { id: string; nom: string }[];
  /** 1er jour du mois affiché. */
  mois: string;
  /** « 2026-11 », ou null au bout. */
  precedent: string | null;
  suivant: string | null;
  entrees: number;
  sorties: number;
  /** À venir d'abord (date croissante), puis le passé (le plus récent en haut). */
  operations: OperationV4[];
  /** Soldes jour par jour pour la courbe ; null si la lecture a échoué. */
  serie: SerieSoldes | null;
  /** La lecture a échoué : ne pas afficher « aucune opération ». */
  indisponible: boolean;
  /** Recherche en cours : `operations` en sont les résultats (MAX_RESULTATS au plus). */
  recherche: { texte: string; nombre: number } | null;
}

const COLONNES =
  "id, type, amount, label, notes, occurred_on, created_at, source, account_id, transfer_account_id, category_id, categories(name)";

/**
 * `comptes` : ceux du menu (non masqués dans les Réglages, cachés de
 * l'accueil compris). Un compte inconnu dans l'adresse retombe sur le compte
 * principal. Null s'il n'y a aucun compte.
 */
export async function chargerOperationsV4(
  supabase: SupabaseClient,
  today: string,
  comptes: CompteV4[],
  demande: { compte?: string; mois?: string; q?: string },
): Promise<DonneesOperationsV4 | null> {
  const compte = comptes.find((c) => c.id === demande.compte) ?? comptePrincipal(comptes) ?? comptes[0];
  if (!compte) return null;

  // Ses lignes, et les virements qui y arrivent.
  const filtre = `account_id.eq.${compte.id},transfer_account_id.eq.${compte.id}`;
  const { data: plusAncienne } = await supabase
    .from("transactions")
    .select("occurred_on")
    .or(filtre)
    .order("occurred_on", { ascending: true })
    .limit(1)
    .maybeSingle();
  const premier = [compte.starting_balance_date, plusAncienne?.occurred_on].filter(Boolean).sort()[0] ?? today;

  const courant = startOfMonthDateString(today);
  const mois = moisAffiche(demande.mois, today, premier);
  const enCours = mois === courant;
  const plusAncien = startOfMonthDateString(premier < today ? premier : today);
  const autour = {
    compte: { id: compte.id, nom: compte.name, nature: compte.kind },
    comptes: comptes.map((c) => ({ id: c.id, nom: c.name })),
    mois,
    precedent: mois > plusAncien ? addMonthsToDateString(mois, -1).slice(0, 7) : null,
    suivant: mois < courant ? addMonthsToDateString(mois, 1).slice(0, 7) : null,
  };

  // Recherche : toutes les opérations du compte, toutes dates, filtrées ici
  // pour ignorer les accents (même lecture d'un coup que le solde et la
  // courbe : docs/v4-a-reprendre.md). Les prélèvements prévus n'en sont pas.
  const cherche = texteRecherche(demande.q);
  if (cherche) {
    const { data, error: erreur } = await supabase
      .from("transactions")
      .select(COLONNES)
      .or(filtre)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false });
    if (erreur) console.error("[operations-v4] recherche impossible", erreur);
    const trouvees = (data ?? [])
      .map((t) => operationV4({ ...t, categorie: relationName(t.categories) }, compte.id, today))
      .filter((o) => correspond(o, cherche));
    return {
      ...autour,
      entrees: 0,
      sorties: 0,
      operations: trouvees.slice(0, MAX_RESULTATS),
      serie: null,
      indisponible: Boolean(erreur),
      recherche: { texte: (demande.q ?? "").trim(), nombre: trouvees.length },
    };
  }

  // Mois en cours : tout ce qui est daté après le 1er, futur compris (« À venir »).
  let lecture = supabase
    .from("transactions")
    .select(COLONNES)
    .or(filtre)
    .gte("occurred_on", mois)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (!enCours) lecture = lecture.lt("occurred_on", addMonthsToDateString(mois, 1));

  const [{ data: lignes, error }, abonnements, historique] = await Promise.all([
    lecture,
    enCours
      ? supabase
          .from("subscriptions")
          .select("id, name, amount, frequency, next_billing_date, jour_prelevement, is_savings, sens, confirmer, account_id, transfer_account_id, categories(name)")
          .eq("is_active", true)
          .or(filtre)
          .then(({ data }) => data ?? [])
      : [],
    // La courbe : toutes les lignes comptées dans le solde, avec les mêmes
    // filtres que soldeDuCompte (après la date de départ, jusqu'à aujourd'hui).
    // Pas de lecture par paquets, comme le solde : docs/v4-a-reprendre.md.
    supabase
      .from("transactions")
      .select("type, amount, account_id, transfer_account_id, occurred_on")
      .or(filtre)
      .gt("occurred_on", compte.starting_balance_date)
      .lte("occurred_on", today),
  ]);
  if (error) console.error("[operations-v4] lecture impossible", error);
  if (historique.error) console.error("[operations-v4] courbe impossible", historique.error);

  const toutes = (lignes ?? []).map((t) => operationV4({ ...t, categorie: relationName(t.categories) }, compte.id, today));
  const prevus = prelevementsAVenir(
    abonnements.map((a) => ({ ...a, categorie: relationName(a.categories) })),
    compte.id,
    today,
  );
  const aVenir = [...toutes.filter((o) => o.aVenir), ...prevus].sort((a, b) => a.date.localeCompare(b.date));
  const passees = toutes.filter((o) => !o.aVenir);
  // Mois en cours : la courbe va jusqu'à la fin du mois, avec ce qui est prévu
  // après aujourd'hui (pointillés).
  // Une entrée « Me demander » n'y est pas : elle n'est comptée nulle part avant la réponse.
  const prevu = enCours ? aVenir.filter((o) => o.date > today && !o.aConfirmer) : [];
  const serie = historique.error
    ? null
    : {
        debut: compte.starting_balance_date,
        soldes: soldeJourParJour(
          { date: compte.starting_balance_date, solde: Number(compte.starting_balance) },
          [
            ...(historique.data ?? []).map((t) => ({ date: t.occurred_on, montant: deltaPourCompte(t, compte.id) })),
            ...prevu.map((o) => ({ date: o.date, montant: o.montant })),
          ],
          enCours ? addDaysToDateString(addMonthsToDateString(courant, 1), -1) : today,
        ),
      };

  return {
    ...autour,
    ...totauxDuMois(passees, compte.kind),
    operations: [...aVenir, ...passees],
    serie,
    indisponible: Boolean(error),
    recherche: null,
  };
}
