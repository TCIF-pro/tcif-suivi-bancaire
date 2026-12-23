import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { nextOccurrence, typeDeTransaction } from "@/lib/subscriptions/compute";

// Étape « prélèvements d'abonnements » de la tâche du matin : crée les
// transactions des abonnements arrivés à échéance, puis avance leur prochaine
// date. Déplacée telle quelle depuis l'ancienne route
// /api/cron/generate-subscription-transactions.

// Garde-fou : au cas où next_billing_date traînerait très loin dans le passé
// (abonnement resté inactif un moment, cron qui n'a pas tourné), on rattrape
// les échéances manquées sans jamais boucler indéfiniment.
const MAX_ITERATIONS_PER_SUBSCRIPTION = 60;

export async function genererPrelevements(supabase: SupabaseClient, today: string) {
  const { data: subscriptions } = await supabase
    .from("subscriptions")
    .select("id, user_id, name, amount, frequency, next_billing_date, jour_prelevement, category_id, account_id, is_savings, transfer_account_id, sens, confirmer")
    .eq("is_active", true)
    .lte("next_billing_date", today);

  let created = 0;

  for (const sub of subscriptions ?? []) {
    // Entrée « Me demander » (0037, étape F) : rien n'est ajouté, l'accueil
    // pose la question. Une échéance restée sans réponse est remplacée par la
    // suivante le jour où celle-ci arrive : jamais deux questions pour le même
    // abonnement, et jamais d'argent compté sans réponse.
    if (sub.confirmer) {
      let derniere = sub.next_billing_date;
      for (let i = 0; i < MAX_ITERATIONS_PER_SUBSCRIPTION; i++) {
        const suivante = nextOccurrence(derniere, sub.frequency, sub.jour_prelevement ?? undefined);
        if (suivante > today) break;
        derniere = suivante;
      }
      if (derniere !== sub.next_billing_date) {
        await supabase.from("subscriptions").update({ next_billing_date: derniere, redemander_le: null }).eq("id", sub.id);
      }
      continue;
    }

    let dueDate = sub.next_billing_date;
    const type = typeDeTransaction(sub);

    for (let i = 0; i < MAX_ITERATIONS_PER_SUBSCRIPTION && dueDate <= today; i++) {
      const { error, count } = await supabase
        .from("transactions")
        .upsert(
          {
            user_id: sub.user_id,
            // Un abonnement marqué « épargne » génère une transaction
            // d'épargne : elle sort du solde comme une dépense, mais n'est
            // comptée ni dans les totaux de dépenses ni dans le graphique
            // par catégorie. Un abonnement « Entrée » (0035) génère une
            // entrée, le jour où l'argent arrive sur le compte.
            type,
            // Compte d'arrivée : renseigné pour un virement d'épargne, nul
            // sinon. Sans lui, l'argent quitterait le compte courant sans
            // être recrédité sur le livret.
            transfer_account_id: type === "savings" ? sub.transfer_account_id : null,
            amount: sub.amount,
            occurred_on: dueDate,
            label: sub.name,
            category_id: sub.category_id,
            account_id: sub.account_id,
            source: "subscription",
            subscription_id: sub.id,
          },
          { onConflict: "subscription_id,occurred_on", ignoreDuplicates: true, count: "exact" },
        );

      if (!error && count) created += count;

      // Le jour de prélèvement d'origine (migration 0024) : un abonnement du
      // 31 passe au 28 février puis revient au 31 mars, sans sauter février.
      dueDate = nextOccurrence(dueDate, sub.frequency, sub.jour_prelevement ?? undefined);
    }

    await supabase
      .from("subscriptions")
      .update({ next_billing_date: dueDate })
      .eq("id", sub.id);
  }

  return { subscriptionsChecked: subscriptions?.length ?? 0, created };
}
