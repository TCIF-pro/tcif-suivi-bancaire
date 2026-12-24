"use client";

import Link from "next/link";
import { ChampMotDePasse } from "@/components/ChampMotDePasse";
import { BoutonDemo } from "@/components/BoutonDemo";
import { Tourne } from "@/components/v4/Icone";
import { BOUTON_NOIR, CHAMP_LIGNE, ECRAN_LIBRE, ERREUR, ETIQUETTE_CHAMP, OEIL, rang, SAISIE_LIGNE } from "../formes-v4";
import { useConnexion } from "./useConnexion";

// Connexion de la V4 (chantier 9, étape A, maquette 16). Même connexion que
// la page actuelle (useConnexion), mêmes messages. Sur téléphone, les liens
// « Créer un compte » et la démo sont en bas de l'écran ; la page défile en
// entier quand le clavier prend la place.
export function ConnexionV4() {
  const { email, setEmail, enCours, erreur, nonConfirme, seConnecter } = useConnexion();

  return (
    <div className={ECRAN_LIBRE}>
      <div className="v4-monte flex flex-col gap-1.5 pt-14 ecran-bas:pt-4 sm:pt-0" style={rang(0)}>
        <span className="v4-chiffres text-[120px] leading-[0.85] ecran-bas:text-[88px]">TCIF</span>
        <span className="v4-etiquette text-xs tracking-[0.2em]">Suivi financier</span>
        <p className="mt-3.5 text-[22px] font-semibold leading-tight">
          Vois où tu en es,
          <br />
          avant ton banquier.
        </p>
      </div>

      <form action={seConnecter} className="v4-monte mt-9 flex flex-col gap-2 ecran-bas:mt-6" style={rang(1)}>
        <label className={CHAMP_LIGNE}>
          <span className={ETIQUETTE_CHAMP}>Email</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="toi@exemple.fr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={SAISIE_LIGNE}
          />
        </label>
        <label className={`${CHAMP_LIGNE} pr-0`}>
          <span className={ETIQUETTE_CHAMP}>Mot de passe</span>
          <span className="min-w-0 flex-1">
            <ChampMotDePasse name="password" required autoComplete="current-password" placeholder="••••••••" className={SAISIE_LIGNE} classeOeil={OEIL} />
          </span>
        </label>

        {/* Un seul message pour tous les échecs, compte désactivé compris (voir l'action signIn). */}
        {nonConfirme ? (
          <p role="alert" className={`${ERREUR} px-1`}>
            Confirme d&apos;abord ton adresse : ouvre le lien reçu par email à l&apos;inscription.{" "}
            <Link href="/inscription?renvoyer=1" className="underline underline-offset-2">
              Recevoir un nouveau lien
            </Link>
          </p>
        ) : (
          erreur && (
            <p role="alert" className={`${ERREUR} px-1`}>
              Email ou mot de passe incorrect. Si ton compte a été désactivé, contacte l&apos;administrateur de l&apos;app.
            </p>
          )
        )}

        <Link href="/mot-de-passe-oublie" className="v4-appui flex min-h-9 items-center self-end text-sm text-v4-discret">
          Mot de passe oublié ?
        </Link>
        <button type="submit" disabled={enCours} aria-live="polite" className={BOUTON_NOIR}>
          {enCours ? (
            <>
              <Tourne />
              Connexion…
            </>
          ) : (
            "Se connecter"
          )}
        </button>
      </form>

      <div className="v4-monte mt-auto flex flex-col gap-2 pt-8" style={rang(2)}>
        <Link
          href="/inscription"
          className="v4-appui squircle flex h-14 items-center justify-center border-[1.5px] border-v4-encre px-4 text-base font-semibold"
        >
          Créer un compte · 30 jours offerts
        </Link>
        <BoutonDemo v4 />
        <p className="v4-etiquette mt-1.5 text-center text-[10px] tracking-[0.1em] text-v4-discret">Aucun identifiant bancaire demandé</p>
      </div>
    </div>
  );
}
