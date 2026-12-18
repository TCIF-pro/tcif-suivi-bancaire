"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Feuille, useFermerFeuille } from "@/components/v4/Feuille";
import { Bloc } from "@/components/Squelette";
import { dateCourte } from "@/lib/accueil-v4";
import { montantV4, type SensMontant } from "@/lib/montant-v4";
import { FILTRES, garde, parJour, type FiltreOperations, type OperationV4 } from "@/lib/operations-v4";
import { ICONES_OPERATION, Tourne, Trace } from "@/components/v4/Icone";
import { DetailOperationV4 } from "./DetailOperationV4";
import { SiAttente, useAttente } from "./AttenteOperationsV4";

// Partie vivante de la page Opérations V4 (OperationsV4.tsx) : le choix du
// compte, la recherche, les filtres, la liste et le détail d'une opération. Les filtres
// trient ce qui est déjà là, sans recharger la page.
//
// Détail (étape C) : feuille du bas depuis la liste (téléphone, fenêtre
// moyenne) ; panneau à droite depuis le tableau quand la place suffit
// (1 280 px), feuille sinon. ?op=… dans l'adresse (notification Apple Pay)
// l'ouvre à l'arrivée.

const EVENEMENT_DETAIL = "v4:detail";
const LARGE = "(min-width: 1280px)";

/** La fenêtre laisse-t-elle la place au panneau à côté du tableau ? (faux côté serveur) */
function useFenetreLarge() {
  return useSyncExternalStore(
    (prevenir) => {
      const requete = matchMedia(LARGE);
      requete.addEventListener("change", prevenir);
      return () => requete.removeEventListener("change", prevenir);
    },
    () => matchMedia(LARGE).matches,
    () => false,
  );
}

const NOMS_TYPE = { expense: "Dépense", income: "Entrée", savings: "Virement" } as const;

const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

