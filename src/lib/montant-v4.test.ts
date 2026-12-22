import { describe, expect, it } from "vitest";
import { decouperChiffres, montantV4 } from "./montant-v4";

// Milliers séparés par une espace insécable normale (U+00A0), pas la fine
// d'Intl (U+202F), trop étroite dans les gros chiffres (retour de Tom).
const FINE = "\u00a0";

describe("montant V4", () => {
  it("dépense : rouge, vrai signe moins", () => {
    expect(montantV4(-42.9)).toEqual({ sens: "depense", signe: "−", chiffres: "42,90" });
  });

  it("entrée : vert, signe plus, milliers séparés", () => {
    expect(montantV4(1284.5)).toEqual({ sens: "entree", signe: "+", chiffres: `1${FINE}284,50` });
  });

  it("zéro : gris, sans signe, même s'il reste moins d'un demi-centime", () => {
    expect(montantV4(0)).toEqual({ sens: "zero", signe: "", chiffres: "0,00" });
    expect(montantV4(-0.004)).toEqual({ sens: "zero", signe: "", chiffres: "0,00" });
    expect(montantV4(0.004).sens).toBe("zero");
  });

  it("solde : en noir sans « + », rouge avec « − » à découvert", () => {
    expect(montantV4(1284.5, { solde: true })).toEqual({ sens: "solde", signe: "", chiffres: `1${FINE}284,50` });
    expect(montantV4(-12, { solde: true })).toEqual({ sens: "depense", signe: "−", chiffres: "12,00" });
    expect(montantV4(0, { solde: true }).sens).toBe("zero");
  });

  it("espace des milliers : insécable normale, plus de fine", () => {
    expect(montantV4(16833.24).chiffres).toBe("16\u00a0833,24");
    expect(montantV4(-1234567.89).chiffres).toBe("1\u00a0234\u00a0567,89");
    expect(montantV4(16833.24).chiffres).not.toMatch(/\u202f/);
  });

  it("arrondi au centime", () => {
    expect(montantV4(-0.005).sens).toBe("zero"); // Math.round(-0.5) = -0
    expect(montantV4(0.006)).toEqual({ sens: "entree", signe: "+", chiffres: "0,01" });
  });
});

describe("chiffres qui roulent", () => {
  it("chaque chiffre a son rang, le reste ne bouge pas", () => {
    expect(decouperChiffres(`1${FINE}284,50`)).toEqual([
      { chiffre: 1, rang: 0 },
      { texte: FINE },
      { chiffre: 2, rang: 1 },
      { chiffre: 8, rang: 2 },
      { chiffre: 4, rang: 3 },
      { texte: "," },
      { chiffre: 5, rang: 4 },
      { chiffre: 0, rang: 5 },
    ]);
  });
});
