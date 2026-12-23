import type { SupabaseClient } from "@supabase/supabase-js";
import { filtreComptesVisibles } from "./accounts/visible";
import { dateCourte, type CompteV4 } from "./accueil-v4";
import { ajouterMoisJourFixe, daysBetween } from "./dates";
import { relationName } from "./supabase/relations";
import { jourDe, type SubscriptionFrequency } from "./subscriptions/compute";

// Données de la page Abonnements V4 (chantier 6). Seul l'affichage est neuf :
// la prochaine échéance avance toujours par la tâche du matin
// (cron/prelevements.ts, subscriptions/compute.ts), et le coût ramené au mois
// est celui que la base calcule (monthly_equivalent_amount).
// La V4 ne montre que les abonnements actifs, comme la tâche du matin,
// l'accueil et le solde prévu : ce qui est affiché est ce qui sera prélevé.
// La pause n'existe plus en V4 ; la colonne is_active reste pour l'ancienne
// interface (docs/v4-a-reprendre.md).

export interface AbonnementV4 {
  id: string;
  nom: string;
  /** Prélevé à chaque échéance, positif. */
  montant: number;
  rythme: SubscriptionFrequency;
  /** Prochaine échéance, « aaaa-mm-jj ». */
  prochain: string;
  /** Jour choisi (1 à 31), même quand l'échéance est ramenée au 28 février. */
  jour: number;
  /** Coût ramené au mois, calculé par la base. */
  parMois: number;
  categorieId: string | null;
  categorie: string | null;
  compteId: string | null;
  /** Nom du compte prélevé. */
  compte: string | null;
  /** Abonnement « épargne » : un virement automatique vers un livret. */
  epargne: boolean;
  /**
   * Abonnement « Entrée » (migration 0035) : l'argent arrive (ex. un client
   * qui paie par prélèvement) ; le jour choisi est celui où il arrive.
   */
  entree: boolean;
  /** Entrée « Me demander » (0037, étape F) : l'app demande si l'argent est arrivé. */
  confirmer: boolean;
  versId: string | null;
  /** Nom du livret d'arrivée (épargne seulement). */
  vers: string | null;
  notes: string | null;
  /** Ajouté le (horodatage). */
  creeLe: string;
}

// ---------------------------------------------------------------------------
// Petits calculs, testés (abonnements-v4.test.ts)
// ---------------------------------------------------------------------------

/** Jours avant l'échéance ; 0 si elle est aujourd'hui ou déjà passée (tâche du matin pas encore passée). */
export function joursAvant(date: string, today: string): number {
  return Math.max(0, daysBetween(today, date));
}

/** Rouge dans la liste : aujourd'hui, demain, dans 2 ou 3 jours (décision de Tom). */
export const PROCHE_JOURS = 3;

export function echeance(date: string, today: string) {
  const jours = joursAvant(date, today);
  return {
    jours,
    /** « Aujourd'hui », « Demain », « Dans 3 j » (lignes). */
    texte: jours === 0 ? "Aujourd'hui" : jours === 1 ? "Demain" : `Dans ${jours} j`,
    /** « Aujourd'hui », « Demain », « 3 j » (carte Prochain). */
    court: jours === 0 ? "Aujourd'hui" : jours === 1 ? "Demain" : `${jours} j`,
    proche: jours <= PROCHE_JOURS,
  };
}

/** « Tous les mois · le 20 », « Tous les ans · le 12.03 ». */
export function rythmeTexte(a: Pick<AbonnementV4, "rythme" | "jour" | "prochain">): string {
  return a.rythme === "monthly" ? `Tous les mois · le ${a.jour}` : `Tous les ans · le ${dateCourte(a.prochain)}`;
}

/** Coût sur un an : 12 échéances d'un abonnement mensuel, une d'un annuel. */
export function coutParAn(a: Pick<AbonnementV4, "rythme" | "montant">): number {
  return Math.round((a.rythme === "monthly" ? a.montant * 12 : a.montant) * 100) / 100;
}

/**
 * Les dépenses (épargne comprise) par mois, par an et par jour ; et, s'il y a
 * des abonnements « Entrée », ce qu'ils rapportent et la différence
 * (entrées moins dépenses). Sans entrée, rien ne change.
 */
export function totauxAbonnements(abonnements: AbonnementV4[]) {
  const centimes = (l: number[]) => l.reduce((t, v) => t + Math.round(v * 100), 0) / 100;
  const depenses = abonnements.filter((a) => !a.entree);
  const entrees = abonnements.filter((a) => a.entree);
  const parMois = centimes(depenses.map((a) => a.parMois));
  const parAn = centimes(depenses.map(coutParAn));
  const entreesParMois = centimes(entrees.map((a) => a.parMois));
  const entreesParAn = centimes(entrees.map(coutParAn));
  return {
    parMois,
    parAn,
    parJour: Math.round((parAn / 365) * 100) / 100,
    nombre: abonnements.length,
    entrees: entrees.length
      ? {
          parMois: entreesParMois,
          parAn: entreesParAn,
          differenceParMois: centimes([entreesParMois, -parMois]),
          differenceParAn: centimes([entreesParAn, -parAn]),
        }
      : undefined,
  };
}

