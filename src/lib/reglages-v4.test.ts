import { describe, expect, it } from "vitest";
import { classeThemeV4, estThemeV4, initialeProfil, nettoyerPrenom } from "./reglages-v4";

describe("réglages V4", () => {
  it("thème : trois valeurs, Clair sans classe", () => {
    expect(["clair", "sombre", "auto", "dark", null].map(estThemeV4)).toEqual([true, true, true, false, false]);
    expect(classeThemeV4("clair")).toBe("");
    expect(classeThemeV4("sombre")).toBe("v4-sombre");
    expect(classeThemeV4("auto")).toBe("v4-auto");
  });

  it("prénom : espaces resserrés, 40 caractères au plus, vide = rien", () => {
    expect(nettoyerPrenom("  Jean   Pierre ")).toBe("Jean Pierre");
    expect(nettoyerPrenom("   ")).toBeNull();
    expect(nettoyerPrenom(null)).toBeNull();
    expect(nettoyerPrenom("a".repeat(60))).toHaveLength(40);
  });

  it("initiale : prénom d'abord, sinon l'email", () => {
    expect(initialeProfil("élodie", "x@exemple.fr")).toBe("É");
    expect(initialeProfil(null, "ton-adresse@exemple.fr")).toBe("T");
  });
});
