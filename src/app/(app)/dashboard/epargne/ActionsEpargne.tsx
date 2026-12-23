"use client";

import { useId, useState } from "react";
import { ouvrirAjout } from "../../components/AjoutV4";
import { BOUTON, BOUTONS } from "./formes";

// Déposer : un virement depuis le compte principal vers le livret.
// Retirer : « L'argent va où ? » — un compte courant (virement depuis le
// livret) ou « En espèces » (une dépense « Retrait espèces » sur le livret,
// comme l'ancien bouton). Les deux ouvrent la feuille d'ajout déjà remplie :
// il reste le montant à taper.

const PLUS = "M10 4v12M4 10h12";
const MOINS = "M4 10h12";

function Rond({ d, couleur }: { d: string; couleur: string }) {
  return (
    <span aria-hidden="true" className={`flex h-9 w-9 items-center justify-center rounded-full text-white ${couleur}`}>
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d={d} />
      </svg>
    </span>
  );
}

export function ActionsEpargne({
  livret,
  depuis,
  courants,
  style,
}: {
  livret: string;
  /** Le compte principal (Perso, sinon le premier compte courant). */
  depuis?: string;
  courants: { id: string; nom: string }[];
  style?: React.CSSProperties;
}) {
  const [retrait, setRetrait] = useState(false);
  const idChoix = useId();

  function retirer(remplir: Parameters<typeof ouvrirAjout>[0]) {
    setRetrait(false);
    ouvrirAjout(remplir);
  }

  return (
    <div className="v4-monte flex flex-col gap-2.5" style={style}>
      <div className={BOUTONS}>
        <button type="button" onClick={() => ouvrirAjout({ type: "savings", compte: depuis, vers: livret })} className={`v4-appui ${BOUTON}`}>
          <Rond d={PLUS} couleur="bg-[#1f8a4c]" />
          Déposer
        </button>
        <button
          type="button"
          aria-expanded={retrait}
          aria-controls={idChoix}
          onClick={() => setRetrait((r) => !r)}
          className={`v4-appui ${BOUTON} ${retrait ? "outline-2 outline-v4-encre" : ""}`}
        >
          <Rond d={MOINS} couleur="bg-[#e5482a]" />
          Retirer
        </button>
      </div>
      {retrait && (
        <div id={idChoix} className="squircle flex flex-col gap-2 bg-v4-carte px-4 py-3.5">
          <span className="v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret">L&apos;argent va où ?</span>
          <div className="grid grid-cols-3 gap-1.5">
            {courants.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => retirer({ type: "savings", compte: livret, vers: c.id })}
                className="v4-appui squircle-sm h-11 truncate bg-v4-tuile px-2 text-sm font-semibold"
              >
                {c.nom}
              </button>
            ))}
            <button
              type="button"
              onClick={() => retirer({ type: "expense", compte: livret, libelle: "Retrait espèces" })}
              className="v4-appui squircle-sm h-11 bg-v4-tuile px-2 text-sm font-semibold"
            >
              En espèces
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
