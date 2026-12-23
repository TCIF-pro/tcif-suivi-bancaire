import { addDaysToDateString, daysBetween } from "@/lib/dates";

// Rythme de dépense (chantier 8, étape E, règle validée par Tom le
// 23/12/2026) : ce qu'un compte courant dépense en moyenne par jour. Le
// calcul des jours restants le retire chaque jour (compute.ts), seulement
// pour un compte V4 dont l'interrupteur des Réglages est allumé.
// - Les dépenses du compte des 90 derniers jours, aujourd'hui compris,
//   divisées par 90, arrondies au centime.
// - Pas les prélèvements d'abonnements (déjà retirés à leur date), ni les
//   factures payées ; pas les virements ni les entrées (ce ne sont pas des
//   dépenses) ; rien de daté dans le futur (retiré à sa date).
// - Solde de départ de moins de 90 jours : la moyenne se compte depuis le
//   lendemain, sur ce nombre de jours. Moins de 14 jours de recul : pas
//   encore de rythme.
// - Une grosse dépense compte comme les autres, pendant 90 jours.

export const JOURS_RYTHME = 90;
export const RECUL_MINIMUM = 14;

export type Rythme =
  /** `parJour` et `total` en euros ; `jours` : la période (90, ou moins pour un compte récent). */
  | { etat: "calcule"; parJour: number; total: number; jours: number }
  /** Aucune dépense qui compte sur la période. */
  | { etat: "aucune"; jours: number }
  /** Moins de 14 jours de recul : `encore` jours à attendre. */
  | { etat: "recent"; encore: number };

/** Ce qui ne compte pas dans la moyenne, parmi les dépenses. */
const SOURCES_HORS_RYTHME = new Set(["subscription", "invoice"]);

/** La période : les dépenses datées après `apres`, jusqu'à aujourd'hui compris. */
export function periodeRythme(dateSoldeDepart: string, today: string) {
  const recul = daysBetween(dateSoldeDepart, today);
  const jours = Math.min(JOURS_RYTHME, recul);
  return { jours, apres: addDaysToDateString(today, -jours), encore: RECUL_MINIMUM - recul };
}

export interface DepenseRythme {
  type: string;
  amount: number | string;
  source?: string | null;
  account_id?: string | null;
  occurred_on: string;
}

export function calculerRythme(
  lignes: DepenseRythme[],
  compte: { id: string; starting_balance_date: string },
  today: string,
): Rythme {
  const { jours, apres, encore } = periodeRythme(compte.starting_balance_date, today);
  if (encore > 0) return { etat: "recent", encore };
  const centimes = lignes
    .filter(
      (l) =>
        l.type === "expense" &&
        l.account_id === compte.id &&
        !SOURCES_HORS_RYTHME.has(l.source ?? "") &&
        l.occurred_on > apres &&
        l.occurred_on <= today,
    )
    .reduce((total, l) => total + Math.round(Number(l.amount) * 100), 0);
  if (centimes <= 0) return { etat: "aucune", jours };
  // Au moins 1 centime par jour : quelques centimes en 90 jours restent un rythme.
  return { etat: "calcule", parJour: Math.max(1, Math.round(centimes / jours)) / 100, total: centimes / 100, jours };
}
