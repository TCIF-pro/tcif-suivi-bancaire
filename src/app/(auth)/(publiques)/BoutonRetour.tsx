"use client";

import { useRouter } from "next/navigation";

// ‹ des pages légales : revient à l'écran d'avant (l'app installée n'a pas de
// bouton retour), ou à l'accueil quand la page a été ouverte seule (nouvel
// onglet depuis l'inscription, lien direct).
export function BoutonRetour() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      aria-label="Retour"
      className="v4-appui squircle-sm flex h-11 w-11 items-center justify-center bg-v4-carte"
    >
      <svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7.5 1.5l-6 6 6 6" />
      </svg>
    </button>
  );
}
