import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { gocardlessConfigure } from "@/lib/abonnement/gocardless";
import type { LigneAbonnement } from "@/lib/abonnement/regles";
import { envoyerPush } from "@/lib/push/envoyer";
import { soldeDuCompte, tresorerieDuCompte } from "@/lib/runway/compte";
import { rythmeDemande } from "@/lib/rythme-v4";
import { accesBloque, notificationAchat, type CompteDeLAchat } from "./notification";

// Envoi de la notification après un achat Apple Pay, appelé par
// /api/apple-pay APRÈS sa réponse à l'iPhone. Push seulement : pas d'email de
// secours, un email par achat serait trop. Ne lève jamais d'exception : une
// notification manquée ne doit rien défaire.
//
// `admin` : client service_role. Chaque requête filtre sur `userId`.
export async function notifierAchat(
  admin: SupabaseClient,
  achat: {
    userId: string;
    transactionId: string;
    accountId: string | null;
    montant: number;
    commercant: string;
    aujourdhui: string;
  },
) {
  try {
    const { userId, aujourdhui } = achat;
    const [{ data: reglages }, { data: lecture }, { data: rythme }] = await Promise.all([
      admin.from("user_settings").select("notif_apres_achat").eq("user_id", userId).maybeSingle(),
      admin.auth.admin.getUserById(userId),
      // À part : sans la migration 0036, seul le rythme manque.
      admin.from("user_settings").select("rythme_depense").eq("user_id", userId).maybeSingle(),
    ]);
    // Coupée dans Réglages, ou compte introuvable.
    if (reglages?.notif_apres_achat === false || !lecture?.user) return;

    const configure = gocardlessConfigure();
    const { data: abonnement } = configure
      ? await admin
          .from("abonnements")
          .select("statut, impaye_depuis, acces_jusqu_au")
          .eq("user_id", userId)
          .maybeSingle()
      : { data: null };
    if (accesBloque(lecture.user, abonnement as LigneAbonnement | null, { configure, aujourdhui })) return;

    let compte: CompteDeLAchat | null = null;
    if (achat.accountId) {
      const { data: brut } = await admin
        .from("accounts")
        .select("id, name, kind, starting_balance, starting_balance_date")
        .eq("id", achat.accountId)
        .eq("user_id", userId)
        .maybeSingle();
      if (brut) {
        const solde = await soldeDuCompte(admin, brut, aujourdhui);
        const tresorerie = await tresorerieDuCompte(admin, brut, aujourdhui, solde, rythmeDemande(lecture.user, rythme?.rythme_depense));
        compte = { nom: brut.name, solde, tresorerie };
      }
    }

    await envoyerPush(
      admin,
      userId,
      notificationAchat({
        montant: achat.montant,
        commercant: achat.commercant,
        compte,
        url: `/transactions/${achat.transactionId}/edit`,
      }),
    );
  } catch (erreur) {
    console.error("[apple-pay] notification non envoyée", erreur);
  }
}
