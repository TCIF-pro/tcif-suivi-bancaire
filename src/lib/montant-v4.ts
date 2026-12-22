import { formatCurrency } from "./format";

// Montants de la V4 (components/v4/MontantV4.tsx) : rouge avec « − » pour une
// dépense, vert avec « + » pour une entrée, gris à zéro. La couleur n'est
// jamais seule à porter l'information : le signe est toujours là.
// Un solde (option `solde`) n'est ni une entrée ni une dépense : en noir et
// sans « + » s'il est positif, rouge avec « − » s'il est à découvert.

export type SensMontant = "depense" | "entree" | "solde" | "zero";

export interface MontantV4 {
  sens: SensMontant;
  /** Vrai signe moins (U+2212), « + » ou rien à zéro. */
  signe: "−" | "+" | "";
  /** Le montant sans signe ni « € », à la française : « 1 284,50 », milliers
   *  séparés par une espace insécable normale (U+00A0). */
  chiffres: string;
}

export function montantV4(valeur: number, { solde = false } = {}): MontantV4 {
  // Le sens se lit sur le montant arrondi au centime : -0,004 € s'affiche
  // « 0,00 », il doit être gris, pas rouge.
  const centimes = Math.round(valeur * 100);
  const sens: SensMontant =
    centimes < 0 ? "depense" : centimes > 0 ? (solde ? "solde" : "entree") : "zero";
  return {
    sens,
    signe: sens === "depense" ? "−" : sens === "entree" ? "+" : "",
    // Espace insécable normale entre milliers : la fine d'Intl (U+202F) se
    // voyait à peine dans les gros chiffres (« 16833,24 »).
    chiffres: formatCurrency(Math.abs(centimes) / 100).replace(/\s€$/, "").replace(/\s/g, "\u00a0"),
  };
}

export type Caractere = { chiffre: number; rang: number } | { texte: string };

/**
 * Découpe « 1 284,50 » pour les chiffres qui roulent : chaque chiffre porte
 * son rang (0, 1, 2...), qui décale son arrêt ; virgule et espaces restent fixes.
 */
export function decouperChiffres(chiffres: string): Caractere[] {
  let rang = 0;
  return [...chiffres].map((c) => (/[0-9]/.test(c) ? { chiffre: Number(c), rang: rang++ } : { texte: c }));
}
