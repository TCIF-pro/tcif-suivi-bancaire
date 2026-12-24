import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { estAccesSuspendu } from "@/lib/auth/roles";
import { accesJusquAuImpaye } from "@/lib/abonnement-v4";
import { situationImpaye, type StatutAbonnement } from "@/lib/abonnement/regles";
import { changerSuspension } from "@/lib/abonnement/suspension";
import { EcranAbonnementV4 } from "../abonnement/EcranAbonnementV4";

// Écran d'impayé. Deux façons d'y arriver :
// - accès suspendu (7 jours après le premier impayé) : le proxy y ramène
//   toutes les pages, sans menu ;
// - avant la suspension, par le bandeau de l'app ou le lien des emails.
// Rien n'est supprimé : tout revient dès que le paiement passe ou qu'un
// nouveau mandat est signé (le webhook GoCardless lève la suspension).
export default async function AbonnementImpayePage({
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
    .select("statut, impaye_depuis")
    .eq("user_id", user.id)
    .maybeSingle();
  const situation = situationImpaye(
    ligne ? { statut: ligne.statut as StatutAbonnement, impaye_depuis: ligne.impaye_depuis } : null,
  );
  const suspendu = estAccesSuspendu(user);

  if (!situation) {
    // Suspendu sans impayé : le webhook a réglé l'impayé mais n'a pas pu lever
    // la suspension. On la lève ici plutôt que de laisser la personne bloquée.
    if (suspendu) await changerSuspension(createAdminClient(), user.id, false);
    if (abonnement !== "signe") redirect("/dashboard");
  }

  // L'écran de la maquette 18 (chantier 9).
  return (
    <EcranAbonnementV4
      cas={abonnement === "signe" || !situation ? "signe" : suspendu ? `pause-${situation}` : situation}
      dates={{ accesJusquAu: ligne?.impaye_depuis ? accesJusquAuImpaye(ligne.impaye_depuis) : null }}
      depuis="/abonnement-impaye"
      erreur={erreur === "abonnement"}
    />
  );
}
