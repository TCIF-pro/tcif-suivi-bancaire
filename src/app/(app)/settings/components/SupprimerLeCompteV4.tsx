"use client";

import { useActionState, useState } from "react";
import { BOUTON_BAS, MILIEU } from "@/components/v4/Enregistrement";
import { Tourne } from "@/components/v4/Icone";
import { supprimerMonCompte, type EtatSuppression } from "../compte-actions";

// « Supprimer mon compte », dans une feuille V4 : les Réglages (Mon compte)
// et l'écran d'abonnement (chantier 9).
export function SupprimerLeCompte() {
  const [etat, supprimer, enCours] = useActionState<EtatSuppression, FormData>(supprimerMonCompte, {});
  const [coche, setCoche] = useState(false);

  // Entrée sur PC : comme le bouton, et seulement une fois la case cochée.
  function auClavier(e: React.KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Enter" || e.defaultPrevented || !coche) return;
    e.preventDefault();
    e.currentTarget.requestSubmit();
  }

  return (
    <form action={supprimer} onKeyDown={auClavier} className="flex min-h-0 flex-col gap-3">
      <div className={MILIEU}>
        <p className="px-1 text-[15px] leading-relaxed">
          Toutes tes données (comptes, opérations, abonnements suivis, factures) sont effacées définitivement, et ton abonnement TCIF est
          résilié. <strong>Impossible à annuler.</strong>
        </p>
        <label className="squircle-sm flex items-start gap-3 bg-v4-carte p-3.5 text-[15px]">
          <input
            type="checkbox"
            name="confirmation"
            required
            checked={coche}
            onChange={(e) => setCoche(e.target.checked)}
            data-focus-initial
            className="mt-0.5 h-5 w-5 shrink-0 accent-v4-depense"
          />
          Je veux supprimer définitivement mon compte et toutes mes données.
        </label>
      </div>
      {etat.erreur && (
        <p role="alert" className="shrink-0 text-center text-sm font-semibold text-v4-depense-petit">
          {etat.erreur}
        </p>
      )}
      <button type="submit" disabled={!coche || enCours} aria-live="polite" className={`${BOUTON_BAS} bg-v4-depense text-[#141414]`}>
        {enCours ? (
          <>
            <Tourne />
            Suppression…
          </>
        ) : (
          "Supprimer définitivement"
        )}
      </button>
    </form>
  );
}
