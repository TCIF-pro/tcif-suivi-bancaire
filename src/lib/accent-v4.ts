import { contraste, teinteValide, type AccentColorId } from "./accent-colors";

// Les 5 couleurs d'accentuation de la V4 (maquette Réglages). Nuance claire =
// celle de la maquette ; nuance sombre éclaircie pour rester lisible sur le
// fond noir. `surClair` : en petit sur une carte claire du thème Sombre (la
// « carte noire » s'y inverse), foncée là où la claire passe sous 4,5:1 —
// mêmes nuances que les petits montants. `teinte` sert à traduire une
// couleur personnalisée. L'ordre des clés est l'ordre d'affichage.
export const COULEURS_V4 = {
  "rouge-orange": { label: "Rouge-orange", light: "#ff5a36", dark: "#ff5a36", surClair: "#b13419", teinte: 11 },
  bleu: { label: "Bleu", light: "#2f5bff", dark: "#6c8cff", surClair: "#2f5bff", teinte: 227 },
  // Même vert que les entrées d'argent : choix de la maquette, gardé.
  vert: { label: "Vert", light: "#1f8a4c", dark: "#3ddc84", surClair: "#1f6e40", teinte: 145 },
  violet: { label: "Violet", light: "#6d3fc4", dark: "#a585f5", surClair: "#6d3fc4", teinte: 261 },
  noir: { label: "Noir", light: "#141414", dark: "#f4f2ec", surClair: "#141414", teinte: null },
} as const;

export type CouleurV4Id = keyof typeof COULEURS_V4;

export const estCouleurV4 = (v: unknown): v is CouleurV4Id => typeof v === "string" && Object.hasOwn(COULEURS_V4, v);

const PAR_DEFAUT: CouleurV4Id = "rouge-orange";

// Couleurs actuelles (user_settings.accent_color) → V4. Rien n'est réécrit en
// base : l'ancienne interface garde exactement sa couleur.
const DEPUIS_ACTUELLE: Record<AccentColorId, CouleurV4Id> = {
  // Bleu, mais aussi la valeur par défaut : on ne sait pas qui l'a choisi.
  brass: "rouge-orange",
  olive: "violet", // Violet
  slate: "vert", // Turquoise
  gold: "rouge-orange", // Orange
  terracotta: "rouge-orange", // Rose
  neon: "vert", // Vert néon
};

const ecartDeTeinte = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};

/** La couleur V4 d'un réglage lu en base. Le Noir n'est jamais attribué d'office. */
export function couleurV4(choix: unknown, teinte: unknown): CouleurV4Id {
  if (choix === "custom" && teinteValide(teinte)) {
    const avecTeinte = (["rouge-orange", "bleu", "vert", "violet"] as const).map((id) => ({
      id,
      ecart: ecartDeTeinte(teinte, COULEURS_V4[id].teinte),
    }));
    return avecTeinte.reduce((a, b) => (b.ecart < a.ecart ? b : a)).id;
  }
  return typeof choix === "string" && Object.hasOwn(DEPUIS_ACTUELLE, choix)
    ? DEPUIS_ACTUELLE[choix as AccentColorId]
    : PAR_DEFAUT;
}

/** La couleur V4 affichée : celle choisie dans les Réglages V4 (0036), sinon la traduction de l'actuelle. */
export function couleurChoisieV4(couleurV4Choisie: unknown, choix: unknown, teinte: unknown): CouleurV4Id {
  return estCouleurV4(couleurV4Choisie) ? couleurV4Choisie : couleurV4(choix, teinte);
}

const NOIR = "#141414";
const BLANC = "#ffffff";

/** Texte posé sur une couleur : le noir ou le blanc, celui qui se lit le mieux. */
export function texteSur(fond: string): string {
  return contraste(fond, NOIR) >= contraste(fond, BLANC) ? NOIR : BLANC;
}

/**
 * Variables CSS d'une couleur V4, à poser en style. `light-dark()` choisit la
 * nuance selon le thème de l'élément (Clair, Sombre ou Auto) : aucun script.
 */
export function styleAccentV4(
  id: CouleurV4Id,
): Record<"--v4-accent" | "--v4-sur-accent" | "--v4-accent-inverse", string> {
  const { light, dark, surClair } = COULEURS_V4[id];
  return {
    "--v4-accent": `light-dark(${light}, ${dark})`,
    "--v4-sur-accent": `light-dark(${texteSur(light)}, ${texteSur(dark)})`,
    // Texte sur une carte noire (fond inversé) : la nuance faite pour le noir
    // (blanc cassé pour le Noir), et celle faite pour le clair quand la carte
    // devient claire (thème Sombre).
    "--v4-accent-inverse": `light-dark(${dark}, ${surClair})`,
  };
}
