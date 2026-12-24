"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { changerMotDePasse, type EtatChangement } from "../actions";
import { ChampMotDePasse } from "@/components/ChampMotDePasse";
import { Tourne } from "@/components/v4/Icone";
import { BOUTON_NOIR, CHAMP_LIGNE, ERREUR, ETIQUETTE_CHAMP, OEIL, SAISIE_LIGNE } from "../formes-v4";

// Habillé comme la connexion V4.
export function ChangerMotDePasseForm({ longueurMin }: { longueurMin: number }) {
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

  return (
    <form action={action} className="mt-6 flex flex-col gap-2">
      <label className={`${CHAMP_LIGNE} pr-0`}>
        <span className={ETIQUETTE_CHAMP}>Nouveau</span>
        <span className="min-w-0 flex-1">
          <ChampMotDePasse name="password" required minLength={longueurMin} autoComplete="new-password" className={SAISIE_LIGNE} classeOeil={OEIL} />
        </span>
      </label>
      <label className={`${CHAMP_LIGNE} pr-0`}>
        <span className={ETIQUETTE_CHAMP}>Confirme-le</span>
        <span className="min-w-0 flex-1">
          <ChampMotDePasse name="confirmation" required minLength={longueurMin} autoComplete="new-password" className={SAISIE_LIGNE} classeOeil={OEIL} />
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
