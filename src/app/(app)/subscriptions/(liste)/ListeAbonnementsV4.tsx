"use client";

import { useState } from "react";
import Link from "next/link";
import {
  echeance,
  eurosRonds,
  FILTRES_ABONNEMENTS,
  gardeAbonnement,
  rythmeTexte,
  totauxAbonnements,
  type AbonnementV4,
  type FiltreAbonnements,
} from "@/lib/abonnements-v4";
import { dateCourte } from "@/lib/accueil-v4";
import { iconeCategorie } from "@/lib/ajout-v4";
import { formatCurrency } from "@/lib/format";
import { montantV4 } from "@/lib/montant-v4";
import { MontantV4 } from "@/components/v4/MontantV4";
import { ICONES_CATEGORIE, ICONES_OPERATION, Trace } from "@/components/v4/Icone";
import { CARTE, CARTES, ENTETE, FILTRES, LIGNE, PAGE, TABLEAU } from "./formes-v4";

// Partie vivante de la page Abonnements V4 (AbonnementsV4.tsx) : le compte,
// les cartes, les filtres et la liste. Tout est déjà chargé (quelques
// abonnements) : changer de compte ou de filtre trie sur place, sans attendre
// le serveur. Le compte choisi reste dans l'adresse (?compte=…) pour le
// rechargement ; sans lui, tous les comptes (décision de Tom).
// - téléphone : compte et « + », cartes Prochain et Par mois, filtres, liste ;
// - 1 024 px : titre et « Nouvel abonnement », trois cartes (Par an en plus),
//   filtres, tableau.

const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

const ETIQUETTE = "v4-etiquette text-[10px] tracking-[0.12em]";

/** Le gros chiffre : plus petit quand il est long, pour tenir dans la demi-carte du téléphone. */
const taille = (texte: string, grand: string) =>
  texte.length > 9 ? `text-[26px] ${grand}` : texte.length > 6 ? `text-[32px] ${grand}` : `text-[40px] ${grand}`;

function icone(a: AbonnementV4) {
  if (a.epargne) return ICONES_OPERATION.virement;
  return a.categorie ? ICONES_CATEGORIE[iconeCategorie(a.categorie)] : ICONES_CATEGORIE.abonnement;
}

/** « −29,99 € » : rouge, ou noir pour un virement d'épargne (ni dépense ni entrée). */
function Prix({ a, className = "" }: { a: AbonnementV4; className?: string }) {
  const { signe, chiffres } = montantV4(-a.montant);
  return (
    <span
      className={`v4-chiffres shrink-0 whitespace-nowrap font-extrabold tabular-nums [font-stretch:75%] ${
        a.epargne ? "text-v4-encre" : "text-v4-depense-petit"
      } ${className}`}
    >
      {signe}
      {chiffres}&nbsp;€
    </span>
  );
}

/** Livret d'arrivée (épargne), sinon compte prélevé quand tous les comptes sont affichés. */
function ouVa(a: AbonnementV4, tousLesComptes: boolean) {
  if (a.epargne) return `→ ${a.vers ?? "livret"}`;
  return tousLesComptes ? a.compte : null;
}

