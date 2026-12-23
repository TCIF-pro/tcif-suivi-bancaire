import { describe, expect, it } from "vitest";
import { bornesExport, celluleMontant, celluleTexte, csvOperations, estPeriodeExport } from "./export-csv";

describe("export CSV", () => {
  it("les périodes, jusqu'à aujourd'hui", () => {
    const today = "2026-12-23";
    expect(bornesExport("ce-mois", today)).toEqual({ debut: "2026-12-01", fin: today });
    expect(bornesExport("mois-dernier", today)).toEqual({ debut: "2026-11-01", fin: "2026-11-30" });
    expect(bornesExport("mois-dernier", "2026-01-15")).toEqual({ debut: "2025-12-01", fin: "2025-12-31" });
    expect(bornesExport("mois-dernier", "2026-03-31")).toEqual({ debut: "2026-02-01", fin: "2026-02-28" });
    expect(bornesExport("cette-annee", today)).toEqual({ debut: "2026-01-01", fin: today });
    expect(bornesExport("an-dernier", today)).toEqual({ debut: "2025-01-01", fin: "2025-12-31" });
    expect(bornesExport("tout", today)).toEqual({ debut: null, fin: today });
    expect(estPeriodeExport("tout")).toBe(true);
    expect(estPeriodeExport("toString")).toBe(false);
  });

  it("cellules au format d'Excel en français", () => {
    expect(celluleTexte("Café ; croissant")).toBe('"Café ; croissant"');
    expect(celluleTexte('Le "bon" coin')).toBe('"Le ""bon"" coin"');
    expect(celluleTexte("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(celluleTexte("-5 de réduc")).toBe("'-5 de réduc");
    expect(celluleMontant(-1234.5)).toBe("-1234,50");
    expect(celluleMontant(0.1 + 0.2)).toBe("0,30");
    expect(celluleMontant(-0.001)).toBe("0,00");
  });

  it("les lignes, vues depuis tous les comptes ou depuis un seul", () => {
    const noms = new Map([
      ["perso", "Perso"],
      ["livret", "Livret A"],
    ]);
    const lignes = [
      { type: "expense", amount: "12.5", label: "Courses", occurred_on: "2026-12-05", account_id: "perso", transfer_account_id: null, categorie: "Alimentation" },
      { type: "income", amount: 1500, label: "Salaire", occurred_on: "2026-12-01", account_id: "perso", transfer_account_id: null, categorie: null },
      { type: "savings", amount: 100, label: "Virement vers Livret A", occurred_on: "2026-12-02", account_id: "perso", transfer_account_id: "livret", categorie: null },
    ];
    expect(csvOperations(lignes, noms, null).split("\r\n")).toEqual([
      "Date;Libellé;Catégorie;Compte;Type;Montant;Vers",
      "05/12/2026;Courses;Alimentation;Perso;Dépense;-12,50;",
      "01/12/2026;Salaire;;Perso;Entrée;1500,00;",
      "02/12/2026;Virement vers Livret A;;Perso;Virement;-100,00;Livret A",
      "",
    ]);
    expect(csvOperations(lignes.slice(2), noms, "livret").split("\r\n")[1]).toBe("02/12/2026;Virement vers Livret A;;Perso;Virement;100,00;Livret A");
  });
});
