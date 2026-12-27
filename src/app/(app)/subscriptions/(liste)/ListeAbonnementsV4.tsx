"use client";

import { useEffect, useState } from "react";
import { Feuille } from "@/components/v4/Feuille";
import {
  echeance,
  FILTRES_ABONNEMENTS,
  gardeAbonnement,
  rythmeTexte,
  totauxAbonnements,
  type AbonnementV4,
  type FiltreAbonnements,
} from "@/lib/abonnements-v4";
import { dateCourte } from "@/lib/accueil-v4";
import { montantV4 } from "@/lib/montant-v4";
import { MontantV4 } from "@/components/v4/MontantV4";
import { Trace } from "@/components/v4/Icone";
import { PastilleCompte } from "@/components/v4/PastilleCompte";
import { CARTE, CARTES, ENTETE, FILTRES, iconeAbonnement, LIGNE, PAGE, TABLEAU } from "./formes-v4";
import { FormulaireAbonnementV4 } from "./FeuilleAbonnementV4";
import { DetailAbonnementV4 } from "./DetailAbonnementV4";
import { PASTILLE_ATTENTE } from "@/lib/entrees-v4";

// Partie vivante de la page Abonnements V4 (AbonnementsV4.tsx) : le compte,
// les cartes, les filtres et la liste. Tout est déjà chargé (quelques
// abonnements) : changer de compte ou de filtre trie sur place, sans attendre
// le serveur. Le compte choisi reste dans l'adresse (?compte=…) pour le
// rechargement ; sans lui, tous les comptes (décision de Tom).
// - téléphone : compte et « + », cartes Prochain et Par mois, filtres, liste ;
// - 1 024 px : titre et « Nouvel abonnement », trois cartes (Par an en plus),
//   filtres, tableau.
// Détail (étape C) : feuille du bas sur téléphone, panneau qui glisse depuis
// la droite sur PC (1 024 px), sur toute la hauteur de l'écran comme
// « Détail par catégorie » : tout le détail y tient, boutons compris
// (décision de Tom, même à 1 280 × 720).
// Anciennes adresses : /subscriptions/new arrive ici avec
// ?nouveau=1 (la feuille s'ouvre), /subscriptions/…/edit avec ?abo=… (le détail).
// Abonnements « Entrée » (0035, décisions de Tom) : en vert dans la liste ;
// « Prochain » ne montre que les dépenses ; avec au moins une entrée, « Par
// mois » et « Par an » donnent la différence en gros, dépenses et entrées
// dessous. Sans entrée, rien ne change.

const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

const ETIQUETTE = "v4-etiquette text-[10px] tracking-[0.12em]";

const TOUS = { id: "", nom: "Tous les comptes" };
const EVENEMENT = "v4:abonnement";
const EVENEMENT_DETAIL = "v4:detail-abonnement";

/** Le gros chiffre : plus petit quand il est long, pour tenir dans la demi-carte du téléphone. */
const taille = (texte: string, grand: string) =>
  texte.length > 9 ? `text-[26px] ${grand}` : texte.length > 6 ? `text-[32px] ${grand}` : `text-[40px] ${grand}`;

/**
 * PC : le gros chiffre remplit sa carte sans la dépasser, 56 px au plus, quelle
 * que soit la largeur de l'écran. La carte porte `@container` ; `--em` est la
 * largeur du montant en em, d'après celle des glyphes de v4-chiffres (signe
 * 0,55, chiffre 0,48, virgule 0,24, espace 0,12, « € » 0,28, arrondis au-dessus).
 */
const GRAND = "lg:text-[length:min(56px,calc(100cqi/var(--em)))]";
const largeurEm = (valeur: number) => {
  const { signe, chiffres } = montantV4(valeur);
  const em = [...chiffres].reduce((t, c) => t + (/\d/.test(c) ? 0.48 : c === "," ? 0.24 : 0.12), signe ? 0.83 : 0.28);
  return { "--em": em.toFixed(2) } as React.CSSProperties;
};

/** « −29,99 € » : rouge ; « +20,00 € » vert pour une entrée ; noir pour un virement d'épargne. */
function Prix({ a, className = "" }: { a: AbonnementV4; className?: string }) {
  const { signe, chiffres } = montantV4(a.entree ? a.montant : -a.montant);
  return (
    <span
      className={`v4-chiffres v4-montant shrink-0 whitespace-nowrap font-extrabold tabular-nums [font-stretch:75%] ${
        a.epargne ? "text-v4-encre" : a.entree ? "text-v4-entree-petit" : "text-v4-depense-petit"
      } ${className}`}
    >
      {signe}
      {chiffres}&nbsp;€
    </span>
  );
}

