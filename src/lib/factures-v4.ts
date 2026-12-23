import type { SupabaseClient } from "@supabase/supabase-js";
import { filtreComptesVisibles } from "./accounts/visible";
import { dateCourte, type CompteV4 } from "./accueil-v4";
import { montantV4 } from "./montant-v4";
import { relationName } from "./supabase/relations";

// Données de la page Factures V4 (chantier 7). Seul l'affichage est neuf : la
// table et ses règles restent celles de l'ancienne interface (invoices/actions.ts),
// et un devis ne touche jamais le solde avant d'être payé.
// Des mots simples (décisions de Tom) : une facture est « À payer » ou
// « Payée » (« À encaisser » / « Encaissée » quand elle est envoyée) ; un devis
// est « Devis en attente ».
// - facture en attente (pending_review) : à payer ;
// - facture confirmée, ou archivée avec son opération : payée ;
// - devis en attente ou confirmé : devis en attente ;
// - devis transformé en facture, document archivé sans opération : caché.

export type EtatFacture = "a_payer" | "devis" | "payee";

export interface FactureV4 {
  id: string;
  /** Le tiers, sinon le nom du fichier sans « .pdf ». */
  nom: string;
  /** Le tiers tel qu'enregistré (le champ « Nom » de Modifier). */
  tiers: string | null;
  etat: EtatFacture;
  /** Envoyée à un client (l'argent arrive), sinon reçue. */
  envoyee: boolean;
  /** Positif ; absent tant que la facture n'est pas complétée. */
  montant: number | null;
  /** Date de la facture, « aaaa-mm-jj ». */
  date: string | null;
  compteId: string | null;
  compte: string | null;
  categorieId: string | null;
  categorie: string | null;
  /** Importée le (horodatage). */
  creeLe: string;
}

// ---------------------------------------------------------------------------
// Petits calculs, testés (factures-v4.test.ts)
// ---------------------------------------------------------------------------

/** L'état affiché d'un document, ou `null` s'il est caché. */
export function etatFacture(doc: { doc_type: string; status: string; operation: boolean }): EtatFacture | null {
  if (doc.status === "converted") return null;
  if (doc.status === "archived") return doc.doc_type === "facture" && doc.operation ? "payee" : null;
  if (doc.doc_type === "devis") return "devis";
  return doc.status === "confirmed" ? "payee" : "a_payer";
}

/** Les mots qui changent avec le sens : « À payer » ou « À encaisser »… */
export function motsFacture(envoyee: boolean) {
  return envoyee
    ? { aPayer: "À encaisser", payee: "Encaissée", payees: "Encaissées" }
    : { aPayer: "À payer", payee: "Payée", payees: "Payées" };
}

/** Le mot de la pastille. */
export function etatTexte(f: Pick<FactureV4, "etat" | "envoyee">): string {
  if (f.etat === "devis") return "Devis en attente";
  const mots = motsFacture(f.envoyee);
  return f.etat === "a_payer" ? mots.aPayer : mots.payee;
}

/** Le montant pour le compte : en moins pour une facture reçue, en plus pour une envoyée. */
export function montantSigne(f: Pick<FactureV4, "montant" | "envoyee">): number | null {
  return f.montant === null ? null : f.envoyee ? f.montant : -f.montant;
}

/** « 05.12 » cette année, « 05.12.25 » avant : les factures payées s'accumulent d'une année à l'autre. */
export function dateFacture(date: string, today: string): string {
  return date.slice(0, 4) === today.slice(0, 4) ? dateCourte(date) : `${dateCourte(date)}.${date.slice(2, 4)}`;
}

/** « sam. 5 décembre », et l'année si ce n'est pas celle en cours. */
export function dateLongue(date: string, today: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  });
}

/**
 * Le compte d'une facture qui n'en a pas : Pro (décision de Tom, comme
 * l'ancien formulaire), sinon le premier compte courant.
 */
export function compteParDefautFacture<T extends { name: string; kind?: string }>(comptes: T[]): T | undefined {
  const courants = comptes.filter((c) => (c.kind ?? "checking") === "checking");
  return courants.find((c) => c.name.toLowerCase() === "pro") ?? courants[0];
}

/** Le gros bouton du détail (et celui du tableau PC) ; rien pour une facture payée. */
export type ActionFacture = "payer" | "accepter" | "completer";

export function actionFacture(f: Pick<FactureV4, "etat" | "montant" | "date">): ActionFacture | null {
  if (f.etat === "payee") return null;
  if (f.etat === "devis") return "accepter";
  // Le montant et la date sont nécessaires pour la payer (contrainte de la base).
  return f.montant === null || f.date === null ? "completer" : "payer";
}

