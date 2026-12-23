import { addDaysToDateString } from "./dates";
import { formatDateLong } from "./format";
import { jourDeBlocage, type StatutAbonnement } from "./abonnement/regles";

// Textes de l'abonnement TCIF dans la V4 (chantier 9, étape C), validés par
// Tom le 23/12/2026 : l'écran d'abonnement (7 cas), les bandeaux de l'app et
// le bloc « Abonnement TCIF » des Réglages. Les règles (essai, impayé,
// prélèvements) ne changent pas : elles restent dans abonnement/regles.ts.

const PRIX = "3,99 €";

export const FORMULE = {
  etiquette: "Une seule formule",
  prix: "3,99",
  unite: " € / mois",
  phrase: "Sans engagement. Tu arrêtes quand tu veux, depuis Réglages.",
};

export const AVANTAGES = [
  "Tes achats Apple Pay ajoutés tout seuls (sur iPhone)",
  "Tes jours restants, toujours à jour",
  "Abonnements, factures, épargne",
  "Tes données restent à Paris, aucune pub",
];

export const AIDE_RIB =
  "Tu donnes ton RIB sur la page sécurisée de GoCardless, notre partenaire de paiement. TCIF ne voit jamais ton RIB en entier.";
export const AIDE_RELANCE = `Vérifie qu'il y a assez d'argent sur ton compte : on représente le prélèvement de ${PRIX} à ta banque, sur le même RIB.`;
export const ERREUR_PAIEMENT = "La page de paiement n'a pas pu s'ouvrir. Retente dans un instant.";

export const RESILIER = {
  ligne: "Résilier mon abonnement",
  phrase:
    "Plus aucun prélèvement. Si tu as déjà payé ce mois-ci, tu gardes l'accès jusqu'à la fin du mois payé. Sinon, l'accès s'arrête tout de suite.",
  bouton: "Oui, résilier",
};

const enJours = (n: number) => `${n} jour${n > 1 ? "s" : ""}`;
const datePremier = (premier: string | null) =>
  premier
    ? `Premier prélèvement le ${formatDateLong(premier)}, à la fin de ton essai.`
    : "Premier prélèvement d'ici quelques jours. Tu reçois la date exacte par email.";
const DATE_APRES_ESSAI = "Premier prélèvement d'ici quelques jours, puis chaque mois. Tu reçois la date exacte par email.";
const GARDES = "Tes comptes et tes opérations sont gardés. Ajoute ton RIB pour les retrouver.";
const REGLONS = "On règle ça en 1 minute ?";
const PAIEMENT_RATE = "Ton dernier prélèvement n'est pas passé.";
const BANQUE_REFUSE = "Ta banque n'accepte plus le prélèvement sur ce RIB.";

/** Impayé : le dernier jour d'accès, la veille du jour où la tâche du matin met l'accès en pause. */
export const accesJusquAuImpaye = (impayeDepuis: string) => addDaysToDateString(jourDeBlocage(impayeDepuis), -1);

// ---------------------------------------------------------------------------
// L'écran d'abonnement (maquette 18)

export type CasAbonnementV4 =
  | "essai"
  | "fini"
  | "termine"
  | "signe"
  | "paiement"
  | "mandat"
  | "pause-paiement"
  | "pause-mandat";

export interface TextesEcranAbonnement {
  /** Encadré du haut : la première phrase en gras. */
  encadre: { gras: string; suite: string } | null;
  titre: string;
  phrase: string | null;
  date: string | null;
  bouton: string;
  /** rib : page GoCardless ; relance : relancer le prélèvement ; ouvrir : aller dans l'app. */
  action: "rib" | "relance" | "ouvrir";
  aide: string | null;
  /** Lien vers l'app, quand elle est encore ouverte. */
  retour: string | null;
  /** La carte noire et les 4 lignes. */
  formule: boolean;
}

export interface DatesAbonnement {
  /** Jours d'essai restants (essai). */
  jours?: number;
  /** Premier prélèvement connu d'avance (essai), sinon null. */
  premier?: string | null;
  /** Dernier jour d'accès (impayé avant la pause, résiliation). */
  accesJusquAu?: string | null;
}

