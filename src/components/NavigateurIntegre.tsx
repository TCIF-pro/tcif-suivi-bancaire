"use client";

import { useState } from "react";
import { useEnvironnement } from "@/app/(app)/components/installation/environnement";
import type { SystemeMobile } from "@/lib/pwa/installation";

// Navigateur intégré à une app (TikTok, Instagram, Facebook, Snapchat :
// navigateurIntegre, lib/pwa/installation.ts). On n'y installe pas TCIF et
// les notifications n'y marchent pas : on conseille d'ouvrir la page dans
// Safari (Chrome sur Android), avec un bouton qui copie son adresse
// (demande de Tom du 27/12/2026, visiteurs venus de TikTok).

const CLE = "tcif-conseil-navigateur-ferme";

/** Le conseil et « Copier le lien ». `connecte` : Safari ne partage pas la connexion faite dans l'app. */
export function ConseilNavigateur({ systeme, connecte = false }: { systeme: SystemeMobile | null; connecte?: boolean }) {
  const [copie, setCopie] = useState<"ok" | "refusee" | null>(null);
  const navigateur = systeme === "android" ? "Chrome" : systeme === "ios" ? "Safari" : "ton navigateur";
  const reconnecter = connecte ? " Tu devras t'y reconnecter." : "";

  async function copier() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopie("ok");
    } catch {
      setCopie("refusee");
    }
  }

  if (copie === "refusee") {
    return (
      <span>
        {"Copie ce lien : "}
        <span className="font-semibold break-all select-all">{location.href}</span>
        {reconnecter}
      </span>
    );
  }
  if (copie === "ok") return <span>{`Lien copié. Ouvre ${navigateur}, puis colle-le dans la barre d'adresse.${reconnecter}`}</span>;
  return (
    <span>
      {`Pour installer TCIF, ouvre cette page dans ${navigateur}.${reconnecter} `}
      {/* Zone d'appui de 45 px de haut, comme « Comment faire » du bandeau d'installation. */}
      <button
        type="button"
        onClick={copier}
        className="v4-appui relative font-semibold whitespace-nowrap text-v4-encre underline underline-offset-2 after:absolute after:-inset-y-3.5 after:-right-2 after:-left-2 after:content-['']"
      >
        Copier le lien
      </button>
    </span>
  );
}

function dejaFerme(): boolean {
  try {
    return sessionStorage.getItem(CLE) === "1";
  } catch {
    return false;
  }
}

/** Bandeau de l'accueil public et de l'inscription : fermé, il le reste pendant la visite. */
export function BandeauNavigateurIntegre({ className = "" }: { className?: string }) {
  const environnement = useEnvironnement();
  const [ferme, setFerme] = useState(dejaFerme);
  if (!environnement?.integre || ferme) return null;

  function fermer() {
    setFerme(true);
    try {
      sessionStorage.setItem(CLE, "1");
    } catch {
      // stockage indisponible : fermé jusqu'au prochain chargement
    }
  }

  return (
    <div role="note" className={`v4-texte squircle-sm flex items-start bg-v4-carte pl-4 text-[13px] leading-snug text-v4-encre ${className}`}>
      <p className="flex-1 py-3">
        <ConseilNavigateur systeme={environnement.systeme} />
      </p>
      <button
        type="button"
        onClick={fermer}
        aria-label="Fermer ce conseil"
        className="v4-appui flex h-11 w-11 shrink-0 items-center justify-center text-v4-discret hover:text-v4-encre"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