export function texteAction(action: ActionFacture, envoyee: boolean): string {
  if (action === "accepter") return "Devis accepté";
  if (action === "completer") return "Compléter";
  return envoyee ? "Je l'ai encaissée" : "Je l'ai payée";
}

/**
 * La phrase sous le gros bouton. `compte` : celui de la facture, ou celui
 * qui sera pris pour la payer. `vientDAccepter` : le devis vient d'être accepté.
 */
export function aideFacture(
  f: Pick<FactureV4, "etat" | "envoyee" | "montant" | "date">,
  compte: string | null,
  vientDAccepter = false,
): string {
  const action = actionFacture(f);
  if (action === "accepter") return "Pour l'instant, ça ne touche pas ton compte.";
  if (action === "completer") {
    const manque = [f.montant === null && "le montant", f.date === null && "la date"].filter(Boolean).join(" et ");
    return `Il manque ${manque} : complète-la d'abord.`;
  }
  const surCompte = compte ? ` ${f.envoyee ? "sur" : "de"} ton compte ${compte}` : "";
  if (action === "payer") {
    if (vientDAccepter) return f.envoyee ? "Devis accepté. Quand ton client a payé, appuie ici." : "Devis accepté. Quand tu l'as payé, appuie ici.";
    return f.envoyee ? `Un appui, et c'est ajouté${surCompte}.` : `Un appui, et c'est retiré${surCompte}.`;
  }
  const { signe, chiffres } = montantV4(montantSigne(f) ?? 0);
  return `C'est noté : ${signe}${chiffres}\u00a0€${compte ? ` sur ton compte ${compte}` : ""}.`;
}

export type FiltreFactures = "tout" | EtatFacture;

/** Les filtres, avec les mots du sens choisi. */
export function filtresFactures(envoyee: boolean): { id: FiltreFactures; nom: string }[] {
  const mots = motsFacture(envoyee);
  return [
    { id: "tout", nom: "Tout" },
    { id: "a_payer", nom: mots.aPayer },
    { id: "payee", nom: mots.payees },
    { id: "devis", nom: "Devis" },
  ];
}

const RANG: Record<EtatFacture, number> = { a_payer: 0, devis: 1, payee: 2 };

/** À payer, puis devis, puis payées ; dans chaque groupe, la plus récente d'abord. */
export function ordreFactures(factures: FactureV4[]): FactureV4[] {
  const quand = (f: FactureV4) => f.date ?? f.creeLe.slice(0, 10);
  return [...factures].sort(
    (a, b) => RANG[a.etat] - RANG[b.etat] || quand(b).localeCompare(quand(a)) || b.creeLe.localeCompare(a.creeLe),
  );
}

/** La carte noire : combien restent à payer (ou à encaisser), et pour combien au total. */
export function resteAPayer(factures: FactureV4[]) {
  const aPayer = factures.filter((f) => f.etat === "a_payer");
  const centimes = aPayer.reduce((t, f) => t + Math.round((montantSigne(f) ?? 0) * 100), 0);
  return { nombre: aPayer.length, total: centimes / 100 };
}

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

export interface DonneesFacturesV4 {
  factures: FactureV4[];
  indisponible: boolean;
}

/** Les factures et devis des comptes visibles (et ceux sans compte), dans l'ordre affiché. */
export async function chargerFacturesV4(supabase: SupabaseClient, comptes: CompteV4[]): Promise<DonneesFacturesV4> {
  const { data, error } = await supabase
    .from("invoices")
    .select(
      "id, doc_type, direction, status, file_name, amount, issued_date, party_name, account_id, category_id, categories(name), created_at, transactions!transactions_invoice_id_fkey(id)",
    )
    .neq("status", "converted")
    .or(filtreComptesVisibles(comptes.map((c) => c.id)));
  if (error) console.error("[factures-v4] liste non chargée", error);

  const factures: FactureV4[] = [];
  for (const doc of data ?? []) {
    // Une opération par facture au plus (invoice_id unique) : un objet, ou un
    // tableau selon ce que PostgREST devine.
    const operation = Array.isArray(doc.transactions) ? doc.transactions.length > 0 : Boolean(doc.transactions);
    const etat = etatFacture({ doc_type: doc.doc_type, status: doc.status, operation });
    if (!etat) continue;
    factures.push({
      id: doc.id,
      nom: doc.party_name?.trim() || doc.file_name.replace(/\.pdf$/i, ""),
      tiers: doc.party_name,
      etat,
      envoyee: doc.direction === "sent",
      montant: doc.amount === null ? null : Number(doc.amount),
      date: doc.issued_date,
      compteId: doc.account_id,
      compte: comptes.find((c) => c.id === doc.account_id)?.name ?? null,
      categorieId: doc.category_id,
      categorie: relationName(doc.categories),
      creeLe: doc.created_at,
    });
  }

  return { factures: ordreFactures(factures), indisponible: Boolean(error) };
}
