"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { Bloc, EcranDeChargement } from "@/components/Squelette";
import { BoutonEnregistrer, EnTeteRetour, ErreurBas, MILIEU, useEnregistrerPuisFermer } from "@/components/v4/Enregistrement";
import { Feuille } from "@/components/v4/Feuille";
import { OEIL, OEIL_BARRE, Tourne, Trace } from "@/components/v4/Icone";
import { jourMoisAn } from "@/lib/format";
import { MOTIF_MONTANT } from "@/lib/montant";
import { montantV4 } from "@/lib/montant-v4";
import { cacherDeLAccueil } from "../../actions";
import { CHAMP, ChampDate, Choix, SAISIE_TEXTE } from "../../components/ChampsV4";
import { changerSoldeDepartV4, creerLivretV4, reafficherCompteV4 } from "../actions-v4";
import { CARTE_SECTION, ENTETE_SECTION, ETIQUETTE, PAGE } from "../formes-v4";

// Mes comptes (V4) : le total des comptes visibles, chaque compte avec son
// solde et son œil (caché de l'accueil), le solde de départ en touchant un
// compte, « Nouveau compte » (un livret), et les comptes masqués avant la V4
// (l'interface d'avant savait masquer), à réafficher. Pas de « Masquer » ici (décision de Tom).

export interface CompteMesComptes {
  id: string;
  nom: string;
  livret: boolean;
  solde: number;
  cacheAccueil: boolean;
  depart: number;
  departLe: string;
  detail: { avant: string; montant: string; apres: string };
}

const EVENEMENT_SOLDE = "v4:solde-depart";
const EVENEMENT_LIVRET = "v4:nouveau-livret";
const ICONE_COURANT = "M3 5.5h14a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM2 8.5h16";
const ICONE_LIVRET = "M10 3v10M6 9l4 4 4-4M4 17h12";
const LISTE = "grid gap-2.5 lg:grid-cols-2 lg:gap-4";
const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

