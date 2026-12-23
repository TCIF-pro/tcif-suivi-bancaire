"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { entrerDansLaDemo } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";

// « Essayer la démo », partagé par la page de connexion et l'accueil public.
// Navigation côté navigateur après l'action (jamais de redirect() serveur),
// pour rester en mode plein écran dans la PWA sur iOS.
// `v4` : le bouton de la connexion V4 (maquette 16), bordure en pointillés.
export function BoutonDemo({ className = "", v4 = false }: { className?: string; v4?: boolean }) {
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

  if (v4) {
    return (
      <>
        <button
          type="button"
          onClick={essayer}
          disabled={enCours}
          className="v4-appui squircle flex h-[52px] items-center justify-center border-[1.5px] border-dashed border-v4-discret/60 px-4 text-[15px] font-semibold text-v4-discret disabled:opacity-60"
        >
          {enCours ? "Ouverture de la démo…" : "Essayer la démo, sans compte"}
        </button>
        {erreur && (
          <p role="alert" className="text-center text-sm font-semibold text-v4-depense-petit">
            La démo n&apos;est pas disponible pour le moment. Réessaie dans un instant.
          </p>
        )}
      </>
    );
  }

  return (
    <>
      <Button type="button" variant="outline" size="lg" onClick={essayer} disabled={enCours} className={className}>
        {enCours ? "Ouverture de la démo..." : "Essayer la démo"}
      </Button>
      {erreur && (
        <p role="alert" className="mt-2 text-center text-sm text-danger">
          La démo n&apos;est pas disponible pour le moment. Réessaie dans un instant.
        </p>
      )}
    </>
  );
}
