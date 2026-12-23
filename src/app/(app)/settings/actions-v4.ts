"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { estDemo } from "@/lib/auth/roles";
import { estCouleurV4, type CouleurV4Id } from "@/lib/accent-v4";
import { estThemeV4, nettoyerPrenom, type ThemeV4 } from "@/lib/reglages-v4";
import { creerCompteEpargne } from "@/lib/accounts/create";
import { lireMontant } from "@/lib/montant";
import { reaffecterPuisSupprimer, usagesCategorie } from "@/lib/categories";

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

const ALERTES = ["alerte_tresorerie", "rappel_saisie", "notif_apres_achat", "notif_entree"] as const;
export type AlerteV4 = (typeof ALERTES)[number];

export async function changerAlerteV4(alerte: AlerteV4, active: boolean): Promise<Reponse> {
  return ALERTES.includes(alerte) && typeof active === "boolean" ? enregistrer({ [alerte]: active }) : { erreur: ECHEC };
}

// « Compter mon rythme de dépense » (migration 0036, étape E). Le layout
// revalidé refait l'accueil : les jours restants suivent tout de suite.
export async function changerRythmeV4(actif: boolean): Promise<Reponse> {
  return typeof actif === "boolean" ? enregistrer({ rythme_depense: actif }) : { erreur: ECHEC };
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

// ---------------------------------------------------------------------------
// Catégories et libellés rapides : mêmes règles que l'ancienne page (noms de
// catégories uniques sans tenir compte de la casse, réaffectation avant
// suppression ; un libellé rapide remplit libellé, type et catégorie). La
// feuille d'ajout, lue par la mise en page, les relit.

async function connecte() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

function relu(error: { code?: string } | null, quoi: string): Reponse {
  if (error) {
    console.error(`[réglages V4] ${quoi}`, error);
    // 23505 : index unique (categories_user_name_uniq).
    return { erreur: error.code === "23505" ? "Une catégorie porte déjà ce nom." : ECHEC };
  }
  revalidatePath("/", "layout");
  return {};
}

const nomSaisi = (formData: FormData) => String(formData.get("nom") ?? "").trim();

export async function creerCategorieV4(formData: FormData): Promise<Reponse> {
  const nom = nomSaisi(formData);
  if (!nom) return { erreur: "Tape un nom." };
  const { supabase, user } = await connecte();
  if (!user) return { erreur: ECHEC };
  const { error } = await supabase.from("categories").insert({ user_id: user.id, name: nom });
  return relu(error, "catégorie non créée");
}

export async function renommerCategorieV4(id: string, formData: FormData): Promise<Reponse> {
  const nom = nomSaisi(formData);
  if (!nom) return { erreur: "Tape un nom." };
  const { supabase, user } = await connecte();
  if (!user || typeof id !== "string") return { erreur: ECHEC };
  const { error } = await supabase
    .from("categories")
    .update({ name: nom, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);
  return relu(error, "catégorie non renommée");
}

/** Combien d'éléments la suppression va réaffecter. */
export async function usagesCategorieV4(id: string): Promise<{ usages?: number; erreur?: string }> {
  const { supabase, user } = await connecte();
  if (!user || typeof id !== "string") return { erreur: ECHEC };
  return { usages: await usagesCategorie(supabase, id) };
}

/** `vers` : la catégorie qui reprend ses éléments, ou null (« Aucune catégorie »). */
export async function supprimerCategorieV4(id: string, vers: string | null): Promise<Reponse> {
  const { supabase, user } = await connecte();
  if (!user || typeof id !== "string" || (vers !== null && typeof vers !== "string") || vers === id) return { erreur: ECHEC };
  const echec = await reaffecterPuisSupprimer(supabase, user.id, id, vers || null);
  if (echec) return { erreur: "Pas supprimée. Retente dans un instant." };
  revalidatePath("/", "layout");
  return {};
}

function lireLibelle(formData: FormData) {
  return {
    label: String(formData.get("libelle") ?? "").trim(),
    type: formData.get("type") === "income" ? "income" : "expense",
    category_id: formData.get("categorie") ? String(formData.get("categorie")) : null,
  };
}

export async function creerLibelleV4(formData: FormData): Promise<Reponse> {
  const libelle = lireLibelle(formData);
  if (!libelle.label) return { erreur: "Tape un libellé." };
  const { supabase, user } = await connecte();
  if (!user) return { erreur: ECHEC };
  // Le nouveau libellé se place en fin de liste.
  const { data: dernier } = await supabase
    .from("quick_labels")
    .select("position")
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase
    .from("quick_labels")
    .insert({ user_id: user.id, ...libelle, position: (dernier?.position ?? 0) + 1 });
  return relu(error, "libellé non créé");
}

export async function modifierLibelleV4(id: string, formData: FormData): Promise<Reponse> {
  const libelle = lireLibelle(formData);
  if (!libelle.label) return { erreur: "Tape un libellé." };
  const { supabase, user } = await connecte();
  if (!user || typeof id !== "string") return { erreur: ECHEC };
  const { error } = await supabase
    .from("quick_labels")
    .update({ ...libelle, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);
  return relu(error, "libellé non modifié");
}

export async function supprimerLibelleV4(id: string): Promise<Reponse> {
  const { supabase, user } = await connecte();
  if (!user || typeof id !== "string") return { erreur: ECHEC };
  const { error } = await supabase.from("quick_labels").delete().eq("id", id).eq("user_id", user.id);
  return relu(error, "libellé non supprimé");
}
