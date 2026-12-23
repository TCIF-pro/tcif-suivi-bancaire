// Formes des Réglages V4, partagées par la page (PageReglagesV4.tsx) et son
// squelette (ReglagesV4.tsx) : un fichier sans « use client », lisible des deux côtés.

export const PAGE = "v4-texte flex flex-col gap-2.5 text-v4-encre lg:gap-4";
/** Les sections : l'une sous l'autre sur téléphone, sur deux colonnes sur PC. */
export const GRILLE = "flex flex-col lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-4 lg:gap-y-2";
export const ETIQUETTE = "v4-etiquette text-[10px] tracking-[0.12em]";
export const ENTETE_SECTION = "flex min-h-12 items-end justify-between gap-3 px-1.5 pt-2 pb-2";
/** Une carte blanche, ses lignes séparées par des pointillés. */
export const CARTE_SECTION =
  "squircle flex flex-col bg-v4-carte px-4 lg:px-[22px] [&>*+*]:border-t [&>*+*]:border-dashed [&>*+*]:border-v4-trait";
