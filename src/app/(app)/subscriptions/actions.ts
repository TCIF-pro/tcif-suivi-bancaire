"use server";

import { redirect } from "next/navigation";
import { lireMontant } from "@/lib/montant";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { creerCompteEpargne } from "@/lib/accounts/create";
import { jourDe } from "@/lib/subscriptions/compute";
import { moisDe, nouvelleEcheance, premiereEcheance } from "@/lib/abonnements-v4";
import { addDaysToDateString, todayDateString } from "@/lib/dates";
import { DEJA_ENREGISTRE, echeanceApres, enAttente, procheDeSaDate } from "@/lib/entrees-v4";

function parseSubscriptionFormData(formData: FormData) {
  const categoryId = formData.get("category_id");
  const accountId = formData.get("account_id");
  const notes = formData.get("notes");
  const transferAccountId = formData.get("transfer_account_id");
  const isSavings = formData.get("is_savings") === "on";

  return {
    name: String(formData.get("name")),
    // « 12,50 » comme « 12.50 » : voir src/lib/montant.ts.
    amount: lireMontant(formData.get("amount")),
    frequency: String(formData.get("frequency")),
    next_billing_date: String(formData.get("next_billing_date")),
    category_id: categoryId ? String(categoryId) : null,
    account_id: String(accountId),
    notes: notes ? String(notes) : null,
    is_active: formData.get("is_active") === "on",
    // Source de vérité pour la tâche planifiée : ce drapeau lui dit de
    // générer une transaction de type "savings" plutôt que "expense", et la
    // destination lui dit sur quel compte la créditer.
    is_savings: isSavings,
    transfer_account_id:
      isSavings && transferAccountId ? String(transferAccountId) : null,
  };
}


// Si l'abonnement est marqué « épargne » et que l'utilisateur a demandé à
// créer son livret dans la foulée, on le crée et on l'utilise comme compte
// d'arrivée. Renvoie `null` si la création échoue, pour que l'appelant renvoie
// l'utilisateur sur le formulaire avec un message plutôt que d'enregistrer un
// virement sans destination.
async function avecCompteEpargneSiDemande(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  formData: FormData,
) {
  const donnees = parseSubscriptionFormData(formData);

  if (donnees.is_savings && formData.get("creer_compte_epargne") === "on") {
    const resultat = await creerCompteEpargne(
      supabase,
      userId,
      String(formData.get("nom_compte_epargne") ?? ""),
    );
    if ("erreur" in resultat) return { donnees, erreur: resultat.erreur };
    donnees.transfer_account_id = resultat.id;
  }

  return { donnees, erreur: null };
}

export async function createSubscription(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { donnees, erreur } = await avecCompteEpargneSiDemande(supabase, user.id, formData);
  if (erreur) redirect(`/subscriptions/new?erreur=${erreur}`);

  await supabase.from("subscriptions").insert({
    user_id: user.id,
    ...donnees,
  });

  // `layout` et non `/subscriptions` : un livret a peut-être été créé, il doit
  // apparaître dans les sélecteurs de toutes les pages.
  revalidatePath("/", "layout");
  redirect("/subscriptions");
}

export async function updateSubscription(id: string, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { donnees, erreur } = await avecCompteEpargneSiDemande(supabase, user.id, formData);
  if (erreur) redirect(`/subscriptions/${id}/edit?erreur=${erreur}`);

  // Jour de prélèvement (migration 0024) : il ne change que si la date de
  // prochaine échéance change. Réenregistrer un abonnement du 31 dont
  // l'échéance est au 28 février ne doit pas le faire passer au 28 pour
  // toujours.
  const { data: actuel } = await supabase
    .from("subscriptions")
    .select("next_billing_date")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();
  const nouveauJour =
    actuel && actuel.next_billing_date !== donnees.next_billing_date
      ? { jour_prelevement: jourDe(donnees.next_billing_date) }
      : {};

  await supabase
    .from("subscriptions")
    .update({ ...donnees, ...nouveauJour })
    .eq("id", id)
    .eq("user_id", user.id);

  revalidatePath("/", "layout");
  redirect("/subscriptions");
}

export async function deleteSubscription(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("subscriptions").delete().eq("id", id).eq("user_id", user.id);

  revalidatePath("/subscriptions");
  revalidatePath("/dashboard");
}

export async function toggleSubscriptionActive(id: string, isActive: boolean) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from("subscriptions")
    .update({ is_active: isActive })
    .eq("id", id)
    .eq("user_id", user.id);

  revalidatePath("/subscriptions");
  revalidatePath("/dashboard");
}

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

  const { error } = await supabase.from("subscriptions").insert({
    user_id: user.id,
    name: lu.name,
    amount: lu.amount,
    frequency: lu.frequency,
    next_billing_date: premiereEcheance(lu.frequency, lu.jour, lu.mois, todayDateString()),
    jour_prelevement: lu.jour,
    category_id: vers ? null : lu.category_id,
    account_id: lu.account_id,
    is_active: true,
    is_savings: Boolean(vers),
    transfer_account_id: vers || null,
    notes: null,
    sens: vers ? "expense" : lu.sens,
    confirmer: !vers && lu.confirmer,
  });
  if (error) {
    console.error("[abonnements-v4] abonnement non créé", error);
    return { erreur: "L'abonnement n'a pas été créé. Réessaie." };
  }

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
    todayDateString(),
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
