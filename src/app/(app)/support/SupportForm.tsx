"use client";

import { useActionState } from "react";
import { CARTE_SECTION, ETIQUETTE } from "../settings/formes-v4";
import { envoyerMessageSupport, type EtatSupport } from "./actions";

// 16 px au moins : en dessous, l'iPhone zoome sur le champ.
const CHAMP =
  "squircle-sm w-full bg-v4-carte px-3.5 text-base outline-offset-2 focus-visible:outline-2 focus-visible:outline-v4-accent";
const ETIQUETTE_CHAMP = `${ETIQUETTE} px-1.5 pt-2 text-v4-discret`;
const COLONNE = "lg:max-w-xl";

export function SupportForm({
  email,
  longueurMaxSujet,
  longueurMaxMessage,
}: {
  email: string;
  longueurMaxSujet: number;
  longueurMaxMessage: number;
}) {
  const [etat, action, enCours] = useActionState<EtatSupport, FormData>(
    envoyerMessageSupport,
    {},
  );

  if (etat.ok) {
    return (
      <div role="status" className={`squircle flex flex-col gap-1 bg-v4-entree-fond px-5 py-4 text-[15px] text-v4-entree-petit ${COLONNE}`}>
        <p className="font-semibold">Message envoyé.</p>
        <p className="break-words">{`La réponse arrivera à ${email}.`}</p>
      </div>
    );
  }

  return (
    <form action={action} className={`flex flex-col gap-2 ${COLONNE}`}>
      <div className={CARTE_SECTION}>
        <p className="py-4 text-[15px] leading-snug">
          {"Une question, un bug, une idée ? Écris-nous : la réponse arrivera par email."}
        </p>
        {/* Affichée, pas modifiable : c'est celle de ton compte, et c'est la
            base qui la recopie, quoi qu'on envoie. */}
        {/* Trop longue pour tenir à côté de l'étiquette : elle passe dessous, entière. */}
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
          <span className={`${ETIQUETTE} shrink-0 text-v4-discret`}>Ton adresse</span>
          <span className="min-w-0 text-[15px] break-all">{email}</span>
        </div>
      </div>

      <label htmlFor="subject" className={ETIQUETTE_CHAMP}>
        Sujet
      </label>
      <input id="subject" name="subject" type="text" required maxLength={longueurMaxSujet} className={`${CHAMP} h-12`} />

      <label htmlFor="message" className={ETIQUETTE_CHAMP}>
        Message
      </label>
      <textarea
        id="message"
        name="message"
        required
        rows={6}
        maxLength={longueurMaxMessage}
        className={`${CHAMP} resize-y py-3 leading-snug`}
      />

      {etat.erreur && (
        <p role="alert" className="pt-1 text-center text-sm font-semibold text-v4-depense-petit">
          {etat.erreur}
        </p>
      )}

      <button type="submit" disabled={enCours} className="v4-bouton mt-2 w-full disabled:opacity-50">
        {enCours ? "Envoi…" : "Envoyer"}
      </button>
    </form>
  );
}