export function ecranAbonnementV4(cas: CasAbonnementV4, { jours = 0, premier = null, accesJusquAu = null }: DatesAbonnement = {}): TextesEcranAbonnement {
  const base = { encadre: null, phrase: null, date: null, aide: AIDE_RIB, retour: null, formule: true, action: "rib" } as const;
  const jusquau = accesJusquAu ? formatDateLong(accesJusquAu) : "";
  switch (cas) {
    case "essai":
      return {
        ...base,
        titre: "Ajoute ton RIB pour la suite",
        phrase: `Ton essai gratuit dure encore ${enJours(jours)}. Rien à payer aujourd'hui.`,
        date: datePremier(premier),
        bouton: "Ajouter mon RIB",
        retour: "Plus tard, revenir à l'app",
      };
    case "fini":
      return { ...base, titre: "Ton essai gratuit est fini. Tu continues ?", phrase: GARDES, date: DATE_APRES_ESSAI, bouton: `Continuer pour ${PRIX} / mois` };
    case "termine":
      return { ...base, titre: "Ton abonnement est terminé. Tu reviens ?", phrase: GARDES, date: DATE_APRES_ESSAI, bouton: `Reprendre pour ${PRIX} / mois` };
    case "signe":
      return {
        ...base,
        titre: "C'est fait, merci !",
        phrase: "Ton abonnement s'active. Ça prend quelques secondes.",
        bouton: "Ouvrir l'app",
        action: "ouvrir",
        aide: null,
        formule: false,
      };
    case "paiement":
      return {
        ...base,
        encadre: { gras: PAIEMENT_RATE, suite: `Pas de panique, ça arrive. Tu as encore accès à l'app jusqu'au ${jusquau}.` },
        titre: REGLONS,
        bouton: "Relancer le paiement",
        action: "relance",
        aide: AIDE_RELANCE,
        retour: "Revenir à l'app",
      };
    case "mandat":
      return {
        ...base,
        encadre: {
          gras: "Ta banque n'accepte plus le prélèvement sur ce RIB (compte fermé, opposition…).",
          suite: `Tu as encore accès à l'app jusqu'au ${jusquau}.`,
        },
        titre: REGLONS,
        bouton: "Donner un nouveau RIB",
        retour: "Revenir à l'app",
      };
    case "pause-paiement":
    case "pause-mandat": {
      const paiement = cas === "pause-paiement";
      return {
        ...base,
        encadre: { gras: "Ton accès à l'app est en pause.", suite: "Tes données sont intactes : tout revient dès que c'est réglé." },
        titre: REGLONS,
        phrase: paiement ? PAIEMENT_RATE : BANQUE_REFUSE,
        bouton: paiement ? "Relancer le paiement" : "Donner un nouveau RIB",
        action: paiement ? "relance" : "rib",
        aide: paiement ? AIDE_RELANCE : AIDE_RIB,
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Bandeaux en haut de l'app

export const bandeauEssai = (jours: number) => (jours <= 1 ? "Essai gratuit : dernier jour." : `Essai gratuit : encore ${jours} jours.`);

export const bandeauImpaye = (situation: "paiement" | "mandat", impayeDepuis: string) =>
  `${situation === "paiement" ? PAIEMENT_RATE : "Ta banque n'accepte plus ton prélèvement."} Accès jusqu'au ${formatDateLong(accesJusquAuImpaye(impayeDepuis))}.`;

// ---------------------------------------------------------------------------
// Bloc « Abonnement TCIF » des Réglages (Mon compte)

export type EtatBlocAbonnement = "essai" | "fini" | "actif" | "paiement" | "mandat" | "resilie" | "signe";

/** Même ordre que l'ancien bloc (AbonnementSection) : un abonnement en cours passe avant « vient de signer ». */
export function etatBlocAbonnement(
  ligne: { statut: StatutAbonnement; impaye_depuis: string | null } | null,
  { enEssai, vientDeSigner }: { enEssai: boolean; vientDeSigner: boolean },
): EtatBlocAbonnement {
  if (ligne?.statut === "actif") return "actif";
  if (ligne?.statut === "en_retard") return "paiement";
  if (vientDeSigner) return "signe";
  if (!ligne) return enEssai ? "essai" : "fini";
  return ligne.impaye_depuis ? "mandat" : "resilie";
}

export interface TextesBlocAbonnement {
  texte: string;
  date: string | null;
  bouton: string | null;
  action: "rib" | "relance" | null;
  aide: string | null;
  /** « Résilier mon abonnement » proposé dessous. */
  resiliable: boolean;
}

export function blocAbonnementV4(etat: EtatBlocAbonnement, { jours = 0, premier = null, accesJusquAu = null }: DatesAbonnement = {}): TextesBlocAbonnement {
  const base = { date: null, bouton: null, action: null, aide: null, resiliable: false } as const;
  switch (etat) {
    case "essai":
      return {
        ...base,
        texte: `Essai gratuit : encore ${enJours(jours)}. Rien à payer aujourd'hui.`,
        date: datePremier(premier),
        bouton: "Ajouter mon RIB",
        action: "rib",
      };
    case "fini":
      // Seulement un compte jamais bloqué sans être gratuit à vie (admin) : les autres ne voient plus l'app.
      return { ...base, texte: "Ton essai gratuit est fini.", bouton: `Continuer pour ${PRIX} / mois`, action: "rib" };
    case "actif":
      return {
        ...base,
        texte: premier
          ? `Actif · ${PRIX} / mois. Premier prélèvement le ${formatDateLong(premier)}, à la fin de ton essai.`
          : `Actif · ${PRIX} / mois, prélevés sur ton RIB.`,
        resiliable: true,
      };
    case "paiement":
      return { ...base, texte: PAIEMENT_RATE, bouton: "Relancer le paiement", action: "relance", aide: AIDE_RELANCE, resiliable: true };
    case "mandat":
      return { ...base, texte: BANQUE_REFUSE, bouton: "Donner un nouveau RIB", action: "rib" };
    case "resilie":
      return {
        ...base,
        texte: accesJusquAu ? `Résilié. Tu gardes l'accès jusqu'au ${formatDateLong(accesJusquAu)}.` : "Résilié.",
        bouton: `Reprendre pour ${PRIX} / mois`,
        action: "rib",
      };
    case "signe":
      return { ...base, texte: "C'est fait, merci ! Ton abonnement s'active dans quelques secondes." };
  }
}
