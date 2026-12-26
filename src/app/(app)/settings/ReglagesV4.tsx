import { cookies, headers } from "next/headers";
import { createClient, utilisateurConnecte } from "@/lib/supabase/server";
import { estAdmin, estDemo, estGratuitAVie, voitApplePay } from "@/lib/auth/roles";
import { gocardlessConfigure } from "@/lib/abonnement/gocardless";
import { enEssai, finEssai, premierPrelevementPrevu, type StatutAbonnement } from "@/lib/abonnement/regles";
import { etatBlocAbonnement } from "@/lib/abonnement-v4";
import { daysBetween, jourAParis, todayDateString } from "@/lib/dates";
import { parseAccountKind } from "@/lib/accounts/balance";
import { rythmeDuCompte } from "@/lib/runway/compte";
import { couleurChoisieV4 } from "@/lib/accent-v4";
import { COOKIE_CACHE_MONTANTS, initialeProfil, themeDuCompte } from "@/lib/reglages-v4";
import { SEUIL_ALERTE_JOURS } from "@/lib/alertes/tresorerie";
import { JOURS_AVANT_RAPPEL } from "@/lib/alertes/rappel";
import { Bloc, EcranDeChargement } from "@/components/Squelette";
import { SeDeconnecterConfirme } from "../components/SignOutButton";
import { BlocAbonnementV4 } from "./components/AbonnementV4";
import { PageReglagesV4 } from "./PageReglagesV4";
import { CARTE_SECTION, ENTETE_SECTION, GRILLE, PAGE } from "./formes-v4";

// Réglages de la V4 (chantier 8) : ce que la page lit, côté serveur. Chaque
// réglage récent est lu à part (comme l'ancienne page) : si une migration
// manque, seule sa lecture échoue et le reste s'affiche.

