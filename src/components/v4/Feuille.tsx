"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef } from "react";

// Durée de la sortie : la même que dialog.v4-feuille[data-ferme] (globals.css).
const SORTIE_MS = 600;

const FermerContexte = createContext<() => void>(() => {});

/** Dans le contenu d'une feuille : la fonction qui la ferme (avec l'animation). */
export const useFermerFeuille = () => useContext(FermerContexte);

/**
 * Feuille qui sort du bas, sur l'élément <dialog> natif ouvert avec
 * showModal() : le focus reste dans la feuille, Échap la ferme, l'écran
 * derrière est inerte. Se ferme aussi en touchant la zone assombrie.
 * Pas de glissement vers le bas pour fermer (décision de Tom, étape 3) : la
 * petite barre grise est seulement visuelle.
 *
 * S'ouvre par son propre bouton (`bouton`), ou par un événement envoyé sur
 * window (`evenement`) quand plusieurs boutons, ailleurs dans la page,
 * ouvrent la même feuille. À l'ouverture, le focus va sur l'élément marqué
 * `data-focus-initial` s'il y en a un. Le contenu se ferme avec
 * useFermerFeuille() ; `onFerme` est appelé une fois la feuille fermée.
 * `droite` : sur PC (1 024 px), panneau qui glisse depuis la droite.
 * Sinon, sur PC, la feuille monte jusqu'à 16 px du haut de l'écran, et sur
 * téléphone jusqu'à 40 px du haut de la place visible (dvh : sans la barre de
 * Safari). Sur un écran bas (820 px ou moins, PC ou téléphone), la petite
 * barre grise disparaît. Le contenu qui veut garder son bouton en bas prend
 * min-h-0 et fait défiler seulement son milieu (AjoutV4, FeuilleAbonnementV4).
 */
export function Feuille({
  titre,
  bouton,
  classeBouton = "v4-bouton",
  evenement,
  onFerme,
  droite = false,
  children,
}: {
  titre: string;
  /** Contenu du bouton qui ouvre la feuille. */
  bouton?: React.ReactNode;
  classeBouton?: string;
  evenement?: string;
  onFerme?: () => void;
  droite?: boolean;
  children: React.ReactNode;
}) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const idTitre = useId();

  const ouvrir = useCallback(() => {
    const d = dialogue.current;
    if (!d || d.open) return;
    // L'écran recule depuis le haut de ce qui est affiché, pas depuis le haut
    // de la page (globals.css, .v4-recule).
    document.documentElement.style.setProperty("--v4-defile", `${window.scrollY}px`);
    d.showModal();
    d.querySelector<HTMLElement>("[data-focus-initial]")?.focus();
  }, []);

  function fermer() {
    const d = dialogue.current;
    if (!d?.open || d.dataset.ferme !== undefined) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return d.close();
    d.dataset.ferme = "";
    setTimeout(() => d.close(), SORTIE_MS);
  }

  useEffect(() => {
    if (!evenement) return;
    window.addEventListener(evenement, ouvrir);
    return () => window.removeEventListener(evenement, ouvrir);
  }, [evenement, ouvrir]);

  return (
    <>
      {bouton && (
        <button type="button" className={classeBouton} onClick={ouvrir}>
          {bouton}
        </button>
      )}
      <dialog
        ref={dialogue}
        aria-labelledby={idTitre}
        className={droite ? "v4-feuille v4-feuille-droite" : "v4-feuille"}
        onCancel={(e) => {
          e.preventDefault();
          fermer();
        }}
        onClose={(e) => {
          delete e.currentTarget.dataset.ferme;
          onFerme?.();
        }}
        // Un appui sur la zone assombrie arrive sur le <dialog> lui-même : le
        // contenu le recouvre entièrement partout ailleurs.
        onClick={(e) => e.target === e.currentTarget && fermer()}
      >
        <div
          className={`flex max-h-[calc(100dvh-2.5rem)] flex-col gap-2 overflow-y-auto px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] max-lg:ecran-bas:pb-[max(1rem,env(safe-area-inset-bottom))] ${
            droite ? "lg:h-full lg:max-h-none lg:gap-3 lg:p-5" : "lg:max-h-[calc(100dvh-1rem)] lg:ecran-bas:pb-4"
          }`}
        >
          <span aria-hidden="true" className={`h-[5px] w-[38px] shrink-0 self-center rounded-full bg-v4-trait ecran-bas:hidden ${droite ? "lg:hidden" : ""}`} />
          {/* En-tête des maquettes : ✕ à gauche, titre au centre. */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={fermer}
              aria-label="Fermer"
              className="squircle-sm flex h-11 w-11 shrink-0 items-center justify-center bg-v4-carte"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M3 3l10 10M13 3L3 13" />
              </svg>
            </button>
            <h2 id={idTitre} className="v4-etiquette text-xs tracking-[0.14em] text-v4-encre">
              {titre}
            </h2>
            <span aria-hidden="true" className="w-11 shrink-0" />
          </div>
          <FermerContexte value={fermer}>{children}</FermerContexte>
        </div>
      </dialog>
    </>
  );
}
