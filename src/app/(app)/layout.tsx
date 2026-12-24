import { redirect } from "next/navigation";
import { comptesV4, createClient, donneesAjoutV4, utilisateurConnecte } from "@/lib/supabase/server";
import { SignOutButton } from "./components/SignOutButton";
import { BarreV4, LigneDuHautV4, MenuV4 } from "./components/NavigationV4";
import { AjoutV4 } from "./components/AjoutV4";
import { doitChangerMotDePasse, estAdmin, estDemo, jamaisSuspendu } from "@/lib/auth/roles";
import { gocardlessConfigure } from "@/lib/abonnement/gocardless";
import {
  doitSouscrire,
  enEssai,
  finEssai,
  situationImpaye,
  type LigneAbonnement,
  type StatutAbonnement,
} from "@/lib/abonnement/regles";
import { daysBetween, jourAParis, todayDateString } from "@/lib/dates";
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

  // Lus en parallèle : le tutoriel vu, et l'abonnement seulement là où
  // GoCardless est configuré, jamais pour les comptes jamais suspendus.
  const avecAbonnement = gocardlessConfigure() && !jamaisSuspendu(user);
  const [{ data: settings }, { data: abonnement, error: erreurAbonnement }] = await Promise.all([
    supabase.from("user_settings").select("tutoriel_vu_le").single(),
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

  // Le premier lancement (chantier 9) remplace l'ancien tutoriel, sur sa page à lui.
  if (afficherTutoriel) redirect("/bienvenue");

  return (
    // Sous 768 px (`md`) : ligne du haut et barre du bas ; à partir de 768 px,
    // menu à gauche. `v4-recule` : l'écran qui recule derrière une feuille V4
    // (globals.css).
    <div className="v4-recule v4-fond-points flex min-h-full flex-1 md:gap-5 md:p-6">
      {/* Comptes du menu : lus sans attendre (le menu les affiche dès qu'ils arrivent). */}
      <MenuV4 deconnexion={<SignOutButton />} comptes={comptesV4(todayDateString())} />

      <div className="flex min-w-0 flex-1 flex-col">
        <LigneDuHautV4 deconnexion={<SignOutButton compact />} />

        {/* Téléphone seulement, tant que TCIF n'est pas installée. */}
        <BandeauInstallation />

        {/* Compte démo : le visiteur sait que ce qu'il voit est fictif et
            partagé, et qu'il peut en sortir. */}
        {estDemo(user) && (
          <BandeauV4 texte="Compte de démonstration : données fictives, remises à zéro chaque nuit.">
            <form action={signOut}>
              <button type="submit" className="v4-appui font-semibold underline underline-offset-2">
                Quitter la démo
              </button>
            </form>
          </BandeauV4>
        )}

        {/* Textes du chantier 9 (lib/abonnement-v4.ts). L'impayé dure jusqu'à
            la suspension (ensuite le proxy envoie sur l'écran d'impayé). */}
        {joursEssai !== null && <BandeauV4 texte={bandeauEssai(joursEssai)} lien="/abonnement" action="Ajouter mon RIB" />}
        {impaye && (
          <BandeauV4 alerte texte={bandeauImpaye(impaye, abonnement!.impaye_depuis as string)} lien="/abonnement-impaye" action="Régler ça" />
        )}

        {/* `pb-32` sur téléphone : la barre du bas est en `fixed`, sans cette
            marge le dernier élément de chaque page passerait dessous. */}
        <main className="flex-1 px-4 pt-5 pb-32 md:px-2 md:pt-2 md:pb-10">
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>

        <BarreV4 />
        {/* Feuille « Ajouter une dépense », ouverte par le « + », le menu et
            l'accueil. Mêmes comptes que le menu (lus une fois), plus catégories
            et libellés rapides ; rien n'est attendu ici. */}
        <AjoutV4 comptes={comptesV4(todayDateString())} donnees={donneesAjoutV4()} />
      </div>
    </div>
  );
}
