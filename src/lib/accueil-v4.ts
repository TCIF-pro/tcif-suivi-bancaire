import type { SupabaseClient } from "@supabase/supabase-js";
import { parseAccountKind, type AccountKind } from "./accounts/balance";
import { filtreComptesVisibles } from "./accounts/visible";
import { soldeDuCompte, tresorerieDuCompte, type CompteBrut } from "./runway/compte";
import type { Rythme } from "./runway/rythme";
import { daysBetween, startOfMonthDateString } from "./dates";
import { formatHeure } from "./format";

// Données de l'accueil V4 (chantier 3). Les soldes et les jours restants
// viennent des calculs existants (runway/compte.ts), sans changement. Le
// reste est lu sur les mêmes tables et avec les mêmes filtres que l'ancien
// accueil : comptes visibles, rien de daté dans le futur. En plus, l'accueil
// laisse de côté les comptes cachés par l'œil du menu (`cache_accueil`).

// ---------------------------------------------------------------------------
// Petits calculs, testés (accueil-v4.test.ts)
// ---------------------------------------------------------------------------

const JOURS = ["DIM", "LUN", "MAR", "MER", "JEU", "VEN", "SAM"];

/** « 05.01 », ou « MAR 05.01 » avec le jour de la semaine. */
export function dateCourte(date: string, avecJour = false): string {
  const [annee, mois, jour] = date.split("-").map(Number);
  const texte = `${String(jour).padStart(2, "0")}.${String(mois).padStart(2, "0")}`;
  return avecJour ? `${JOURS[new Date(Date.UTC(annee, mois - 1, jour)).getUTCDay()]} ${texte}` : texte;
}

/** Jour d'une opération passée : « AUJ. », « HIER », « LUN 14 » cette semaine, sinon « 05.12 ». */
export function jourCourt(date: string, today: string): string {
  const ecart = daysBetween(date, today);
  if (ecart <= 0) return "AUJ.";
  if (ecart === 1) return "HIER";
  if (ecart < 7) return `${dateCourte(date, true).slice(0, 3)} ${Number(date.slice(8))}`;
  return dateCourte(date);
}

export interface LigneOperation {
  type: string;
  amount: number | string;
  source?: string | null;
  account_id?: string | null;
  transfer_account_id?: string | null;
}

/**
 * Montant signé d'une opération sur l'accueil : une dépense sort (−), un
 * revenu entre (+). Un virement d'épargne sort s'il part d'un compte courant,
 * entre s'il y arrive (retrait du livret vers Perso) ; entre deux livrets, il
 * est compté comme une sortie.
 */
export function montantOperation(op: LigneOperation, natures: Map<string, AccountKind>): number {
  const montant = Number(op.amount);
  if (op.type === "income") return montant;
  if (op.type !== "savings") return -montant;
  const courant = (id?: string | null) => Boolean(id) && natures.get(id as string) === "checking";
  return !courant(op.account_id) && courant(op.transfer_account_id) ? montant : -montant;
}

export type GenreOperation = "apple_pay" | "epargne" | "abonnement" | "entree" | "depense";

/** D'où vient l'opération : choisit l'icône et le début de la ligne grise. */
export function genreOperation(op: LigneOperation): GenreOperation {
  if (op.source === "apple_pay") return "apple_pay";
  if (op.type === "savings") return "epargne";
  if (op.source === "subscription") return "abonnement";
  return op.type === "income" ? "entree" : "depense";
}

const NOMS_GENRE: Record<GenreOperation, string> = {
  apple_pay: "Apple Pay",
  epargne: "Épargne",
  abonnement: "Prélèvement",
  entree: "Entrée",
  depense: "Dépense",
};

/**
 * Ligne grise sous le nom : « APPLE PAY · AUJ. 12:41 », « COURSES · HIER ».
 * L'heure seulement pour Apple Pay, et seulement le jour même (chantier 1).
 * Une saisie à la main montre sa catégorie quand elle en a une.
 */
export function metaOperation(
  op: LigneOperation & { occurred_on: string; created_at: string; categorie?: string | null },
  today: string,
): string {
  const genre = genreOperation(op);
  const origine = genre === "entree" || genre === "depense" ? (op.categorie ?? NOMS_GENRE[genre]) : NOMS_GENRE[genre];
  const jour = jourCourt(op.occurred_on, today);
  const heure = genre === "apple_pay" && jour === "AUJ." ? ` ${formatHeure(op.created_at)}` : "";
  return `${origine} · ${jour}${heure}`.toUpperCase();
}

const AUTRES = "Autres";

/**
 * « Dépensé en décembre » : les dépenses du mois par catégorie, de la plus
 * grosse à la plus petite. Les `max` premières ont leur barre, le reste va
 * dans « Autres », avec la catégorie « Autre » des réglages (pas de « Autre »
 * et « Autres » côte à côte). Calcul en centimes : les barres additionnées
 * font exactement le total.
 */
export function depensesParCategorie(
  lignes: { amount: number | string; categorie: string | null }[],
  max = 6,
): { total: number; categories: { nom: string; montant: number }[] } {
  const parNom = new Map<string, number>();
  let autres = 0;
  for (const l of lignes) {
    const centimes = Math.round(Number(l.amount) * 100);
    const nom = l.categorie ?? "Sans catégorie";
    if (/^autres?$/i.test(nom.trim())) autres += centimes;
    else parNom.set(nom, (parNom.get(nom) ?? 0) + centimes);
  }
  const triees = [...parNom].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"));
  for (const [, centimes] of triees.slice(max)) autres += centimes;
  const barres = triees.slice(0, max);
  if (autres) barres.push([AUTRES, autres]);
  return {
    total: barres.reduce((somme, [, centimes]) => somme + centimes, 0) / 100,
    categories: barres.map(([nom, centimes]) => ({ nom, montant: centimes / 100 })),
  };
}

