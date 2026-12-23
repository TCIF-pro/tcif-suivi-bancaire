import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { doitChangerMotDePasse, voitInterfaceV4 } from "@/lib/auth/roles";
import { LONGUEUR_MIN_MOT_DE_PASSE } from "@/lib/auth/mot-de-passe";
import { signOut } from "../../(app)/actions";
import { ECRAN_LIBRE, LIEN_BAS, rang } from "../formes-v4";
import { ChangerMotDePasseForm } from "./ChangerMotDePasseForm";

// Deux façons d'arriver ici : une première connexion avec un mot de passe
// provisoire (le proxy y ramène tant qu'il n'est pas changé), ou le lien d'un
// email de réinitialisation. Seul le texte d'accueil diffère.
export default async function ChangerMotDePassePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const premiereConnexion = doitChangerMotDePasse(user);
  const titre = premiereConnexion ? "Bienvenue" : "Nouveau mot de passe";
  const phrase = premiereConnexion
    ? "Tu t'es connecté avec un mot de passe provisoire. Choisis le tien pour accéder à l'app."
    : `Choisis un nouveau mot de passe pour ${user.email}.`;

  // Compte V4 : la même page, habillée comme la connexion V4.
  if (voitInterfaceV4(user)) {
    return (
      <div className={ECRAN_LIBRE}>
        <span className="v4-monte v4-chiffres pt-14 text-[40px] ecran-bas:pt-4 sm:pt-0">TCIF</span>
        <div className="v4-monte mt-6" style={rang(1)}>
          <h1 className="text-[28px] font-semibold leading-tight">{titre}</h1>
          <p className="mt-2 text-[15px] leading-snug break-words text-v4-discret">{phrase}</p>
          <ChangerMotDePasseForm longueurMin={LONGUEUR_MIN_MOT_DE_PASSE} v4 />
        </div>
        <form action={signOut} className="mt-auto flex justify-center pt-8">
          <button type="submit" className={LIEN_BAS}>
            Se déconnecter
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-7 shadow-card sm:p-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
        {titre}
      </h1>
      <p className="mt-2 text-sm text-muted">
        {phrase}
      </p>

      <ChangerMotDePasseForm longueurMin={LONGUEUR_MIN_MOT_DE_PASSE} />

      <form action={signOut} className="mt-4">
        <button type="submit" className="text-sm font-medium text-muted hover:text-foreground">
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
