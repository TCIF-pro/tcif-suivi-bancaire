import type { SupabaseClient } from "@supabase/supabase-js";
import { deltaPourCompte, type AccountKind } from "./accounts/balance";
import { comptePrincipal, dateCourte, type CompteV4 } from "./accueil-v4";
import { iconeCategorie, sansAccents, type IconeCategorie } from "./ajout-v4";
import { addDaysToDateString, addMonthsToDateString, daysBetween, startOfMonthDateString } from "./dates";
import { formatHeure } from "./format";
import { relationName } from "./supabase/relations";
import { nextOccurrence, type SubscriptionFrequency } from "./subscriptions/compute";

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

/** Titre d'un jour : « AUJOURD'HUI · JEU 18 », « HIER · MER 17 », « LUN 14 ». */
export function titreJour(date: string, today: string): string {
  const jour = `${dateCourte(date, true).slice(0, 3)} ${Number(date.slice(8))}`;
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
export function parJour(ops: OperationV4[], today: string): GroupeOperations[] {
  const groupes: (GroupeOperations & { centimes: number })[] = [];
  for (const op of ops) {
    const cle = op.aVenir ? "avenir" : op.date;
    let groupe = groupes.at(-1);
    if (groupe?.cle !== cle) {
      groupe = { cle, titre: op.aVenir ? "À VENIR" : titreJour(op.date, today), total: 0, centimes: 0, operations: [] };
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
  },
  compteId: string,
  today: string,
): OperationV4 {
  const type = parseType(t.type);
  const montant = deltaPourCompte(t, compteId);
  const aVenir = t.occurred_on > today;
  const applePay = t.source === "apple_pay";
  const especes = estEspeces(type, t.label, t.categorie);
  const nature =
    t.source === "subscription"
      ? "Prélèvement"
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
          ? "Prélèvement"
          : t.source === "invoice"
            ? "Facture"
            : type === "savings"
              ? "Virement"
              : especes
                ? "Espèces"
                : "Saisie",
    icone: iconeDe(type, t.categorie, especes),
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
    const type: TypeOperation = a.is_savings ? "savings" : "expense";
    const montant = deltaPourCompte({ type, amount: a.amount, account_id: a.account_id, transfer_account_id: a.transfer_account_id }, compteId);
    let date = a.next_billing_date;
    // Garde-fou : 60 tours au plus, même pour une date restée très en arrière.
    for (let i = 0; i < 60 && date <= limite; i++) {
      if (date >= today && montant !== 0) {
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
          meta: `Prélèvement · le ${dateCourte(date)}`,
          source: "À venir",
          icone: iconeDe(type, a.categorie, false),
        });
      }
      date = nextOccurrence(date, a.frequency, a.jour_prelevement ?? undefined);
    }
  }
  return prevus;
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
  /** La lecture a échoué : ne pas afficher « aucune opération ». */
  indisponible: boolean;
}

const COLONNES =
  "id, type, amount, label, occurred_on, created_at, source, account_id, transfer_account_id, categories(name)";

/**
 * `comptes` : ceux du menu (non masqués dans les Réglages, cachés de
 * l'accueil compris). Un compte inconnu dans l'adresse retombe sur le compte
 * principal. Null s'il n'y a aucun compte.
 */
export async function chargerOperationsV4(
  supabase: SupabaseClient,
  today: string,
  comptes: CompteV4[],
  demande: { compte?: string; mois?: string },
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

  // Mois en cours : tout ce qui est daté après le 1er, futur compris (« À venir »).
  let lecture = supabase
    .from("transactions")
    .select(COLONNES)
    .or(filtre)
    .gte("occurred_on", mois)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (!enCours) lecture = lecture.lt("occurred_on", addMonthsToDateString(mois, 1));

  const [{ data: lignes, error }, abonnements] = await Promise.all([
    lecture,
    enCours
      ? supabase
          .from("subscriptions")
          .select("id, name, amount, frequency, next_billing_date, jour_prelevement, is_savings, account_id, transfer_account_id, categories(name)")
          .eq("is_active", true)
          .or(filtre)
          .then(({ data }) => data ?? [])
      : [],
  ]);
  if (error) console.error("[operations-v4] lecture impossible", error);

  const toutes = (lignes ?? []).map((t) => operationV4({ ...t, categorie: relationName(t.categories) }, compte.id, today));
  const prevus = prelevementsAVenir(
    abonnements.map((a) => ({ ...a, categorie: relationName(a.categories) })),
    compte.id,
    today,
  );
  const aVenir = [...toutes.filter((o) => o.aVenir), ...prevus].sort((a, b) => a.date.localeCompare(b.date));
  const passees = toutes.filter((o) => !o.aVenir);
  const plusAncien = startOfMonthDateString(premier < today ? premier : today);

  return {
    compte: { id: compte.id, nom: compte.name, nature: compte.kind },
    comptes: comptes.map((c) => ({ id: c.id, nom: c.name })),
    mois,
    precedent: mois > plusAncien ? addMonthsToDateString(mois, -1).slice(0, 7) : null,
    suivant: mois < courant ? addMonthsToDateString(mois, 1).slice(0, 7) : null,
    ...totauxDuMois(passees, compte.kind),
    operations: [...aVenir, ...passees],
    indisponible: Boolean(error),
  };
}
