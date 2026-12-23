"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { estDemo, voitInterfaceV4 } from "@/lib/auth/roles";

export async function signOut(formData?: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Appareil désabonné des notifications par le bouton de déconnexion (voir
  // SignOutButton) : on retire sa ligne tant que la session est encore
  // ouverte, la RLS ne le permet plus après.
  const appareil = formData?.get("appareil");
  if (typeof appareil === "string" && appareil) {
    await supabase.from("push_subscriptions").delete().eq("endpoint", appareil);
  }

  // Par défaut, Supabase déconnecte TOUTES les sessions du compte, sur tous
  // les appareils (scope « global »). Sur le compte démo, partagé par tous les
  // visiteurs, un seul « Quitter la démo » mettrait tout le monde dehors : on
  // ne ferme que la session de ce navigateur. Les autres comptes gardent le
  // comportement de toujours.
  await supabase.auth.signOut(estDemo(user) ? { scope: "local" } : undefined);
  // Compte V4 : la connexion V4 (chantier 9), jusqu'à la bascule.
  redirect(voitInterfaceV4(user) ? "/login?v4=1" : "/login");
}

// Le tutoriel de bienvenue a été fermé (« C'est parti », « Passer » ou Échap) :
// on le retient pour ce compte, sur tous ses appareils.
//
// Marqué à la FERMETURE et non à l'affichage : si l'app est fermée par accident
// au milieu, le tutoriel sera reproposé une fois à la prochaine ouverture.
//
// Pas de redirect() : le tutoriel se ferme côté navigateur, sans navigation.
// Voir (auth)/actions.ts sur le mode plein écran de la PWA iOS.
export async function marquerTutorielVu() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase
    .from("user_settings")
    .update({ tutoriel_vu_le: new Date().toISOString() })
    .eq("user_id", user.id);

  if (error) {
    // Sans gravité : le tutoriel reviendra à la prochaine ouverture, rien de plus.
    console.error("[tutoriel] non marqué comme vu", error);
    return;
  }

  // Le layout, qui décide d'afficher le tutoriel, relit ce réglage.
  revalidatePath("/", "layout");
}

// L'œil du menu V4 : cacher un compte de l'accueil, ou l'y remontrer
// (colonne `cache_accueil`, migration 0034). Le compte reste partout ailleurs.
export async function cacherDeLAccueil(accountId: string, cache: boolean) {
  if (typeof accountId !== "string" || typeof cache !== "boolean") return;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase
    .from("accounts")
    .update({ cache_accueil: cache })
    .eq("id", accountId)
    .eq("user_id", user.id);
  if (error) console.error("[œil] compte non mis à jour", error);

  // Le menu (mise en page) et l'accueil relisent les comptes.
  revalidatePath("/", "layout");
}
