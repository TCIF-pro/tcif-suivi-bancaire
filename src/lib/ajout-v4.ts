import type { SupabaseClient } from "@supabase/supabase-js";
import { dateCourte } from "./accueil-v4";
import { daysBetween } from "./dates";
import { lireMontant } from "./montant";
import type { TransactionType } from "./transactions/types";

// Feuille « Ajouter une dépense » de la V4 (chantier 4) : le pavé de
// chiffres, les petits textes, les icônes des catégories, les listes. Le
// montant tapé reste une chaîne (« 1234,5 ») jusqu'à l'envoi, lue ensuite
// par lireMontant comme celui de l'ancien formulaire.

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

/** Ce que la feuille d'ajout reçoit déjà rempli : comptes et catégorie par id ou par nom (raccourci iOS). */
export interface Remplissage {
  type?: string;
  compte?: string;
  vers?: string;
  categorie?: string;
  montant?: string;
  libelle?: string;
}

/** Paramètres de /transactions/new (noms de l'ancien raccourci iOS) et leur place dans la feuille. */
export const PARAMETRES_AJOUT = {
  amount: "montant",
  type: "type",
  account: "compte",
  vers: "vers",
  category: "categorie",
  label: "libelle",
} as const satisfies Record<string, keyof Remplissage>;

/** Montant reçu d'un lien (« 12.5 », « 12,50 ») en saisie du pavé ; vide s'il n'est pas valable. */
export function saisieDepuis(montant: string | undefined): string {
  const valeur = lireMontant(montant ?? null) ?? 0;
  if (valeur <= 0 || valeur >= 10 ** MAX_CHIFFRES_ENTIERS) return "";
  return String(valeur).replace(".", ",");
}

/** « 1234,5 » s'affiche « 1 234,5 » pendant la frappe (espace insécable normale, comme les montants V4). */
export function saisieAffichee(saisie: string): string {
  const [entiers, decimales] = saisie.split(",");
  const groupes = (entiers || "0").replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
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

export type IconeCategorie =
  | "panier"
  | "pompe"
  | "couverts"
  | "coeur"
  | "ticket"
  | "abonnement"
  | "maison"
  | "mallette"
  | "personne"
  | "autre";

// Un mot du nom (sans majuscules ni accents, au singulier ou au pluriel en
// « s ») choisit l'icône ; sinon l'icône neutre. Les catégories n'ont pas
// d'icône en base (décision de Tom : pas de migration).
const MOTS: [IconeCategorie, string[]][] = [
  ["panier", ["course", "supermarche", "alimentation", "epicerie"]],
  ["pompe", ["essence", "carburant", "voiture", "transport"]],
  ["couverts", ["resto", "restaurant", "repas"]],
  ["coeur", ["sante", "pharmacie", "medecin"]],
  ["ticket", ["loisir", "sortie", "vacance"]],
  ["abonnement", ["abonnement"]],
  ["maison", ["logement", "loyer", "renovation", "travaux"]],
  ["mallette", ["pro", "travail"]],
  ["personne", ["perso"]],
];

/** « Espèces » → « especes » : pour comparer des mots sans se soucier des accents ni des majuscules. */
export const sansAccents = (texte: string) => texte.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function iconeCategorie(nom: string): IconeCategorie {
  const mots = sansAccents(nom).split(/[^a-z0-9]+/);
  const trouve = MOTS.find(([, cles]) => cles.some((cle) => mots.includes(cle) || mots.includes(`${cle}s`)));
  return trouve?.[0] ?? "autre";
}

export interface DonneesAjoutV4 {
  categories: { id: string; name: string }[];
  libelles: { id: string; label: string; type: "expense" | "income"; categoryId: string | null }[];
}

/** Catégories (ordre des Réglages) et libellés rapides : les mêmes listes que l'ancien formulaire. */
export async function chargerAjoutV4(supabase: SupabaseClient): Promise<DonneesAjoutV4> {
  const [{ data: categories }, { data: libelles }] = await Promise.all([
    supabase.from("categories").select("id, name").eq("is_archived", false).order("created_at", { ascending: true }),
    supabase.from("quick_labels").select("id, label, type, category_id").order("position", { ascending: true }),
  ]);
  return {
    categories: categories ?? [],
    libelles: (libelles ?? []).map((l) => ({
      id: l.id,
      label: l.label,
      type: l.type === "income" ? "income" : "expense",
      categoryId: l.category_id,
    })),
  };
}
