import type { User } from "@supabase/supabase-js";
import { voitInterfaceV4 } from "./auth/roles";
import { montantV4 } from "./montant-v4";
import type { Rythme } from "./runway/rythme";

// Rythme de dépense dans la V4 (chantier 8, étape E2) : qui l'a, et les
// textes validés par Tom le 23/12/2026 (Réglages, accueil, feuille
// « Comment ça marche ? »). Un montant reste un nombre dans les morceaux :
// la page le met dans un .v4-montant (« Cacher les montants »).

/** Seulement un compte V4 dont l'interrupteur est allumé : l'ancienne interface ne change jamais. */
export function rythmeDemande(user: Pick<User, "app_metadata"> | null, reglage: unknown): boolean {
  return voitInterfaceV4(user) && reglage === true;
}

export type Morceau = string | number;
export interface RythmeCompte {
  nom: string;
  rythme: Rythme;
}

/** « 25,00 € » (espace insécable), comme les montants V4. */
export const euros = (montant: number) => `${montantV4(montant).chiffres} €`;
/** Les morceaux en texte, montants compris (tests, lecteurs d'écran). */
export const enTexte = (morceaux: Morceau[]) => morceaux.map((m) => (typeof m === "number" ? euros(m) : m)).join("");

const encore = (jours: number) => `encore ${jours} jour${jours > 1 ? "s" : ""}`;
const derniersJours = (jours: number) => `ces ${jours} derniers jours`;

/** « A », « A et B », « A, B et C ». */
function enumerer(elements: Morceau[][]): Morceau[] {
  return elements.flatMap((e, i) => [...(i === 0 ? [] : [i === elements.length - 1 ? " et " : ", "]), ...e]);
}

/** Sous l'interrupteur « Compter mon rythme de dépense » : ce qu'il fait, avec les vrais chiffres. */
export function phraseReglages(comptes: RythmeCompte[], actif: boolean): Morceau[] {
  const calcules = comptes.flatMap((c) => (c.rythme.etat === "calcule" ? [{ nom: c.nom, parJour: c.rythme.parJour }] : []));
  const morceaux: Morceau[] = [];
  if (calcules.length > 0) {
    const liste = calcules.map((c, i): Morceau[] => [...(i === 0 ? ["Tu dépenses en moyenne "] : []), c.parJour, ` par jour sur ${c.nom}`]);
    morceaux.push(...enumerer(liste), ".");
  }
  for (const { nom, rythme } of comptes) {
    if (rythme.etat === "recent") {
      morceaux.push(
        calcules.length > 0
          ? ` Sur ${nom}, pas encore assez de recul (${encore(rythme.encore)}).`
          : ` Pas encore assez de recul pour calculer ton rythme sur ${nom} (${encore(rythme.encore)}).`,
      );
    } else if (rythme.etat === "aucune") {
      morceaux.push(` Aucune dépense sur ${nom} ${derniersJours(rythme.jours)} : rien à retirer pour l'instant.`);
    }
  }
  if (calcules.length > 0) {
    const ce = calcules.length > 1 ? "ces montants" : "ce montant";
    morceaux.push(` ${actif ? "On retire" : "Allumé, on retire"} ${ce} chaque jour de ton solde pour estimer combien de temps tu tiens.`);
  }
  if (morceaux.length === 0) return ["Les jours restants tiennent compte de ce que tu dépenses en moyenne chaque jour."];
  if (typeof morceaux[0] === "string") morceaux[0] = morceaux[0].trimStart();
  return morceaux;
}

/** Sous « Jours restants », sur l'accueil (interrupteur allumé). */
export function ligneAccueil(rythme: Rythme): Morceau[] {
  if (rythme.etat === "calcule") return ["Prélèvements + tes dépenses habituelles (", rythme.parJour, "/jour)"];
  if (rythme.etat === "recent") return [`Pas encore assez de recul pour ton rythme (${encore(rythme.encore)})`];
  return [`Prélèvements seulement : aucune dépense ${derniersJours(rythme.jours)}`];
}

/** Une ligne de « Ta moyenne », dans la feuille « Comment ça marche ? ». */
export function ligneMoyenne({ nom, rythme }: RythmeCompte): Morceau[] {
  if (rythme.etat === "calcule") return [`Sur ${nom} : `, rythme.total, ` dépensés en ${rythme.jours} jours, soit `, rythme.parJour, " par jour."];
  if (rythme.etat === "recent") return [`Sur ${nom} : pas encore assez de recul (${encore(rythme.encore)}).`];
  return [`Sur ${nom} : aucune dépense ${derniersJours(rythme.jours)}.`];
}
