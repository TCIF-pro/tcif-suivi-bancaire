"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, use, useOptimistic } from "react";
import type { CompteV4 } from "@/lib/accueil-v4";
import { montantV4 } from "@/lib/montant-v4";
import { Bloc } from "@/components/Squelette";
import { cacherDeLAccueil } from "../actions";
import { ouvrirAjout } from "./AjoutV4";

// Navigation de la V4 (chantier 2, étape 4), choisie par la mise en page
// (app)/layout.tsx pour les comptes V4 seulement. Icônes et mesures des
// maquettes. « Accueil » plutôt que « Tableau de bord » : la pilule du bas
// déborderait sur un iPhone de 375 px.

const LIENS = [
  { href: "/dashboard", label: "Accueil", icone: "M3 9l7-5 7 5v8h-4v-5H7v5H3z" },
  { href: "/transactions", label: "Opérations", icone: "M4 6h12M4 10h12M4 14h8" },
  { href: "/subscriptions", label: "Abonnements", icone: "M15.5 7.5a6 6 0 1 0 .8 4.5M16 3v4.5h-4.5" },
  { href: "/invoices", label: "Factures", icone: "M5 3h7l3 3v11H5zM12 3v3h3" },
  {
    href: "/settings",
    label: "Réglages",
    icone: "M3 6h8M14 6h3M3 14h3M9 14h8M12.5 4.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zM7.5 12.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z",
  },
] as const;

type Lien = (typeof LIENS)[number];

function Icone({ d, taille = 20, epaisseur = 1.8 }: { d: string; taille?: number; epaisseur?: number }) {
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={epaisseur}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={d} />
    </svg>
  );
}

const PLUS = "M10 4v12M4 10h12";

function estActif(pathname: string, href: string) {
  return pathname.startsWith(href);
}

/** Téléphone : pilule flottante en bas (Accueil, Opérations, +, Abonnements, Factures). */
export function BarreV4() {
  const pathname = usePathname();
  const [accueil, operations, abonnements, factures] = LIENS;

  function lien({ href, label, icone }: Lien) {
    if (estActif(pathname, href)) {
      // Page active : pastille noire avec son nom. Mesuré en Geist : la pilule
      // la plus large (« Abonnements ») fait 371 px, elle tient sur un iPhone
      // de 390 px. Sous 380 px le nom est caché (le lecteur d'écran le lit).
      return (
        <Link
          key={href}
          href={href}
          aria-current="page"
          className="squircle-sm flex h-12 items-center gap-2 bg-v4-inverse px-3.5 text-sm font-semibold text-v4-sur-inverse"
        >
          <Icone d={icone} taille={18} />
          <span className="max-[379px]:sr-only">{label}</span>
        </Link>
      );
    }
    return (
      <Link
        key={href}
        href={href}
        aria-label={label}
        className="flex h-12 w-12 items-center justify-center text-v4-discret"
      >
        <Icone d={icone} />
      </Link>
    );
  }

  return (
    <nav
      aria-label="Navigation principale"
      // Détachée du bas de l'écran, au-dessus de la barre d'accueil de l'iPhone.
      className="squircle-sm fixed bottom-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))] left-1/2 z-20 flex h-16 -translate-x-1/2 items-center gap-1 bg-v4-carte px-2 shadow-[0_10px_30px_rgb(0_0_0/0.14)] md:hidden"
    >
      {lien(accueil)}
      {lien(operations)}
      {/* Ouvre la feuille « Ajouter une dépense » (AjoutV4). */}
      <button
        type="button"
        onClick={ouvrirAjout}
        aria-label="Ajouter une opération"
        className="squircle-sm flex h-12 w-12 items-center justify-center bg-v4-accent text-v4-sur-accent"
      >
        <Icone d={PLUS} epaisseur={2.2} />
      </button>
      {lien(abonnements)}
      {lien(factures)}
    </nav>
  );
}

/**
 * Téléphone : petite ligne en haut de chaque écran (TCIF, Réglages, Se
 * déconnecter). Elle défile avec la page : rien n'est collé en haut.
 */
export function LigneDuHautV4({ deconnexion }: { deconnexion: React.ReactNode }) {
  const pathname = usePathname();
  const reglages = LIENS[4];
  const actif = estActif(pathname, reglages.href);

  return (
    <div className="flex items-center justify-between px-4 pt-3 md:hidden">
      <span className="v4-chiffres text-[28px] text-v4-encre">TCIF</span>
      <div className="flex items-center gap-1">
        <Link
          href={reglages.href}
          aria-label={reglages.label}
          aria-current={actif ? "page" : undefined}
          className={`squircle-sm flex h-11 w-11 items-center justify-center ${actif ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"}`}
        >
          <Icone d={reglages.icone} />
        </Link>
        {deconnexion}
      </div>
    </div>
  );
}

const OEIL = "M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10zM10 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z";
const OEIL_BARRE =
  "M3 3l14 14M8.2 5a8 8 0 0 1 1.8-.5c5 0 8 5.5 8 5.5a14 14 0 0 1-2.4 3M5.6 6.6C3.4 8 2 10 2 10s3 5.5 8 5.5a8 8 0 0 0 3.4-.8";
const LIGNE_COMPTE = "flex h-12 items-center gap-2 pr-1 pl-3 ecran-bas:h-10";

/**
 * Les comptes du menu PC, chacun avec son solde et son œil. Un compte caché
 * reste ici, en gris, mais disparaît de l'accueil. L'œil change tout de
 * suite au clic (useOptimistic), puis le menu et l'accueil sont relus.
 */
