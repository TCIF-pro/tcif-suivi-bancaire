"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { addDaysToDateString, jourAParis } from "@/lib/dates";
import { lireMontant } from "@/lib/montant";

const ECHEC = "Ton solde n'a pas pu être enregistré. Retente dans un instant.";

/**
 * Premier lancement V4, écran 1 : « Ton solde de ce matin », compte courant
 * par compte courant (champs `montant-<id>`, `decouvert-<id>` à « 1 »).
 * Daté d'hier (décision de Tom, même règle que les comptes créés à
 * l'inscription) : tout ce qui est ajouté à partir d'aujourd'hui compte. Un
 * compte laissé vide ne change pas.
 */
export async function soldesDuMatinV4(formData: FormData): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: ECHEC };

  // Les comptes lus en base : seuls ceux de la personne peuvent changer.
  const { data: comptes, error } = await supabase
    .from("accounts")
    .select("id")
    .eq("user_id", user.id)
    .eq("kind", "checking")
    .eq("is_archived", false);
  if (error) return { erreur: ECHEC };

  const soldes: { id: string; solde: number }[] = [];
  for (const { id } of comptes ?? []) {
    const saisie = String(formData.get(`montant-${id}`) ?? "").trim();
    if (!saisie) continue;
    const montant = lireMontant(saisie);
    if (montant === null) return { erreur: "Tape un montant, avec deux décimales au plus." };
    soldes.push({ id, solde: formData.get(`decouvert-${id}`) === "1" ? -Math.abs(montant) : Math.abs(montant) });
  }

  const hier = addDaysToDateString(jourAParis(), -1);
  const resultats = await Promise.all(
    soldes.map(({ id, solde }) =>
      supabase.from("accounts").update({ starting_balance: solde, starting_balance_date: hier }).eq("id", id).eq("user_id", user.id),
    ),
  );
  const echec = resultats.find((r) => r.error);
  if (echec) {
    console.error("[bienvenue V4] solde non enregistré", echec.error);
    return { erreur: ECHEC };
  }
  revalidatePath("/", "layout");
  return {};
}