export function ListeAbonnementsV4({
  abonnements: tous,
  comptes,
  today,
  compteInitial,
}: {
  abonnements: AbonnementV4[];
  comptes: { id: string; nom: string }[];
  today: string;
  compteInitial?: string;
}) {
  const [compte, setCompte] = useState(comptes.some((c) => c.id === compteInitial) ? compteInitial! : "");
  const [filtre, setFiltre] = useState<FiltreAbonnements>("tous");

  const tousLesComptes = compte === "";
  const abonnements = tousLesComptes ? tous : tous.filter((a) => a.compteId === compte);
  const visibles = abonnements.filter((a) => gardeAbonnement(filtre, a));
  const totaux = totauxAbonnements(abonnements);
  const prochain = abonnements[0];

  function choisirCompte(id: string) {
    setCompte(id);
    // Gardé pour le rechargement et le retour arrière, sans recharger la page.
    const adresse = new URL(window.location.href);
    if (id) adresse.searchParams.set("compte", id);
    else adresse.searchParams.delete("compte");
    window.history.replaceState(window.history.state, "", adresse);
  }

  const nombre = `${totaux.nombre} abonnement${totaux.nombre > 1 ? "s" : ""}`;
  const vide = abonnements.length === 0
    ? tousLesComptes
      ? "Aucun abonnement pour l'instant."
      : "Aucun abonnement sur ce compte."
    : filtre === "mensuels"
      ? "Aucun abonnement mensuel."
      : "Aucun abonnement annuel.";

  return (
    <div className={PAGE}>
      {/* Le compte ; sur PC, au-dessus du titre, avec le nombre d'abonnements. */}
      <div className={ENTETE}>
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 items-center gap-2">
            <ChoixCompte comptes={comptes} valeur={compte} onChange={choisirCompte} />
            <span className={`${ETIQUETTE} hidden text-v4-discret lg:inline`}>· {nombre}</span>
          </div>
          <h1 className="sr-only lg:not-sr-only lg:text-[32px] lg:font-semibold lg:tracking-[-0.01em]">Abonnements</h1>
        </div>
        {/* En attendant la feuille V4 (étape B) : l'ancien formulaire. */}
        <Link
          href="/subscriptions/new"
          aria-label="Nouvel abonnement"
          className="v4-appui squircle-sm flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 bg-v4-inverse text-sm font-semibold text-v4-sur-inverse lg:mb-1 lg:w-auto lg:px-4"
        >
          <Trace d="M10 4v12M4 10h12" epaisseur={2.2} taille={18} />
          <span className="hidden lg:inline">Nouvel abonnement</span>
        </Link>
      </div>

      <div className={CARTES}>
        {/* Le prochain prélèvement. */}
        <section aria-label="Prochain prélèvement" className={`v4-monte ${CARTE} bg-v4-inverse text-v4-sur-inverse`} style={rang(0)}>
          <h2 className={`${ETIQUETTE} text-v4-discret-inverse`}>Prochain</h2>
          {prochain ? (
            <>
              <span className={`v4-chiffres uppercase leading-[0.9] ${taille(echeance(prochain.prochain, today).court, "lg:text-[56px]")}`}>
                {echeance(prochain.prochain, today).court}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-semibold lg:text-[15px]">{prochain.nom}</span>
                <span
                  className={`${ETIQUETTE} truncate lg:text-[11px] ${prochain.epargne ? "text-v4-discret-inverse" : "text-v4-depense"}`}
                >
                  {montantV4(-prochain.montant).signe}
                  {montantV4(-prochain.montant).chiffres} · le {dateCourte(prochain.prochain)}
                </span>
              </span>
            </>
          ) : (
            <>
              <span className="v4-chiffres text-[40px] leading-[0.9] lg:text-[56px]">—</span>
              <span className="text-sm font-semibold">Aucun abonnement</span>
            </>
          )}
        </section>

        {/* Le coût ramené au mois (calculé par la base), et sur un an. */}
        <section aria-label="Coût par mois" className={`v4-monte ${CARTE} bg-v4-carte`} style={rang(1)}>
          <h2 className={`${ETIQUETTE} text-v4-discret`}>Par mois</h2>
          <MontantV4
            valeur={-totaux.parMois}
            className={`leading-[0.9] ${taille(montantV4(totaux.parMois).chiffres + " €", "lg:text-[56px]")}`}
          />
          <span className="flex flex-col gap-0.5 lg:hidden">
            <span className="text-sm font-semibold">
              {totaux.parAn > 0 && "−"}
              {eurosRonds(totaux.parAn)}&nbsp;€ par an
            </span>
            <span className={`${ETIQUETTE} text-v4-discret`}>{nombre}</span>
          </span>
          <span className="hidden text-sm text-v4-discret lg:block">Les abonnements annuels sont ramenés au mois.</span>
        </section>

        {/* PC : le coût sur un an. */}
        <section aria-label="Coût par an" className={`v4-monte ${CARTE} hidden bg-v4-carte lg:flex`} style={rang(2)}>
          <h2 className={`${ETIQUETTE} text-v4-discret`}>Par an</h2>
          <span className="v4-chiffres text-[56px] leading-[0.9] tabular-nums">
            {totaux.parAn > 0 && "−"}
            {eurosRonds(totaux.parAn)}
          </span>
          <span className="text-sm text-v4-discret">Soit {formatCurrency(totaux.parJour)} par jour.</span>
        </section>
      </div>

      <div role="group" aria-label="Filtrer les abonnements" className={`v4-monte ${FILTRES}`} style={rang(2)}>
        {FILTRES_ABONNEMENTS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={f.id === filtre}
            onClick={() => setFiltre(f.id)}
            className={`v4-appui squircle-sm h-[38px] text-sm font-semibold ${
              f.id === filtre ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"
            }`}
          >
            {f.nom}
          </button>
        ))}
      </div>

      {visibles.length === 0 ? (
        <p className="v4-monte v4-carte text-[15px] text-v4-discret" style={rang(3)}>
          {vide}
        </p>
      ) : (
        <>
          {/* Téléphone et fenêtre moyenne : la liste. */}
          <ul className="v4-monte flex flex-col gap-1.5 lg:hidden" style={rang(3)}>
            {visibles.map((a) => {
              const quand = echeance(a.prochain, today);
              const ou = ouVa(a, tousLesComptes);
              return (
                <li key={a.id} className={LIGNE}>
                  <span className="squircle-sm flex h-[42px] w-[42px] shrink-0 items-center justify-center bg-v4-tuile">
                    <Trace d={icone(a)} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                    {/* Le compte et le livret : une petite étiquette à côté du nom. */}
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-[15px] font-semibold">{a.nom}</span>
                      {ou && (
                        <span className="v4-etiquette max-w-[45%] shrink-0 truncate rounded-md bg-v4-tuile px-1.5 py-0.5 text-[9px] tracking-[0.1em] text-v4-discret">
                          {ou}
                        </span>
                      )}
                    </span>
                    <span className={`${ETIQUETTE} truncate tracking-[0.1em] text-v4-discret`}>{rythmeTexte(a)}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-0.5">
                    <Prix a={a} className="text-[19px]" />
                    <span className={`${ETIQUETTE} tracking-[0.06em] ${quand.proche ? "text-v4-depense-petit" : "text-v4-discret"}`}>
                      {quand.texte}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>

          {/* PC : le tableau. */}
          <div className={`v4-monte hidden lg:block ${TABLEAU}`} style={rang(3)}>
            <table className="w-full table-fixed border-collapse text-left">
              <thead className={`${ETIQUETTE} text-v4-discret`}>
                <tr className="[&>th]:px-1.5 [&>th]:pt-2.5 [&>th]:pb-3 [&>th]:font-normal">
                  <th scope="col" className="w-[56px]">
                    <span className="sr-only">Catégorie</span>
                  </th>
                  <th scope="col">Nom</th>
                  <th scope="col" className="w-[30%]">
                    Rythme
                  </th>
                  <th scope="col" className="w-[110px]">
                    Prochain
                  </th>
                  <th scope="col" className="w-[120px] text-right">
                    Montant
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((a) => {
                  const quand = echeance(a.prochain, today);
                  const ou = ouVa(a, tousLesComptes);
                  return (
                    <tr key={a.id} className="[&>td]:h-[62px] [&>td]:border-t [&>td]:border-dashed [&>td]:border-v4-trait [&>td]:px-1.5">
                      <td>
                        <span className="squircle-sm flex h-10 w-10 items-center justify-center bg-v4-tuile">
                          <Trace d={icone(a)} taille={18} />
                        </span>
                      </td>
                      <td>
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="truncate text-[15px] font-semibold">{a.nom}</span>
                          {ou && <span className={`${ETIQUETTE} truncate tracking-[0.1em] text-v4-discret`}>{ou}</span>}
                        </span>
                      </td>
                      <td className="truncate text-sm text-v4-discret">{rythmeTexte(a)}</td>
                      <td className={`${ETIQUETTE} text-[11px] tracking-[0.08em] ${quand.proche ? "text-v4-depense-petit" : "text-v4-discret"}`}>
                        {quand.texte}
                      </td>
                      <td className="text-right">
                        <Prix a={a} className="text-[20px]" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/** Le compte affiché : un menu natif posé, invisible, sur le bouton (comme dans Opérations). */
function ChoixCompte({
  comptes,
  valeur,
  onChange,
}: {
  comptes: { id: string; nom: string }[];
  valeur: string;
  onChange: (id: string) => void;
}) {
  const nom = comptes.find((c) => c.id === valeur)?.nom ?? "Tous les comptes";
  return (
    <div className="squircle-sm relative flex h-11 w-fit max-w-full items-center gap-2 bg-v4-carte px-4 text-[15px] font-semibold outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent lg:v4-etiquette lg:h-auto lg:bg-transparent lg:p-0 lg:font-normal lg:text-v4-discret">
      <span className="truncate">{nom}</span>
      {comptes.length > 1 && (
        <>
          <Trace d="M5 7.5l5 5 5-5" epaisseur={1.8} taille={12} />
          {/* 16 px : en dessous, l'iPhone zoome. */}
          <select
            aria-label="Compte affiché"
            value={valeur}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer text-base opacity-0"
          >
            <option value="">Tous les comptes</option>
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
