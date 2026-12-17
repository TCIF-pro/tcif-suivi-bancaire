"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { estDemo, voitApplePay } from "@/lib/auth/roles";
import { empreinte, nouvelleCle } from "@/lib/apple-pay/regles";

// Section « Apple Pay automatique » des Réglages. Client de l'utilisateur
// (et non service_role) : la RLS de 0033 limite chaque écriture à ses lignes.

// « Copier ma clé et installer le raccourci ». Une nouvelle clé remplace
// l'ancienne, qui cesse aussitôt de marcher. La clé en clair n'existe qu'ici,
// le temps de la renvoyer une fois : la base n'en garde que l'empreinte.
export async function creerCleApplePay(): Promise<{ cle: string } | { erreur: true }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || estDemo(user) || !voitApplePay(user)) return { erreur: true };

  const cle = nouvelleCle();
  const { error } = await supabase.from("apple_pay_cles").upsert(
    {
      user_id: user.id,
      cle_empreinte: empreinte(cle),
      cree_le: new Date().toISOString(),
      // Nouvelle clé : on attend le premier achat qui passe avec elle.
      dernier_achat_le: null,
    },
    { onConflict: "user_id" },
  );
  if (error) {
    console.error("[apple-pay] clé non créée", error.code);
    return { erreur: true };
  }
  revalidatePath("/settings");
  return { cle };
}

// « Désactiver » : la clé disparaît, le raccourci est refusé dès l'achat
// suivant. Les cartes et leur compte restent, pour une réinstallation.
export async function desactiverApplePay(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("apple_pay_cles").delete().eq("user_id", user.id);
  revalidatePath("/settings");
}

// Compte d'une carte. Vide : le compte par défaut (Perso, sinon le premier
// compte courant visible). La base refuse un compte épargne ou celui d'un
// autre (déclencheur de 0033).
export async function changerCompteCarte(carteId: string, formData: FormData): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const compte = String(formData.get("account_id") ?? "");
  const { error } = await supabase
    .from("apple_pay_cartes")
    .update({ account_id: compte || null })
    .eq("id", carteId)
    .eq("user_id", user.id);
  if (error) console.error("[apple-pay] compte de la carte non changé", error.code);
  revalidatePath("/settings");
}
