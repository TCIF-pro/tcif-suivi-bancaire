import { deltaPourCompte } from "./accounts/balance";
import { addDaysToDateString, addMonthsToDateString, startOfMonthDateString } from "./dates";

// Export CSV des opérations (Réglages V4, chantier 8), au format d'Excel en
// français : « ; » entre les colonnes, virgule décimale, dates JJ/MM/AAAA,
// accents lisibles (le fichier commence par le BOM UTF-8, ajouté par la route).

export const PERIODES_EXPORT = {
  "ce-mois": "Ce mois",
  "mois-dernier": "Mois dernier",
  "cette-annee": "Cette année",
  "an-dernier": "L'an dernier",
  tout: "Tout",
} as const;
export type PeriodeExport = keyof typeof PERIODES_EXPORT;

export const estPeriodeExport = (valeur: unknown): valeur is PeriodeExport =>
  typeof valeur === "string" && Object.hasOwn(PERIODES_EXPORT, valeur);

/** Du premier au dernier jour exportés ; jamais après aujourd'hui (pas d'opérations à venir). */
export function bornesExport(periode: PeriodeExport, today: string): { debut: string | null; fin: string } {
  const annee = Number(today.slice(0, 4));
  const debutDuMois = startOfMonthDateString(today);
  switch (periode) {
    case "ce-mois":
      return { debut: debutDuMois, fin: today };
    case "mois-dernier":
      return { debut: addMonthsToDateString(debutDuMois, -1), fin: addDaysToDateString(debutDuMois, -1) };
    case "cette-annee":
      return { debut: `${annee}-01-01`, fin: today };
    case "an-dernier":
      return { debut: `${annee - 1}-01-01`, fin: `${annee - 1}-12-31` };
    case "tout":
      return { debut: null, fin: today };
  }
}

/**
 * Une cellule de texte : entre guillemets si elle contient « ; », « " » ou
 * un retour à la ligne. Un texte qui commence comme une formule (= + - @)
 * prend une apostrophe devant : Excel ne l'exécute pas.
 */
export function celluleTexte(texte: string): string {
  const sur = /^[=+\-@\t\r]/.test(texte) ? `'${texte}` : texte;
  return /[;"\n\r]/.test(sur) ? `"${sur.replace(/"/g, '""')}"` : sur;
}

/** « -1234,50 » : virgule décimale, sans espace de milliers (lu comme un nombre par Excel). */
export const celluleMontant = (valeur: number) => (Math.round(valeur * 100) / 100).toFixed(2).replace(".", ",");

const NOMS_TYPES: Record<string, string> = { expense: "Dépense", income: "Entrée", savings: "Virement" };

export interface LigneExport {
  type: string;
  amount: number | string;
  label: string;
  occurred_on: string;
  account_id: string | null;
  transfer_account_id: string | null;
  categorie: string | null;
}

/**
 * Le fichier : Date;Libellé;Catégorie;Compte;Type;Montant;Vers. Montant :
 * négatif quand l'argent sort. Tous les comptes : vu depuis « Compte » (une
 * dépense et un virement sortent, une entrée entre). Un seul compte : vu
 * depuis lui, comme dans Opérations (un virement reçu entre).
 */
export function csvOperations(lignes: LigneExport[], noms: Map<string, string>, compte: string | null): string {
  const nom = (id: string | null) => (id ? (noms.get(id) ?? "") : "");
  const corps = lignes.map((t) => {
    const montant = compte ? deltaPourCompte(t, compte) : t.type === "income" ? Number(t.amount) : -Number(t.amount);
    return [
      `${t.occurred_on.slice(8, 10)}/${t.occurred_on.slice(5, 7)}/${t.occurred_on.slice(0, 4)}`,
      celluleTexte(t.label),
      celluleTexte(t.categorie ?? ""),
      celluleTexte(nom(t.account_id)),
      NOMS_TYPES[t.type] ?? t.type,
      celluleMontant(montant),
      celluleTexte(t.type === "savings" ? nom(t.transfer_account_id) : ""),
    ].join(";");
  });
  return ["Date;Libellé;Catégorie;Compte;Type;Montant;Vers", ...corps].join("\r\n") + "\r\n";
}
