"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { changerMotDePasse, type EtatChangement } from "../actions";
import { ChampMotDePasse } from "@/components/ChampMotDePasse";
import { Tourne } from "@/components/v4/Icone";
import { BOUTON_NOIR, CHAMP_LIGNE, ERREUR, ETIQUETTE_CHAMP, SAISIE_LIGNE } from "../formes-v4";

const CHAMP =
  "rounded-xl border border-border bg-surface px-3.5 py-3 text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/25";

// `v4` : le même formulaire, habillé comme la connexion V4.
export function ChangerMotDePasseForm({ longueurMin, v4 = false }: { longueurMin: number; v4?: boolean }) {
  const router = useRouter();
  const [etat, action, enCours] = useActionState<EtatChangement, FormData>(
    changerMotDePasse,
    {},
  );

  // Navigation côté navigateur une fois le mot de passe changé, et non
  // redirection serveur : c'est ce qui préserve le mode plein écran de la PWA
  // sur iOS (voir le commentaire de ../actions.ts).
  useEffect(() => {
    if (etat.ok) router.push("/dashboard");
  }, [etat.ok, router]);

  if (v4) {
    return (
      <form action={action} className="mt-6 flex flex-col gap-2">
        <label className={`${CHAMP_LIGNE} pr-0`}>
          <span className={ETIQUETTE_CHAMP}>Nouveau</span>
          <span className="min-w-0 flex-1">
            <ChampMotDePasse name="password" required minLength={longueurMin} autoComplete="new-password" className={SAISIE_LIGNE} />
          </span>
        </label>
        <label className={`${CHAMP_LIGNE} pr-0`}>
          <span className={ETIQUETTE_CHAMP}>Confirme-le</span>
          <span className="min-w-0 flex-1">
            <ChampMotDePasse name="confirmation" required minLength={longueurMin} autoComplete="new-password" className={SAISIE_LIGNE} />
          </span>
        </label>
        <p className="px-1 text-[13px] text-v4-discret">Au moins {longueurMin} caractères.</p>
        {etat.erreur && (
          <p role="alert" className={`${ERREUR} px-1`}>
            {etat.erreur}
          </p>
        )}
        <button type="submit" disabled={enCours || etat.ok} aria-live="polite" className={`${BOUTON_NOIR} mt-2`}>
          {enCours ? (
            <>
              <Tourne />
              Enregistrement…
            </>
          ) : etat.ok ? (
            "Enregistré ✓"
          ) : (
            "Enregistrer mon mot de passe"
          )}
        </button>
      </form>
    );
  }

  return (
    <form action={action} className="mt-6 flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="password" className="text-sm font-medium text-foreground">
          Nouveau mot de passe
        </label>
        <ChampMotDePasse
          id="password"
          name="password"
          required
          minLength={longueurMin}
          autoComplete="new-password"
          className={CHAMP}
        />
        <p className="text-xs text-muted">Au moins {longueurMin} caractères.</p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="confirmation" className="text-sm font-medium text-foreground">
          Confirme-le
        </label>
        <ChampMotDePasse
          id="confirmation"
          name="confirmation"
          required
          minLength={longueurMin}
          autoComplete="new-password"
          className={CHAMP}
        />
      </div>

      {etat.erreur && (
        <p role="alert" className="text-sm text-danger">
          {etat.erreur}
        </p>
      )}

      <button
        type="submit"
        disabled={enCours || etat.ok}
        className="mt-2 inline-flex h-12 items-center justify-center rounded-xl bg-accent px-5 font-bold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {enCours ? "Enregistrement..." : "Enregistrer mon mot de passe"}
      </button>
    </form>
  );
}