function ComptesV4({ comptes }: { comptes: Promise<CompteV4[]> }) {
  const [liste, basculer] = useOptimistic(use(comptes), (etat, id: string) =>
    etat.map((c) => (c.id === id ? { ...c, cacheAccueil: !c.cacheAccueil } : c)),
  );

  return (
    <ul className="flex flex-col gap-1">
      {liste.map((c) => {
        const { sens, signe, chiffres } = montantV4(c.solde, { solde: true });
        const action = c.cacheAccueil ? `Montrer ${c.name} sur l'accueil` : `Cacher ${c.name} de l'accueil`;
        return (
          <li key={c.id} className={`${LIGNE_COMPTE} ${c.cacheAccueil ? "text-v4-discret" : ""}`}>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.name}</span>
            {/* Sans « € » à l'écran, comme la maquette ; rouge à découvert. */}
            <span
              className={`v4-chiffres text-[18px] font-extrabold whitespace-nowrap tabular-nums [font-stretch:75%] ${
                sens === "depense" && !c.cacheAccueil ? "text-v4-depense-petit" : ""
              }`}
            >
              {signe}
              {chiffres}
              <span className="sr-only"> €</span>
            </span>
            <form
              action={async () => {
                basculer(c.id);
                await cacherDeLAccueil(c.id, !c.cacheAccueil);
              }}
            >
              <button
                type="submit"
                aria-label={action}
                title={action}
                className="squircle-sm flex h-8 w-8 items-center justify-center hover:bg-v4-carte"
              >
                <Icone d={c.cacheAccueil ? OEIL_BARRE : OEIL} taille={18} epaisseur={1.6} />
              </button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}

/** PC : menu à gauche, une carte blanche comme dans les maquettes. */
export function MenuV4({ deconnexion, comptes }: { deconnexion: React.ReactNode; comptes: Promise<CompteV4[]> }) {
  const pathname = usePathname();

  return (
    // Collé en haut, à la hauteur de l'écran. Seuls les comptes défilent :
    // les liens, « Ajouter une dépense » et la déconnexion restent visibles.
    // Écran bas : tout se resserre. Le menu entier ne défile qu'en dernier
    // recours (écran vraiment minuscule).
    <aside className="squircle sticky top-6 hidden h-[calc(100dvh-3rem)] w-60 shrink-0 flex-col gap-6 overflow-y-auto bg-v4-carte px-4 py-6 text-v4-encre md:flex lg:w-64 ecran-bas:gap-2.5 ecran-bas:py-4">
      <div className="flex flex-col gap-1 px-1.5">
        <span className="v4-chiffres text-[44px] leading-[0.9] [font-stretch:72%] ecran-bas:text-[32px]">TCIF</span>
        <span className="v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret">Suivi financier</span>
      </div>

      <section aria-labelledby="menu-comptes" className="flex min-h-0 flex-col gap-1 rounded-[18px] bg-v4-tuile p-1.5">
        <h2 id="menu-comptes" className="v4-etiquette px-2 pt-1.5 pb-1 text-[10px] tracking-[0.12em] text-v4-discret">
          Comptes
        </h2>
        {/* Seule partie qui défile si l'écran est trop bas. */}
        <div className="flex min-h-0 flex-col gap-1 overflow-y-auto">
          {/* Les soldes arrivent juste après le reste du menu, sans le retarder. */}
          <Suspense
            fallback={[0, 1, 2].map((i) => (
              <div key={i} className={LIGNE_COMPTE}>
                <Bloc className="h-4 w-16" />
                <Bloc className="ml-auto h-4 w-14" />
                <span className="w-8" />
              </div>
            ))}
          >
            <ComptesV4 comptes={comptes} />
          </Suspense>
          <p className="v4-etiquette px-2 pt-1.5 pb-0.5 text-[10px] leading-normal tracking-[0.12em] text-v4-discret">
            L&apos;œil cache un compte de l&apos;accueil
          </p>
        </div>
      </section>

      <nav aria-label="Navigation principale" className="flex flex-col gap-1">
        {LIENS.map(({ href, label, icone }) => {
          const actif = estActif(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={actif ? "page" : undefined}
              className={`squircle-sm flex h-[46px] items-center gap-3 px-3.5 text-[15px] ecran-bas:h-9 ${
                actif ? "bg-v4-inverse font-semibold text-v4-sur-inverse" : "font-medium hover:bg-v4-tuile"
              }`}
            >
              <Icone d={icone} taille={19} />
              {label}
            </Link>
          );
        })}
      </nav>

      <button type="button" onClick={ouvrirAjout} className="v4-bouton min-h-14 ecran-bas:min-h-12">
        <Icone d={PLUS} taille={18} epaisseur={2.2} />
        Ajouter une dépense
      </button>

      {/* La déconnexion est partagée avec l'ancien menu : resserrée d'ici. */}
      <div className="mt-auto flex flex-col gap-1 ecran-bas:gap-0 ecran-bas:[&_button]:h-9">
        <Link
          href="/support"
          aria-current={estActif(pathname, "/support") ? "page" : undefined}
          className="squircle-sm flex h-10 items-center px-3.5 text-sm font-medium text-v4-discret hover:bg-v4-tuile ecran-bas:h-9"
        >
          Contacter le support
        </Link>
        {deconnexion}
      </div>
    </aside>
  );
}
