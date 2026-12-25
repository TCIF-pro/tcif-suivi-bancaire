"use client";

import { useActionState } from "react";
import { ETIQUETTE } from "../../settings/formes-v4";
import { creerCompte, type EtatMotDePasse } from "../actions";
import { MotDePasseAffiche } from "./MotDePasseAffiche";

export function CreerCompteForm() {
  const [etat, action, enCours] = useActionState<EtatMotDePasse, FormData>(creerCompte, {});

  return (
    <div className="flex flex-col gap-3 py-4">
      <p className="text-sm leading-snug text-v4-discret">
        {"Un mot de passe provisoire est tiré au hasard et affiché une seule fois. La personne choisira le sien à sa première connexion. Son compte démarre avec les catégories, les libellés et les comptes par défaut."}
      </p>

      {etat.motDePasse && <MotDePasseAffiche email={etat.email} motDePasse={etat.motDePasse} />}

      <form action={action} className="flex flex-col gap-2.5">
        <label className="squircle-sm flex h-12 items-center gap-3 bg-v4-tuile px-3.5 outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent">
          <span className={`${ETIQUETTE} w-[86px] shrink-0 leading-tight text-v4-discret sm:w-auto`}>Email de la personne</span>
          {/* 16 px au moins : en dessous, l'iPhone zoome sur le champ. */}
          <input name="email" type="email" required autoComplete="off" className="min-w-0 flex-1 bg-transparent text-base outline-none" />
        </label>
        <button type="submit" disabled={enCours} className="v4-bouton w-full disabled:opacity-50">
          {enCours ? "Création…" : "Créer le compte"}
        </button>
      </form>

      {etat.erreur && (
        <p role="alert" className="text-center text-sm font-semibold text-v4-depense-petit">
          {etat.erreur}
        </p>
      )}
    </div>
  );
}
