"use client";

import { useEffect, useState, useTransition } from "react";
import { signOut } from "../actions";

const CONFIRMATION_MS = 6000;

// Avant de déconnecter, on désabonne CET appareil des notifications : sinon
// la personne qui se connecterait ensuite sur le même téléphone recevrait les
// alertes (et les soldes) du compte précédent. Sans notifications activées,
// rien ne change.
async function seDeconnecter(formData: FormData) {
  try {
    const inscription = await navigator.serviceWorker?.getRegistration();
    const abonnement = await inscription?.pushManager?.getSubscription();
    if (abonnement) {
      formData.set("appareil", abonnement.endpoint);
      await abonnement.unsubscribe();
    }
  } catch {
    // Un échec ici ne doit jamais empêcher de se déconnecter.
  }
  await signOut(formData);
}

// Menu V4 (ordinateur). Sur téléphone, la déconnexion est dans Réglages →
// Mon compte (SeDeconnecterConfirme ci-dessous).
export function SignOutButton() {
  return (
    <form action={seDeconnecter} className="flex-1">
      <button
        type="submit"
        aria-label="Déconnexion"
        title="Déconnexion"
        className="flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-v4-discret hover:bg-v4-fond hover:text-v4-encre"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5 shrink-0"
        >
          <path d="M15 17l5-5-5-5" />
          <path d="M20 12H9" />
          <path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" />
        </svg>
        Déconnexion
      </button>
    </form>
  );
}

// « Se déconnecter » de la feuille Mon compte : second appui, comme les autres
// actions de la V4, pour qu'un appui à côté de « Enregistrer » ne déconnecte pas.
export function SeDeconnecterConfirme() {
  const [confirmer, setConfirmer] = useState(false);
  const [enCours, demarrer] = useTransition();

  useEffect(() => {
    if (!confirmer) return;
    const minuterie = setTimeout(() => setConfirmer(false), CONFIRMATION_MS);
    return () => clearTimeout(minuterie);
  }, [confirmer]);

  return (
    // pb-6 : de l'espace avant « Enregistrer », collé en bas de la feuille.
    <div className="flex flex-col gap-1.5 pt-2 pb-6">
      <button
        type="button"
        disabled={enCours}
        aria-live="polite"
        onClick={() => (confirmer ? demarrer(() => seDeconnecter(new FormData())) : setConfirmer(true))}
        className={`v4-appui squircle-sm flex h-12 w-full items-center justify-center text-[15px] font-semibold disabled:opacity-60 ${confirmer ? "bg-v4-inverse text-v4-sur-inverse" : "bg-v4-carte"}`}
      >
        {enCours ? "Déconnexion…" : confirmer ? "Confirmer la déconnexion" : "Se déconnecter"}
      </button>
      {confirmer && (
        <p className="px-1 text-[13px] leading-snug text-v4-discret">
          {"Il faudra retaper ton mot de passe. Les notifications s'arrêtent sur cet appareil."}
        </p>
      )}
    </div>
  );
}
