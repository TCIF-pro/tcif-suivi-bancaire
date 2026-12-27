import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { phrasePrix } from "@/lib/abonnement/regles";
import { BoutonDemo } from "@/components/BoutonDemo";
import { BandeauNavigateurIntegre } from "@/components/NavigateurIntegre";
import { ECRAN_LIBRE, LIEN_BAS, rang } from "../../formes-v4";
import { inscriptionsOuvertes } from "./actions";
import { FormulaireInscription, FormulaireRenvoi } from "./Formulaires";

export const metadata: Metadata = { title: "Créer un compte - TCIF" };

interface PageInscriptionProps {
  searchParams: Promise<{ lien?: string; renvoyer?: string }>;
}

// En bas de chaque écran : le retour à la connexion, toute la ligne cliquable.
function DejaUnCompte() {
  return (
    <Link href="/login" className={`${LIEN_BAS} mt-auto gap-1 pt-8`}>
      Déjà un compte ?<span className="font-semibold text-v4-encre">Se connecter</span>
    </Link>
  );
}

// Inscription en libre-service (V3, phase 2), en V4 comme la connexion. Tant
// que l'interrupteur INSCRIPTIONS_OUVERTES n'est pas activé (prod, avant la
// validation des pages légales), la page annonce l'ouverture prochaine et
// oriente vers la démo.
export default async function PageInscription({ searchParams }: PageInscriptionProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  if (!(await inscriptionsOuvertes())) {
    return (
      <div className={ECRAN_LIBRE}>
        <span className="v4-monte v4-chiffres pt-14 text-[40px] ecran-bas:pt-4 sm:pt-0">TCIF</span>
        <BandeauNavigateurIntegre className="mt-6" />
        <div className="v4-monte mt-6 flex flex-col" style={rang(1)}>
          <h1 className="text-[28px] font-semibold leading-tight">Les inscriptions ouvrent très bientôt</h1>
          <p className="mt-2 text-[15px] leading-snug text-v4-discret">
            {"TCIF s'ouvre à tout le monde dans quelques semaines. En attendant, découvre l'app avec la démo : un compte rempli de données fictives, sans inscription."}
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <BoutonDemo />
          </div>
          <p className="mt-6 px-1 text-sm text-v4-discret">
            {"Une question ? Écris à "}
            <a href="mailto:contact@tcif-pro.fr" className="font-semibold text-v4-encre underline underline-offset-2">
              contact@tcif-pro.fr
            </a>
          </p>
        </div>
        <DejaUnCompte />
      </div>
    );
  }

  const { lien, renvoyer } = await searchParams;
  const renvoi = lien === "expire" || !!renvoyer;

  return (
    <div className={ECRAN_LIBRE}>
      <span className="v4-monte v4-chiffres pt-14 text-[40px] ecran-bas:pt-4 sm:pt-0">TCIF</span>
      <BandeauNavigateurIntegre className="mt-6" />
      <div className="v4-monte mt-6" style={rang(1)}>
        <h1 className="text-[28px] font-semibold leading-tight">
          {renvoi ? (lien === "expire" ? "Ce lien a expiré" : "Confirme ton adresse") : "Créer un compte"}
        </h1>
        <p className="mt-2 text-[15px] leading-snug text-v4-discret">
          {renvoi
            ? lien === "expire"
              ? "Les liens de confirmation ne sont valables que peu de temps. Indique ton adresse : on t'en envoie un nouveau."
              : "Indique l'adresse de ton compte : on t'envoie un nouveau lien pour l'activer."
            : phrasePrix()}
        </p>
        <div className="mt-6">{renvoi ? <FormulaireRenvoi /> : <FormulaireInscription />}</div>
      </div>
      <DejaUnCompte />
    </div>
  );
}
