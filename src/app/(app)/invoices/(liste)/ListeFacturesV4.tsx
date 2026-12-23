"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  dateFacture,
  etatTexte,
  filtresFactures,
  montantSigne,
  motsFacture,
  resteAPayer,
  type FactureV4,
  type FiltreFactures,
} from "@/lib/factures-v4";
import { montantV4 } from "@/lib/montant-v4";
import { Trace } from "@/components/v4/Icone";
import { PastilleCompte } from "@/components/v4/PastilleCompte";
import {
  CARTE,
  CARTES,
  DOCUMENT,
  ENTETE,
  LIGNE,
  LIGNE_DEVIS,
  LIGNE_PLEINE,
  PAGE,
  PUCES,
  SENS,
  TABLEAU,
  VIGNETTE,
} from "./formes-v4";

// Partie vivante de la page Factures V4 (FacturesV4.tsx) : le compte, la carte
// « À payer », l'import, Reçues / Envoyées, les filtres et la liste. Tout est
// déjà chargé : changer de compte, de sens ou de filtre trie sur place. Le
// compte choisi reste dans l'adresse (?compte=…), comme Abonnements.
// - téléphone (maquette « Factures ») : compte, carte noire et import côte à
//   côte, Reçues / Envoyées, filtres qui glissent, liste ;
// - 1 024 px (« PC Factures ») : titre et compte, carte noire avec le total,
//   grande zone d'import, sens et filtres sur une ligne, tableau.
// Étape A : une ligne ouvre encore l'ancien détail et « Importer » l'ancienne
// page d'import ; le détail V4 (étape B) et l'import V4 (étape C) suivent.

const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

const ETIQUETTE = "v4-etiquette text-[10px] tracking-[0.12em]";
const TOUS = { id: "", nom: "Tous les comptes" };
const IMPORT = "M10 14V3.5M5.5 8L10 3.5 14.5 8M3.5 16.5h13";

/** « À payer » (à faire), « Payée » (fait), « Devis en attente » (en pointillés). */
function Pastille({ f, className = "px-1.5 py-[3px] text-[9px]" }: { f: FactureV4; className?: string }) {
  const style =
    f.etat === "a_payer"
      ? "bg-v4-depense-fond text-v4-depense-petit"
      : f.etat === "payee"
        ? "bg-v4-entree-fond text-v4-entree-petit"
        : "border border-dashed border-v4-discret/60 text-v4-discret";
  return <span className={`v4-etiquette shrink-0 whitespace-nowrap rounded-md tracking-[0.1em] ${className} ${style}`}>{etatTexte(f)}</span>;
}

/** « −64,20 € » rouge (reçue), « +650,00 € » vert (envoyée), gris pour un devis ; « — » tant qu'il manque. */
function Montant({ f, className = "" }: { f: FactureV4; className?: string }) {
  const valeur = montantSigne(f);
  const forme = `v4-chiffres shrink-0 whitespace-nowrap font-extrabold tabular-nums [font-stretch:75%] ${className}`;
  if (valeur === null) {
    return (
      <span className={`${forme} text-v4-discret`}>
        —<span className="sr-only">montant à compléter</span>
      </span>
    );
  }
  const { signe, chiffres } = montantV4(valeur);
  const couleur = f.etat === "devis" ? "text-v4-discret" : f.envoyee ? "text-v4-entree-petit" : "text-v4-depense-petit";
  return (
    <span className={`${forme} ${couleur}`}>
      {signe}
      {chiffres}&nbsp;€
    </span>
  );
}

