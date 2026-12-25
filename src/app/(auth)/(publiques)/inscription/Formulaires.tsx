"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ChampMotDePasse } from "@/components/ChampMotDePasse";
import { Tourne } from "@/components/v4/Icone";
import { LONGUEUR_MIN_MOT_DE_PASSE } from "@/lib/auth/longueur-mot-de-passe";
import { MESSAGES_ERREUR } from "@/lib/inscription/regles";
import { BOUTON_NOIR, CHAMP_LIGNE, ERREUR, ETIQUETTE_CHAMP, OEIL, SAISIE_LIGNE } from "../../formes-v4";
import { inscrire, renvoyerConfirmation, type EtatInscription } from "./actions";
import { Turnstile } from "./Turnstile";

// Le bouton à bordure de la connexion V4 (« Créer un compte · 30 jours offerts »).
const BOUTON_BORDURE =
  "v4-appui squircle flex h-14 items-center justify-center gap-2 border-[1.5px] border-v4-encre px-4 text-base font-semibold disabled:opacity-60";
const LIEN = "font-semibold text-v4-encre underline underline-offset-2";

function Erreur({ etat }: { etat: EtatInscription }) {
  if (!etat.erreur) return null;
  return (
    <p role="alert" className={`${ERREUR} px-1`}>
      {MESSAGES_ERREUR[etat.erreur]}
    </p>
  );
}

// « Renvoyer l'email » : après l'inscription (adresse déjà connue), ou quand
// le lien a expiré (adresse à saisir).
export function FormulaireRenvoi({ email }: { email?: string }) {
  // Chaque envoi consomme le jeton du captcha : `essai` en redemande un.
  const [essai, setEssai] = useState(0);
  const [etat, action, enCours] = useActionState(async (precedent: EtatInscription, donnees: FormData) => {
    const resultat = await renvoyerConfirmation(precedent, donnees);
    setEssai((n) => n + 1);
    return resultat;
  }, {});

  return (
    <form action={action} className="flex flex-col gap-2">
      {email ? (
        <input type="hidden" name="email" value={email} />
      ) : (
        <label className={CHAMP_LIGNE}>
          <span className={ETIQUETTE_CHAMP}>Ton adresse email</span>
          <input name="email" type="email" required autoComplete="email" placeholder="toi@exemple.fr" className={SAISIE_LIGNE} />
        </label>
      )}
      <Turnstile key={essai} />
      <Erreur etat={etat} />
      {etat.envoye && (
        <p role="status" className="px-1 text-sm font-semibold text-v4-entree-petit">
          {"C'est renvoyé. Pense à regarder aussi dans les indésirables."}
        </p>
      )}
      <button type="submit" disabled={enCours} aria-live="polite" className={BOUTON_BORDURE}>
        {enCours ? "Envoi…" : "Renvoyer l'email"}
      </button>
    </form>
  );
}

export function FormulaireInscription() {
  const [essai, setEssai] = useState(0);
  const [etat, action, enCours] = useActionState(async (precedent: EtatInscription, donnees: FormData) => {
    const resultat = await inscrire(precedent, donnees);
    setEssai((n) => n + 1);
    return resultat;
  }, {});

  if (etat.envoye) {
    return (
      <div className="flex flex-col gap-5">
        <div role="status">
          <h2 className="text-[22px] font-semibold leading-tight">Vérifie ta boîte mail</h2>
          <p className="mt-2 text-[15px] leading-snug text-v4-discret">
            {"On vient d'envoyer un lien à "}
            <strong className="font-semibold break-words text-v4-encre">{etat.email}</strong>
            {". Ouvre-le pour activer ton compte."}
          </p>
        </div>
        <div className="squircle flex flex-col gap-3 bg-v4-carte p-4">
          <p className="px-1 text-sm text-v4-discret">Rien reçu au bout de quelques minutes ?</p>
          <FormulaireRenvoi email={etat.email} />
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-2">
      <label className={CHAMP_LIGNE}>
        <span className={ETIQUETTE_CHAMP}>Email</span>
        <input name="email" type="email" required autoComplete="email" placeholder="toi@exemple.fr" className={SAISIE_LIGNE} />
      </label>
      <label className={`${CHAMP_LIGNE} pr-0`}>
        <span className={ETIQUETTE_CHAMP}>Mot de passe</span>
        <span className="min-w-0 flex-1">
          <ChampMotDePasse
            name="password"
            required
            minLength={LONGUEUR_MIN_MOT_DE_PASSE}
            autoComplete="new-password"
            className={SAISIE_LIGNE}
            classeOeil={OEIL}
          />
        </span>
      </label>
      <p className="px-1 text-[13px] text-v4-discret">Au moins {LONGUEUR_MIN_MOT_DE_PASSE} caractères.</p>

      {/* Toute la carte coche la case ; les liens s'ouvrent à côté, sans la cocher. */}
      <label className="squircle-sm mt-1 flex cursor-pointer items-start gap-3 bg-v4-carte px-4 py-3.5 text-sm leading-snug outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent">
        <input type="checkbox" name="conditions" required className="mt-px h-5 w-5 shrink-0 accent-v4-accent" />
        <span>
          {"J'ai 18 ans ou plus et j'accepte les "}
          <Link href="/conditions" target="_blank" className={LIEN}>
            conditions générales
          </Link>
          {" et la "}
          <Link href="/confidentialite" target="_blank" className={LIEN}>
            politique de confidentialité
          </Link>
          .
        </span>
      </label>

      <div className="mt-1">
        <Turnstile key={essai} />
      </div>
      <Erreur etat={etat} />

      <button type="submit" disabled={enCours} aria-live="polite" className={`${BOUTON_NOIR} mt-2`}>
        {enCours ? (
          <>
            <Tourne />
            Création du compte…
          </>
        ) : (
          "Créer mon compte"
        )}
      </button>
    </form>
  );
}
