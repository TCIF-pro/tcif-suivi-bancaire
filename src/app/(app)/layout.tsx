import Link from "next/link";
import { redirect } from "next/navigation";
import { comptesV4, createClient, donneesAjoutV4, utilisateurConnecte } from "@/lib/supabase/server";
import { BottomNav } from "./components/BottomNav";
import { SideNav } from "./components/SideNav";
import { SignOutButton } from "./components/SignOutButton";
import { ThemeToggle } from "./components/ThemeToggle";
import { NavIcon } from "./components/NavIcon";
import { BarreV4, LigneDuHautV4, MenuV4 } from "./components/NavigationV4";
import { AjoutV4 } from "./components/AjoutV4";
import { doitChangerMotDePasse, estAdmin, estDemo, jamaisSuspendu, voitInterfaceV4 } from "@/lib/auth/roles";
import { gocardlessConfigure } from "@/lib/abonnement/gocardless";
import {
  doitSouscrire,
  enEssai,
  finEssai,
  jourDeBlocage,
  situationImpaye,
  type LigneAbonnement,
  type StatutAbonnement,
} from "@/lib/abonnement/regles";
import { daysBetween, jourAParis, todayDateString } from "@/lib/dates";
import { formatDateLong } from "@/lib/format";
import { TutorielBienvenue } from "./components/TutorielBienvenue";
import { BandeauInstallation } from "./components/installation/BandeauInstallation";
import { signOut } from "./actions";
import { bandeauEssai, bandeauImpaye } from "@/lib/abonnement-v4";
import { BandeauV4 } from "./components/BandeauV4";


