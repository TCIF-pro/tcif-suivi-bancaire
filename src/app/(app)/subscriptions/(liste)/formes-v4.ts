// Formes de la page Abonnements V4, partagées par la page (ListeAbonnementsV4.tsx)
// et son squelette (AbonnementsV4.tsx) : un fichier sans « use client », lisible des deux côtés.

export const PAGE = "v4-texte flex flex-col gap-2.5 text-v4-encre lg:gap-4";
export const ENTETE = "flex items-center justify-between gap-3 lg:items-end lg:px-1 lg:pt-1.5";
export const CARTES = "grid grid-cols-2 gap-2.5 lg:grid-cols-3 lg:gap-4";
export const CARTE = "squircle flex h-32 min-w-0 flex-col justify-between px-4 py-3.5 lg:h-auto lg:justify-start lg:gap-2.5 lg:px-[22px] lg:py-5";
export const FILTRES = "squircle-sm grid grid-cols-3 gap-1 bg-v4-carte p-1 lg:w-[360px]";
export const LIGNE = "squircle-sm flex min-h-[62px] w-full items-center gap-3 bg-v4-carte py-2 pr-3.5 pl-2.5 text-left";
export const TABLEAU = "squircle bg-v4-carte px-[22px] pt-2 pb-2";