// Relation simple (transactions → categories) : un objet, ou rien.
const nomCategorie = (t: { categories?: unknown }) => (t.categories as { name: string } | null)?.name ?? null;

// ---------------------------------------------------------------------------
// Lecture en base
// ---------------------------------------------------------------------------

/** Un compte non masqué dans les Réglages, avec son solde : le menu V4 et l'accueil. */
export interface CompteV4 extends CompteBrut {
  /** Caché par l'œil du menu : absent de l'accueil, présent partout ailleurs. */
  cacheAccueil: boolean;
  solde: number;
}

/** Le compte principal : Perso, sinon le premier compte courant. */
export function comptePrincipal<T extends { kind: AccountKind; name: string }>(comptes: T[]): T | undefined {
  return (
    comptes.find((c) => c.kind === "checking" && c.name.toLowerCase() === "perso") ??
    comptes.find((c) => c.kind === "checking")
  );
}

/** À lire via `comptesV4` (supabase/server.ts) : une seule fois par requête. */
export async function chargerComptesV4(supabase: SupabaseClient, today: string): Promise<CompteV4[]> {
  const { data } = await supabase
    .from("accounts")
    .select("id, name, kind, starting_balance, starting_balance_date, cache_accueil")
    .eq("is_archived", false)
    .order("created_at", { ascending: true });

  const comptes = (data ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    kind: parseAccountKind(a.kind),
    starting_balance: a.starting_balance,
    starting_balance_date: a.starting_balance_date,
    cacheAccueil: a.cache_accueil === true,
  }));
  const soldes = await Promise.all(comptes.map((c) => soldeDuCompte(supabase, c, today)));
  return comptes.map((c, i) => ({ ...c, solde: soldes[i] }));
}

export interface DonneesAccueilV4 {
  comptes: { id: string; nom: string; nature: AccountKind; solde: number }[];
  /** Jours restants du compte principal (Perso, sinon le premier compte courant). */
  /** `rythme` : null sans rythme de dépense (interrupteur éteint, ou pas lu). */
  tresorerie: { nom: string; jours: number | null; jusquau: string | null; rythme: Rythme | null } | null;
  prelevements: { id: string; nom: string; montant: number; date: string }[];
  /** meta : la ligne grise du téléphone ; sur PC la catégorie a sa colonne, metaPc ne la répète pas. */
  operations: {
    id: string;
    libelle: string;
    montant: number;
    meta: string;
    metaPc: string;
    categorie: string | null;
    genre: GenreOperation;
  }[];
  /** Dépenses du mois, comptes affichés, virements d'épargne exclus (comme l'ancien accueil). */
  depenses: ReturnType<typeof depensesParCategorie>;
}

export async function chargerAccueilV4(
  supabase: SupabaseClient,
  today: string,
  tous: CompteV4[],
  // Rythme de dépense (chantier 8, étape E) : compte V4, interrupteur allumé.
  avecRythme = false,
): Promise<DonneesAccueilV4> {
  const comptes = tous.filter((c) => !c.cacheAccueil);
  const ids = comptes.map((c) => c.id);
  // Tous les comptes, cachés compris : le sens d'un virement d'épargne dépend
  // de la nature des deux comptes, même si l'un des deux est caché.
  const natures = new Map(tous.map((c) => [c.id, c.kind]));
  const filtre = filtreComptesVisibles(ids);
  // Les opérations d'un compte affiché, y compris les virements qui y
  // arrivent depuis un compte qui ne l'est pas.
  const filtreOperations = ids.length ? `${filtre},transfer_account_id.in.(${ids.join(",")})` : filtre;

  const [{ data: abonnements }, { data: transactions }, { data: depensesDuMois }] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("id, name, amount, next_billing_date")
      .eq("is_active", true)
      // Des prélèvements : l'argent qui part, pas les abonnements « Entrée ».
      .eq("sens", "expense")
      .gte("next_billing_date", today)
      .or(filtre)
      .order("next_billing_date", { ascending: true })
      .limit(3),
    supabase
      .from("transactions")
      .select("id, type, amount, label, occurred_on, created_at, source, account_id, transfer_account_id, categories(name)")
      .lte("occurred_on", today)
      .or(filtreOperations)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("transactions")
      .select("amount, categories(name)")
      .eq("type", "expense")
      .gte("occurred_on", startOfMonthDateString(today))
      .lte("occurred_on", today)
      .or(filtre),
  ]);

  const principal = comptePrincipal(comptes);
  const runway = principal
    ? await tresorerieDuCompte(supabase, principal, today, principal.solde, avecRythme)
    : null;

  return {
    comptes: comptes.map((c) => ({ id: c.id, nom: c.name, nature: c.kind, solde: c.solde })),
    tresorerie:
      principal && runway
        ? {
            nom: principal.name,
            jours: runway.jamaisAZero ? null : runway.daysRemaining,
            jusquau: runway.jamaisAZero ? null : runway.zeroDate,
            rythme: runway.rythme ?? null,
          }
        : null,
    prelevements: (abonnements ?? []).map((s) => ({
      id: s.id,
      nom: s.name,
      montant: Number(s.amount),
      date: s.next_billing_date,
    })),
    operations: (transactions ?? []).map((t) => {
      const categorie = nomCategorie(t);
      return {
        id: t.id,
        libelle: t.label,
        montant: montantOperation(t, natures),
        meta: metaOperation({ ...t, categorie }, today),
        metaPc: metaOperation(t, today),
        categorie,
        genre: genreOperation(t),
      };
    }),
    depenses: depensesParCategorie((depensesDuMois ?? []).map((t) => ({ amount: t.amount, categorie: nomCategorie(t) }))),
  };
}