// Deuxième vérification de session, en plus du middleware : même si le
// middleware laissait passer une requête par erreur, aucune page sous ce
// layout ne peut s'afficher sans utilisateur connecté.
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const user = await utilisateurConnecte();

  if (!user) {
    redirect("/login");
  }

  // Simple lecture pour savoir quelle icône afficher / quelle valeur
  // proposer au toggle — le layout racine (src/app/layout.tsx) fait la même
  // requête pour poser la classe `dark` sur <html>, donc pas de nouvelle
  // source de vérité, juste une deuxième lecture du même réglage.
  // Lues en parallèle. L'abonnement seulement là où GoCardless est configuré,
  // et jamais pour les comptes qui ne sont jamais suspendus.
  const avecAbonnement = gocardlessConfigure() && !jamaisSuspendu(user);
  const [{ data: settings }, { data: abonnement, error: erreurAbonnement }] = await Promise.all([
    supabase.from("user_settings").select("theme, tutoriel_vu_le").single(),
    avecAbonnement
      ? supabase.from("abonnements").select("statut, impaye_depuis, acces_jusqu_au").maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  // Abonnement obligatoire : sans abonnement en cours, l'écran « Choisis ton
  // abonnement » remplace l'app. Si la lecture échoue (migration 0030
  // absente, panne), on laisse passer plutôt que de bloquer tout le monde.
  if (erreurAbonnement) {
    console.error("[abonnement] lecture impossible, accès laissé ouvert", erreurAbonnement);
  } else if (
    doitSouscrire(abonnement as LigneAbonnement | null, {
      configure: avecAbonnement,
      exempte: false, // déjà exclus par `avecAbonnement`
      aujourdhui: jourAParis(),
      inscription: user.created_at,
    })
  ) {
    redirect("/abonnement");
  }
  const impaye = situationImpaye(
    abonnement ? { statut: abonnement.statut as StatutAbonnement, impaye_depuis: abonnement.impaye_depuis } : null,
  );
  // Essai sans RIB : jours restants pour le bandeau « Ajouter mon RIB ».
  const joursEssai =
    avecAbonnement && !erreurAbonnement && !abonnement && enEssai(user.created_at, jourAParis())
      ? daysBetween(jourAParis(), finEssai(user.created_at))
      : null;
  const theme: "light" | "dark" = settings?.theme === "dark" ? "dark" : "light";

  // Tutoriel de bienvenue : une seule fois par compte, à la première vraie
  // arrivée dans l'app.
  // - `=== null` et non « faux » : si la migration 0018 n'est pas appliquée, la
  //   lecture échoue et `settings` est vide. Le tutoriel doit alors rester
  //   caché, pas s'afficher chez tout le monde.
  // - jamais pour l'admin, jamais pour le compte démo, qui a son propre bandeau ;
  // - jamais avant le changement du mot de passe provisoire. Le proxy bloque
  //   déjà toutes les pages dans ce cas, c'est une précaution de plus.
  const afficherTutoriel =
    settings !== null &&
    settings.tutoriel_vu_le === null &&
    !estAdmin(user) &&
    !estDemo(user) &&
    !doitChangerMotDePasse(user);

  // Nouvelle interface (V4) : même adresse, autre cadre. Les écrans pas encore
  // refaits s'y affichent tels quels, habillés des couleurs neutres V4
  // (globals.css). Sans le marqueur, le cadre actuel ne change pas.
  const v4 = voitInterfaceV4(user);
  // V4 : le premier lancement (chantier 9) remplace le tutoriel, sur sa page à lui.
  if (afficherTutoriel && v4) redirect("/bienvenue");

  return (
    // Une seule mise en page pour tous les écrans, deux bascules seulement :
    // - sous 768 px (`md`) : en-tête léger en haut, barre de navigation en bas
    // - à partir de 768 px : menu latéral à gauche, plus de barre du bas
    // `v4-recule` : l'écran qui recule derrière une feuille V4 (globals.css),
    // sans effet hors V4.
    <div className={`v4-recule flex min-h-full flex-1 ${v4 ? "v4-fond-points md:gap-5 md:p-6" : "bg-background"}`}>
      {v4 ? (
        // Comptes du menu : lus seulement pour la V4, sans attendre (le menu
        // les affiche dès qu'ils arrivent).
        <MenuV4 deconnexion={<SignOutButton />} comptes={comptesV4(todayDateString())} />
      ) : (
        <SideNav
          themeToggle={<ThemeToggle theme={theme} />}
          signOutButton={<SignOutButton />}
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {v4 ? (
          <LigneDuHautV4 deconnexion={<SignOutButton compact />} />
        ) : (
          <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-2 md:hidden">
            <span className="font-display text-lg font-bold tracking-tight text-foreground">
              TCIF
            </span>

            {/* Réglages n'est pas dans la barre du bas (la place y est prise par
                le « + ») : on l'atteint d'ici. */}
            <div className="flex items-center gap-1">
              <Link
                href="/settings"
                aria-label="Réglages"
                title="Réglages"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-muted"
              >
                <NavIcon name="settings" />
              </Link>
              <ThemeToggle theme={theme} />
              <SignOutButton compact />
            </div>
          </header>
        )}

        {/* Téléphone seulement, tant que TCIF n'est pas installée. */}
        <BandeauInstallation />

        {/* Bandeau permanent du compte démo : le visiteur sait que ce qu'il
            voit est fictif et partagé, et qu'il peut en sortir. */}
        {estDemo(user) && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-accent/30 bg-accent/10 px-4 py-2 text-center text-xs font-medium text-foreground">
            <span>
              Compte de démonstration : données fictives, remises à zéro chaque nuit.
            </span>
            <form action={signOut}>
              <button type="submit" className="font-semibold text-accent underline underline-offset-2">
                Quitter la démo
              </button>
            </form>
          </div>
        )}

        {/* V4 : mêmes bandeaux, textes du chantier 9 (lib/abonnement-v4.ts). */}
        {v4 && joursEssai !== null && <BandeauV4 texte={bandeauEssai(joursEssai)} lien="/abonnement" action="Ajouter mon RIB" />}
        {v4 && impaye && (
          <BandeauV4 alerte texte={bandeauImpaye(impaye, abonnement!.impaye_depuis as string)} lien="/abonnement-impaye" action="Régler ça" />
        )}

        {!v4 && joursEssai !== null && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-accent/30 bg-accent/10 px-4 py-2 text-center text-xs font-medium text-foreground">
            <span>
              Essai gratuit : encore {joursEssai} jour{joursEssai > 1 ? "s" : ""}.
            </span>
            <Link href="/abonnement" className="font-semibold text-accent underline underline-offset-2">
              Ajouter mon RIB
            </Link>
          </div>
        )}

        {/* Bandeau d'impayé, jusqu'à la suspension (ensuite le proxy envoie
            directement sur l'écran d'impayé). Disparaît dès que le paiement
            passe ou qu'un nouveau mandat est signé. */}
        {!v4 && impaye && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-danger/30 bg-danger-bg px-4 py-2 text-center text-xs font-medium text-danger"
          >
            <span>
              {impaye === "paiement"
                ? "Ton dernier prélèvement n'est pas passé."
                : "Ton mandat de prélèvement n'est plus valable."}{" "}
              Accès suspendu le {formatDateLong(jourDeBlocage(abonnement!.impaye_depuis as string))} sans
              régularisation.
            </span>
            <Link href="/abonnement-impaye" className="font-semibold underline underline-offset-2">
              Régulariser
            </Link>
          </div>
        )}

        {/* `pb-36` sur téléphone : la barre du bas est en `fixed`, sans cette
            marge le dernier élément de chaque page passerait dessous. */}
        <main className={`flex-1 px-4 pt-5 md:pb-10 ${v4 ? "pb-32 md:px-2 md:pt-2" : "pb-36 md:px-8 md:pt-8"}`}>
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>

        {v4 ? (
          <>
            <BarreV4 />
            {/* Feuille « Ajouter une dépense », ouverte par le « + », le menu
                et l'accueil. Mêmes comptes que le menu (lus une fois), plus
                catégories et libellés rapides ; rien n'est attendu ici. */}
            <AjoutV4 comptes={comptesV4(todayDateString())} donnees={donneesAjoutV4()} />
          </>
        ) : (
          <BottomNav />
        )}

        {afficherTutoriel && <TutorielBienvenue />}
      </div>
    </div>
  );
}
