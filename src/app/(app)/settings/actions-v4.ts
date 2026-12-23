"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { estDemo } from "@/lib/auth/roles";
import { estCouleurV4, type CouleurV4Id } from "@/lib/accent-v4";
import { estThemeV4, nettoyerPrenom, type ThemeV4 } from "@/lib/reglages-v4";

// Réglages de la V4 (chantier 8). Chaque réglage s'enregistre dès qu'on le
// touche et répond `{ erreur }` en cas d'échec, pour que la page l'affiche.
// Les anciennes actions (actions.ts) restent celles de l'interface actuelle.

type Reponse = { erreur?: string };

const ECHEC = "Pas enregistré. Retente dans un instant.";

async function enregistrer(champs: Record<string, string | boolean>): Promise<Reponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: ECHEC };
  const { error } = await supabase.from("user_settings").update(champs).eq("user_id", user.id);
  if (error) {
    console.error("[réglages V4] non enregistré", error);
    return { erreur: ECHEC };
  }
  // Le thème et la couleur sont posés sur <html> par le layout racine.
  revalidatePath("/", "layout");
  return {};
}

export async function changerThemeV4(theme: ThemeV4): Promise<Reponse> {
  return estThemeV4(theme) ? enregistrer({ theme_v4: theme }) : { erreur: ECHEC };
}

export async function changerCouleurV4(couleur: CouleurV4Id): Promise<Reponse> {
  return estCouleurV4(couleur) ? enregistrer({ couleur_v4: couleur }) : { erreur: ECHEC };
}

const ALERTES = ["alerte_tresorerie", "rappel_saisie", "notif_apres_achat"] as const;
export type AlerteV4 = (typeof ALERTES)[number];

export async function changerAlerteV4(alerte: AlerteV4, active: boolean): Promise<Reponse> {
  return ALERTES.includes(alerte) && typeof active === "boolean" ? enregistrer({ [alerte]: active }) : { erreur: ECHEC };
}

/** « Mon compte » : le prénom, gardé avec le compte de connexion (affichage seulement). */
export async function changerPrenomV4(formData: FormData): Promise<Reponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Le compte démo est partagé : son prénom ne change pas.
  if (!user || estDemo(user)) return { erreur: ECHEC };
  const { error } = await supabase.auth.updateUser({ data: { prenom: nettoyerPrenom(formData.get("prenom")) } });
  if (error) {
    console.error("[réglages V4] prénom non enregistré", error);
    return { erreur: ECHEC };
  }
  revalidatePath("/settings");
  return {};
}