export function MesComptesV4({ comptes, masques }: { comptes: CompteMesComptes[]; masques: { id: string; nom: string; livret: boolean }[] }) {
  // L'œil change tout de suite, le total aussi ; puis la page est relue.
  const [liste, basculer] = useOptimistic(comptes, (etat, id: string) =>
    etat.map((c) => (c.id === id ? { ...c, cacheAccueil: !c.cacheAccueil } : c)),
  );
  const [choisi, setChoisi] = useState<CompteMesComptes | null>(null);
  // Chaque ouverture de « Nouveau livret » repart d'un champ vide.
  const [tourLivret, setTourLivret] = useState(0);
  const total = montantV4(
    liste.filter((c) => !c.cacheAccueil).reduce((somme, c) => somme + c.solde, 0),
    { solde: true },
  );

  function ouvrirSolde(compte: CompteMesComptes) {
    // La feuille s'ouvre sur ce compte, déjà rendu.
    flushSync(() => setChoisi(compte));
    window.dispatchEvent(new Event(EVENEMENT_SOLDE));
  }

  return (
    <div className={PAGE}>
      <EnTeteRetour retour="/settings" nomRetour="Réglages" titre="Mes comptes" />

      <section aria-label="Total des comptes visibles" className="v4-monte squircle flex flex-col gap-1.5 bg-v4-inverse px-5 py-4 text-v4-sur-inverse lg:px-[22px] lg:py-5" style={rang(0)}>
        <h2 className={`${ETIQUETTE} text-v4-discret-inverse`}>Total des comptes visibles</h2>
        <span className={`v4-chiffres v4-montant text-[48px] leading-none whitespace-nowrap ${total.sens === "depense" ? "text-v4-depense" : ""}`}>
          {total.signe}
          {total.chiffres}
          <span className="text-[22px] text-v4-discret-inverse">&nbsp;€</span>
        </span>
      </section>

      <ul className={`v4-monte ${LISTE}`} style={rang(1)}>
        {liste.map((c) => {
          const solde = montantV4(c.solde, { solde: true });
          const oeil = c.cacheAccueil ? `Remettre ${c.nom} sur l'accueil` : `Cacher ${c.nom} de l'accueil`;
          return (
            <li
              key={c.id}
              className={`squircle flex items-center gap-3 py-3.5 pr-3.5 pl-4 ${
                c.cacheAccueil ? "border-[1.5px] border-dashed border-v4-trait text-v4-discret" : "bg-v4-carte"
              }`}
            >
              <button type="button" onClick={() => ouvrirSolde(c)} className="v4-appui flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className="squircle-sm flex h-11 w-11 shrink-0 items-center justify-center bg-v4-tuile">
                  <Trace d={c.livret ? ICONE_LIVRET : ICONE_COURANT} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="truncate text-[17px] font-semibold">{c.nom}</span>
                    <span className={`${ETIQUETTE} shrink-0 text-v4-discret`}>{c.livret ? "Livret" : "Courant"}</span>
                  </span>
                  <span
                    className={`v4-chiffres v4-montant text-[24px] leading-[1.05] whitespace-nowrap ${
                      solde.sens === "depense" && !c.cacheAccueil ? "text-v4-depense" : ""
                    }`}
                  >
                    {solde.signe}
                    {solde.chiffres}&nbsp;€
                  </span>
                  <span className="text-xs leading-snug text-v4-discret">
                    {c.cacheAccueil ? (
                      "Caché de l'accueil"
                    ) : (
                      <>
                        {c.detail.avant}
                        {c.detail.montant && <span className="v4-montant whitespace-nowrap">{c.detail.montant}</span>}
                        {c.detail.apres}
                      </>
                    )}
                  </span>
                </span>
              </button>
              <form
                action={async () => {
                  basculer(c.id);
                  await cacherDeLAccueil(c.id, !c.cacheAccueil);
                }}
              >
                <button
                  type="submit"
                  aria-label={oeil}
                  title={oeil}
                  className="v4-appui squircle-sm flex h-11 w-11 shrink-0 items-center justify-center bg-v4-tuile text-v4-encre"
                >
                  <Trace d={c.cacheAccueil ? OEIL_BARRE : OEIL} />
                </button>
              </form>
            </li>
          );
        })}
        <li className="flex">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(EVENEMENT_LIVRET))}
            className="v4-appui squircle flex min-h-[60px] flex-1 items-center justify-center gap-2 border-[1.5px] border-dashed border-v4-trait text-[15px] font-semibold"
          >
            <Trace d="M10 4v12M4 10h12" epaisseur={2} taille={16} />
            Nouveau compte
          </button>
        </li>
      </ul>

      <p className="v4-monte px-4 text-center text-[13px] leading-snug text-v4-discret lg:px-1 lg:text-left" style={rang(2)}>
        Un compte caché disparaît de l&apos;accueil et du total. Ses opérations restent gardées.
      </p>

      {masques.length > 0 && (
        <section className="v4-monte flex flex-col lg:max-w-[calc(50%-0.5rem)]" style={rang(2)}>
          <div className={ENTETE_SECTION}>
            <h2 className={`${ETIQUETTE} text-v4-discret`}>Comptes masqués</h2>
          </div>
          <div className={CARTE_SECTION}>
            {masques.map((m) => (
              <Masque key={m.id} {...m} />
            ))}
          </div>
          <p className="px-1.5 pt-2 text-[13px] leading-snug text-v4-discret">
            Masqués partout, depuis l&apos;ancienne interface. Leurs opérations restent gardées.
          </p>
        </section>
      )}

      <Feuille titre={choisi?.nom ?? "Compte"} evenement={EVENEMENT_SOLDE}>
        {choisi && <SoldeDepart key={choisi.id} compte={choisi} />}
      </Feuille>
      <Feuille titre="Nouveau livret" evenement={EVENEMENT_LIVRET} onFerme={() => setTourLivret((t) => t + 1)}>
        <NouveauLivret key={tourLivret} />
      </Feuille>
    </div>
  );
}

function Masque({ id, nom, livret }: { id: string; nom: string; livret: boolean }) {
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <div className="flex min-h-14 items-center gap-3 py-2">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-medium">{nom}</span>
        <span className={`${ETIQUETTE} text-v4-discret`}>{livret ? "Livret" : "Courant"}</span>
        {erreur && (
          <span role="alert" className="text-xs font-semibold text-v4-depense-petit">
            {erreur}
          </span>
        )}
      </span>
      <button
        type="button"
        disabled={enCours}
        onClick={() =>
          demarrer(async () => {
            const { erreur } = await reafficherCompteV4(id).catch(() => ({ erreur: "Pas réaffiché. Retente dans un instant." }));
            setErreur(erreur ?? null);
          })
        }
        className="v4-appui squircle-sm flex h-10 shrink-0 items-center gap-2 bg-v4-tuile px-4 text-sm font-semibold disabled:opacity-60"
      >
        {enCours && <Tourne taille={14} />}
        Réafficher
      </button>
    </div>
  );
}

