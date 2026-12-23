import type { User } from "@supabase/supabase-js";
import { doitSouscrire, type LigneAbonnement } from "@/lib/abonnement/regles";
import { estAccesSuspendu, jamaisSuspendu } from "@/lib/auth/roles";
import { formatCurrency } from "@/lib/format";
import type { NotificationPush } from "@/lib/push/contenu";
import type { Tresorerie } from "@/lib/runway/compte";

// Notification après un achat Apple Pay : la décision et le texte, sans accès
// à la base ni envoi (testés dans notification.test.ts). L'envoi est dans
// notifier.ts.

/**
 * Accès bloqué : l'achat est gardé, mais sans notification. Même règle que
 * l'app : jamais pour l'admin, les comptes gratuits à vie et la démo ; sinon
 * accès suspendu pour impayé, ou essai fini sans abonnement en cours.
 */
export function accesBloque(
  user: Pick<User, "app_metadata" | "created_at">,
  abonnement: LigneAbonnement | null,
  { configure, aujourdhui }: { configure: boolean; aujourdhui: string },
): boolean {
  if (jamaisSuspendu(user)) return false;
  if (estAccesSuspendu(user)) return true;
  return doitSouscrire(abonnement, { configure, exempte: false, aujourdhui, inscription: user.created_at });
}

export interface CompteDeLAchat {
  nom: string;
  solde: number;
  /** Avec `rythme` si le rythme de dépense est allumé (V4). */
  tresorerie: Tresorerie;
}

/**
 * « -23,40 € · Supermarché » / « Ajouté tout seul sur Perso. Il te reste
 * 389,20 €, de quoi tenir 19 jours. » Les chiffres sont ceux du tableau de
 * bord (même calcul). Un appui ouvre l'opération (`url`). Rythme de dépense
 * compté (étape E) : « … de quoi tenir 34 jours à ton rythme. »
 */
export function notificationAchat({
  montant,
  commercant,
  compte,
  url,
}: {
  montant: number;
  commercant: string;
  compte: CompteDeLAchat | null;
  url: string;
}): NotificationPush {
  const title = `${formatCurrency(-montant)} · ${commercant}`;
  if (!compte) return { title, body: "Ajouté tout seul.", url };

  const debut = `Ajouté tout seul sur ${compte.nom}`;
  const reste = formatCurrency(compte.solde);
  if (compte.solde <= 0) return { title, body: `${debut}, qui est à ${reste}.`, url };
  if (compte.tresorerie.jamaisAZero) return { title, body: `${debut}. Il te reste ${reste}.`, url };

  const jours = compte.tresorerie.daysRemaining ?? 0;
  const duree =
    jours === 0
      ? "mais pas de quoi tenir jusqu'à demain"
      : `de quoi tenir ${jours} jour${jours > 1 ? "s" : ""}${compte.tresorerie.rythme?.etat === "calcule" ? " à ton rythme" : ""}`;
  return { title, body: `${debut}. Il te reste ${reste}, ${duree}.`, url };
}
