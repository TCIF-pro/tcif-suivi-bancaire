// Réglages de la V4 (chantier 8) : thème, « Cacher les montants », profil.
// Thème et couleur sont gardés avec le compte (user_settings, migration
// 0036) ; « Cacher les montants » sur l'appareil (cookie), puisqu'il protège
// l'écran que quelqu'un regarde.

export const THEMES_V4 = { clair: "Clair", sombre: "Sombre", auto: "Auto" } as const;
export type ThemeV4 = keyof typeof THEMES_V4;

export const estThemeV4 = (v: unknown): v is ThemeV4 => typeof v === "string" && Object.hasOwn(THEMES_V4, v);

/** Le thème choisi en V4 ; sans choix, celui d'avant la V4 (`theme`) : sombre devient Sombre, le reste Clair. */
export const themeDuCompte = (themeV4: unknown, ancien: unknown): ThemeV4 =>
  estThemeV4(themeV4) ? themeV4 : ancien === "dark" ? "sombre" : "clair";

/** Classe posée sur <html> (globals.css) : aucune pour Clair, le thème V4 d'origine. */
export const classeThemeV4 = (theme: ThemeV4) => (theme === "clair" ? "" : `v4-${theme}`);

/** Cookie de l'appareil : présent (« 1 ») quand les montants sont cachés. */
export const COOKIE_CACHE_MONTANTS = "v4-cache-montants";

/** En-tête posé par le middleware sur les pages de connexion : la page s'habille en V4 sans compte connecté. */
export const ENTETE_INTERFACE_V4 = "x-tcif-interface-v4";

export const PRENOM_MAX = 40;

/** Prénom saisi dans « Mon compte » : espaces resserrés, vide = pas de prénom. */
export function nettoyerPrenom(brut: unknown): string | null {
  const prenom = String(brut ?? "").replace(/\s+/g, " ").trim().slice(0, PRENOM_MAX);
  return prenom || null;
}

/** La lettre de la carte profil : celle du prénom, sinon celle de l'email. */
export function initialeProfil(prenom: string | null, email: string): string {
  return ([...(prenom ?? email).trim()][0] ?? "?").toLocaleUpperCase("fr-FR");
}
