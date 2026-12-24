import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { jamaisSuspendu } from "@/lib/auth/roles";
import { gocardlessConfigure } from "@/lib/abonnement/gocardless";
import { doitSouscrire, finEssai, premierPrelevementPrevu, type LigneAbonnement } from "@/lib/abonnement/regles";
import { daysBetween, jourAParis } from "@/lib/dates";
import { EcranAbonnementV4 } from "./EcranAbonnementV4";

export const metadata = { title: "Choisis ton abonnement - TCIF" };

// Écran « Choisis ton abonnement » : le layout de l'app y envoie tout compte
// sans abonnement en cours (voir doitSouscrire). Sans menu : seuls
// l'abonnement, les pages légales, la déconnexion et la suppression du compte
// restent accessibles.
export default async function ChoisisTonAbonnement({
  searchParams,
}: {
  searchParams: Promise<{ abonnement?: string; erreur?: string }>;
}) {
  const { abonnement, erreur } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: ligne } = await supabase
    .from("abonnements")
    .select("statut, impaye_depuis, acces_jusqu_au")
    .eq("user_id", user.id)
    .maybeSingle();
  const bloque = doitSouscrire(ligne as LigneAbonnement | null, {
    configure: gocardlessConfigure(),
    exempte: jamaisSuspendu(user),
    aujourdhui: jourAParis(),
    inscription: user.created_at,
  });
  // Essai sans RIB en cours : la page reste ouverte (bandeau « Ajouter mon
  // RIB »). Rien à souscrire (déjà abonné, exempté) : direction l'app.
  const essai = !ligne && gocardlessConfigure() && !jamaisSuspendu(user) && !bloque;
  if (!bloque && !essai) redirect("/dashboard");

  const signe = abonnement === "signe";
  const premierPrelevement = premierPrelevementPrevu(user.created_at, jourAParis());

  // L'écran de la maquette 18 (chantier 9).
  return (
    <EcranAbonnementV4
      cas={signe ? "signe" : essai ? "essai" : ligne ? "termine" : "fini"}
      dates={{ jours: essai ? daysBetween(jourAParis(), finEssai(user.created_at)) : 0, premier: premierPrelevement }}
      depuis="/abonnement"
      erreur={erreur === "abonnement"}
    />
  );
}
