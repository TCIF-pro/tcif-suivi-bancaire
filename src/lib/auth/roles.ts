import type { User } from "@supabase/supabase-js";

// Les marqueurs d'accès vivent dans les `app_metadata` de Supabase Auth, et non
// dans une table de l'app. C'est un choix de sécurité : un utilisateur peut
// modifier ses `user_metadata` et, via la RLS, ses lignes de `user_settings` —
// mais PAS ses `app_metadata`, que seule la clé service_role peut écrire.
// Un marqueur « admin » ou « doit changer son mot de passe » rangé ailleurs
// pourrait être effacé par l'utilisateur lui-même.
//
// Toujours lire ces marqueurs sur l'utilisateur renvoyé par
// `supabase.auth.getUser()`, qui interroge le serveur d'authentification, et
// jamais sur `getSession()`, qui se contente de relire le cookie.

/** Le compte administrateur, qui gère les comptes depuis /admin. */
export function estAdmin(user: Pick<User, "app_metadata"> | null): boolean {
  return user?.app_metadata?.role === "admin";
}

/**
 * Compte créé par l'admin avec un mot de passe provisoire, pas encore changé.
 * Tant que ce marqueur est posé, toutes les pages redirigent vers
 * /changer-mot-de-passe.
 */
export function doitChangerMotDePasse(user: User | null): boolean {
  return user?.app_metadata?.must_change_password === true;
}

/** Compte désactivé par l'admin (bannissement Supabase Auth). */
export function estDesactive(user: Pick<User, "banned_until"> | null): boolean {
  const jusqua = user?.banned_until;
  return Boolean(jusqua) && new Date(jusqua as string).getTime() > Date.now();
}

/**
 * Le compte de démonstration, partagé par tous les visiteurs du bouton
 * « Essayer la démo ». Ses données sont remises à zéro chaque nuit ; certaines
 * actions lui sont refusées PAR LA BASE (migration 0017), l'app se contente
 * d'afficher « indisponible en démo » à la place des formulaires concernés.
 */
export function estDemo(user: Pick<User, "app_metadata"> | null): boolean {
  return user?.app_metadata?.role === "demo";
}

/**
 * Accès gratuit à vie (Tom et son père) : jamais d'abonnement à payer,
 * indépendamment de GoCardless. Posé à la main en SQL, voir
 * supabase/MISE-EN-PROD.md (phase 3).
 */
export function estGratuitAVie(user: Pick<User, "app_metadata"> | null): boolean {
  return user?.app_metadata?.gratuit_a_vie === true;
}

/**
 * Accès suspendu pour impayé (V3) : posé par la tâche du matin après le délai
 * de grâce, retiré par le webhook GoCardless dès qu'un paiement passe ou
 * qu'un nouveau mandat est signé. Le proxy envoie alors toutes les pages vers
 * /abonnement-impaye. Lu sur `getUser()`, qui interroge Supabase Auth à
 * chaque requête : la suspension et sa levée s'appliquent dès la page
 * suivante, sans attendre le renouvellement du jeton de session.
 */
export function estAccesSuspendu(user: Pick<User, "app_metadata"> | null): boolean {
  return user?.app_metadata?.acces_suspendu === true && !jamaisSuspendu(user);
}

/** Comptes qui ne sont jamais suspendus, quoi qu'il arrive côté paiement. */
export function jamaisSuspendu(user: Pick<User, "app_metadata"> | null): boolean {
  return estGratuitAVie(user) || estAdmin(user) || estDemo(user);
}

/**
 * Section « Apple Pay automatique » des Réglages (V4, chantier 1). Marqueur à
 * part d'`interface_v4` : Apple Pay s'ouvre à Tom seul d'abord, la nouvelle
 * interface ira aussi à son père, qui n'a pas d'iPhone. Posé à la main en
 * SQL ; ouvert à tous à la bascule V4.
 */
export function voitApplePay(user: Pick<User, "app_metadata"> | null): boolean {
  // Jamais pour le compte démo, partagé : sa clé servirait à tout le monde.
  return user?.app_metadata?.apple_pay === true && !estDemo(user);
}

/**
 * Nouvelle interface (V4, chantier 2 et suivants). Mêmes adresses que
 * l'interface actuelle : les mises en page choisissent l'habillage selon ce
 * marqueur. Posé à la main en SQL ; retiré à la bascule V4, quand tout le
 * monde y passe.
 */
export function voitInterfaceV4(user: Pick<User, "app_metadata"> | null): boolean {
  // Jamais pour le compte démo : il montre l'app telle qu'elle est en ligne.
  return user?.app_metadata?.interface_v4 === true && !estDemo(user);
}
