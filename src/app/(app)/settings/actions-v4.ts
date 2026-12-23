"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { estDemo } from "@/lib/auth/roles";
import { estCouleurV4, type CouleurV4Id } from "@/lib/accent-v4";
import { estThemeV4, nettoyerPrenom, type ThemeV4 } from "@/lib/reglages-v4";
import { creerCompteEpargne } from "@/lib/accounts/create";
import { lireMontant } from "@/lib/montant";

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

// ---------------------------------------------------------------------------
// Mes comptes. Mêmes règles que l'ancien réglage (actions.ts) : solde de
// départ et date, livret créé par creerCompteEpargne, compte masqué réaffiché.
// Le menu, l'accueil et les listes de comptes de toutes les pages relisent.

async function changerCompte(id: string, champs: Record<string, string | number | boolean>): Promise<Reponse> {
  if (typeof id !== "string") return { erreur: ECHEC };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: ECHEC };
  const { error } = await supabase.from("accounts").update(champs).eq("id", id).eq("user_id", user.id);
  if (error) {
    console.error("[mes comptes V4] compte non mis à jour", error);
    return { erreur: ECHEC };
  }
  revalidatePath("/", "layout");
  return {};
}

/** Le solde d'un compte à une date ; `decouvert` = « 1 » pour un solde négatif. */
export async function changerSoldeDepartV4(id: string, formData: FormData): Promise<Reponse> {
  const montant = lireMontant(formData.get("montant"));
  const date = String(formData.get("date") ?? "");
  if (montant === null) return { erreur: "Tape un montant, avec deux décimales au plus." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { erreur: "Choisis une date." };
  const solde = formData.get("decouvert") === "1" ? -Math.abs(montant) : Math.abs(montant);
  return changerCompte(id, { starting_balance: solde, starting_balance_date: date });
}

export async function reafficherCompteV4(id: string): Promise<Reponse> {
  return changerCompte(id, { is_archived: false });
}

/** « Nouveau compte » : un livret (le même s'il existe déjà sous ce nom, réaffiché s'il était masqué). */
export async function creerLivretV4(formData: FormData): Promise<Reponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: ECHEC };
  const resultat = await creerCompteEpargne(supabase, user.id, String(formData.get("nom") ?? ""));
  if ("erreur" in resultat) {
    return {
      erreur:
        resultat.erreur === "nom-pris"
          ? "Un compte courant porte déjà ce nom : choisis-en un autre."
          : "Livret pas créé. Retente dans un instant.",
    };
  }
  revalidatePath("/", "layout");
  return {};
}
