"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { voitApplePay } from "@/lib/auth/roles";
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
  if (!user || !voitApplePay(user)) return { erreur: true };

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
  // « layout » : l'écran V4 (/settings/apple-pay) aussi.
  revalidatePath("/settings", "layout");
  return { cle };
}

// ---------------------------------------------------------------------------
// Écran V4 (/settings/apple-pay) : compte d'une carte (vide : le compte par
// défaut, Perso sinon le premier compte courant visible ; la base refuse un
// compte épargne ou celui d'un autre, déclencheur de 0033) et « Désactiver »
// (la clé disparaît, le raccourci est refusé dès l'achat suivant ; les cartes
// et leur compte restent, pour une réinstallation). Ils répondent `{ erreur }`
// pour que l'écran l'affiche.

const ECHEC = "Pas enregistré. Retente dans un instant.";

export async function changerCompteCarteV4(carteId: string, compteId: string): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || typeof carteId !== "string" || typeof compteId !== "string") return { erreur: ECHEC };
  const { error } = await supabase
    .from("apple_pay_cartes")
    .update({ account_id: compteId || null })
    .eq("id", carteId)
    .eq("user_id", user.id);
  if (error) {
    console.error("[apple-pay] compte de la carte non changé", error.code);
    return { erreur: ECHEC };
  }
  revalidatePath("/settings", "layout");
  return {};
}

export async function desactiverApplePayV4(): Promise<{ erreur?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: ECHEC };
  const { error } = await supabase.from("apple_pay_cles").delete().eq("user_id", user.id);
  if (error) {
    console.error("[apple-pay] non désactivé", error.code);
    return { erreur: "Pas désactivé. Retente dans un instant." };
  }
  revalidatePath("/settings", "layout");
  return {};
}
