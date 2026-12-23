// Formes de la page Factures V4, partagées par la page (ListeFacturesV4.tsx)
// et son squelette (FacturesV4.tsx) : un fichier sans « use client », lisible des deux côtés.

export { ENTETE, PAGE, TABLEAU } from "../../subscriptions/(liste)/formes-v4";

/** Carte noire et carte d'import : côte à côte ; sur PC, l'import deux fois plus large. */
export const CARTES = "grid grid-cols-2 gap-2.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-4";
export const CARTE = "squircle flex h-28 min-w-0 flex-col justify-between px-4 py-3.5 text-left lg:h-auto lg:min-h-[140px] lg:justify-start lg:gap-2.5 lg:px-[22px] lg:py-5";
/** Reçues / Envoyées, puis les filtres (sur la même ligne sur PC). */
export const SENS = "squircle-sm grid grid-cols-2 gap-1 bg-v4-carte p-1 lg:w-[240px]";
export const PUCES = "-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 lg:gap-2 [&::-webkit-scrollbar]:hidden";
/** Une ligne du téléphone ; un devis : sans fond, bord en pointillés. */
export const LIGNE = "squircle-sm flex min-h-16 w-full items-center gap-3 border-[1.5px] py-2 pr-3.5 pl-2.5 text-left";
export const LIGNE_PLEINE = "border-transparent bg-v4-carte";
export const LIGNE_DEVIS = "border-dashed border-v4-discret/45";
/** La vignette « PDF » d'une ligne. */
export const VIGNETTE = "squircle-sm flex h-12 w-[42px] shrink-0 flex-col items-center justify-center gap-0.5 bg-v4-tuile";
export const DOCUMENT = "M5 3h7l3 3v11H5zM12 3v3h3";
