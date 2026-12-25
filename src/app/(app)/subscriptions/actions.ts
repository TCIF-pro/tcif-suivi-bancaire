"use server";

import { lireMontant } from "@/lib/montant";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { jourDe, nextOccurrence, typeDeTransaction } from "@/lib/subscriptions/compute";
import { moisDe, nouvelleEcheance, premiereEcheance } from "@/lib/abonnements-v4";
import { addDaysToDateString, todayDateString } from "@/lib/dates";
import { DEJA_ENREGISTRE, echeanceApres, enAttente, procheDeSaDate } from "@/lib/entrees-v4";

// ---------------------------------------------------------------------------
// V4 (chantier 6) : la feuille « Nouvel abonnement », qui sert aussi à
// modifier. Comme la feuille d'ajout, ces actions répondent `{ erreur }` au
// lieu de changer de page. Règles tenues ici, quoi que la feuille envoie :
// - la prochaine échéance est calculée ici (premiereEcheance) : à la création,
//   et en modifiant seulement si le rythme, le jour ou le mois change ;
// - is_active, les notes, l'épargne (is_savings) et le livret d'arrivée ne
//   sont jamais touchés en modifiant ; une création est active, sans notes ;
// - une création « épargne » (chantier 8, champ `vers`) : un virement vers un
//   livret visible de l'utilisateur, autre que le compte prélevé, sans
//   catégorie ;
// - le sens (migration 0035) : dépense ou entrée, au choix ; un abonnement
//   épargne reste une dépense ;
// - « Me demander » (migration 0037, étape F) : seulement pour une entrée.
// ---------------------------------------------------------------------------

function lireAbonnementV4(formData: FormData) {
  const categorie = formData.get("category_id");
  return {
    name: String(formData.get("name") ?? "").trim(),
    amount: lireMontant(formData.get("amount")),
    frequency: formData.get("frequency") === "annual" ? ("annual" as const) : ("monthly" as const),
    jour: Number(formData.get("jour")),
    mois: Number(formData.get("mois")),
    category_id: categorie ? String(categorie) : null,
    account_id: String(formData.get("account_id") ?? ""),
    sens: formData.get("sens") === "income" ? ("income" as const) : ("expense" as const),
    confirmer: formData.get("sens") === "income" && formData.get("confirmer") === "1",
  };
}

function erreurAbonnementV4(lu: ReturnType<typeof lireAbonnementV4>): string | null {
  if (!lu.amount || lu.amount <= 0) return "Tape un montant.";
  if (!lu.name) return "Donne-lui un nom.";
  if (!Number.isInteger(lu.jour) || lu.jour < 1 || lu.jour > 31) return "Choisis le jour du prélèvement.";
  if (lu.frequency === "annual" && (!Number.isInteger(lu.mois) || lu.mois < 1 || lu.mois > 12)) {
    return "Choisis le mois du prélèvement.";
  }
  if (!lu.account_id) return "Choisis un compte.";
  return null;
}

/**
 * Un abonnement ajouté tout seul (pas « Me demander ») dont la prochaine date
 * est aujourd'hui, à la création ou en changeant son jour : l'opération du
 * jour est créée tout de suite, sans attendre la tâche du matin du lendemain
 * (retour de Tom). Mêmes champs que lib/cron/prelevements.ts, recopiés ici
 * sans toucher à la tâche du matin (décision de Tom), et même protection
 * contre les doublons : une seule opération par abonnement et par date. Si
 * l'ajout échoue, la date reste aujourd'hui : la tâche du matin le rattrape.
 */
async function prelevementDuJour(supabase: Awaited<ReturnType<typeof createClient>>, id: string, today: string) {
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("id, user_id, name, amount, frequency, next_billing_date, jour_prelevement, category_id, account_id, is_savings, transfer_account_id, sens, confirmer, is_active")
    .eq("id", id)
    .maybeSingle();
  if (!sub || !sub.is_active || sub.confirmer || sub.next_billing_date !== today) return;

  const type = typeDeTransaction(sub);
  const { error } = await supabase.from("transactions").upsert(
    {
      user_id: sub.user_id,
      type,
      transfer_account_id: type === "savings" ? sub.transfer_account_id : null,
      amount: sub.amount,
      occurred_on: today,
      label: sub.name,
      category_id: sub.category_id,
      account_id: sub.account_id,
      source: "subscription",
      subscription_id: sub.id,
    },
    { onConflict: "subscription_id,occurred_on", ignoreDuplicates: true },
  );
  if (error) {
    console.error("[abonnements-v4] opération du jour non créée", error);
    return;
  }
  await supabase
    .from("subscriptions")
    .update({ next_billing_date: nextOccurrence(today, sub.frequency, sub.jour_prelevement ?? undefined) })
    .eq("id", sub.id);
}

