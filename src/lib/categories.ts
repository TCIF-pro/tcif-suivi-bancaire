import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Suppression d'une catégorie, partagée par l'ancienne page Réglages et la V4.
//
// Quatre tables pointent vers une catégorie : transactions, subscriptions,
// invoices et quick_labels. Aucune n'a de `on delete cascade` — c'était voulu
// dès la migration 0001, pour qu'une suppression ne puisse pas effacer en
// silence le classement de tout un historique. On ne contourne pas cette
// sécurité : on réaffecte d'abord, on supprime ensuite.

export const TABLES_AVEC_CATEGORIE = ["transactions", "subscriptions", "invoices", "quick_labels"] as const;

/**
 * Réaffecte tout ce qui utilise la catégorie (`vers` : une autre catégorie,
 * ou null pour « aucune »), puis la supprime. Renvoie l'étape qui a échoué.
 */
export async function reaffecterPuisSupprimer(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  vers: string | null,
): Promise<"reaffectation" | "suppression" | null> {
  for (const table of TABLES_AVEC_CATEGORIE) {
    const { error } = await supabase.from(table).update({ category_id: vers }).eq("category_id", id).eq("user_id", userId);
    if (error) {
      console.error(`[categories] réaffectation impossible dans ${table}`, error);
      return "reaffectation";
    }
  }
  const { error } = await supabase.from("categories").delete().eq("id", id).eq("user_id", userId);
  if (error) {
    console.error("[categories] suppression refusée", error);
    return "suppression";
  }
  return null;
}

/** Combien d'éléments (opérations, abonnements, factures, libellés) utilisent la catégorie. */
export async function usagesCategorie(supabase: SupabaseClient, id: string): Promise<number> {
  const comptes = await Promise.all(
    TABLES_AVEC_CATEGORIE.map((table) => supabase.from(table).select("id", { count: "exact", head: true }).eq("category_id", id)),
  );
  return comptes.reduce((somme, { count }) => somme + (count ?? 0), 0);
}
