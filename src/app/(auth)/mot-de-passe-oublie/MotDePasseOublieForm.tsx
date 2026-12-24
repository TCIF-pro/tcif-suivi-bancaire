"use client";

import { useActionState } from "react";
import { Tourne } from "@/components/v4/Icone";
import { demanderReinitialisation, type EtatReinitialisation } from "../actions";
import { BOUTON_NOIR, CHAMP_LIGNE, ETIQUETTE_CHAMP, SAISIE_LIGNE } from "../formes-v4";

// Habillé comme la connexion V4.
export function MotDePasseOublieForm() {
  const [etat, action, enCours] = useActionState<EtatReinitialisation, FormData>(
    demanderReinitialisation,
    {},
  );

  // Message identique que l'adresse ait un compte ou non : voir l'action.
  return etat.envoye ? (
    <p role="status" className="squircle-sm mt-6 bg-v4-entree-fond px-4 py-3.5 text-[15px] leading-snug text-v4-entree-petit">
      Si un compte existe pour cette adresse, un email vient de partir avec un lien pour choisir un nouveau mot de passe.
      Pense à regarder dans tes indésirables.
    </p>
  ) : (
    <form action={action} className="mt-6 flex flex-col gap-2">
      <label className={CHAMP_LIGNE}>
        <span className={ETIQUETTE_CHAMP}>Email</span>
        <input name="email" type="email" required autoComplete="email" placeholder="toi@exemple.fr" className={SAISIE_LIGNE} />
      </label>
      <button type="submit" disabled={enCours} aria-live="polite" className={`${BOUTON_NOIR} mt-2`}>
        {enCours ? (
          <>
            <Tourne />
            Envoi…
          </>
        ) : (
          "Recevoir le lien"
        )}
      </button>
    </form>
  );
}
