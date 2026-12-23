// Formes de la page Épargne, partagées avec son squelette (loading.tsx).

export const PAGE_EPARGNE = "v4-texte flex flex-col gap-2.5 text-v4-encre lg:gap-4";
/** Téléphone : l'un sous l'autre. PC : la carte et les boutons à gauche, les mouvements à droite. */
export const COLONNES = "flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4";
export const CARTE_EPARGNE = "squircle flex flex-col gap-2 bg-v4-inverse px-5 py-[18px] text-v4-sur-inverse lg:px-[22px] lg:py-5";
export const BOUTONS = "grid grid-cols-2 gap-2.5";
export const BOUTON = "squircle flex h-[92px] flex-col items-center justify-center gap-2 bg-v4-carte text-base font-semibold";
export const CARTE_MOUVEMENTS = "squircle flex flex-col bg-v4-carte px-[18px] pt-3 lg:px-[22px] lg:pt-4";
