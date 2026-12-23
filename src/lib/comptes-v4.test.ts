import { describe, expect, it } from "vitest";
import { mouvementLivret } from "./comptes-v4";
import { jourMoisAn } from "./format";

describe("Mes comptes et Épargne V4", () => {
  it("date du solde de départ", () => {
    expect(jourMoisAn("2026-12-01")).toBe("1er déc. 2026");
    expect(jourMoisAn("2025-07-12")).toBe("12 juil. 2025");
    expect(jourMoisAn("2026-12-11")).toBe("11 déc. 2026");
  });

  it("mouvements vus depuis le livret", () => {
    const noms = new Map([
      ["perso", "Perso"],
      ["livret", "Livret A"],
    ]);
    const base = { id: "t", amount: "150", label: "x", occurred_on: "2026-12-20", transfer_account_id: null };
    const today = "2026-12-23";

    const depot = mouvementLivret({ ...base, type: "savings", account_id: "perso", transfer_account_id: "livret" }, "livret", noms, today);
    expect([depot.libelle, depot.montant, depot.icone]).toEqual(["Depuis Perso", 150, "virement"]);

    const retrait = mouvementLivret({ ...base, type: "savings", account_id: "livret", transfer_account_id: "perso" }, "livret", noms, today);
    expect([retrait.libelle, retrait.montant]).toEqual(["Vers Perso", -150]);

    const especes = mouvementLivret({ ...base, type: "expense", label: "Retrait espèces", account_id: "livret" }, "livret", noms, today);
    expect([especes.libelle, especes.montant, especes.icone]).toEqual(["Retrait espèces", -150, "especes"]);

    const interets = mouvementLivret({ ...base, type: "income", label: "Intérêts", account_id: "livret" }, "livret", noms, today);
    expect([interets.libelle, interets.montant, interets.icone]).toEqual(["Intérêts", 150, "entree"]);

    const masque = mouvementLivret({ ...base, type: "savings", account_id: "ancien", transfer_account_id: "livret" }, "livret", noms, today);
    expect(masque.libelle).toBe("Depuis un compte masqué");
  });
});
