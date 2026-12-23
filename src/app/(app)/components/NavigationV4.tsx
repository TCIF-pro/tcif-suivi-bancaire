"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, use, useEffect, useLayoutEffect, useOptimistic, useRef, useState } from "react";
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

// --- Barre du bas : animations (retour de Tom du 19/12/2026) ---------------
//
// Quand l'onglet change, rien ne saute : la pastille noire glisse vers le
// nouvel onglet en prenant sa largeur, le nom du nouvel onglet s'ouvre en
// fondu pendant que l'ancien se referme, les icônes, le « + » et le fond de la
// barre glissent à leur nouvelle place. Technique « FLIP » : on note où tout
// était, la barre prend sa nouvelle mise en page, puis chaque élément repart
// de son ancienne place. Transform et opacité, sauf la largeur de la pastille
// et du fond (deux éléments posés à part : rien d'autre n'est recalculé) et
// le rideau des noms (clip-path : un nom ne déborde jamais de la pastille ni
// sur l'icône voisine). Ce qui glisse, c'est le contenu des onglets, pas les
// liens : la pastille reste ainsi sous toutes les icônes (z-index), même
// pendant le mouvement. Animation du navigateur, sans dépendance. Moins
// d'animations demandé : tout se met en place sans mouvement.

/** 320 ms, léger rebond : dépasse d'environ 3 % puis se pose (décision de Tom). */
const DUREE = 320;
const GLISSE: KeyframeAnimationOptions = { duration: DUREE, easing: "cubic-bezier(0.25, 1, 0.4, 1.1)" };
/** Le nom de l'ancien onglet s'efface plus vite, avant que l'icône voisine n'arrive sur lui. */
const FONDU_SORTIE: KeyframeAnimationOptions = { duration: 180, easing: "ease-out" };

type Boite = { x: number; l: number };
type Releve = {
  actif: string | null;
  /** Bord gauche du contenu des onglets et du « + », depuis le centre de l'écran (la barre y est centrée). */
  x: Record<string, number>;
  pastille: Boite | null;
  fond: Boite;
};

/** Où est chaque élément, tel qu'on le voit (animation en cours comprise). */
function releve(nav: HTMLElement, actif: string | null): Releve {
  const centre = window.innerWidth / 2;
  const boite = (e: Element): Boite => {
    const r = e.getBoundingClientRect();
    return { x: r.left - centre, l: r.width };
  };
  const x: Record<string, number> = {};
  nav.querySelectorAll<HTMLElement>("[data-glisse]").forEach((e) => (x[e.dataset.glisse!] = boite(e).x));
  const pastille = nav.querySelector("[data-pastille]");
  return { actif, x, pastille: pastille && boite(pastille), fond: boite(nav.querySelector("[data-fond]")!) };
}

/** Lance les animations et les renvoie (pour pouvoir les arrêter, sans toucher aux transitions CSS des couleurs). */
function anime(nav: HTMLElement, depart: Releve, arrivee: Releve): Animation[] {
  const lancees: Animation[] = [];
  const decale = (dx: number): Keyframe => ({ transform: `translateX(${dx}px)` });
  const anime = (e: Element, images: Keyframe[], options: number | KeyframeAnimationOptions = GLISSE) =>
    lancees.push(e.animate(images, options));

  // Le contenu des onglets et le « + » repartent de leur ancienne place.
  nav.querySelectorAll<HTMLElement>("[data-glisse]").forEach((e) => {
    const cle = e.dataset.glisse!;
    const dx = (depart.x[cle] ?? arrivee.x[cle]) - arrivee.x[cle];
    if (Math.abs(dx) > 0.5) anime(e, [decale(dx), { transform: "none" }]);
  });

  // Le fond blanc reprend sa nouvelle largeur en douceur.
  anime(
    nav.querySelector("[data-fond]")!,
    [
      { ...decale(depart.fond.x - arrivee.fond.x), width: `${depart.fond.l}px` },
      { transform: "none", width: `${arrivee.fond.l}px` },
    ],
  );

  // La pastille, dans le nouvel onglet, part de l'ancienne.
  const pastille = nav.querySelector<HTMLElement>("[data-pastille]");
  if (pastille && arrivee.pastille) {
    anime(
      pastille,
      depart.pastille
        ? [
            { ...decale(depart.pastille.x - arrivee.pastille.x), width: `${depart.pastille.l}px` },
            { transform: "none", width: `${arrivee.pastille.l}px` },
          ]
        : [
            { opacity: 0, transform: "scale(0.9)" },
            { opacity: 1, transform: "none" },
          ],
    );
  }

  // Le nom du nouvel onglet s'ouvre, celui de l'ancien se referme, en même
  // temps : un rideau au rythme des icônes (jamais sur la voisine), et un
  // fondu. Le nouveau ne se montre qu'une fois la pastille presque arrivée
  // (texte clair : hors de la pastille, il serait blanc sur blanc).
  const ouvert = "inset(-25% 0 -25% 0)";
  const ferme = "inset(-25% 100% -25% 0)";
  nav.querySelectorAll<HTMLElement>("[data-nom]").forEach((nom) => {
    const cle = nom.dataset.nom!;
    if (cle === arrivee.actif && cle !== depart.actif) {
      anime(nom, [{ clipPath: ferme }, { clipPath: ouvert }]);
      anime(nom, [{ opacity: 0 }, { opacity: 0, offset: 0.35, easing: "ease-out" }, { opacity: 1 }], DUREE);
    } else if (cle === depart.actif && cle !== arrivee.actif) {
      anime(nom, [{ clipPath: ouvert }, { clipPath: ferme }]);
      anime(nom, [{ opacity: 1 }, { opacity: 0 }], FONDU_SORTIE);
    }
  });
  return lancees;
}

