import { describe, expect, it } from "vitest";
import { jourAffiche, libelleParDefaut, montantSaisi, saisieAffichee, taperTouche } from "./ajout-v4";

const taper = (touches: string[]) => touches.reduce(taperTouche, "");

describe("pavé de chiffres", () => {
  it("tape un montant avec virgule", () => {
    expect(taper(["1", "2", ",", "5", "0"])).toBe("12,50");
  });

  it("une seule virgule, deux décimales au plus", () => {
    expect(taper(["1", ",", ",", "2", "3", "4"])).toBe("1,23");
  });

  it("virgule en premier : « 0, » ; pas de zéro devant un chiffre", () => {
    expect(taper([",", "5"])).toBe("0,5");
    expect(taper(["0", "0", "7"])).toBe("7");
  });

  it("999 999 au plus avant la virgule", () => {
    expect(taper(["1", "2", "3", "4", "5", "6", "7", ",", "9"])).toBe("123456,9");
  });

  it("effacer le dernier caractère, ou tout", () => {
    expect(taperTouche("12,5", "effacer")).toBe("12,");
    expect(taperTouche("12,5", "tout")).toBe("");
    expect(taperTouche("", "effacer")).toBe("");
  });

  it("montant tapé, et affichage avec les milliers", () => {
    expect(montantSaisi("1234,5")).toBe(1234.5);
    expect(montantSaisi("12,")).toBe(12);
    expect(montantSaisi("")).toBe(0);
    expect(saisieAffichee("1234567,5")).toBe("1 234 567,5");
    expect(saisieAffichee("")).toBe("0");
    expect(saisieAffichee("0,")).toBe("0,");
  });
});

describe("textes de la feuille", () => {
  it("jour affiché", () => {
    expect(jourAffiche("2026-12-18", "2026-12-18")).toBe("Aujourd'hui");
    expect(jourAffiche("2026-12-17", "2026-12-18")).toBe("Hier");
    expect(jourAffiche("2027-01-05", "2026-12-18")).toBe("MAR 05.01");
  });

  it("libellé par défaut : catégorie, sinon le type", () => {
    expect(libelleParDefaut("expense", "Courses", null)).toBe("Courses");
    expect(libelleParDefaut("expense", null, null)).toBe("Dépense");
    expect(libelleParDefaut("income", null, null)).toBe("Entrée");
    expect(libelleParDefaut("savings", "Courses", "Livret A")).toBe("Virement vers Livret A");
  });
});
