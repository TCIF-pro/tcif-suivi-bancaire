import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adresseDeLApp } from "@/lib/app-url";
import { peutRecevoirEmails } from "@/lib/alertes/destinataires";
import { notificationEntrees, type EntreeAttendue } from "@/lib/entrees-v4";
import { envoyerPush } from "@/lib/push/envoyer";

// Étape « argent à confirmer » de la tâche du matin (V4, étape F) : une seule
// notification, le matin du jour prévu, pour les entrées « Me demander » qui
// arrivent aujourd'hui. Pas de relance : la carte de l'accueil suffit ensuite.
// Seulement par notification (pas d'email), coupée par l'interrupteur
// « Argent à confirmer » (user_settings.notif_entree, 0037). Après l'étape
// « prélèvements », qui remplace d'abord une échéance restée sans réponse.
export async function envoyerEntreesAConfirmer(admin: SupabaseClient, today: string) {
  const bilan = { comptes: 0, envoyes: 0 };

  const { data: dues, error } = await admin
    .from("subscriptions")
    .select("id, user_id, name, amount, next_billing_date, account_id")
    .eq("is_active", true)
    .eq("sens", "income")
    .eq("confirmer", true)
    .eq("next_billing_date", today)
    .is("redemander_le", null);
  if (error) throw error;
  if (!dues?.length) return bilan;

  const ids = [...new Set(dues.map((d) => d.user_id as string))];
  const [{ data: reglages, error: erreurReglages }, { data: comptes, error: erreurComptes }, { data: utilisateurs, error: erreurUtilisateurs }] =
    await Promise.all([
      admin.from("user_settings").select("user_id, notif_entree").in("user_id", ids),
      admin.from("accounts").select("id, name").in("user_id", ids),
      admin.auth.admin.listUsers({ perPage: 1000 }),
    ]);
  if (erreurReglages) throw erreurReglages;
  if (erreurComptes) throw erreurComptes;
  if (erreurUtilisateurs) throw erreurUtilisateurs;

  const coupe = new Set((reglages ?? []).filter((r) => r.notif_entree === false).map((r) => r.user_id as string));
  const enService = new Set(utilisateurs.users.filter(peutRecevoirEmails).map((u) => u.id));
  const nomDuCompte = new Map((comptes ?? []).map((c) => [c.id as string, c.name as string]));

  for (const userId of ids) {
    if (coupe.has(userId) || !enService.has(userId)) continue;
    const entrees: EntreeAttendue[] = dues
      .filter((d) => d.user_id === userId)
      .map((d) => ({ id: d.id, nom: d.name, montant: Number(d.amount), date: d.next_billing_date, compte: nomDuCompte.get(d.account_id) ?? null }));
    bilan.comptes++;
    const envoi = await envoyerPush(admin, userId, notificationEntrees(entrees, `${adresseDeLApp()}/dashboard`));
    if (envoi.envoyes > 0) bilan.envoyes++;
  }
  return bilan;
}
