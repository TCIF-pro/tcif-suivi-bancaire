"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { entrerDansLaDemo } from "@/app/(auth)/actions";

// « Essayer la démo, sans compte » : connexion, inscription et accueil public
// (maquette 16), bordure en pointillés. `surNoir` : sur la carte noire du bas
// de l'accueil public.
// Navigation côté navigateur après l'action (jamais de redirect() serveur),
// pour rester en mode plein écran dans la PWA sur iOS.
export function BoutonDemo({ surNoir = false }: { surNoir?: boolean }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState(false);

  function essayer() {
    setErreur(false);
    demarrer(async () => {
      const resultat = await entrerDansLaDemo();
      if (!resultat.ok) {
        setErreur(true);
        return;
      }
      router.push("/dashboard");
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={essayer}
        disabled={enCours}
        className={`v4-appui squircle flex h-[52px] items-center justify-center border-[1.5px] border-dashed px-4 text-[15px] font-semibold disabled:opacity-60 ${
          surNoir ? "border-v4-discret-inverse/60 text-v4-discret-inverse" : "border-v4-discret/60 text-v4-discret"
        }`}
      >
        {enCours ? "Ouverture de la démo…" : "Essayer la démo, sans compte"}
      </button>
      {erreur && (
        <p role="alert" className={`text-center text-sm font-semibold ${surNoir ? "text-v4-sur-inverse" : "text-v4-depense-petit"}`}>
          La démo n&apos;est pas disponible pour le moment. Réessaie dans un instant.
        </p>
      )}
    </>
  );
}
