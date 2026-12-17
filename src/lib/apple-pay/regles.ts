import { createHash, randomBytes } from "node:crypto";
import { lireMontant } from "@/lib/montant";

// Règles d'Apple Pay automatique (V4, chantier 1), sans appel réseau :
// testées dans regles.test.ts. L'adresse qui reçoit les achats est
// src/app/api/apple-pay/route.ts.

/**
 * Messages renvoyés au raccourci de l'iPhone, qui les affiche : un achat
 * refusé ne doit jamais se perdre sans que la personne le sache.
 */
export const MESSAGES = {
  cle: "Clé TCIF inconnue : refais l'installation d'Apple Pay dans les Réglages de TCIF",
  montant: "Montant manquant, ajoute cet achat à la main",
  inhabituel: "Montant inhabituel, ajoute cet achat à la main",
  devise: "Achat en devise étrangère, ajoute-le à la main",
  limite: "Trop d'achats Apple Pay aujourd'hui, ajoute celui-ci à la main",
  erreur: "TCIF n'a pas pu enregistrer cet achat, ajoute-le à la main",
} as const;

export type Refus = keyof typeof MESSAGES;

/**
 * Lien iCloud du raccourci « Ajouter à TCIF » (fiche : docs/apple-pay-raccourci.md).
 * Public : le raccourci partagé ne contient aucune clé, l'iPhone la demande à
 * l'installation. Chaque modification du raccourci donne un nouveau lien.
 */
export const LIEN_RACCOURCI = "https://www.icloud.com/shortcuts/a5cfd27f33674e369257788d9660690d";

/** Nouvelle clé Apple Pay : 32 octets aléatoires, montrée une seule fois. */
export function nouvelleCle(): string {
  return randomBytes(32).toString("base64url");
}

/** Au-delà, l'achat est refusé : une erreur de lecture plutôt qu'un vrai achat. */
export const MONTANT_MAX = 10_000;
/** Achats Apple Pay acceptés par personne et par jour (clé qui aurait fuité). */
export const ACHATS_PAR_JOUR = 50;
/** Même montant, même commerçant, même carte dans ce délai : doublon. */
export const FENETRE_DOUBLON_MS = 2 * 60 * 1000;

/** Empreinte SHA-256 (hexadécimal) : seule forme sous laquelle une clé est gardée. */
export function empreinte(texte: string): string {
  return createHash("sha256").update(texte).digest("hex");
}

/**
 * Montant envoyé par l'iPhone : « 12,50 € », « 1 234,56 € », « 12.50 », ou
 * un nombre. Sans symbole de devise, ce sont des euros. Renvoie le montant,
 * ou la raison du refus.
 */
export function lireMontantIphone(valeur: unknown): number | Refus {
  const texte =
    typeof valeur === "number" ? String(Math.round(valeur * 100) / 100) : valeur;
  if (typeof texte !== "string") return "montant";

  // « − » : le signe moins typographique que peut produire un formatage.
  const sansEuro = texte.replace(/€|eur/gi, "").replace(/−/g, "-");
  const montant = lireMontant(sansEuro);
  if (montant === null) {
    // Des chiffres, avec autre chose qu'un euro autour : $, £, USD...
    const autreDevise = /\d/.test(sansEuro) && /[^\d\s.,+\-  ]/.test(sansEuro);
    return autreDevise ? "devise" : "montant";
  }
  if (montant === 0) return "montant";
  if (montant < 0 || montant > MONTANT_MAX) return "inhabituel";
  return montant;
}

/** Texte envoyé par l'iPhone (commerçant, carte) : espaces réduits, 100 caractères au plus. */
export function nettoyer(valeur: unknown, max = 100): string {
  return typeof valeur === "string" ? valeur.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Signature d'un achat, comparée au dernier achat de la carte pour repérer un doublon. */
export function signatureAchat(montant: number, commercant: string): string {
  return empreinte(`${montant.toFixed(2)}|${commercant.toLowerCase()}`);
}

/**
 * Motif ILIKE qui ne trouve QUE ce commerçant (majuscules indifférentes) :
 * `%` et `_` sont des jokers, on les neutralise.
 * ponytail: `*` reste un joker pour PostgREST (« SQ *CAFE » trouverait aussi
 * « SQ XCAFE ») ; sans gravité pour reprendre une catégorie.
 */
export function motifExact(texte: string): string {
  return texte.replace(/[\\%_]/g, "\\$&");
}

export interface CompteCandidat {
  id: string;
  name: string;
  kind: string;
  is_archived: boolean;
}

/**
 * Compte où va un achat. `compteDeLaCarte` : celui choisi pour la carte, gardé
 * même masqué (masquer n'est que de l'affichage). Vide (jamais choisi, ou
 * compte supprimé) : « Perso » s'il est visible, sinon le premier compte
 * courant visible. Jamais un compte épargne. `comptes` : dans l'ordre de
 * création.
 */
export function choisirCompte(
  compteDeLaCarte: string | null,
  comptes: CompteCandidat[],
): string | null {
  if (compteDeLaCarte) return compteDeLaCarte;
  const courants = comptes.filter((c) => c.kind === "checking" && !c.is_archived);
  const perso = courants.find((c) => c.name.trim().toLowerCase() === "perso");
  return (perso ?? courants[0])?.id ?? null;
}
