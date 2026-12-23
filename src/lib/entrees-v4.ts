import { addDaysToDateString } from "./dates";
import { formatDateShort } from "./format";
import { montantV4 } from "./montant-v4";
import type { NotificationPush } from "./push/contenu";
import { nextOccurrence, type SubscriptionFrequency } from "./subscriptions/compute";

// « Tu as bien reçu ta paie ? » (V4, étape F, textes validés par Tom le
// 23/12/2026). Une entrée « Me demander » (migration 0037) n'est comptée
// nulle part tant qu'on n'a pas répondu (runway/compte.ts) ; la tâche du matin
// ne l'ajoute pas (cron/prelevements.ts). Testé dans entrees-v4.test.ts.

export interface EntreeAttendue {
  id: string;
  nom: string;
  /** Montant prévu par l'abonnement, positif. */
  montant: number;
  /** Date prévue, « aaaa-mm-jj ». */
  date: string;
  /** Nom du compte où l'argent arrive. */
  compte: string | null;
}

/** Une ligne d'abonnement telle que la base la donne (subscriptions). */
export interface LigneEntree {
  sens?: string | null;
  confirmer?: boolean | null;
  next_billing_date: string;
  redemander_le?: string | null;
}

/** Vrai si l'accueil pose la question aujourd'hui : due, et pas remise à plus tard (« Pas encore »). */
export function questionDue(a: LigneEntree, today: string): boolean {
  return a.sens === "income" && a.confirmer === true && a.next_billing_date <= today && (!a.redemander_le || a.redemander_le <= today);
}

/** En attente d'une réponse (pastille de la liste, détail), même après « Pas encore ». */
export function enAttente(a: Pick<LigneEntree, "sens" | "confirmer" | "next_billing_date">, today: string): boolean {
  return a.sens === "income" && a.confirmer === true && a.next_billing_date <= today;
}

/** « 1 550,00 € », espaces insécables. */
export const euros = (montant: number) => `${montantV4(montant).chiffres} €`;

const jourMoisFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
/** « 27 décembre », « 1er janvier ». */
export const jourMois = (date: string) => jourMoisFormat.format(new Date(`${date}T00:00:00Z`)).replace(/^1 /, "1er ");

/** Une paie (ou un salaire) se dit « ta paie » ; le reste, « les 480,00 € de Studio Martin ». */
export const estPaie = (nom: string) => /paie|salaire/i.test(nom);

export const ETIQUETTE_ENTREES = "À confirmer";
export const PHRASE_ATTENTE = "Tant que tu n'as pas répondu, cet argent n'est pas compté dans tes jours restants.";
export const BOUTONS_ENTREE = { oui: "Oui", autre: "Autre montant", pasEncore: "Pas encore" } as const;
export const PAS_ENCORE_OK = "D'accord, je te redemande demain.";
export const PASTILLE_ATTENTE = "À confirmer";

export function questionEntree(e: Pick<EntreeAttendue, "nom" | "montant">): string {
  return estPaie(e.nom) ? `Tu as bien reçu ta paie de ${euros(e.montant)} ?` : `Tu as bien reçu les ${euros(e.montant)} de ${e.nom} ?`;
}

/** « Date prévue : 27 décembre, sur Perso. » suivi de la phrase d'attente. */
export function detailEntree(e: Pick<EntreeAttendue, "date" | "compte">): string {
  return `Date prévue : ${jourMois(e.date)}${e.compte ? `, sur ${e.compte}` : ""}. ${PHRASE_ATTENTE}`;
}

/** Carte groupée. */
export const titreGroupe = (n: number) => `${n} entrées à confirmer`;
/** « Paie · 1 550,00 € · le 27 déc. » */
export const ligneGroupe = (e: Pick<EntreeAttendue, "nom" | "montant" | "date">) => `${e.nom} · ${euros(e.montant)} · le ${formatDateShort(e.date)}`;

/** Feuille « Autre montant ». */
export const AUTRE_MONTANT = { titre: "Autre montant", etiquette: "Montant reçu" } as const;
export const phraseAutreMontant = (prevu: number) => `Prévu : ${euros(prevu)}. L'abonnement garde ce montant pour les mois suivants.`;
export const boutonAutreMontant = (montant: number) => (montant > 0 ? `Ajouter ${euros(montant)}` : "Ajouter");

/** Feuille d'abonnement, pour une Entrée. */
export const A_L_ARRIVEE = {
  etiquette: "À l'arrivée",
  demander: "Me demander",
  conseille: "Conseillé pour une paie",
  toutSeul: "Ajouter tout seul",
  aideDemander: "TCIF te demande si c'est arrivé. Rien n'est compté avant.",
  aideToutSeul: "Compté d'avance. Pour un paiement sûr, comme GoCardless.",
} as const;

/** Détail d'un abonnement en attente. */
export const enAttenteDepuis = (date: string) => `En attente depuis le ${jourMois(date)}.`;

/** Opérations, « À venir ». */
export const metaAVenir = (date: string) => `À confirmer · le ${formatDateShort(date)}`;

/** Réglages → Notifications. */
export const INTERRUPTEUR_ENTREES = { nom: "Argent à confirmer", aide: "Le jour où une paie ou un client doit arriver." } as const;