function revaliderAbonnements() {
  revalidatePath("/subscriptions");
  revalidatePath("/dashboard");
}

export async function creerAbonnementV4(formData: FormData): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée : reconnecte-toi." };

  const lu = lireAbonnementV4(formData);
  const erreur = erreurAbonnementV4(lu);
  if (erreur) return { erreur };

  const vers = String(formData.get("vers") ?? "");
  if (vers) {
    if (vers === lu.account_id) return { erreur: "Choisis un autre compte que le livret d'arrivée." };
    const { data: livret } = await supabase
      .from("accounts")
      .select("id")
      .eq("id", vers)
      .eq("user_id", user.id)
      .eq("kind", "savings")
      .eq("is_archived", false)
      .maybeSingle();
    if (!livret) return { erreur: "Choisis le livret d'arrivée." };
  }

  const today = todayDateString();
  const premiere = premiereEcheance(lu.frequency, lu.jour, lu.mois, today);
  const { data: cree, error } = await supabase.from("subscriptions").insert({
    user_id: user.id,
    name: lu.name,
    amount: lu.amount,
    frequency: lu.frequency,
    next_billing_date: premiere,
    jour_prelevement: lu.jour,
    category_id: vers ? null : lu.category_id,
    account_id: lu.account_id,
    is_active: true,
    is_savings: Boolean(vers),
    transfer_account_id: vers || null,
    notes: null,
    sens: vers ? "expense" : lu.sens,
    confirmer: !vers && lu.confirmer,
  }).select("id").single();
  if (error) {
    console.error("[abonnements-v4] abonnement non créé", error);
    return { erreur: "L'abonnement n'a pas été créé. Réessaie." };
  }
  if (premiere === today) await prelevementDuJour(supabase, cree.id, today);

  revaliderAbonnements();
  return {};
}

export async function modifierAbonnementV4(id: string, formData: FormData): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée : reconnecte-toi." };

  const { data: actuel } = await supabase
    .from("subscriptions")
    .select("frequency, next_billing_date, jour_prelevement, is_savings, transfer_account_id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!actuel) return { erreur: "Cet abonnement n'existe plus." };
  const today = todayDateString();

  const lu = lireAbonnementV4(formData);
  const erreur = erreurAbonnementV4(lu);
  if (erreur) return { erreur };
  // Épargne : le compte prélevé n'est jamais le livret d'arrivée.
  if (actuel.is_savings && lu.account_id === actuel.transfer_account_id) {
    return { erreur: "Choisis un autre compte que le livret d'arrivée." };
  }

  const prochain = nouvelleEcheance(
    {
      rythme: actuel.frequency === "annual" ? "annual" : "monthly",
      jour: actuel.jour_prelevement ?? jourDe(actuel.next_billing_date),
      prochain: actuel.next_billing_date,
    },
    { rythme: lu.frequency, jour: lu.jour, mois: lu.mois || moisDe(actuel.next_billing_date) },
    today,
  );

  const { error } = await supabase
    .from("subscriptions")
    .update({
      name: lu.name,
      amount: lu.amount,
      frequency: lu.frequency,
      account_id: lu.account_id,
      // Épargne : pas de catégorie ni de sens dans la feuille, ceux enregistrés restent.
      ...(actuel.is_savings ? {} : { category_id: lu.category_id, sens: lu.sens, confirmer: lu.confirmer }),
      ...(prochain ? { next_billing_date: prochain, jour_prelevement: lu.jour } : {}),
    })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) {
    console.error("[abonnements-v4] abonnement non modifié", error);
    return { erreur: "Les changements n'ont pas été enregistrés. Réessaie." };
  }
  if (prochain === today) await prelevementDuJour(supabase, id, today);

  revaliderAbonnements();
  return {};
}

