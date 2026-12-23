import { describe, expect, it } from "vitest";
import { contraste } from "./accent-colors";
import { COULEURS_V4, couleurChoisieV4, couleurV4, styleAccentV4, texteSur } from "./accent-v4";

describe("couleur V4 depuis le réglage actuel", () => {
  it("les 6 couleurs actuelles (décisions de Tom)", () => {
    expect(couleurV4("brass", null)).toBe("rouge-orange"); // Bleu = aussi la valeur par défaut
    expect(couleurV4("olive", null)).toBe("violet");
    expect(couleurV4("slate", null)).toBe("vert"); // Turquoise
    expect(couleurV4("gold", null)).toBe("rouge-orange"); // Orange
    expect(couleurV4("terracotta", null)).toBe("rouge-orange"); // Rose
    expect(couleurV4("neon", null)).toBe("vert");
  });

  it("personnalisée : la couleur V4 à la teinte la plus proche", () => {
    expect(couleurV4("custom", 0)).toBe("rouge-orange");
    expect(couleurV4("custom", 350)).toBe("rouge-orange");
    expect(couleurV4("custom", 360)).toBe("rouge-orange");
    expect(couleurV4("custom", 140)).toBe("vert");
    expect(couleurV4("custom", 220)).toBe("bleu");
    expect(couleurV4("custom", 280)).toBe("violet");
  });

  it("jamais le Noir d'office, quelle que soit la teinte", () => {
    for (let t = 0; t <= 360; t++) expect(couleurV4("custom", t)).not.toBe("noir");
  });

  it("couleur choisie en V4 d'abord, sinon la traduction", () => {
    expect(couleurChoisieV4("noir", "slate", null)).toBe("noir");
    expect(couleurChoisieV4(null, "slate", null)).toBe("vert");
    expect(couleurChoisieV4("rose", "olive", null)).toBe("violet");
  });

  it("réglage absent ou inconnu : Rouge-orange", () => {
    expect(couleurV4(null, null)).toBe("rouge-orange");
    expect(couleurV4("custom", null)).toBe("rouge-orange");
    expect(couleurV4("rouge", null)).toBe("rouge-orange");
    expect(couleurV4("constructor", null)).toBe("rouge-orange");
  });
});

describe("texte posé sur la couleur", () => {
  it("noir sur le rouge-orange, blanc sur le bleu", () => {
    expect(texteSur("#ff5a36")).toBe("#141414");
    expect(texteSur("#2f5bff")).toBe("#ffffff");
  });

  it("toujours le plus lisible des deux, pour les 10 nuances", () => {
    for (const { light, dark } of Object.values(COULEURS_V4)) {
      for (const fond of [light, dark]) {
        const autre = texteSur(fond) === "#141414" ? "#ffffff" : "#141414";
        expect(contraste(fond, texteSur(fond))).toBeGreaterThanOrEqual(contraste(fond, autre));
      }
    }
  });

  it("variables CSS : nuance claire puis sombre", () => {
    expect(styleAccentV4("noir")).toEqual({
      "--v4-accent": "light-dark(#141414, #f4f2ec)",
      "--v4-sur-accent": "light-dark(#ffffff, #141414)",
      "--v4-accent-inverse": "light-dark(#f4f2ec, #141414)",
    });
  });

  it("sur la carte noire, les 5 couleurs se lisent en petit (4,5:1 au moins)", () => {
    for (const { dark } of Object.values(COULEURS_V4)) expect(contraste(dark, "#141414")).toBeGreaterThanOrEqual(4.5);
  });

  it("sur la carte devenue claire (Sombre), aussi : 4,5:1 au moins", () => {
    for (const { surClair } of Object.values(COULEURS_V4)) expect(contraste(surClair, "#f4f2ec")).toBeGreaterThanOrEqual(4.5);
    expect(styleAccentV4("rouge-orange")["--v4-accent-inverse"]).toBe("light-dark(#ff5a36, #b13419)");
  });
});