/** La notification du matin, le jour prévu. */
export function notificationEntrees(entrees: EntreeAttendue[], url: string): NotificationPush {
  const [e] = entrees;
  const sur = e.compte ? ` sur ${e.compte}` : "";
  const body =
    entrees.length > 1
      ? `${entrees.length} entrées devaient arriver aujourd'hui (${euros(entrees.reduce((t, x) => t + Math.round(x.montant * 100), 0) / 100)}). Tu les as reçues ?`
      : estPaie(e.nom)
        ? `Ta paie de ${euros(e.montant)} devait arriver aujourd'hui${sur}. Tu l'as reçue ?`
        : `Les ${euros(e.montant)} de ${e.nom} devaient arriver aujourd'hui${sur}. Tu les as reçus ?`;
  return { title: INTERRUPTEUR_ENTREES.nom, body, url };
}

// La bande « Ajouter ma paie » de l'accueil (retouche 2 de l'étape F, textes
// validés par Tom) : ajouter une entrée « Me demander » quand l'argent arrive
// en avance, ou plus tôt dans la journée après « Pas encore ».

/**
 * La bande montre une entrée à 15 jours ou moins de sa date (date passée
 * comprise) : une paie de fin de mois versée avant Noël y est, mais une fois la
 * paie ajoutée, pas celle du mois suivant tout de suite (décision de Tom).
 */
export const BANDE_JOURS = 15;

/** Une entrée « Me demander » à 15 jours ou moins de sa date, ou déjà passée. */
export function procheDeSaDate(a: LigneEntree, today: string): boolean {
  return a.sens === "income" && a.confirmer === true && a.next_billing_date <= addDaysToDateString(today, BANDE_JOURS);
}

/** Dans la bande : sauf le jour où la carte pose déjà la question (elle fait la même chose). */
export const dansLaBande = (a: LigneEntree, today: string) => procheDeSaDate(a, today) && !questionDue(a, today);

/** La date prévue après celle que l'entrée ajoutée aujourd'hui règle : au moins une échéance plus loin, et après aujourd'hui. */
export function echeanceApres(date: string, frequency: SubscriptionFrequency, jour: number | null | undefined, today: string): string {
  let d = date;
  for (let i = 0; i < 60; i++) {
    d = nextOccurrence(d, frequency, jour ?? undefined);
    if (d > today) break;
  }
  return d;
}

/** Une entrée de la bande, avec sa date prévue suivante. */
export type EntreeEnAvance = EntreeAttendue & { suivante: string };

/**
 * Le bouton : « Ajouter ma paie », « Studio Martin a payé », ou, s'il y en a
 * plusieurs, « Tu as reçu de l'argent ? » avec les noms (coupés si trop longs)
 * suivis de « : touche pour choisir » (toujours visible).
 */
export function bandeEntrees(entrees: Pick<EntreeAttendue, "nom" | "montant" | "date">[]): { titre: string; detail: string; suite: string } {
  const [e] = entrees;
  if (entrees.length > 1) return { titre: "Tu as reçu de l'argent ?", detail: entrees.map((x) => x.nom).join(", "), suite: "\u00a0: touche pour choisir" };
  return { titre: estPaie(e.nom) ? "Ajouter ma paie" : `${e.nom} a payé`, detail: `${euros(e.montant)} prévus le ${formatDateShort(e.date)}`, suite: "" };
}

/** La feuille quand il y en a plusieurs. */
export const ARGENT_RECU = "Argent reçu";
export const QUEL_ARGENT = "Quel argent est arrivé ?";
export const AIDE_CHOIX = "Touche l'argent arrivé. Tu pourras changer le montant.";
/** Une ligne du choix, sous le nom : « Le 27 déc. · sur Perso ». */
export const ligneChoix = (e: Pick<EntreeAttendue, "date" | "compte">) => `Le ${formatDateShort(e.date)}${e.compte ? ` · sur ${e.compte}` : ""}`;

/** Le champ du montant de la feuille « Paie reçue ? ». */
export const MONTANT_MODIFIABLE = "Montant reçu (tu peux le changer)";
export const AIDE_MONTANT = "Heures sup, prime ? Change le montant.";
export const RETOUR = "← Retour";
export const DEJA_ENREGISTRE = "Déjà enregistré aujourd'hui.";

/** Titre de la feuille : « Paie reçue ? », « Studio Martin a payé ? ». */
export const titreRecu = (e: Pick<EntreeAttendue, "nom">) => (estPaie(e.nom) ? "Paie reçue ?" : `${e.nom} a payé ?`);

/** « C'est la paie prévue le 27 décembre. Elle est ajoutée aujourd'hui sur Perso : le 27, TCIF ne te demandera rien. » */
export function phraseRecu(e: Pick<EntreeAttendue, "nom" | "date" | "compte">, today: string): string {
  const sur = e.compte ? ` sur ${e.compte}` : "";
  const debut = estPaie(e.nom)
    ? `C'est la paie prévue le ${jourMois(e.date)}. Elle est ajoutée aujourd'hui${sur}`
    : `C'est le paiement prévu le ${jourMois(e.date)}. Il est ajouté aujourd'hui${sur}`;
  return e.date > today ? `${debut} : le ${jourMois(e.date).split(" ")[0]}, TCIF ne te demandera rien.` : `${debut}.`;
}

/** « Prochaine paie prévue : 1 550,00 € le 27 janvier. » */
export const ligneSuivante = (e: Pick<EntreeAttendue, "nom" | "montant">, suivante: string) =>
  `${estPaie(e.nom) ? "Prochaine paie prévue" : "Prochain paiement prévu"} : ${euros(e.montant)} le ${jourMois(suivante)}.`;