const moinsDAnimations = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Téléphone : pilule flottante en bas (Accueil, Opérations, +, Abonnements, Factures). */
export function BarreV4() {
  const pathname = usePathname();
  const [accueil, operations, abonnements, factures] = LIENS;
  // La pastille part dès le toucher, sans attendre la page suivante (décision
  // de Tom) : l'onglet visé compte tant que l'adresse n'a pas changé.
  const [vise, setVise] = useState<{ href: string; depuis: string } | null>(null);
  const actif = vise?.depuis === pathname ? vise.href : (LIENS.find((l) => estActif(pathname, l.href))?.href ?? null);
  const barre = useRef<HTMLElement>(null);
  const avant = useRef<Releve | null>(null);
  const actifNote = useRef(actif);
  const enCours = useRef<Animation[]>([]);

  // Places de départ à jour quand rien ne bouge : polices chargées, écran tourné.
  useEffect(() => {
    const nav = barre.current!;
    const noter = () => {
      if (enCours.current.every((a) => a.playState === "finished")) avant.current = releve(nav, actifNote.current);
    };
    document.fonts?.ready.then(noter);
    window.addEventListener("resize", noter);
    return () => window.removeEventListener("resize", noter);
  }, []);

  // L'onglet a changé : la nouvelle mise en page est en place, pas encore
  // dessinée. Chaque élément repart de là où on le voyait.
  useLayoutEffect(() => {
    const nav = barre.current!;
    const depart = avant.current;
    enCours.current.forEach((a) => a.cancel());
    const arrivee = releve(nav, actif);
    avant.current = arrivee;
    actifNote.current = actif;
    enCours.current = depart && depart.actif !== actif && !moinsDAnimations() ? anime(nav, depart, arrivee) : [];
  }, [actif]);

  function viser(e: React.MouseEvent, href: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || href === actif) return;
    // Les places exactes au moment du toucher, même au milieu d'une animation.
    avant.current = releve(barre.current!, actif);
    setVise({ href, depuis: pathname });
  }

  function lien({ href, label, icone }: Lien) {
    const choisi = href === actif;
    return (
      <Link
        key={href}
        href={href}
        onClick={(e) => viser(e, href)}
        aria-current={estActif(pathname, href) ? "page" : undefined}
        aria-label={choisi ? undefined : label}
        // Page active : pastille noire avec son nom. Mesuré en Geist : la
        // pilule la plus large (« Abonnements ») fait 373 px, elle tient sur un
        // iPhone de 390 px. Sous 380 px le nom est caché (le lecteur d'écran le
        // lit). L'icône s'éclaircit une fois la pastille sous elle (75 ms),
        // s'assombrit vite en partant.
        className={`group relative flex h-12 shrink-0 items-center motion-reduce:transition-none ${
          choisi
            ? "px-3.5 text-v4-sur-inverse transition-colors delay-75 duration-200 ease-out"
            : "w-12 justify-center text-v4-discret transition-colors duration-150 ease-out"
        }`}
      >
        {/* Sous toutes les icônes de la barre (z-0), même quand elle glisse. */}
        {choisi && <span key="pastille" data-pastille aria-hidden="true" className="squircle-sm absolute inset-0 z-0 bg-v4-inverse" />}
        {/* Ce qui glisse. Petit appui : l'icône (et son nom) s'enfonce sous le doigt. */}
        <span
          key="contenu"
          data-glisse={href}
          className="relative z-[1] flex items-center transition-transform duration-150 group-active:scale-[0.94] motion-reduce:transition-none"
        >
          <span
            className={`flex transition-transform duration-300 motion-reduce:transition-none ${choisi ? "scale-90" : ""}`}
          >
            <Icone d={icone} />
          </span>
          {/* Toujours là : ouvert sur l'onglet actif, replié et transparent ailleurs. */}
          <span
            data-nom={href}
            aria-hidden={choisi ? undefined : true}
            className={`text-sm font-semibold whitespace-nowrap ${
              choisi ? "ml-2 max-[379px]:sr-only" : "pointer-events-none absolute left-7 opacity-0"
            }`}
          >
            {label}
          </span>
        </span>
      </Link>
    );
  }

  return (
    <nav
      ref={barre}
      aria-label="Navigation principale"
      // Détachée du bas de l'écran, au-dessus de la barre d'accueil de l'iPhone.
      // Pas de rectangle gris au toucher (iPhone) : l'appui suffit.
      className="fixed bottom-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))] left-1/2 z-20 flex h-16 -translate-x-1/2 items-center gap-1 px-2 [-webkit-tap-highlight-color:transparent] md:hidden"
    >
      {/* Le fond blanc, à part : sa largeur suit l'onglet choisi en douceur. */}
      <span data-fond aria-hidden="true" className="squircle-sm absolute inset-0 bg-v4-carte shadow-[0_10px_30px_rgb(0_0_0/0.14)]" />
      {lien(accueil)}
      {lien(operations)}
      {/* Ouvre la feuille « Ajouter une dépense » (AjoutV4). Inchangé : il glisse seulement avec la barre. */}
      <button
        type="button"
        data-glisse="plus"
        onClick={ouvrirAjout}
        aria-label="Ajouter une opération"
        className="squircle-sm relative z-[1] flex h-12 w-12 items-center justify-center bg-v4-accent text-v4-sur-accent"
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
              className={`v4-chiffres v4-montant text-[18px] font-extrabold whitespace-nowrap tabular-nums [font-stretch:75%] ${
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
