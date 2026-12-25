"use client";

import { useEffect, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { Feuille, useFermerFeuille } from "@/components/v4/Feuille";
import { Tourne } from "@/components/v4/Icone";
import { CARTE_SECTION, ENTETE_SECTION, ETIQUETTE } from "../../settings/formes-v4";
import { changerActivation, regenererMotDePasse, supprimerCompte } from "../actions";
import { Pastille, type Ton } from "../formes";
import { MotDePasseAffiche } from "./MotDePasseAffiche";

// La liste des comptes de l'Administration et la feuille d'un compte : ses
// actions (mot de passe provisoire, désactiver, supprimer) demandent un second
// appui, la conséquence écrite dessous. Les actions serveur (../actions.ts)
// font toutes les vérifications : cette page ne fait que les proposer.

export type CompteAdmin = {
  id: string;
  email: string;
  etiquettes: { texte: string; ton: Ton }[];
  dates: string;
  /** Ton propre compte : aucune action, pas de feuille. */
  cestMoi: boolean;
  actif: boolean;
  /** « Nouveau mot de passe provisoire » et « Supprimer » : pas pour la démo. */
  motDePasse: boolean;
  /** Abonnement GoCardless en cours (actif ou en impayé). */
  abonne: boolean;
};

const EVENEMENT = "tcif-admin-compte";
const CONFIRMATION_MS = 6000;
const CHEVRON = (
  <svg width="8" height="13" viewBox="0 0 8 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-v4-trait">
    <path d="M1.5 1.5l5 5-5 5" />
  </svg>
);

function Resume({ c }: { c: CompteAdmin }) {
  return (
    <>
      {c.etiquettes.length > 0 && (
        <span className="flex flex-wrap gap-1.5">
          {c.etiquettes.map((e) => (
            <Pastille key={e.texte} ton={e.ton}>
              {e.texte}
            </Pastille>
          ))}
        </span>
      )}
      <span className="text-[13px] leading-snug text-v4-discret">{c.dates}</span>
    </>
  );
}

export function ComptesAdmin({ comptes, erreurLecture }: { comptes: CompteAdmin[]; erreurLecture: boolean }) {
  // Le compte ouvert, gardé tel quel s'il disparaît (supprimé) pendant que la feuille se ferme.
  const [choisi, setChoisi] = useState<CompteAdmin | null>(null);
  const actuel = (choisi && comptes.find((c) => c.id === choisi.id)) ?? choisi;

  function ouvrir(c: CompteAdmin) {
    flushSync(() => setChoisi(c));
    window.dispatchEvent(new Event(EVENEMENT));
  }

  return (
    <section className="flex min-w-0 flex-col">
      <div className={ENTETE_SECTION}>
        <h2 className={`${ETIQUETTE} text-v4-discret`}>{`Comptes (${comptes.length})`}</h2>
      </div>
      {erreurLecture && (
        <p role="alert" className="squircle-sm mb-2 bg-v4-depense-fond px-4 py-3 text-sm font-medium text-v4-depense-petit">
          {"La liste des comptes n'a pas pu être chargée."}
        </p>
      )}
      <div className={CARTE_SECTION}>
        {comptes.map((c) => {
          const contenu = (
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="text-[15px] font-medium break-all">{c.email}</span>
              <Resume c={c} />
            </span>
          );
          // Aucune action sur ton propre compte : te désactiver ou te redonner
          // un mot de passe provisoire fermerait l'unique accès à cette page.
          return c.cestMoi ? (
            <div key={c.id} className="flex min-h-14 items-center gap-3 py-3">
              {contenu}
            </div>
          ) : (
            <button key={c.id} type="button" onClick={() => ouvrir(c)} className="v4-appui flex min-h-14 w-full items-center gap-3 py-3 text-left">
              {contenu}
              {CHEVRON}
            </button>
          );
        })}
      </div>

      <Feuille titre="Compte" evenement={EVENEMENT} droite>
        {actuel && <DetailCompte key={actuel.id} c={actuel} />}
      </Feuille>
    </section>
  );
}

function DetailCompte({ c }: { c: CompteAdmin }) {
  const fermer = useFermerFeuille();
  const [erreur, setErreur] = useState<string | null>(null);
  const [motDePasse, setMotDePasse] = useState<string | null>(null);
  const [reactivation, demarrerReactivation] = useTransition();
  const desactiver = c.abonne
    ? "La personne sera déconnectée. Ses données sont conservées. Son abonnement GoCardless sera résilié. Une réactivation ne le rétablira pas : la personne devra signer un nouveau mandat."
    : "La personne sera déconnectée. Ses données sont conservées.";
  const supprimer = c.abonne
    ? "Définitif : le compte et toutes ses données (opérations, factures…). Impossible à annuler. Son abonnement GoCardless sera résilié et son mandat annulé avant."
    : "Définitif : le compte et toutes ses données (opérations, factures…). Impossible à annuler.";

  return (
    <div className="flex flex-col gap-3 pb-1">
      <div className="squircle-sm flex flex-col gap-1.5 bg-v4-carte px-4 py-3.5">
        <span className="text-[17px] font-semibold break-all">{c.email}</span>
        <Resume c={c} />
      </div>

      {motDePasse && <MotDePasseAffiche motDePasse={motDePasse} />}

      {c.motDePasse && (
        <BoutonConfirme
          libelle="Nouveau mot de passe provisoire"
          confirmation="Confirmer le nouveau mot de passe"
          enCours="Génération…"
          aide="L'actuel ne fonctionnera plus."
          lancer={async () => {
            const r = await regenererMotDePasse(c.id);
            setErreur(r.erreur ?? null);
            setMotDePasse(r.motDePasse ?? null);
          }}
        />
      )}

      {c.actif ? (
        <BoutonConfirme
          libelle="Désactiver"
          confirmation="Confirmer la désactivation"
          enCours="Désactivation…"
          aide={desactiver}
          lancer={async () => setErreur((await changerActivation(c.id, false)).erreur ?? null)}
        />
      ) : (
        <button
          type="button"
          disabled={reactivation}
          onClick={() => demarrerReactivation(async () => setErreur((await changerActivation(c.id, true)).erreur ?? null))}
          className="v4-bouton w-full disabled:opacity-50"
        >
          {reactivation ? (
            <>
              <Tourne />
              Réactivation…
            </>
          ) : (
            "Réactiver"
          )}
        </button>
      )}

      {c.motDePasse && (
        <BoutonConfirme
          danger
          libelle="Supprimer"
          confirmation="Confirmer la suppression"
          enCours="Suppression…"
          aide={supprimer}
          lancer={async () => {
            const r = await supprimerCompte(c.id);
            if (r.erreur) setErreur(r.erreur);
            else fermer();
          }}
        />
      )}

      {erreur && (
        <p role="alert" className="text-center text-sm font-semibold text-v4-depense-petit">
          {erreur}
        </p>
      )}
    </div>
  );
}

/** Premier appui : le bouton demande confirmation pendant quelques secondes. Second appui : l'action part. */
function BoutonConfirme({
  libelle,
  confirmation,
  enCours: texteEnCours,
  aide,
  danger = false,
  lancer,
}: {
  libelle: string;
  confirmation: string;
  enCours: string;
  aide: string;
  danger?: boolean;
  lancer: () => Promise<void>;
}) {
  const [confirmer, setConfirmer] = useState(false);
  const [enCours, demarrer] = useTransition();

  useEffect(() => {
    if (!confirmer) return;
    const minuterie = setTimeout(() => setConfirmer(false), CONFIRMATION_MS);
    return () => clearTimeout(minuterie);
  }, [confirmer]);

  const style = confirmer
    ? danger
      ? "border-transparent bg-v4-depense text-[#141414]"
      : "border-transparent bg-v4-inverse text-v4-sur-inverse"
    : danger
      ? "border-v4-depense-petit text-v4-depense-petit"
      : "border-transparent bg-v4-carte";

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={enCours}
        aria-live="polite"
        onClick={() => {
          if (!confirmer) return setConfirmer(true);
          setConfirmer(false);
          demarrer(lancer);
        }}
        className={`v4-appui squircle-sm inline-flex min-h-12 w-full items-center justify-center gap-2 border-[1.5px] px-4 text-[15px] font-semibold disabled:opacity-60 ${style}`}
      >
        {enCours ? (
          <>
            <Tourne />
            {texteEnCours}
          </>
        ) : confirmer ? (
          confirmation
        ) : (
          libelle
        )}
      </button>
      <p className="px-1 text-[13px] leading-snug text-v4-discret">{aide}</p>
    </div>
  );
}
