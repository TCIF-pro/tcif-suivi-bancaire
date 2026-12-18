"use server";

import { redirect } from "next/navigation";
import { lireMontant } from "@/lib/montant";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { TRANSACTION_TYPE_LABELS, parseTransactionType } from "@/lib/transactions/types";

function parseTransactionFormData(formData: FormData) {
  const categoryId = formData.get("category_id");
  const accountId = formData.get("account_id");
  const notes = formData.get("notes");
  const transferAccountId = formData.get("transfer_account_id");
  const type = parseTransactionType(formData.get("type"));

  return {
    // Passe par le parseur partagé : un type inconnu retombe sur "expense"
    // plutôt que de heurter la contrainte CHECK de la base.
    type,
    // « 12,50 » comme « 12.50 » : voir src/lib/montant.ts.
    amount: lireMontant(formData.get("amount")),
    occurred_on: String(formData.get("occurred_on")),
    label: String(formData.get("label")),
    category_id: categoryId ? String(categoryId) : null,
    account_id: accountId ? String(accountId) : null,
    notes: notes ? String(notes) : null,
    // Le compte d'arrivée n'a de sens que pour un virement d'épargne. On le
    // remet à null pour tout le reste, sinon une dépense enregistrée après
    // avoir hésité avec « Virement » garderait une destination fantôme.
    transfer_account_id:
      type === "savings" && transferAccountId ? String(transferAccountId) : null,
  };
}

export async function createTransaction(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("transactions").insert({
    user_id: user.id,
    source: "manual",
    ...parseTransactionFormData(formData),
  });

  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  redirect("/transactions");
}

// Feuille « Ajouter une dépense » de la V4 (chantier 4) : même lecture et
// même enregistrement que createTransaction, mais sans changer de page. Elle
// répond `{ erreur }` pour que la feuille reste ouverte avec un message si
// l'opération n'est pas enregistrée.
export async function ajouterOperation(formData: FormData): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée : reconnecte-toi." };

  const operation = parseTransactionFormData(formData);
  if (!operation.amount || operation.amount <= 0) return { erreur: "Tape un montant." };
  if (!operation.account_id) return { erreur: "Choisis un compte." };
  if (
    operation.type === "savings" &&
    (!operation.transfer_account_id || operation.transfer_account_id === operation.account_id)
  ) {
    return { erreur: "Choisis deux comptes différents pour le virement." };
  }

  const { error } = await supabase.from("transactions").insert({
    user_id: user.id,
    source: "manual",
    ...operation,
    // La feuille envoie toujours un libellé (libelleParDefaut) : ceci ne sert
    // qu'à ne jamais enregistrer un libellé vide.
    label: operation.label.trim() || TRANSACTION_TYPE_LABELS[operation.type],
  });
  if (error) {
    console.error("[ajout] opération non enregistrée", error);
    return { erreur: "L'opération n'a pas été enregistrée. Réessaie." };
  }

  // Le menu (soldes) et toutes les pages qui montrent des opérations.
  revalidatePath("/", "layout");
  return {};
}

// Détail d'une opération de la V4 (chantier 5, étape C). Comme la feuille
// d'ajout, répond `{ erreur }` au lieu de changer de page. Les règles sont
// tenues ici, quoi que le formulaire envoie :
// - le type ne change jamais (celui enregistré) ;
// - Apple Pay : montant et date bloqués (ils viennent d'Apple Pay), le
//   compte reste modifiable (décisions de Tom) ;
// - un virement va d'un compte à un autre, sans catégorie.
export async function modifierOperation(id: string, formData: FormData): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée : reconnecte-toi." };

  const { data: actuelle } = await supabase
    .from("transactions")
    .select("type, source")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!actuelle) return { erreur: "Cette opération n'existe plus." };

  const type = parseTransactionType(actuelle.type);
  const lue = parseTransactionFormData(formData);
  const vers = formData.get("transfer_account_id");
  const versId = type === "savings" && vers ? String(vers) : null;
  if (!lue.account_id) return { erreur: "Choisis un compte." };
  if (type === "savings" && (!versId || versId === lue.account_id)) {
    return { erreur: "Choisis deux comptes différents pour le virement." };
  }

  const applePay = actuelle.source === "apple_pay";
  if (!applePay) {
    if (!lue.amount || lue.amount <= 0) return { erreur: "Tape un montant." };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lue.occurred_on)) return { erreur: "Choisis une date." };
  }

  const { error } = await supabase
    .from("transactions")
    .update({
      label: lue.label.trim() || TRANSACTION_TYPE_LABELS[type],
      notes: lue.notes?.trim() || null,
      category_id: type === "savings" ? null : lue.category_id,
      account_id: lue.account_id,
      transfer_account_id: versId,
      ...(applePay ? {} : { amount: lue.amount, occurred_on: lue.occurred_on }),
    })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) {
    console.error("[détail] opération non modifiée", error);
    return { erreur: "Les changements n'ont pas été enregistrés. Réessaie." };
  }

  revalidatePath("/", "layout");
  return {};
}

export async function supprimerOperation(id: string): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée : reconnecte-toi." };

  const { error } = await supabase.from("transactions").delete().eq("id", id).eq("user_id", user.id);
  if (error) {
    console.error("[détail] opération non supprimée", error);
    return { erreur: "L'opération n'a pas été supprimée. Réessaie." };
  }

  revalidatePath("/", "layout");
  return {};
}

export async function updateTransaction(id: string, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from("transactions")
    .update(parseTransactionFormData(formData))
    .eq("id", id)
    .eq("user_id", user.id);

  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  redirect("/transactions");
}

export async function deleteTransaction(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("transactions").delete().eq("id", id).eq("user_id", user.id);

  revalidatePath("/transactions");
  revalidatePath("/dashboard");
}

// « + Nouvelle » de la feuille V4 : crée la catégorie tout de suite (décision
// de Tom), avec la règle des Réglages (nom non vide, unique sans tenir compte
// des majuscules). Un nom déjà pris renvoie la catégorie existante, sauf si
// elle est masquée. Répond au lieu de rediriger : la feuille reste ouverte.
export async function creerCategorie(
  nom: string,
): Promise<{ categorie?: { id: string; name: string }; erreur?: string }> {
  const nomPropre = typeof nom === "string" ? nom.trim() : "";
  if (!nomPropre) return { erreur: "Tape un nom." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: "Session expirée : reconnecte-toi." };

  // ilike sans joker : même nom, majuscules comprises (« % » et « _ » échappés).
  const { data: existante } = await supabase
    .from("categories")
    .select("id, name, is_archived")
    .ilike("name", nomPropre.replace(/[\\%_]/g, "\\$&"))
    .maybeSingle();
  if (existante) {
    return existante.is_archived
      ? { erreur: `« ${existante.name} » existe déjà, masquée dans les Réglages.` }
      : { categorie: { id: existante.id, name: existante.name } };
  }

  const { data: creee, error } = await supabase
    .from("categories")
    .insert({ user_id: user.id, name: nomPropre })
    .select("id, name")
    .single();
  if (error || !creee) {
    console.error("[ajout] catégorie non créée", error);
    return { erreur: "La catégorie n'a pas été créée. Réessaie." };
  }

  // La feuille, les Réglages et l'ancien formulaire relisent la liste.
  revalidatePath("/", "layout");
  return { categorie: creee };
}
