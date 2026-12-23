"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useFermerFeuille } from "./Feuille";
import { Tourne } from "./Icone";

// Enregistrer dans la V4 : « Enregistrement… » puis « Enregistré ✓ », ou le
// message d'erreur. Partagé par les Réglages, Mes comptes et leurs feuilles.

export type Etat = "repos" | "encours" | "fait" | { erreur: string };

const ERREUR = "Pas enregistré. Retente dans un instant.";
const lire = (action: () => Promise<{ erreur?: string }>) => action().catch(() => ({ erreur: ERREUR }));

/** Réglage enregistré sur place : « Enregistré ✓ » reste 1,5 s. */
export function useEnregistrement() {
  const [etat, setEtat] = useState<Etat>("repos");
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuterie.current), []);

  async function lancer(action: () => Promise<{ erreur?: string }>): Promise<boolean> {
    clearTimeout(minuterie.current);
    setEtat("encours");
    const { erreur } = await lire(action);
    setEtat(erreur ? { erreur } : "fait");
    if (!erreur) minuterie.current = setTimeout(() => setEtat("repos"), 1500);
    return !erreur;
  }
  return { etat, lancer };
}

/** Feuille qui enregistre puis se ferme : « Enregistré ✓ » 0,6 s, puis elle se ferme. */
export function useEnregistrerPuisFermer() {
  return useEnregistrerPuis(useFermerFeuille());
}

/** « Enregistré ✓ » 0,6 s, puis `apres` (fermer la feuille, revenir à la liste). */
export function useEnregistrerPuis(apres: () => void) {
  const [etat, setEtat] = useState<Etat>("repos");
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuterie.current), []);

  async function lancer(action: () => Promise<{ erreur?: string }>) {
    if (etat === "encours" || etat === "fait") return;
    setEtat("encours");
    const { erreur } = await lire(action);
    if (erreur) return setEtat({ erreur });
    setEtat("fait");
    minuterie.current = setTimeout(() => {
      setEtat("repos");
      apres();
    }, 600);
  }
  return { etat, lancer };
}

/** À côté du titre d'une section. */
export function Statut({ etat }: { etat: Etat }) {
  return (
    <span aria-live="polite" className="flex min-h-4 items-center gap-1.5 text-right text-xs font-semibold">
      {etat === "encours" ? (
        <span className="flex items-center gap-1.5 text-v4-discret">
          <Tourne taille={12} />
          Enregistrement…
        </span>
      ) : etat === "fait" ? (
        <span className="text-v4-entree-petit">Enregistré ✓</span>
      ) : etat === "repos" ? null : (
        <span className="text-v4-depense-petit">{etat.erreur}</span>
      )}
    </span>
  );
}

/** Le milieu d'une feuille qui défile seul : le bouton du bas reste visible. */
export const MILIEU = "-mx-4 -my-1 flex min-h-0 flex-col gap-3 overflow-y-auto px-4 py-1 [&>*]:shrink-0";

export const BOUTON_BAS =
  "v4-appui squircle inline-flex h-[62px] w-full shrink-0 items-center justify-center gap-2 px-5 text-[17px] font-semibold disabled:opacity-40 ecran-bas:h-[52px]";

/** Le message d'erreur au-dessus du bouton du bas. */
export function ErreurBas({ etat }: { etat: Etat }) {
  if (typeof etat !== "object") return null;
  return (
    <p role="alert" className="shrink-0 text-center text-sm font-semibold text-v4-depense-petit">
      {etat.erreur}
    </p>
  );
}

/** Bouton du bas d'une feuille : son texte, puis « Enregistrement… » et « Enregistré ✓ ». */
export function BoutonEnregistrer({
  etat,
  children = "Enregistrer",
  form,
  desactive = false,
}: {
  etat: Etat;
  children?: React.ReactNode;
  form?: string;
  desactive?: boolean;
}) {
  return (
    <button
      type="submit"
      form={form}
      disabled={desactive || etat === "encours" || etat === "fait"}
      aria-live="polite"
      className={`${BOUTON_BAS} bg-v4-inverse text-v4-sur-inverse`}
    >
      {etat === "fait" ? (
        "Enregistré ✓"
      ) : etat === "encours" ? (
        <>
          <Tourne />
          Enregistrement…
        </>
      ) : (
        children
      )}
    </button>
  );
}

/** Retour à la page d'avant, et le titre de la page (étiquette sur téléphone, grand titre sur PC). */
export function EnTeteRetour({ retour, titre, nomRetour }: { retour: string; titre: string; nomRetour: string }) {
  return (
    <div className="flex items-center gap-3 lg:gap-4 lg:px-1 lg:pt-1.5">
      <Link
        href={retour}
        aria-label={`Retour : ${nomRetour}`}
        className="v4-appui squircle-sm flex h-11 w-11 shrink-0 items-center justify-center bg-v4-carte"
      >
        <svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7.5 1.5l-6 6 6 6" />
        </svg>
      </Link>
      <h1 className="v4-etiquette truncate text-xs tracking-[0.14em] lg:v4-texte lg:text-[32px] lg:font-semibold lg:tracking-[-0.01em] lg:normal-case">
        {titre}
      </h1>
    </div>
  );
}