const adresse = (compte: string, mois: string, q = "") =>
  `/transactions?compte=${compte}&mois=${mois}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

/** Le compte affiché : un menu natif posé, invisible, sur le bouton. Une recherche en cours suit. */
export function ChoixCompteV4({
  comptes,
  compte,
  mois,
  q,
}: {
  comptes: { id: string; nom: string }[];
  compte: string;
  mois: string;
  q?: string;
}) {
  const { aller } = useAttente();
  const plusieurs = comptes.length > 1;

  return (
    <div className="squircle-sm relative flex h-11 w-fit max-w-full items-center gap-2 bg-v4-carte px-4 text-[15px] font-semibold outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent lg:v4-etiquette lg:h-auto lg:bg-transparent lg:p-0 lg:font-normal lg:text-v4-discret">
      <span className="truncate">{comptes.find((c) => c.id === compte)?.nom}</span>
      {plusieurs && (
        <>
          <Trace d="M5 7.5l5 5 5-5" epaisseur={1.8} taille={12} />
          {/* 16 px : en dessous, l'iPhone zoome. */}
          <select
            aria-label="Compte affiché"
            value={compte}
            onChange={(e) => aller(adresse(e.target.value, mois, q), "mois")}
            className="absolute inset-0 cursor-pointer text-base opacity-0"
          >
            {comptes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}

const LOUPE = "M8.5 3.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12.2 12.2L16.5 16.5";
const CROIX = "M5 5l10 10M15 5L5 15";

/** Ce qui part dans l'adresse : 2 caractères au moins, sinon rien (retour au mois). */
const cherche = (valeur: string) => (valeur.trim().length >= 2 ? valeur.trim() : "");

/**
 * Recherche : une loupe qui ouvre le champ (téléphone), le champ toujours là
 * (PC). Le texte part dans l'adresse (?q=…) 0,3 s après la dernière touche,
 * dès 2 caractères ; la page garde le champ (même page, autre adresse). ✕ ou
 * Échap reviennent au mois. Tant que la réponse n'est pas là, un rond tourne
 * à la place de la loupe du champ.
 */
export function RechercheV4({ q = "", compte, mois }: { q?: string; compte: string; mois: string }) {
  const { attente, aller } = useAttente();
  const champ = useRef<HTMLInputElement>(null);
  const loupe = useRef<HTMLButtonElement>(null);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [texte, setTexte] = useState(q);
  const [ouverte, setOuverte] = useState(Boolean(q));
  // Dernier texte envoyé, et dernière adresse vue : une adresse changée
  // ailleurs (menu « Opérations ») remet le champ, pas la réponse attendue.
  const [envoye, setEnvoye] = useState(q);
  const [qVu, setQVu] = useState(q);
  if (q !== qVu) {
    setQVu(q);
    if (q !== envoye) {
      setEnvoye(q);
      setTexte(q);
      setOuverte(Boolean(q));
    }
  }

  // Page quittée avant la fin de la pause : rien ne part.
  useEffect(() => {
    const m = minuterie;
    return () => clearTimeout(m.current);
  }, []);

  function envoyer(valeur: string) {
    clearTimeout(minuterie.current);
    const voulu = cherche(valeur);
    if (voulu === envoye) return;
    setEnvoye(voulu);
    aller(adresse(compte, mois, voulu), "recherche", { remplacer: true });
  }

  function changer(valeur: string) {
    setTexte(valeur);
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(() => envoyer(valeur), 300);
  }

  function fermer() {
    flushSync(() => {
      setTexte("");
      setOuverte(false);
    });
    envoyer("");
    // PC : le champ reste, le focus aussi ; téléphone : retour sur la loupe.
    (champ.current?.offsetParent ? champ.current : loupe.current)?.focus();
  }

  // Pendant la pause de 0,3 s, puis jusqu'à la réponse.
  const enRoute = cherche(texte) !== envoye || attente?.type === "recherche";

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        envoyer(texte);
        champ.current?.blur();
      }}
      className="flex min-w-0 flex-1 justify-end lg:mb-1.5 lg:flex-none"
    >
      <button
        ref={loupe}
        type="button"
        aria-label="Chercher une opération"
        onClick={() => {
          // Le champ s'affiche, puis prend le focus dans le même appui : l'iPhone ouvre le clavier.
          flushSync(() => setOuverte(true));
          champ.current?.focus();
        }}
        className={`v4-appui squircle-sm h-11 w-11 shrink-0 items-center justify-center bg-v4-carte lg:hidden ${ouverte ? "hidden" : "flex"}`}
      >
        <Trace d={LOUPE} epaisseur={1.8} taille={18} />
      </button>
      <div
        className={`squircle-sm h-11 min-w-0 flex-1 items-center gap-2 bg-v4-carte pl-3.5 text-v4-discret has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent lg:flex lg:h-9 lg:w-[220px] lg:flex-none lg:pl-3 ${
          ouverte ? "flex" : "hidden"
        }`}
      >
        {enRoute ? <Tourne taille={16} /> : <Trace d={LOUPE} epaisseur={1.8} taille={16} />}
        {/* 16 px sur téléphone : en dessous, l'iPhone zoome. */}
        <input
          ref={champ}
          type="search"
          enterKeyHint="search"
          aria-label="Chercher une opération"
          placeholder="Chercher une opération"
          value={texte}
          onChange={(e) => changer(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && fermer()}
          className="min-w-0 flex-1 bg-transparent text-base text-v4-encre outline-none placeholder:text-v4-discret lg:text-sm [&::-webkit-search-cancel-button]:appearance-none"
        />
        {(texte || ouverte) && (
          <button
            type="button"
            onClick={fermer}
            aria-label="Fermer la recherche"
            className="v4-appui flex h-11 w-10 shrink-0 items-center justify-center text-v4-encre lg:h-9 lg:w-9"
          >
            <Trace d={CROIX} epaisseur={2} taille={14} />
          </button>
        )}
      </div>
    </form>
  );
}

// Petits montants des lignes : la nuance foncée des maquettes. Un virement
// n'est ni une entrée ni une dépense : en noir, avec son signe. À venir : gris.
const COULEURS: Record<SensMontant, string> = {
  depense: "text-v4-depense-petit",
  entree: "text-v4-entree-petit",
  solde: "text-v4-encre",
  zero: "text-v4-discret",
};

function Montant({ op, className = "" }: { op: OperationV4; className?: string }) {
  const { sens, signe, chiffres } = montantV4(op.montant);
  const couleur = op.aVenir ? "text-v4-discret" : op.type === "savings" ? "text-v4-encre" : COULEURS[sens];
  return (
    <span className={`v4-chiffres shrink-0 whitespace-nowrap font-extrabold tabular-nums [font-stretch:75%] ${couleur} ${className}`}>
      {signe}
      {chiffres}&nbsp;€
    </span>
  );
}

function texteMontant(valeur: number) {
  const { signe, chiffres } = montantV4(valeur);
  return `${signe}${chiffres} €`;
}

type Choisie = { id: string; ou: "feuille" | "panneau" | "lien" };

export function ListeOperationsV4({
  operations,
  today,
  comptes,
  categories,
  ouverte,
  recherche = false,
}: {
  operations: OperationV4[];
  today: string;
  comptes: { id: string; nom: string }[];
  categories: { id: string; name: string }[];
  /** ?op=… : l'opération à ouvrir à l'arrivée. */
  ouverte?: string;
  /** Résultats d'une recherche : plusieurs mois, les dates disent le mois (et l'année). */
  recherche?: boolean;
}) {
  const [filtre, setFiltre] = useState<FiltreOperations>("tout");
  // Recherche en route : l'ancienne liste s'estompe jusqu'aux résultats.
  const estompe = useAttente().attente?.type === "recherche" ? "opacity-40" : "";
  const large = useFenetreLarge();
  const [choisie, setChoisie] = useState<Choisie | null>(() =>
    ouverte && operations.some((o) => o.id === ouverte && o.detail) ? { id: ouverte, ou: "lien" } : null,
  );
  const op = choisie && operations.find((o) => o.id === choisie.id && o.detail);
  // Arrivée par un lien : panneau si la place suffit, feuille sinon.
  const ou = choisie?.ou === "lien" ? (large ? "panneau" : "feuille") : choisie?.ou;
  const opFeuille = op && ou === "feuille" ? op : null;
  const opPanneau = op && ou === "panneau" ? op : null;

  // La feuille s'ouvre une fois son contenu en place.
  useEffect(() => {
    if (opFeuille) window.dispatchEvent(new Event(EVENEMENT_DETAIL));
  }, [opFeuille]);

  function ouvrir(o: OperationV4, depuisTableau: boolean) {
    if (!o.detail) return;
    setChoisie({ id: o.id, ou: depuisTableau && matchMedia(LARGE).matches ? "panneau" : "feuille" });
  }

  function fermerDetail() {
    setChoisie(null);
    // Retire ?op=… sans recharger : un retour sur la page ne rouvre pas le détail.
    const adresse = new URL(window.location.href);
    if (adresse.searchParams.has("op")) {
      adresse.searchParams.delete("op");
      window.history.replaceState(window.history.state, "", adresse);
    }
  }

  const detail = (o: OperationV4, fermer: () => void, panneau = false) => (
    <DetailOperationV4 key={o.id} op={o} comptes={comptes} categories={categories} today={today} onFerme={fermer} panneau={panneau} />
  );
  const visibles = operations.filter((o) => garde(filtre, o));
  const vide = recherche
    ? operations.length === 0
      ? "Aucune opération trouvée."
      : "Aucune opération de ce genre dans les résultats."
    : filtre === "avenir"
      ? "Rien de prévu pour l'instant."
      : operations.length === 0
        ? "Aucune opération ce mois-ci."
        : "Aucune opération de ce genre ce mois-ci.";

  return (
    <>
      <div
        role="group"
        aria-label="Filtrer les opérations"
        className="v4-monte -mx-4 flex shrink-0 gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 lg:flex-wrap lg:gap-2 [&::-webkit-scrollbar]:hidden"
        style={rang(1)}
      >
        {FILTRES.map((f) => {
          const actif = f.id === filtre;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={actif}
              onClick={() => setFiltre(f.id)}
              className={`squircle-sm h-[38px] shrink-0 border-[1.5px] px-3.5 text-[13px] font-semibold v4-appui lg:px-4 lg:text-sm ${
                actif
                  ? "border-transparent bg-v4-inverse text-v4-sur-inverse"
                  : f.id === "avenir"
                    ? "border-dashed border-v4-discret/60"
                    : "border-transparent bg-v4-carte"
              }`}
            >
              {f.nom}
            </button>
          );
        })}
      </div>

      {/* Autre mois ou autre compte en route : le squelette, les filtres restent. */}
      <SiAttente squelette={<SqueletteListeV4 />}>
        {visibles.length === 0 ? (
          <p className={`v4-monte v4-carte text-[15px] text-v4-discret transition-opacity ${estompe}`} style={rang(2)}>
            {vide}
          </p>
        ) : (
          <>
            {/* Téléphone et fenêtre moyenne : par jour, « À venir » en tête. */}
            <div className={`v4-monte flex flex-col transition-opacity lg:hidden ${estompe}`} style={rang(2)}>
              {parJour(visibles, today, recherche).map((g) => (
                <section key={g.cle} aria-labelledby={`jour-${g.cle}`}>
                  <div className="flex items-baseline justify-between gap-3 px-1 pt-3.5 pb-1.5 text-v4-discret">
                    <h2 id={`jour-${g.cle}`} className="v4-etiquette">
                      {g.titre}
                    </h2>
                    {g.total !== 0 && (
                      <span className="font-[family-name:var(--font-geist-mono)] text-[11px] tracking-[0.06em] tabular-nums">
                        {texteMontant(g.total)}
                      </span>
                    )}
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {g.operations.map((o) => {
                      const Ligne = o.detail ? "button" : "div";
                      return (
                      <li key={o.id}>
                        <Ligne
                        {...(o.detail && { type: "button" as const, onClick: () => ouvrir(o, false) })}
                        className={`squircle-sm flex min-h-[58px] w-full items-center gap-3 border-[1.5px] py-2 pr-3.5 pl-2.5 text-left ${
                          o.aVenir ? "border-dashed border-v4-trait" : "border-transparent bg-v4-carte"
                        }`}
                      >
                        <span
                          className={`squircle-sm flex h-10 w-10 shrink-0 items-center justify-center ${
                            o.aVenir ? "text-v4-discret" : "bg-v4-tuile"
                          }`}
                        >
                          <Trace d={ICONES_OPERATION[o.icone]} taille={19} />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                          <span className={`truncate text-[15px] font-semibold ${o.aVenir ? "text-v4-discret" : ""}`}>
                            {o.libelle}
                          </span>
                          <span className="v4-etiquette truncate text-[10px] tracking-[0.1em] text-v4-discret">{o.meta}</span>
                        </span>
                        <Montant op={o} className="text-[19px]" />
                        </Ligne>
                      </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>

            {/* PC : le tableau, et le panneau du détail à sa droite. */}
            <div className={`v4-monte hidden items-start gap-4 transition-opacity lg:flex ${estompe}`} style={rang(2)}>
            <div className="squircle min-w-0 flex-1 bg-v4-carte px-[18px] pt-2 pb-2.5">
              <table className="w-full table-fixed border-separate border-spacing-y-1 text-left">
                <thead className="v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret">
                  <tr>
                    <th scope="col" className="w-[90px] px-1.5 py-2.5 font-normal">
                      Date
                    </th>
                    <th scope="col" className="px-1.5 py-2.5 font-normal">
                      Libellé
                    </th>
                    <th scope="col" className="w-[20%] px-1.5 py-2.5 font-normal">
                      Catégorie
                    </th>
                    <th scope="col" className="w-[17%] px-1.5 py-2.5 font-normal">
                      Source
                    </th>
                    <th scope="col" className="w-[120px] px-1.5 py-2.5 text-right font-normal">
                      Montant
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((o) => (
                    <tr
                      key={o.id}
                      onClick={() => ouvrir(o, true)}
                      className={`[&>td]:h-[52px] [&>td]:truncate [&>td]:px-1.5 ${o.detail ? "cursor-pointer" : ""} ${
                        opPanneau?.id === o.id
                          ? "[&>td]:bg-v4-tuile [&>td:first-child]:rounded-l-2xl [&>td:last-child]:rounded-r-2xl"
                          : ""
                      } ${
                        o.aVenir
                          ? "text-v4-discret [&>td]:border-y-[1.5px] [&>td]:border-dashed [&>td]:border-v4-trait [&>td:first-child]:rounded-l-2xl [&>td:first-child]:border-l-[1.5px] [&>td:last-child]:rounded-r-2xl [&>td:last-child]:border-r-[1.5px]"
                          : ""
                      }`}
                    >
                      <td className="font-[family-name:var(--font-geist-mono)] text-xs">
                        {dateCourte(o.date)}
                        {recherche && o.date.slice(0, 4) !== today.slice(0, 4) && `.${o.date.slice(2, 4)}`}
                      </td>
                      <td className="text-[15px] font-semibold">
                        {/* Le libellé est le bouton (clavier, lecteur d'écran) ; un clic n'importe où sur la ligne suffit. */}
                        {o.detail ? (
                          <button
                            type="button"
                            aria-pressed={opPanneau?.id === o.id}
                            className="max-w-full truncate text-left outline-offset-4 focus-visible:outline-2 focus-visible:outline-v4-accent"
                          >
                            {o.libelle}
                          </button>
                        ) : (
                          o.libelle
                        )}
                      </td>
                      <td className="text-sm text-v4-discret">{o.categorie ?? (o.type === "savings" ? "Virement" : "—")}</td>
                      <td className="v4-etiquette text-[11px] tracking-[0.08em] text-v4-discret">{o.source}</td>
                      <td className="text-right">
                        <Montant op={o} className="text-[19px]" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Collé à 24 px du haut de l'écran, il défile à l'intérieur. Sa
                hauteur laisse aussi les 64 px du bas de la page (marges du
                cadre) : sinon, en bas d'une liste courte, il remonterait sous le
                haut de l'écran. Neuf à chaque opération : il repart du haut. */}
            {opPanneau && (
              <aside
                key={opPanneau.id}
                aria-label={`Opération ${opPanneau.libelle}`}
                className="squircle sticky top-6 flex max-h-[calc(100dvh-5.5rem)] w-[340px] shrink-0 flex-col gap-2 overflow-y-auto bg-v4-carte p-5 [&_.bg-v4-carte]:bg-v4-tuile"
              >
                <div className="flex items-center justify-between">
                  <h2 className="v4-etiquette text-v4-discret">Détail</h2>
                  <button
                    type="button"
                    onClick={fermerDetail}
                    aria-label="Fermer le détail"
                    className="squircle-sm flex h-9 w-9 items-center justify-center bg-v4-tuile"
                  >
                    <Trace d="M5 5l10 10M15 5L5 15" epaisseur={2} taille={14} />
                  </button>
                </div>
                {detail(opPanneau, fermerDetail, true)}
              </aside>
            )}
            </div>
          </>
        )}
      </SiAttente>

      {/* Téléphone, fenêtre moyenne, ou tableau sans la place du panneau. */}
      <Feuille titre={opFeuille ? NOMS_TYPE[opFeuille.type] : "Opération"} evenement={EVENEMENT_DETAIL} onFerme={fermerDetail}>
        {opFeuille && <DansLaFeuille>{(fermer) => detail(opFeuille, fermer)}</DansLaFeuille>}
      </Feuille>
    </>
  );
}

/** La liste en squelette : écran de chargement, et attente d'un autre mois. */
export function SqueletteListeV4() {
  return (
    <div className="flex flex-col gap-1.5 lg:squircle lg:bg-v4-carte lg:px-[18px] lg:py-3">
      <Bloc className="mx-1 mt-3 mb-1 h-2.5 w-36 lg:hidden" />
      {["w-32", "w-24", "w-40", "w-28", "w-36", "w-24"].map((largeur, i) => (
        // Clé = rang : deux lignes ont la même largeur.
        <div key={i} className="squircle-sm flex min-h-[58px] items-center gap-3 bg-v4-carte py-2 pr-3.5 pl-2.5 lg:min-h-[52px] lg:px-1.5">
          <Bloc className="h-10 w-10 shrink-0 lg:hidden" />
          <span className="flex flex-1 flex-col gap-1.5">
            <Bloc className={`h-4 ${largeur}`} />
            <Bloc className="h-2.5 w-20 lg:hidden" />
          </span>
          <Bloc className="h-5 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Donne au détail la fermeture animée de la feuille. */
function DansLaFeuille({ children }: { children: (fermer: () => void) => React.ReactNode }) {
  return children(useFermerFeuille());
}
