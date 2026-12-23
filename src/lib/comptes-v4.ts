import type { SupabaseClient } from "@supabase/supabase-js";
import { deltaPourCompte, netPourCompte } from "./accounts/balance";
import { jourCourt } from "./accueil-v4";
import { startOfMonthDateString } from "./dates";

// Mes comptes et Épargne de la V4 (chantier 8). Les soldes restent ceux de
// runway/compte.ts ; ici, le « ce mois » d'un livret et ses mouvements, avec
// la même règle (deltaPourCompte) : pas de nouveau calcul.

/**
 * « Ce mois » de chaque livret : versé moins retiré depuis le 1er du mois,
 * jusqu'à aujourd'hui ; le même calcul que « épargné ce mois-ci » de l'ancien
 * accueil (fluxDuMois, dashboard/page.tsx).
 */
export async function ceMoisDesLivrets(
  supabase: SupabaseClient,
  livrets: { id: string }[],
  today: string,
): Promise<Map<string, number>> {
  if (!livrets.length) return new Map();
  const ids = livrets.map((l) => l.id).join(",");
  const { data, error } = await supabase
    .from("transactions")
    .select("type, amount, account_id, transfer_account_id")
    .or(`account_id.in.(${ids}),transfer_account_id.in.(${ids})`)
    .gte("occurred_on", startOfMonthDateString(today))
    .lte("occurred_on", today);
  if (error) console.error("[comptes-v4] ce mois illisible", error);
  return new Map(livrets.map((l) => [l.id, Math.round(netPourCompte(data ?? [], l.id) * 100) / 100]));
}

export interface MouvementLivret {
  id: string;
  libelle: string;
  /** « AUJ. », « HIER », « LUN 14 », « 05.12 ». */
  jour: string;
  date: string;
  /** + versé sur le livret, − retiré. */
  montant: number;
  icone: "virement" | "especes" | "entree" | "depense";
}

/**
 * Une opération vue depuis le livret : « Depuis Perso » (+), « Vers Perso »
 * (−) pour un virement ; son libellé sinon (« Retrait espèces », intérêts).
 */
export function mouvementLivret(
  t: { id: string; type: string; amount: number | string; label: string; occurred_on: string; account_id: string | null; transfer_account_id: string | null },
  livretId: string,
  noms: Map<string, string>,
  today: string,
): MouvementLivret {
  const montant = deltaPourCompte(t, livretId);
  const autre = (id: string | null) => (id && noms.get(id)) || "un compte masqué";
  const libelle =
    t.type === "savings" ? (montant > 0 ? `Depuis ${autre(t.account_id)}` : `Vers ${autre(t.transfer_account_id)}`) : t.label;
  const icone =
    t.type === "savings" ? "virement" : t.type === "income" ? "entree" : /esp[eè]ce/i.test(t.label) ? "especes" : "depense";
  return { id: t.id, libelle, jour: jourCourt(t.occurred_on, today), date: t.occurred_on, montant, icone };
}

/** Les dernières opérations du livret, jusqu'à aujourd'hui, de la plus récente à la plus ancienne (à passer à mouvementLivret). */
export async function lignesDuLivret(supabase: SupabaseClient, livretId: string, today: string, max = 50) {
  const { data, error } = await supabase
    .from("transactions")
    .select("id, type, amount, label, occurred_on, account_id, transfer_account_id")
    .or(`account_id.eq.${livretId},transfer_account_id.eq.${livretId}`)
    .lte("occurred_on", today)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(max);
  if (error) console.error("[comptes-v4] mouvements illisibles", error);
  return data ?? [];
}
