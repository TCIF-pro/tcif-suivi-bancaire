"use client";

import { useState } from "react";
import { creerCleApplePay } from "../apple-pay-actions";

// Textes et clé de l'écran Apple Pay (settings/apple-pay/ApplePayV4.tsx). Étape 1 :
export const ETAPE_CLE = {
  titre: "Copie ta clé et installe le raccourci",
  texte:
    "Un appui : ta clé est copiée, et l'iPhone ouvre le raccourci « Ajouter à TCIF ». Ajoute-le, et colle ta clé quand il te la demande.",
  remplacer:
    "Si l'iPhone propose de remplacer « Ajouter à TCIF », choisis « Remplacer » : l'ancien avait l'ancienne clé.",
  bouton: "Copier ma clé et installer le raccourci",
};

export const SI_ACHAT_REFUSE =
  "Si un achat ne peut pas être ajouté (montant illisible, autre devise, pas de réseau…), ton iPhone t'affiche pourquoi : ajoute-le alors à la main.";

// Étapes 2 à 4. Noms vus sur iOS 27.2.1 : l'automatisation fait partie du
// raccourci, et elle arrive éteinte quand on l'installe par le lien.
export const ETAPES = [
  {
    titre: "Ouvre le raccourci",
    texte: "Ouvre « Ajouter à TCIF » dans l'app Raccourcis. Son automatisation arrive éteinte.",
  },
  {
    titre: "Allume l'automatisation",
    texte:
      "Sur la ligne « Lorsque N'importe quelle carte est présentée », touche la flèche ronde à droite. Allume « Automatisation », laisse « Notifier » éteint.",
  },
  {
    titre: "Autorise TCIF",
    texte:
      "Touche ⓘ, puis « Confidentialité » : « Autoriser l'exécution en mode verrouillé » doit être activé. Puis lance le raccourci une fois à la main : iOS demande de se connecter à app.tcif-pro.fr, puis d'envoyer des notifications. Touche « Autoriser » les deux fois. TCIF répond « Montant manquant » : c'est normal, c'était un essai. C'est tout.",
  },
];

/**
 * Le bouton qui crée la clé : copiée tout de suite (pendant l'appui, pour
 * Safari), puis l'iPhone ouvre le raccourci. Si la copie est refusée, la clé
 * s'affiche une fois, avec « Copier ». Partagé avec l'écran V4.
 */
export function useCleApplePay(installe: boolean, lien: string) {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState(false);
  const [cle, setCle] = useState<string | null>(null);
  const [copiee, setCopiee] = useState(false);

  // « Désactiver » sur cette même page : la clé affichée ne marche plus, on
  // l'oublie.
  const [etaitInstalle, setEtaitInstalle] = useState(installe);
  if (etaitInstalle !== installe) {
    setEtaitInstalle(installe);
    if (!installe) {
      setCle(null);
      setCopiee(false);
    }
  }

  async function installer() {
    setEnCours(true);
    setErreur(false);
    const demande = creerCleApplePay();

    // Safari n'autorise la copie que pendant l'appui : on lui confie tout de
    // suite une copie « à venir », remplie quand le serveur répond.
    let copie = false;
    try {
      if (typeof ClipboardItem !== "undefined") {
        const texte = demande.then((r) => {
          if ("erreur" in r) throw new Error("clé non créée");
          return new Blob([r.cle], { type: "text/plain" });
        });
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": texte })]);
        copie = true;
      }
    } catch {
      // Copie refusée : on retente ci-dessous, sinon la clé s'affiche.
    }

    const resultat = await demande;
    setEnCours(false);
    if ("erreur" in resultat) {
      setErreur(true);
      return;
    }
    if (!copie) {
      try {
        await navigator.clipboard.writeText(resultat.cle);
        copie = true;
      } catch {
        // La clé reste affichée, avec son bouton « Copier ».
      }
    }
    setCle(resultat.cle);
    setCopiee(copie);
    if (copie && lien) window.location.href = lien;
  }

  async function copierAMain() {
    if (!cle) return;
    try {
      await navigator.clipboard.writeText(cle);
      setCopiee(true);
    } catch {
      // Rien de plus à faire : la clé est sous ses yeux, sélectionnable.
    }
  }

  return { enCours, erreur, cle, copiee, installer, copierAMain };
}