export async function ReglagesV4({ abonnementSigne }: { abonnementSigne: boolean }) {
  const [supabase, user] = await Promise.all([createClient(), utilisateurConnecte()]);
  if (!user) return null;
  const demo = estDemo(user);
  const avecApplePay = voitApplePay(user);
  // Abonnement TCIF : seulement là où GoCardless est configuré, jamais pour la démo.
  const avecAbonnement = gocardlessConfigure() && !demo;
  const aujourdhui = jourAParis();

  const [
    { data: v4 },
    { data: actuel },
    { data: alertes },
    { data: comptes },
    { data: categories },
    { data: libelles },
    { data: cle },
    { data: notifAchat },
    { data: ligneAbonnement },
    { data: reglageRythme },
    { data: courants },
    { data: notifEntree },
    { count: entreesAConfirmer },
  ] = await Promise.all([
    supabase.from("user_settings").select("theme_v4, couleur_v4").maybeSingle(),
    supabase.from("user_settings").select("theme, accent_color, accent_teinte").maybeSingle(),
    supabase.from("user_settings").select("alerte_tresorerie, rappel_saisie").maybeSingle(),
    supabase.from("accounts").select("id, name").eq("is_archived", false).order("created_at", { ascending: true }),
    supabase.from("categories").select("id, name").eq("is_archived", false).order("created_at", { ascending: true }),
    supabase.from("quick_labels").select("id, label, type, category_id").order("position", { ascending: true }),
    avecApplePay ? supabase.from("apple_pay_cles").select("user_id").maybeSingle() : Promise.resolve({ data: null }),
    avecApplePay ? supabase.from("user_settings").select("notif_apres_achat").maybeSingle() : Promise.resolve({ data: null }),
    avecAbonnement
      ? supabase.from("abonnements").select("statut, impaye_depuis, acces_jusqu_au").maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("user_settings").select("rythme_depense").maybeSingle(),
    supabase
      .from("accounts")
      .select("id, name, kind, starting_balance, starting_balance_date")
      .eq("kind", "checking")
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    // « Argent à confirmer » (0037, étape F) : lu à part, seulement si une entrée « Me demander » existe.
    supabase.from("user_settings").select("notif_entree").maybeSingle(),
    supabase.from("subscriptions").select("id", { count: "exact", head: true }).eq("is_active", true).eq("confirmer", true),
  ]);

  // Le rythme de chaque compte courant, allumé ou non : la phrase des
  // Réglages montre ce que l'interrupteur changerait.
  const today = todayDateString();
  const rythmes = await Promise.all(
    (courants ?? []).map(async (c) => ({ nom: c.name, rythme: await rythmeDuCompte(supabase, { ...c, kind: parseAccountKind(c.kind) }, today) })),
  );

  const prenom = typeof user.user_metadata?.prenom === "string" && user.user_metadata.prenom ? user.user_metadata.prenom : null;
  const email = user.email ?? "";
  const admin = estAdmin(user);

  return (
    <PageReglagesV4
      profil={{
        prenom,
        email,
        initiale: initialeProfil(prenom, email),
        gratuitAVie: estGratuitAVie(user),
        modifiable: !demo,
      }}
      // Hors iPhone (PC, Android), la carte seulement une fois Apple Pay
      // installé, pour gérer ses cartes (décision de Tom) : il ne s'installe
      // que depuis un iPhone.
      applePay={avecApplePay && (cle || /iPhone/.test((await headers()).get("user-agent") ?? "")) ? { installe: Boolean(cle) } : null}
      theme={themeDuCompte(v4?.theme_v4, actuel?.theme)}
      couleur={couleurChoisieV4(v4?.couleur_v4, actuel?.accent_color, actuel?.accent_teinte)}
      cacheMontants={(await cookies()).get(COOKIE_CACHE_MONTANTS)?.value === "1"}
      // Pas d'alertes pour la démo : elle est partagée et n'a pas de vraie boîte mail.
      alertes={
        demo
          ? null
          : {
              alerteTresorerie: alertes?.alerte_tresorerie !== false,
              rappelSaisie: alertes?.rappel_saisie !== false,
              // L'interrupteur n'existe que si Apple Pay est installé.
              apresAchat: cle ? notifAchat?.notif_apres_achat !== false : undefined,
              // L'interrupteur n'existe que s'il y a une entrée « Me demander ».
              argentAConfirmer: entreesAConfirmer ? notifEntree?.notif_entree !== false : undefined,
              seuilJours: SEUIL_ALERTE_JOURS,
              joursRappel: JOURS_AVANT_RAPPEL,
            }
      }
      // Sans la migration 0036 (lecture en échec), pas de section « Calcul ».
      rythme={
        reglageRythme
          ? {
              actif: reglageRythme.rythme_depense === true,
              comptes: rythmes.flatMap((r) => (r.rythme ? [{ nom: r.nom, rythme: r.rythme }] : [])),
            }
          : null
      }
      organisation={{
        comptes: (comptes ?? []).map((c) => ({ id: c.id, nom: c.name })),
        categories: categories ?? [],
        libelles: (libelles ?? []).map((l) => ({ id: l.id, label: l.label, type: l.type, categoryId: l.category_id })),
      }}
      admin={admin}
      // Pas pour l'admin (seul accès à /admin) ni pour la démo (partagée).
      supprimable={!admin && !demo}
      // Gratuit à vie : la phrase de Mon compte suffit (PageReglagesV4).
      abonnement={
        avecAbonnement && !estGratuitAVie(user) ? (
          <BlocAbonnementV4
            etat={etatBlocAbonnement(
              ligneAbonnement
                ? { statut: ligneAbonnement.statut as StatutAbonnement, impaye_depuis: ligneAbonnement.impaye_depuis }
                : null,
              { enEssai: enEssai(user.created_at, aujourdhui), vientDeSigner: abonnementSigne },
            )}
            dates={{
              jours: daysBetween(aujourdhui, finEssai(user.created_at)),
              premier: premierPrelevementPrevu(user.created_at, aujourdhui),
              accesJusquAu: ligneAbonnement?.statut === "annule" ? (ligneAbonnement.acces_jusqu_au ?? null) : null,
            }}
          />
        ) : null
      }
      deconnexion={<SeDeconnecterConfirme />}
    />
  );
}

/** Squelette de la page, pendant le chargement (loading.tsx) : les mêmes formes. */
export function SqueletteReglagesV4({ className = "" }: { className?: string }) {
  return (
    <EcranDeChargement quoi="des réglages" className={`${PAGE} ${className}`}>
      <div className="hidden items-end justify-between px-1 pt-1.5 lg:flex">
        <span className="text-[32px] font-semibold tracking-[-0.01em]">Réglages</span>
        <Bloc className="squircle-sm h-11 w-32" />
      </div>
      <Bloc className="squircle h-[84px] lg:hidden" />
      <div className={GRILLE}>
        {[3, 4].map((lignes, i) => (
          <div key={i} className="flex flex-col">
            <div className={ENTETE_SECTION}>
              <Bloc className="h-2.5 w-24" />
            </div>
            <div className={CARTE_SECTION}>
              {Array.from({ length: lignes }, (_, j) => (
                <div key={j} className="flex min-h-[60px] items-center gap-3">
                  <Bloc className="squircle-sm h-9 w-9 shrink-0" />
                  <Bloc className="h-4 w-32" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </EcranDeChargement>
  );
}