/** Le solde du compte à une date, positif ou à découvert. */
function SoldeDepart({ compte }: { compte: CompteMesComptes }) {
  const { etat, lancer } = useEnregistrerPuisFermer();
  const [decouvert, setDecouvert] = useState(compte.depart < 0);
  const [date, setDate] = useState(compte.departLe);

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const donnees = new FormData(e.currentTarget);
    lancer(() => changerSoldeDepartV4(compte.id, donnees));
  }

  return (
    <form onSubmit={envoyer} className="flex min-h-0 flex-col gap-3">
      <div className={MILIEU}>
        <p className="px-1 text-[15px] leading-snug text-v4-discret">
          Le solde de départ : ce qu&apos;il y avait sur le compte à cette date. Les opérations d&apos;après s&apos;y ajoutent.
        </p>
        <input type="hidden" name="decouvert" value={decouvert ? "1" : ""} />
        <input type="hidden" name="date" value={date} />
        <div className="flex gap-2">
          <div role="group" aria-label="Signe du solde" className="squircle-sm grid shrink-0 grid-cols-2 gap-1 bg-v4-carte p-1">
            {[false, true].map((negatif) => (
              <button
                key={String(negatif)}
                type="button"
                aria-pressed={decouvert === negatif}
                aria-label={negatif ? "À découvert" : "Positif"}
                onClick={() => setDecouvert(negatif)}
                className={`squircle-sm h-10 w-11 text-xl font-bold ${decouvert === negatif ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"}`}
              >
                {negatif ? "−" : "+"}
              </button>
            ))}
          </div>
          <label className={`${CHAMP} flex-1`}>
            <span className={`${ETIQUETTE} shrink-0 text-v4-discret`}>Montant</span>
            <input
              name="montant"
              inputMode="decimal"
              required
              pattern={MOTIF_MONTANT}
              title="Un montant, avec deux décimales au plus"
              defaultValue={String(Math.abs(compte.depart)).replace(".", ",")}
              enterKeyHint="done"
              autoComplete="off"
              className={`${SAISIE_TEXTE} text-right`}
            />
            <span className="text-base font-semibold text-v4-discret">€</span>
          </label>
        </div>
        <Choix etiquette="Date" valeur={jourMoisAn(date)}>
          <ChampDate valeur={date} onChange={setDate} />
        </Choix>
        {compte.livret && (
          <Link
            href={`/dashboard/epargne?compte=${compte.id}`}
            className="v4-appui squircle-sm flex min-h-12 items-center justify-between gap-3 bg-v4-carte px-3.5 text-[15px] font-semibold"
          >
            Voir l&apos;épargne
            <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      <ErreurBas etat={etat} />
      <BoutonEnregistrer etat={etat} />
    </form>
  );
}

function NouveauLivret() {
  const { etat, lancer } = useEnregistrerPuisFermer();
  const [nom, setNom] = useState("");

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!nom.trim()) return;
    const donnees = new FormData(e.currentTarget);
    lancer(() => creerLivretV4(donnees));
  }

  return (
    <form onSubmit={envoyer} className="flex min-h-0 flex-col gap-3">
      <div className={MILIEU}>
        <p className="px-1 text-[15px] leading-snug text-v4-discret">
          Un livret d&apos;épargne : tu y verses depuis tes comptes, et tu en retires quand tu veux.
        </p>
        <label className={CHAMP}>
          <span className={`${ETIQUETTE} w-12 shrink-0 text-v4-discret`}>Nom</span>
          <input
            name="nom"
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            maxLength={40}
            required
            placeholder="Livret A"
            autoComplete="off"
            enterKeyHint="done"
            className={SAISIE_TEXTE}
          />
        </label>
      </div>
      <ErreurBas etat={etat} />
      <BoutonEnregistrer etat={etat} desactive={!nom.trim()}>
        Créer le livret
      </BoutonEnregistrer>
    </form>
  );
}

/** Pendant le chargement (loading.tsx) : les mêmes formes. */
export function SqueletteMesComptesV4({ className = "" }: { className?: string }) {
  return (
    <EcranDeChargement quoi="de tes comptes" className={`${PAGE} ${className}`}>
      <div className="flex items-center gap-3 lg:gap-4 lg:px-1 lg:pt-1.5">
        <Bloc className="squircle-sm h-11 w-11 shrink-0" />
        <span className="v4-etiquette text-xs tracking-[0.14em] lg:v4-texte lg:text-[32px] lg:font-semibold lg:tracking-[-0.01em] lg:normal-case">
          Mes comptes
        </span>
      </div>
      <Bloc className="squircle h-[96px] lg:h-[104px]" />
      <div className={LISTE}>
        {[0, 1, 2].map((i) => (
          <Bloc key={i} className="squircle h-[100px]" />
        ))}
      </div>
    </EcranDeChargement>
  );
}
