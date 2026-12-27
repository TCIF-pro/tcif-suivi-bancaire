"use client";

import type { SystemeMobile } from "@/lib/pwa/installation";
import { ETAPES_INSTALLATION } from "@/lib/pwa/etapes";
import { ConseilNavigateur } from "@/components/NavigateurIntegre";
import { useEnvironnement } from "./environnement";

// Affichage des étapes pour installer TCIF sur l'écran d'accueil (texte
// défini dans lib/pwa/etapes.ts), dans la feuille « Installer l'app » des
// Réglages et le rappel des notifications de la page Apple Pay. Dans le
// navigateur intégré d'une app (TikTok…), elles ne marchent pas : le conseil
// d'ouvrir la page dans Safari (Chrome) à leur place, partout d'un coup.

function IconePartager() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="inline h-4 w-4 -translate-y-px" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </svg>
  );
}

function IconeMenu() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="inline h-4 w-4 -translate-y-px" fill="currentColor">
      <circle cx="12" cy="5" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="12" cy="19" r="1.8" />
    </svg>
  );
}

const ICONES = { partager: <IconePartager />, menu: <IconeMenu /> };

export function EtapesInstallation({ systeme, avecNom = false }: { systeme: SystemeMobile; avecNom?: boolean }) {
  const environnement = useEnvironnement();
  const { nom, etapes } = ETAPES_INSTALLATION[systeme];
  if (environnement?.integre) {
    return (
      <p className="text-sm text-v4-discret">
        <ConseilNavigateur systeme={systeme} connecte />
      </p>
    );
  }
  return (
    <div>
      {avecNom && <p className="mb-2 text-sm font-semibold text-v4-encre">{nom}</p>}
      <ol className="flex flex-col gap-2 text-sm text-v4-discret">
        {etapes.map((etape, i) => (
          <li key={i} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-v4-accent text-xs font-bold text-v4-sur-accent"
            >
              {i + 1}
            </span>
            <span className="pt-0.5">
              {etape.map((m, j) =>
                typeof m === "string" ? (
                  m
                ) : (
                  <span key={j}>
                    <strong className="text-v4-encre">{m.fort}</strong>
                    {m.icone && <> {ICONES[m.icone]}</>}
                  </span>
                ),
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
