import { dateCourte } from "./accueil-v4";
import { daysBetween } from "./dates";
import { lireMontant } from "./montant";
import type { TransactionType } from "./transactions/types";

// Feuille « Ajouter une dépense » de la V4 (chantier 4) : le pavé de
// chiffres et les petits textes. Le montant tapé reste une chaîne
// (« 1234,5 ») jusqu'à l'envoi, lue ensuite par lireMontant comme celui de
// l'ancien formulaire.

const MAX_CHIFFRES_ENTIERS = 6; // 999 999,99 € au plus

/**
 * Une touche du pavé : un chiffre, « , », « effacer » (le dernier caractère)
 * ou « tout » (appui long sur ⌫). Une seule virgule, deux décimales au plus ;
 * les touches de trop sont ignorées.
 */
export function taperTouche(saisie: string, touche: string): string {
  if (touche === "tout") return "";
  if (touche === "effacer") return saisie.slice(0, -1);
  const [entiers, decimales] = saisie.split(",");
  if (touche === ",") return decimales === undefined ? `${entiers || "0"},` : saisie;
  if (!/^[0-9]$/.test(touche)) return saisie;
  if (decimales !== undefined) return decimales.length < 2 ? saisie + touche : saisie;
  if (entiers === "0") return touche; // pas de « 05 »
  return entiers.length < MAX_CHIFFRES_ENTIERS ? saisie + touche : saisie;
}

/** Le montant tapé, en euros (0 si rien). « 12, » vaut 12. */
export function montantSaisi(saisie: string): number {
  return lireMontant(saisie.replace(/,$/, "")) ?? 0;
}

/** « 1234,5 » s'affiche « 1 234,5 » pendant la frappe (espace fine, comme les montants). */
export function saisieAffichee(saisie: string): string {
  const [entiers, decimales] = saisie.split(",");
  const groupes = (entiers || "0").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return decimales === undefined ? groupes : `${groupes},${decimales}`;
}

/** « Aujourd'hui », « Hier », sinon « MAR 05.01 ». */
export function jourAffiche(date: string, today: string): string {
  const ecart = daysBetween(date, today);
  if (ecart === 0) return "Aujourd'hui";
  if (ecart === 1) return "Hier";
  return dateCourte(date, true);
}

/**
 * Libellé enregistré quand le champ est laissé vide (la base en exige un) :
 * la catégorie, sinon le type (décision de Tom, chantier 4).
 */
export function libelleParDefaut(type: TransactionType, categorie: string | null, vers: string | null): string {
  if (type === "savings") return vers ? `Virement vers ${vers}` : "Virement";
  return categorie ?? (type === "income" ? "Entrée" : "Dépense");
}