export function ListeFacturesV4({
  factures: toutes,
  comptes,
  today,
  compteInitial,
}: {
  factures: FactureV4[];
  comptes: { id: string; nom: string }[];
  today: string;
  compteInitial?: string;
}) {
  const router = useRouter();
  const [compte, setCompte] = useState(comptes.some((c) => c.id === compteInitial) ? compteInitial! : "");
  const [envoyee, setEnvoyee] = useState(false);
  const [filtre, setFiltre] = useState<FiltreFactures>("tout");

  const tousLesComptes = compte === "";
  const duSens = toutes.filter((f) => f.envoyee === envoyee && (tousLesComptes || f.compteId === compte));
  const visibles = duSens.filter((f) => filtre === "tout" || f.etat === filtre);
  const reste = resteAPayer(duSens);
  const total = montantV4(reste.total);
  const mots = motsFacture(envoyee);

  function choisirCompte(id: string) {
    setCompte(id);
    // Gardé pour le rechargement et le retour arrière, sans recharger la page.
    const adresse = new URL(window.location.href);
    if (id) adresse.searchParams.set("compte", id);
    else adresse.searchParams.delete("compte");
    window.history.replaceState(window.history.state, "", adresse);
  }

  /** Date, et compte quand tous les comptes sont affichés : « 05.12 · PERSO ». */
  const meta = (f: FactureV4) =>
    [f.date && dateFacture(f.date, today), tousLesComptes && f.compte].filter(Boolean).join(" · ");

  const vide =
    duSens.length === 0
      ? `Aucune facture ${envoyee ? "envoyée" : "reçue"}${tousLesComptes ? " pour l'instant" : " sur ce compte"}.`
      : filtre === "a_payer"
        ? envoyee
          ? "Rien à encaisser."
          : "Rien à payer."
        : filtre === "payee"
          ? `Aucune facture ${envoyee ? "encaissée" : "payée"}.`
          : "Aucun devis en attente.";

  return (
    <div className={PAGE}>
      {/* Le compte ; sur PC, à côté du titre. */}
      <div className={ENTETE}>
        <div className="flex min-w-0 items-center gap-5">
          <div className="sr-only lg:not-sr-only lg:flex lg:flex-col lg:gap-1">
            <span className={`${ETIQUETTE} hidden text-v4-discret lg:block`}>Reçues et envoyées</span>
            <h1 className="lg:text-[32px] lg:leading-none lg:font-semibold lg:tracking-[-0.01em]">Factures</h1>
          </div>
          <PastilleCompte options={[TOUS, ...comptes]} valeur={compte} onChange={choisirCompte} />
        </div>
      </div>

      <div className={CARTES}>
        {/* Ce qui reste à payer (à encaisser pour les envoyées) : un appui montre ces factures. */}
        <button
          type="button"
          onClick={() => setFiltre("a_payer")}
          className={`v4-monte v4-appui ${CARTE} bg-v4-inverse text-v4-sur-inverse`}
          style={rang(0)}
        >
          <span className={`${ETIQUETTE} text-[11px] tracking-[0.14em] text-v4-discret-inverse`}>{mots.aPayer}</span>
          <span className="v4-chiffres text-[48px] leading-[0.9] lg:text-[64px]">{reste.nombre}</span>
          <span className={`${ETIQUETTE} text-v4-accent-inverse lg:hidden`}>
            {reste.nombre ? "Voir →" : envoyee ? "Tout est encaissé" : "Tout est payé"}
          </span>
          <span className="hidden text-[15px] text-v4-sur-inverse/75 lg:block">
            {reste.nombre ? (
              <>
                Total :{" "}
                <span className="font-semibold text-v4-accent-inverse tabular-nums">
                  {total.signe}
                  {total.chiffres}&nbsp;€
                </span>
              </>
            ) : envoyee ? (
              "Tout est encaissé."
            ) : (
              "Tout est payé."
            )}
          </span>
        </button>

        {/* Importer : l'ancienne page d'import jusqu'à l'étape C. */}
        <Link
          href="/invoices/upload"
          className={`v4-monte v4-appui ${CARTE} items-start border-[1.5px] border-dashed border-v4-discret/60 lg:flex-row lg:items-center lg:justify-center lg:gap-4 lg:border-2`}
          style={rang(1)}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-v4-inverse text-v4-sur-inverse lg:h-12 lg:w-12">
            <Trace d={IMPORT} epaisseur={2} taille={18} />
          </span>
          <span className="flex flex-col gap-1 text-[15px] font-semibold lg:text-[18px]">
            Importer un PDF
            <span className="hidden text-sm font-medium text-v4-discret lg:block">Clique pour choisir un fichier</span>
          </span>
        </Link>
      </div>

      <div className="v4-monte flex flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-4" style={rang(2)}>
        <div role="group" aria-label="Reçues ou envoyées" className={SENS}>
          {[false, true].map((e) => (
            <button
              key={String(e)}
              type="button"
              aria-pressed={e === envoyee}
              onClick={() => setEnvoyee(e)}
              className={`v4-appui squircle-sm h-[38px] text-sm font-semibold ${
                e === envoyee ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"
              }`}
            >
              {e ? "Envoyées" : "Reçues"}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Filtrer les factures" className={PUCES}>
          {filtresFactures(envoyee).map((f) => {
            const actif = f.id === filtre;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={actif}
                onClick={() => setFiltre(f.id)}
                className={`v4-appui squircle-sm h-[38px] shrink-0 border-[1.5px] px-3.5 text-[13px] font-semibold lg:px-4 lg:text-sm ${
                  actif
                    ? "border-transparent bg-v4-inverse text-v4-sur-inverse"
                    : f.id === "devis"
                      ? "border-dashed border-v4-discret/60"
                      : "border-transparent bg-v4-carte"
                }`}
              >
                {f.nom}
              </button>
            );
          })}
        </div>
      </div>

      {visibles.length === 0 ? (
        <p className="v4-monte v4-carte text-[15px] text-v4-discret" style={rang(3)}>
          {vide}
        </p>
      ) : (
        <>
          {/* Téléphone et fenêtre moyenne : la liste. */}
          <ul className="v4-monte flex flex-col gap-1.5 lg:hidden" style={rang(3)}>
            {visibles.map((f) => (
              <li key={f.id}>
                <Link href={`/invoices/${f.id}`} className={`v4-appui ${LIGNE} ${f.etat === "devis" ? LIGNE_DEVIS : LIGNE_PLEINE}`}>
                  <span className={VIGNETTE}>
                    <Trace d={DOCUMENT} taille={16} />
                    <span className="v4-etiquette text-[8px] tracking-[0.1em] text-v4-discret">PDF</span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-[15px] font-semibold">{f.nom}</span>
                    {/* La date passe dessous si la place manque (petit téléphone, gros montant). */}
                    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                      <Pastille f={f} />
                      {meta(f) && <span className="v4-etiquette text-[10px] tracking-[0.08em] text-v4-discret">{meta(f)}</span>}
                    </span>
                  </span>
                  <Montant f={f} className="text-[19px]" />
                </Link>
              </li>
            ))}
          </ul>

          {/* PC : le tableau. */}
          <div className={`v4-monte hidden lg:block ${TABLEAU}`} style={rang(3)}>
            <table className="w-full table-fixed border-collapse text-left">
              <thead className={`${ETIQUETTE} text-v4-discret`}>
                <tr className="[&>th]:px-1.5 [&>th]:pt-2.5 [&>th]:pb-3 [&>th]:font-normal">
                  <th scope="col" className="w-[52px]">
                    <span className="sr-only">Fichier</span>
                  </th>
                  <th scope="col">Nom</th>
                  {/* Sous 1 280 px, date et compte passent sous le nom : le nom garde sa place. */}
                  <th scope="col" className="hidden w-[84px] xl:table-cell">
                    Date
                  </th>
                  <th scope="col" className="hidden w-[13%] xl:table-cell">
                    Compte
                  </th>
                  <th scope="col" className="w-[150px]">
                    État
                  </th>
                  <th scope="col" className="w-[130px] text-right">
                    Montant
                  </th>
                  <th scope="col" className="w-7">
                    <span className="sr-only">Détail</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((f) => (
                  <tr
                    key={f.id}
                    // Un clic n'importe où sur la ligne ; le nom est le lien (clavier, lecteur d'écran).
                    onClick={(e) => {
                      if (!(e.target as HTMLElement).closest("a")) router.push(`/invoices/${f.id}`);
                    }}
                    className="cursor-pointer hover:[&>td]:bg-v4-tuile/50 [&>td]:h-[62px] [&>td]:border-t [&>td]:border-dashed [&>td]:border-v4-trait [&>td]:px-1.5"
                  >
                    <td>
                      <span className="squircle-sm flex h-10 w-9 items-center justify-center bg-v4-tuile">
                        <Trace d={DOCUMENT} taille={16} />
                      </span>
                    </td>
                    <td>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <Link
                          href={`/invoices/${f.id}`}
                          className="max-w-full truncate text-[15px] font-semibold outline-offset-4 focus-visible:outline-2 focus-visible:outline-v4-accent"
                        >
                          {f.nom}
                        </Link>
                        {meta(f) && <span className={`${ETIQUETTE} truncate tracking-[0.08em] text-v4-discret xl:hidden`}>{meta(f)}</span>}
                      </span>
                    </td>
                    <td className="v4-etiquette hidden text-[12px] tracking-[0.04em] xl:table-cell">{f.date ? dateFacture(f.date, today) : "—"}</td>
                    <td className="hidden truncate text-sm text-v4-discret xl:table-cell">{f.compte ?? "—"}</td>
                    <td>
                      <Pastille f={f} className="px-2 py-1 text-[10px]" />
                    </td>
                    <td className="text-right">
                      <Montant f={f} className="text-[20px]" />
                    </td>
                    <td className="text-v4-discret">
                      <Trace d="M8 5l5 5-5 5" epaisseur={1.8} taille={16} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
