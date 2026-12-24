import { describe, expect, it } from "vitest";
import { classeThemeV4, estThemeV4, initialeProfil, nettoyerPrenom, themeDuCompte } from "./reglages-v4";

describe("réglages V4", () => {
  it("thème : trois valeurs, Clair sans classe", () => {
    expect(["clair", "sombre", "auto", "dark", null].map(estThemeV4)).toEqual([true, true, true, false, false]);
    expect(classeThemeV4("clair")).toBe("");
    expect(classeThemeV4("sombre")).toBe("v4-sombre");
    expect(classeThemeV4("auto")).toBe("v4-auto");
  });

  it("thème du compte : le choix V4 d'abord, sinon l'ancien thème (sombre → Sombre)", () => {
    expect(themeDuCompte("auto", "dark")).toBe("auto");
    expect(themeDuCompte("clair", "dark")).toBe("clair");
    expect(themeDuCompte(null, "dark")).toBe("sombre");
    expect(themeDuCompte(null, "light")).toBe("clair");
    expect(themeDuCompte(undefined, undefined)).toBe("clair");
    expect(themeDuCompte("dark", null)).toBe("clair");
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
