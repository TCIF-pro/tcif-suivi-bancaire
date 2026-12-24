import { createClient } from "@/lib/supabase/server";
import { estDemo } from "@/lib/auth/roles";
import { EnTeteRetour } from "@/components/v4/Enregistrement";
import { IndisponibleEnDemo } from "../components/IndisponibleEnDemo";
import { PAGE } from "../settings/formes-v4";
import { LONGUEUR_MAX_MESSAGE, LONGUEUR_MAX_SUJET } from "./limites";
import { SupportForm } from "./SupportForm";

// Contacter le support (V4). On y arrive par « Aide et support » des Réglages
// ou par « Contacter le support » du menu PC.
export default async function SupportPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className={PAGE}>
      <EnTeteRetour retour="/settings" nomRetour="Réglages" titre="Contacter le support" />
      {estDemo(user) ? (
        <IndisponibleEnDemo raison="Tous les visiteurs de la démo partagent le même compte : le support n'y est pas ouvert." />
      ) : (
        <SupportForm
          email={user?.email ?? ""}
          longueurMaxSujet={LONGUEUR_MAX_SUJET}
          longueurMaxMessage={LONGUEUR_MAX_MESSAGE}
        />
      )}
    </div>
  );
}
