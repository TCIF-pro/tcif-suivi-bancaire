"use client";

import { useState } from "react";
import { PETIT_BOUTON } from "../formes";

export function MotDePasseAffiche({ email, motDePasse }: { email?: string; motDePasse: string }) {
  const [copie, setCopie] = useState(false);

  async function copier() {
    try {
      await navigator.clipboard.writeText(motDePasse);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      // Presse-papiers refusé : le mot de passe reste sélectionnable à la main.
    }
  }

  return (
    <div role="status" className="squircle-sm flex flex-col gap-2 bg-v4-tuile px-4 py-3.5">
      <p className="text-sm font-medium break-words">
        {email ? `Mot de passe provisoire pour ${email} :` : "Mot de passe provisoire :"}
      </p>
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 font-[family-name:var(--font-geist-mono)] text-base font-semibold sm:text-lg tracking-wide break-all select-all">
          {motDePasse}
        </p>
        <button type="button" onClick={copier} aria-live="polite" className={`${PETIT_BOUTON} bg-v4-carte`}>
          {copie ? "Copié ✓" : "Copier"}
        </button>
      </div>
      <p className="text-[13px] leading-snug text-v4-discret">
        {"Transmets-le maintenant : il ne sera plus jamais affiché. La personne devra le remplacer par le sien à sa première connexion."}
      </p>
    </div>
  );
}
