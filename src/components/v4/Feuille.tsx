"use client";

import { useId, useRef } from "react";

// Durée de la sortie : la même que dialog.v4-feuille[data-ferme] (globals.css).
const SORTIE_MS = 600;

/**
 * Feuille qui sort du bas, sur l'élément <dialog> natif ouvert avec
 * showModal() : le focus reste dans la feuille, Échap la ferme, l'écran
 * derrière est inerte. Se ferme aussi en touchant la zone assombrie.
 * Pas de glissement vers le bas pour fermer (décision de Tom, étape 3) : la
 * petite barre grise est seulement visuelle.
 */
export function Feuille({
  titre,
  bouton,
  classeBouton = "v4-bouton",
  children,
}: {
  titre: string;
  /** Contenu du bouton qui ouvre la feuille. */
  bouton: React.ReactNode;
  classeBouton?: string;
  children: React.ReactNode;
}) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const idTitre = useId();

  function ouvrir() {
    // L'écran recule depuis le haut de ce qui est affiché, pas depuis le haut
    // de la page (globals.css, .v4-recule).
    document.documentElement.style.setProperty("--v4-defile", `${window.scrollY}px`);
    dialogue.current?.showModal();
  }

  function fermer() {
    const d = dialogue.current;
    if (!d?.open || d.dataset.ferme !== undefined) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return d.close();
    d.dataset.ferme = "";
    setTimeout(() => d.close(), SORTIE_MS);
  }

  return (
    <>
      <button type="button" className={classeBouton} onClick={ouvrir}>
        {bouton}
      </button>
      <dialog
        ref={dialogue}
        aria-labelledby={idTitre}
        className="v4-feuille"
        onCancel={(e) => {
          e.preventDefault();
          fermer();
        }}
        onClose={(e) => delete e.currentTarget.dataset.ferme}
        // Un appui sur la zone assombrie arrive sur le <dialog> lui-même : le
        // contenu le recouvre entièrement partout ailleurs.
        onClick={(e) => e.target === e.currentTarget && fermer()}
      >
        <div className="flex max-h-[92dvh] flex-col gap-3 overflow-y-auto px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <span aria-hidden="true" className="h-[5px] w-[38px] shrink-0 self-center rounded-full bg-v4-trait" />
          <div className="flex items-center justify-between gap-3">
            <h2 id={idTitre} className="text-lg font-semibold">
              {titre}
            </h2>
            <button
              type="button"
              onClick={fermer}
              aria-label="Fermer"
              className="squircle-sm flex h-11 w-11 shrink-0 items-center justify-center bg-v4-carte"
            >
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
