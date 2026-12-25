"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { afficherBandeau } from "@/lib/pwa/installation";
import { useEnvironnement } from "./environnement";

const CLE = "tcif-bandeau-installation-ferme";

// Le stockage peut être bloqué (navigation privée, réglages du navigateur) :
// lecture et écriture ne lèvent jamais d'erreur. Sans stockage, le bandeau
// fermé le reste pendant la visite (mémoire de la page), et revient à la
// suivante : c'est le repli le plus sûr.
let fermeEnMemoire = false;
const abonnes = new Set<() => void>();

function lireFerme(): boolean {
  if (fermeEnMemoire) return true;
  try {
    return localStorage.getItem(CLE) === "1";
  } catch {
    return false;
  }
}

function fermer() {
  fermeEnMemoire = true;
  try {
    localStorage.setItem(CLE, "1");
  } catch {
    // stockage indisponible : fermé pour cette visite seulement
  }
  abonnes.forEach((prevenir) => prevenir());
}

function abonner(changement: () => void) {
  abonnes.add(changement);
  return () => abonnes.delete(changement);
}

// Bandeau discret « Installe TCIF », sur téléphone seulement, tant que l'app
// n'est pas installée et que la personne ne l'a pas fermé.
export function BandeauInstallation() {
  const environnement = useEnvironnement();
  const chemin = usePathname();
  // `null` au rendu serveur : il ne connaît pas le stockage du navigateur.
  const ferme = useSyncExternalStore(abonner, lireFerme, () => null);

  if (!environnement || ferme === null) return null;
  if (!afficherBandeau({ ...environnement, ferme, chemin })) return null;

  // Même carte que les autres bandeaux V4 (BandeauV4.tsx), avec une croix.
  return (
    <div className="px-4 pt-3 md:hidden">
      <div className="v4-texte squircle-sm flex items-center bg-v4-carte pl-4 text-[13px] leading-snug text-v4-encre">
        <p className="flex-1 py-2">
          {"Installe TCIF sur ton téléphone. "}
          {/* Zone d'appui de 45 px de haut (le texte n'en fait que 17), sans
              agrandir le bandeau ni empiéter sur la croix. */}
          <Link
            href="/settings#installer"
            className="v4-appui relative whitespace-nowrap font-semibold underline underline-offset-2 after:absolute after:-inset-y-3.5 after:right-0 after:-left-2 after:content-['']"
          >
            Comment faire
          </Link>
        </p>
        <button
          type="button"
          onClick={fermer}
          aria-label="Fermer ce bandeau"
          className="v4-appui flex h-11 w-11 shrink-0 items-center justify-center text-v4-discret hover:text-v4-encre"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
