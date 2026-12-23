import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { jamaisSuspendu, voitInterfaceV4 } from "@/lib/auth/roles";
import { gocardlessConfigure } from "@/lib/abonnement/gocardless";
import { doitSouscrire, finEssai, premierPrelevementPrevu, type LigneAbonnement } from "@/lib/abonnement/regles";
import { daysBetween, jourAParis } from "@/lib/dates";
import { formatDateLong } from "@/lib/format";
import { signOut } from "../../(app)/actions";
import { sAbonner } from "../../(app)/settings/abonnement-actions";
import { SupprimerMonCompte } from "../../(app)/settings/components/SupprimerMonCompte";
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

  // Compte V4 : l'écran de la maquette 18 (chantier 9), mêmes cas, mêmes actions.
  if (voitInterfaceV4(user)) {
    return (
      <EcranAbonnementV4
        cas={signe ? "signe" : essai ? "essai" : ligne ? "termine" : "fini"}
        dates={{ jours: essai ? daysBetween(jourAParis(), finEssai(user.created_at)) : 0, premier: premierPrelevement }}
        depuis="/abonnement"
        erreur={erreur === "abonnement"}
      />
    );
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7 shadow-card sm:p-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
        {essai ? "Ajoute ton RIB" : ligne ? "Ton abonnement est terminé" : "Ton essai gratuit est terminé"}
      </h1>

      {signe ? (
        <p className="mt-3 text-sm text-foreground">
          Mandat signé, merci ! GoCardless termine l&apos;activation, ça prend quelques secondes :{" "}
          <Link href="/dashboard" className="font-semibold text-accent hover:underline">
            ouvrir l&apos;app
          </Link>
          .
        </p>
      ) : (
        <>
          <p className="mt-3 text-sm text-muted">
            {essai
              ? "Pour continuer après ton essai gratuit. Une seule formule, sans engagement."
              : "Pour continuer à utiliser TCIF, abonne-toi. Tes données sont conservées. Une seule formule, sans engagement."}
          </p>
          <p className="mt-2 text-sm text-muted">
            TCIF est une petite app indépendante, sans publicité et sans revente de tes données :
            ton abonnement paie son fonctionnement.
          </p>

          <ul className="mt-5 flex flex-col gap-2 rounded-xl bg-background p-4 text-sm text-foreground">
            <li>
              <strong>0&nbsp;€ aujourd&apos;hui</strong>
            </li>
            {premierPrelevement ? (
              <>
                <li>Aucun prélèvement pendant l&apos;essai</li>
                <li>Premier prélèvement le {formatDateLong(premierPrelevement)}</li>
                <li>Ensuite 3,99&nbsp;€ par mois, par prélèvement SEPA</li>
              </>
            ) : (
              <li>3,99&nbsp;€ par mois, par prélèvement SEPA, dès la signature du mandat (sous quelques jours ouvrés)</li>
            )}
            <li>Résiliable à tout moment, depuis Réglages</li>
          </ul>

          {erreur === "abonnement" && (
            <p role="alert" className="mt-4 rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger">
              La page de signature du mandat n&apos;a pas pu être préparée. Réessaie dans un instant.
            </p>
          )}

          <form action={sAbonner.bind(null, "/abonnement")} className="mt-6">
            <button
              type="submit"
              className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-accent px-5 font-bold text-on-accent transition-opacity hover:opacity-90"
            >
              S&apos;abonner
            </button>
          </form>
          <p className="mt-3 text-xs text-muted">
            Tu saisis ton IBAN sur la page sécurisée de GoCardless, notre prestataire de paiement. TCIF
            n&apos;a jamais accès à tes coordonnées bancaires complètes.
          </p>
        </>
      )}

      <div className="mt-8 flex flex-col gap-4 border-t border-border pt-5">
        {essai && (
          <Link href="/dashboard" className="text-sm font-semibold text-accent hover:underline">
            Plus tard, revenir à l&apos;app
          </Link>
        )}
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Link href="/conditions" className="font-medium text-muted hover:text-foreground">
            Conditions
          </Link>
          <Link href="/confidentialite" className="font-medium text-muted hover:text-foreground">
            Confidentialité
          </Link>
          <a href="mailto:contact@tcif-pro.fr" className="font-medium text-muted hover:text-foreground">
            Écrire au support
          </a>
        </p>
        <form action={signOut}>
          <button type="submit" className="text-sm font-medium text-muted hover:text-foreground">
            Se déconnecter
          </button>
        </form>
        <SupprimerMonCompte />
      </div>
    </div>
  );
}