/**
 * « −45,00 € dépenses » et « +200,00 € entrées » : deux lignes dans la
 * demi-carte du téléphone, une phrase sur PC.
 */
function DepensesEntrees({ depenses, entrees, long = false }: { depenses: number; entrees: number; long?: boolean }) {
  const moins = (
    <span className="v4-montant font-semibold text-v4-depense-petit tabular-nums">
      {depenses > 0 && "−"}
      {montantV4(depenses).chiffres}&nbsp;€
    </span>
  );
  const plus = (
    <span className="v4-montant font-semibold text-v4-entree-petit tabular-nums">+{montantV4(entrees).chiffres}&nbsp;€</span>
  );
  if (long) {
    return (
      <>
        {/* En chaîne : écrit en texte JSX avec &apos; jusqu'en fin de ligne, l'espace avant « d'entrées » se perdait. */}
        {moins} de dépenses · {plus}{" d'entrées"}
      </>
    );
  }
  return (
    <>
      <span className="truncate text-[12px] text-v4-discret">{moins} dépenses</span>
      <span className="truncate text-[12px] text-v4-discret">{plus} entrées</span>
    </>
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
  categories,
  comptePrincipal,
  today,
  compteInitial,
  nouveau = false,
  aboOuvert,
}: {
  abonnements: AbonnementV4[];
  comptes: { id: string; nom: string; livret: boolean }[];
  categories: { id: string; name: string }[];
  /** Compte proposé pour un nouvel abonnement quand tous les comptes sont affichés. */
  comptePrincipal: string;
  today: string;
  compteInitial?: string;
  /** ?nouveau=1 : la feuille s'ouvre à l'arrivée. */
  nouveau?: boolean;
  /** ?abo=… : le détail à ouvrir à l'arrivée. */
  aboOuvert?: string;
}) {
  const [compte, setCompte] = useState(comptes.some((c) => c.id === compteInitial) ? compteInitial! : "");
  const [filtre, setFiltre] = useState<FiltreAbonnements>("tous");
  // La feuille : null pour un nouvel abonnement. Recréée à chaque ouverture.
  const [edite, setEdite] = useState<AbonnementV4 | null>(null);
  const [tour, setTour] = useState(nouveau ? 1 : 0);
  const [choisi, setChoisi] = useState<AbonnementV4 | null>(() => tous.find((x) => x.id === aboOuvert) ?? null);
  // Toujours la version à jour (après Modifier) ; après Supprimer, celle
  // gardée, le temps que la feuille se ferme.
  const detail = choisi && (tous.find((x) => x.id === choisi.id) ?? choisi);

  const tousLesComptes = compte === "";
  const abonnements = tousLesComptes ? tous : tous.filter((a) => a.compteId === compte);
  const visibles = abonnements.filter((a) => gardeAbonnement(filtre, a));
  const totaux = totauxAbonnements(abonnements);
  // La carte qui prévient : la prochaine dépense, pas l'argent qui arrive.
  const prochain = abonnements.find((a) => !a.entree);
  const { entrees } = totaux;

  // Les feuilles s'ouvrent une fois leur contenu en place.
  useEffect(() => {
    if (tour) window.dispatchEvent(new Event(EVENEMENT));
  }, [tour]);
  useEffect(() => {
    if (detail) window.dispatchEvent(new Event(EVENEMENT_DETAIL));
  }, [detail]);

  // ?nouveau=1 a servi : un retour sur la page ne rouvre pas la feuille.
  useEffect(() => {
    if (nouveau) retirerDeLAdresse("nouveau");
  }, [nouveau]);

  /** Ouvre la feuille « Nouvel abonnement », vide ou préremplie (Modifier, depuis le détail). */
  function ouvrirFeuille(a: AbonnementV4 | null) {
    setEdite(a);
    setTour((t) => t + 1);
  }

  function ouvrirDetail(a: AbonnementV4) {
    setChoisi(a);
  }

  function fermerDetail() {
    setChoisi(null);
    retirerDeLAdresse("abo");
  }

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
      {/* Le compte ; sur PC, à côté du titre. */}
      <div className={ENTETE}>
        <div className="flex min-w-0 items-center gap-4">
          <h1 className="sr-only lg:not-sr-only lg:text-[32px] lg:font-semibold lg:tracking-[-0.01em]">Abonnements</h1>
          <PastilleCompte options={[TOUS, ...comptes]} valeur={compte} onChange={choisirCompte} />
        </div>
        <button
          type="button"
          onClick={() => ouvrirFeuille(null)}
          aria-label="Nouvel abonnement"
          className="v4-appui squircle-sm flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 bg-v4-inverse text-sm font-semibold text-v4-sur-inverse lg:h-10 lg:w-auto lg:px-4"
        >
          <Trace d="M10 4v12M4 10h12" epaisseur={2.2} taille={18} />
          <span className="hidden lg:inline">Nouvel abonnement</span>
        </button>
      </div>

      <div className={CARTES}>
        {/* Le prochain prélèvement. */}
        <section aria-label="Prochain prélèvement" className={`v4-monte ${CARTE} bg-v4-inverse text-v4-sur-inverse`} style={rang(0)}>
          <h2 className={`${ETIQUETTE} text-v4-discret-inverse`}>Prochain</h2>
          {prochain ? (
            <>
              {/* « 3 J » en gros ; « Aujourd'hui » et « Demain » plus petits, centrés dans la même place. */}
              <span className="flex h-9 items-center lg:h-[50px]">
                <span
                  className={`v4-chiffres uppercase ${
                    echeance(prochain.prochain, today).jours <= 1 ? "text-[21px] lg:text-[34px]" : "text-[40px] lg:text-[56px]"
                  }`}
                >
                  {echeance(prochain.prochain, today).court}
                </span>
              </span>
              {/* Nom, montant et date en clair sur le noir, assez gros pour se lire ;
                  le montant dans la couleur de la personne (nuance faite pour le noir). */}
              <span className="flex min-w-0 flex-col gap-0.5 lg:gap-1">
                <span className="truncate text-[15px] font-semibold lg:text-[17px]">{prochain.nom}</span>
                <span className="truncate text-[13px] font-medium text-v4-sur-inverse/75 tabular-nums lg:text-[15px]">
                  <span className="v4-montant font-semibold text-v4-accent-inverse">−{montantV4(prochain.montant).chiffres}&nbsp;€</span> · le{" "}
                  {dateCourte(prochain.prochain)}
                </span>
              </span>
            </>
          ) : (
            <>
              <span className="v4-chiffres text-[40px] leading-[0.9] lg:text-[56px]">—</span>
              <span className="text-sm font-semibold">{abonnements.length ? "Aucun prélèvement" : "Aucun abonnement"}</span>
            </>
          )}
        </section>

        {/* Le coût ramené au mois (calculé par la base), et sur un an. Avec des
            entrées : la différence en gros, dépenses et entrées dessous. */}
        {entrees ? (
          <section aria-label="Par mois : entrées moins dépenses" className={`v4-monte ${CARTE} @container bg-v4-carte`} style={{ ...rang(1), ...largeurEm(entrees.differenceParMois) }}>
            <h2 className={`${ETIQUETTE} text-v4-discret`}>Par mois</h2>
            <MontantV4
              valeur={entrees.differenceParMois}
              className={`leading-[0.9] ${taille(montantV4(entrees.differenceParMois).chiffres + " €", GRAND)}`}
            />
            <span className="flex flex-col gap-0.5 lg:hidden">
              <DepensesEntrees depenses={totaux.parMois} entrees={entrees.parMois} />
            </span>
            <span className="hidden text-sm text-v4-discret lg:block">
              <DepensesEntrees depenses={totaux.parMois} entrees={entrees.parMois} long />
            </span>
          </section>
        ) : (
          <section aria-label="Coût par mois" className={`v4-monte ${CARTE} @container bg-v4-carte`} style={{ ...rang(1), ...largeurEm(-totaux.parMois) }}>
            <h2 className={`${ETIQUETTE} text-v4-discret`}>Par mois</h2>
            <MontantV4
              valeur={-totaux.parMois}
              className={`leading-[0.9] ${taille(montantV4(totaux.parMois).chiffres + " €", GRAND)}`}
            />
            <span className="flex flex-col gap-0.5 lg:hidden">
              <span className="text-[13px] font-semibold tabular-nums">
                <span className="v4-montant">
                  {totaux.parAn > 0 && "−"}
                  {montantV4(totaux.parAn).chiffres}&nbsp;€
                </span>{" "}
                par an
              </span>
              <span className={`${ETIQUETTE} text-v4-discret`}>{nombre}</span>
            </span>
            <span className="hidden text-sm text-v4-discret lg:block">{nombre}, les annuels ramenés au mois.</span>
          </section>
        )}

        {/* PC : sur un an. */}
        <section aria-label={entrees ? "Par an : entrées moins dépenses" : "Coût par an"} className={`v4-monte ${CARTE} @container hidden bg-v4-carte lg:flex`} style={{ ...rang(2), ...largeurEm(entrees ? entrees.differenceParAn : -totaux.parAn) }}>
          <h2 className={`${ETIQUETTE} text-v4-discret`}>Par an</h2>
          <MontantV4
            valeur={entrees ? entrees.differenceParAn : -totaux.parAn}
            className={`leading-[0.9] ${GRAND}`}
          />
          {entrees ? (
            <span className="text-sm text-v4-discret">
              <DepensesEntrees depenses={totaux.parAn} entrees={entrees.parAn} long />
            </span>
          ) : (
            <span className="text-sm text-v4-discret">Soit <span className="v4-montant">{montantV4(totaux.parJour).chiffres}&nbsp;€</span> par jour.</span>
          )}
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
                <li key={a.id}>
                  <button type="button" onClick={() => ouvrirDetail(a)} className={`v4-appui ${LIGNE}`}>
                    <span className="squircle-sm flex h-[42px] w-[42px] shrink-0 items-center justify-center bg-v4-tuile">
                      <Trace d={iconeAbonnement(a)} />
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
                      {a.confirmer && a.prochain <= today ? (
                        <PastilleAttente />
                      ) : (
                        <span className={`${ETIQUETTE} tracking-[0.06em] ${quand.proche && !a.entree ? "text-v4-depense-petit" : "text-v4-discret"}`}>
                          {quand.texte}
                        </span>
                      )}
                    </span>
                  </button>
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
                  <th scope="col" className="w-7">
                    <span className="sr-only">Détail</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((a) => {
                  const quand = echeance(a.prochain, today);
                  const ou = ouVa(a, tousLesComptes);
                  return (
                    <tr
                      key={a.id}
                      onClick={() => ouvrirDetail(a)}
                      className={`cursor-pointer [&>td]:h-[62px] [&>td]:border-t [&>td]:border-dashed [&>td]:border-v4-trait [&>td]:px-1.5 ${
                        detail?.id === a.id ? "[&>td]:bg-v4-tuile" : "hover:[&>td]:bg-v4-tuile/50"
                      }`}
                    >
                      <td>
                        <span className="squircle-sm flex h-10 w-10 items-center justify-center bg-v4-tuile">
                          <Trace d={iconeAbonnement(a)} taille={18} />
                        </span>
                      </td>
                      <td>
                        <span className="flex min-w-0 flex-col gap-0.5">
                          {/* Le nom est le bouton (clavier, lecteur d'écran) ; un clic n'importe où sur la ligne suffit. */}
                          <button
                            type="button"
                            className="max-w-full truncate text-left text-[15px] font-semibold outline-offset-4 focus-visible:outline-2 focus-visible:outline-v4-accent"
                          >
                            {a.nom}
                          </button>
                          {ou && <span className={`${ETIQUETTE} truncate tracking-[0.1em] text-v4-discret`}>{ou}</span>}
                        </span>
                      </td>
                      <td className="truncate text-sm text-v4-discret">{rythmeTexte(a)}</td>
                      <td className={`${ETIQUETTE} text-[11px] tracking-[0.08em] ${quand.proche && !a.entree ? "text-v4-depense-petit" : "text-v4-discret"}`}>
                        {a.confirmer && a.prochain <= today ? <PastilleAttente /> : quand.texte}
                      </td>
                      <td className="text-right">
                        <Prix a={a} className="text-[20px]" />
                      </td>
                      <td className="text-v4-discret">
                        <Trace d="M8 5l5 5-5 5" epaisseur={1.8} taille={16} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Le détail : feuille du bas sur téléphone, panneau à droite sur PC. */}
      <Feuille titre="Abonnement" evenement={EVENEMENT_DETAIL} onFerme={fermerDetail} droite>
        {detail && <DetailAbonnementV4 key={detail.id} a={detail} today={today} onModifier={() => ouvrirFeuille(detail)} />}
      </Feuille>

      <Feuille titre={edite ? "Modifier l'abonnement" : "Nouvel abonnement"} evenement={EVENEMENT}>
        <FormulaireAbonnementV4
          key={tour}
          abonnement={edite}
          categories={categories}
          comptes={comptes}
          compteParDefaut={compte || comptePrincipal}
          today={today}
        />
      </Feuille>
    </div>
  );
}

/** Retire un paramètre de l'adresse sans recharger la page. */
function retirerDeLAdresse(nom: string) {
  const adresse = new URL(window.location.href);
  if (!adresse.searchParams.has(nom)) return;
  adresse.searchParams.delete(nom);
  window.history.replaceState(window.history.state, "", adresse);
}

/** Une entrée « Me demander » arrivée à échéance, sans réponse (étape F). */
function PastilleAttente() {
  return (
    <span className="v4-etiquette rounded-md bg-v4-entree-fond px-1.5 py-0.5 text-[9px] tracking-[0.1em] whitespace-nowrap text-v4-entree-petit">
      {PASTILLE_ATTENTE}
    </span>
  );
}
