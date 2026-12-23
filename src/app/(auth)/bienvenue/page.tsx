import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { comptesV4, createClient, donneesAjoutV4, utilisateurConnecte } from "@/lib/supabase/server";
import { voitApplePay, voitInterfaceV4 } from "@/lib/auth/roles";
import { chargerAbonnementsV4, rythmeTexte } from "@/lib/abonnements-v4";
import { comptePrincipal } from "@/lib/accueil-v4";
import { todayDateString } from "@/lib/dates";
import { montantV4 } from "@/lib/montant-v4";
import { BienvenueV4 } from "./BienvenueV4";

export const metadata = { title: "Bienvenue - TCIF" };

// Premier lancement de la V4 (chantier 9, étape B, maquette 17). Le layout de
// l'app y envoie un compte V4 qui n'a jamais fini le parcours (tutoriel_vu_le
// vide, voir (app)/layout.tsx) ; sans menu, comme la connexion.
// `?solde=1` : l'écran du solde seul, depuis la carte « Renseigne ton solde »
// de l'accueil.
export default async function BienvenuePage({ searchParams }: { searchParams: Promise<{ solde?: string }> }) {
  const user = await utilisateurConnecte();
  if (!user) redirect("/login");
  if (!voitInterfaceV4(user)) redirect("/dashboard");

  const { solde } = await searchParams;
  const seulSolde = solde === "1";
  const today = todayDateString();
  const [supabase, comptes, { categories }, entetes] = await Promise.all([createClient(), comptesV4(today), donneesAjoutV4(), headers()]);
  const principal = comptePrincipal(comptes);
  // Perso d'abord, puis les autres comptes courants dans leur ordre.
  const courants = comptes.filter((c) => c.kind === "checking").sort((a, b) => Number(b.id === principal?.id) - Number(a.id === principal?.id));
  const donnees = seulSolde ? null : await chargerAbonnementsV4(supabase, comptes);
  const prenom = typeof user.user_metadata?.prenom === "string" && user.user_metadata.prenom ? user.user_metadata.prenom : null;

  return (
    <BienvenueV4
      prenom={prenom}
      comptes={courants.map((c) => ({ id: c.id, nom: c.name }))}
      seulSolde={seulSolde}
      // L'écran Apple Pay : seulement sur iPhone, et si Apple Pay est ouvert pour le compte.
      applePay={voitApplePay(user) && /iPhone/.test(entetes.get("user-agent") ?? "")}
      abonnements={(donnees?.abonnements ?? []).map((a) => ({
        id: a.id,
        nom: a.nom,
        rythme: rythmeTexte(a),
        montant: `${a.entree ? "+" : ""}${montantV4(a.montant).chiffres} €`,
        entree: a.entree,
      }))}
      formulaire={{
        comptes: donnees?.comptes ?? [],
        categories,
        compteParDefaut: principal?.id ?? comptes[0]?.id ?? "",
        today,
      }}
    />
  );
}