/** Par prochaine échéance, puis par nom. */
export function parEcheance(abonnements: AbonnementV4[]): AbonnementV4[] {
  return [...abonnements].sort((a, b) => a.prochain.localeCompare(b.prochain) || a.nom.localeCompare(b.nom, "fr"));
}

export type FiltreAbonnements = "tous" | "mensuels" | "annuels";

export const FILTRES_ABONNEMENTS: { id: FiltreAbonnements; nom: string }[] = [
  { id: "tous", nom: "Tous" },
  { id: "mensuels", nom: "Mensuels" },
  { id: "annuels", nom: "Annuels" },
];

export function gardeAbonnement(filtre: FiltreAbonnements, a: AbonnementV4): boolean {
  return filtre === "tous" || (filtre === "mensuels") === (a.rythme === "monthly");
}

/** Mois (1 à 12) d'une date « aaaa-mm-jj ». */
export const moisDe = (date: string) => Number(date.slice(5, 7));

/**
 * Première échéance d'un abonnement créé, ou dont le rythme, le jour ou le
 * mois change : la prochaine date avec ce jour (et ce mois s'il est annuel),
 * aujourd'hui compris. 29, 30 et 31 sont ramenés au dernier jour des mois
 * courts ; le jour choisi reste dans jour_prelevement (décisions de Tom).
 */
export function premiereEcheance(rythme: SubscriptionFrequency, jour: number, mois: number, today: string): string {
  const ecart = rythme === "monthly" ? 0 : mois - moisDe(today);
  const date = ajouterMoisJourFixe(today, ecart, jour);
  return date >= today ? date : ajouterMoisJourFixe(today, ecart + (rythme === "monthly" ? 1 : 12), jour);
}

/**
 * Modifier : la prochaine échéance ne change que si le rythme, le jour ou
 * (annuel) le mois change ; sinon `null`, et la date enregistrée reste.
 */
export function nouvelleEcheance(
  actuel: Pick<AbonnementV4, "rythme" | "jour" | "prochain">,
  choix: { rythme: SubscriptionFrequency; jour: number; mois: number },
  today: string,
): string | null {
  const pareil =
    choix.rythme === actuel.rythme &&
    choix.jour === actuel.jour &&
    (choix.rythme === "monthly" || choix.mois === moisDe(actuel.prochain));
  return pareil ? null : premiereEcheance(choix.rythme, choix.jour, choix.mois, today);
}

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

export interface DonneesAbonnementsV4 {
  abonnements: AbonnementV4[];
  /** `livret` : un compte épargne, proposé comme arrivée d'un abonnement épargne. */
  comptes: { id: string; nom: string; livret: boolean }[];
  indisponible: boolean;
}

/** Les abonnements actifs des comptes visibles (et ceux sans compte, comme l'ancienne page). */
export async function chargerAbonnementsV4(supabase: SupabaseClient, comptes: CompteV4[]): Promise<DonneesAbonnementsV4> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select(
      "id, name, amount, frequency, next_billing_date, jour_prelevement, monthly_equivalent_amount, category_id, categories(name), account_id, is_savings, transfer_account_id, sens, confirmer, notes, created_at",
    )
    .eq("is_active", true)
    .or(filtreComptesVisibles(comptes.map((c) => c.id)));
  if (error) console.error("[abonnements-v4] liste non chargée", error);

  // Les noms des comptes viennent de la liste déjà lue : un abonnement est lié
  // deux fois à la table des comptes (compte prélevé, livret d'arrivée).
  const nom = (id: string | null) => comptes.find((c) => c.id === id)?.name ?? null;
  const abonnements = (data ?? []).map((s) => ({
    id: s.id,
    nom: s.name,
    montant: Number(s.amount),
    rythme: s.frequency === "annual" ? "annual" : "monthly",
    prochain: s.next_billing_date,
    jour: s.jour_prelevement ?? jourDe(s.next_billing_date),
    parMois: Number(s.monthly_equivalent_amount),
    categorieId: s.category_id,
    categorie: relationName(s.categories),
    compteId: s.account_id,
    compte: nom(s.account_id),
    epargne: s.is_savings === true,
    entree: s.sens === "income",
    confirmer: s.sens === "income" && s.confirmer === true,
    versId: s.is_savings ? s.transfer_account_id : null,
    vers: s.is_savings ? nom(s.transfer_account_id) : null,
    notes: s.notes,
    creeLe: s.created_at,
  })) satisfies AbonnementV4[];

  return {
    abonnements: parEcheance(abonnements),
    comptes: comptes.map((c) => ({ id: c.id, nom: c.name, livret: c.kind === "savings" })),
    indisponible: Boolean(error),
  };
}
