"use client";

import { useActionState } from "react";
import { Tourne } from "@/components/v4/Icone";
import { demanderReinitialisation, type EtatReinitialisation } from "../actions";
import { BOUTON_NOIR, CHAMP_LIGNE, ETIQUETTE_CHAMP, SAISIE_LIGNE } from "../formes-v4";

// `v4` : la même demande, habillée comme la connexion V4.
export function MotDePasseOublieForm({ v4 = false }: { v4?: boolean }) {
  const [etat, action, enCours] = useActionState<EtatReinitialisation, FormData>(
    demanderReinitialisation,
    {},
  );

  // Message identique que l'adresse ait un compte ou non : voir l'action.
  if (v4) {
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

  if (etat.envoye) {
    return (
      <p role="status" className="mt-6 rounded-xl bg-positive-bg px-4 py-3 text-sm text-positive">
        Si un compte existe pour cette adresse, un email vient de partir avec un
        lien pour choisir un nouveau mot de passe. Pense à regarder dans tes
        indésirables.
      </p>
    );
  }

  return (
    <form action={action} className="mt-6 flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="email" className="text-sm font-medium text-foreground">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="rounded-xl border border-border bg-surface px-3.5 py-3 text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
        />
      </div>

      <button
        type="submit"
        disabled={enCours}
        className="mt-2 inline-flex h-12 items-center justify-center rounded-xl bg-accent px-5 font-bold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {enCours ? "Envoi..." : "Recevoir le lien"}
      </button>
    </form>
  );
}