/** Détail V4 : supprimer. Les prélèvements déjà passés restent (lien remis à vide par la base). */
export async function supprimerAbonnementV4(id: string): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée : reconnecte-toi." };

  const { error } = await supabase.from("subscriptions").delete().eq("id", id).eq("user_id", user.id);
  if (error) {
    console.error("[abonnements-v4] abonnement non supprimé", error);
    return { erreur: "L'abonnement n'a pas été supprimé. Réessaie." };
  }

  revaliderAbonnements();
  return {};
}

/** Détail V4 : les 3 derniers prélèvements, lus à l'ouverture du détail. */
export async function derniersPrelevementsV4(
  id: string,
): Promise<{ prelevements?: { date: string; montant: number }[]; erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée : reconnecte-toi." };

  const { data, error } = await supabase
    .from("transactions")
    .select("occurred_on, amount")
    .eq("subscription_id", id)
    .eq("user_id", user.id)
    .order("occurred_on", { ascending: false })
    .limit(3);
  if (error) {
    console.error("[abonnements-v4] prélèvements non lus", error);
    return { erreur: "Prélèvements indisponibles pour l'instant." };
  }
  return { prelevements: (data ?? []).map((t) => ({ date: t.occurred_on, montant: Number(t.amount) })) };
}

// ---------------------------------------------------------------------------
// « Tu as bien reçu ta paie ? » (étape F) : la réponse à une entrée
// « Me demander » en attente. « Oui » ou « Autre montant » ajoute une entrée
// normale, datée du jour de la réponse (décision de Tom, comme « Je l'ai
// payée » des factures), puis passe à l'échéance suivante ; l'abonnement garde
// son montant prévu. « Pas encore » : la question revient demain.
// ---------------------------------------------------------------------------

/**
 * « Oui » ou « Autre montant » : l'entrée en attente est ajoutée aujourd'hui.
 * `enAvance` (bande « Ajouter ma paie ») : l'entrée est ajoutée aujourd'hui et
 * règle sa date prévue, même pas encore arrivée (à 15 jours ou moins).
 */
export async function confirmerEntreeV4(id: string, montantRecu?: string, enAvance = false): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée : reconnecte-toi." };

  const montant = montantRecu === undefined ? null : lireMontant(montantRecu);
  if (montantRecu !== undefined && (!montant || montant <= 0)) return { erreur: "Tape un montant." };

  const today = todayDateString();
  const { data: a } = await supabase
    .from("subscriptions")
    .select("name, amount, frequency, next_billing_date, jour_prelevement, category_id, account_id, sens, confirmer")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  // Déjà répondu (double appui, autre appareil) : rien à faire. En avance,
  // la date suivante est déjà loin : la paie vient d'être ajoutée.
  if (!a) return {};
  if (enAvance ? !procheDeSaDate(a, today) : !enAttente(a, today)) return enAvance ? { erreur: DEJA_ENREGISTRE } : {};

  const { data: ajoutee, error } = await supabase.from("transactions").upsert(
    {
      user_id: user.id,
      type: "income",
      amount: montant ?? Number(a.amount),
      occurred_on: today,
      label: a.name,
      category_id: a.category_id,
      account_id: a.account_id,
      source: "subscription",
      subscription_id: id,
    },
    { onConflict: "subscription_id,occurred_on", ignoreDuplicates: true },
  ).select("id");
  if (error) {
    console.error("[entrees-v4] entrée non ajoutée", error);
    return { erreur: "Pas enregistré. Retente dans un instant." };
  }
  // Une entrée de cet abonnement déjà ajoutée aujourd'hui : en avance, on ne
  // saute pas une date de plus.
  if (enAvance && !ajoutee?.length) return { erreur: DEJA_ENREGISTRE };

  // L'échéance suivante, après aujourd'hui (et au moins une plus loin).
  const prochaine = echeanceApres(a.next_billing_date, a.frequency, a.jour_prelevement, today);
  await supabase.from("subscriptions").update({ next_billing_date: prochaine, redemander_le: null }).eq("id", id).eq("user_id", user.id);

  revalidatePath("/", "layout");
  return {};
}

export async function pasEncoreEntreeV4(id: string): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée : reconnecte-toi." };

  const { error } = await supabase
    .from("subscriptions")
    .update({ redemander_le: addDaysToDateString(todayDateString(), 1) })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("confirmer", true);
  if (error) {
    console.error("[entrees-v4] « Pas encore » non enregistré", error);
    return { erreur: "Pas enregistré. Retente dans un instant." };
  }
  revalidatePath("/", "layout");
  return {};
}
