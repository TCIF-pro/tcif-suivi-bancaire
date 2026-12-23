import { describe, expect, it } from "vitest";
import { addDaysToDateString } from "@/lib/dates";
import { calculerRythme, type DepenseRythme } from "./rythme";

const AUJ = "2026-12-23";
const PERSO = { id: "perso", starting_balance_date: "2026-01-01" };
const il = (jours: number) => addDaysToDateString(AUJ, -jours);
const depense = (amount: number, occurred_on: string, autres: Partial<DepenseRythme> = {}): DepenseRythme => ({
  type: "expense",
  amount,
  source: "manual",
  account_id: "perso",
  occurred_on,
  ...autres,
});

describe("calculerRythme", () => {
  it("1 620 € en 90 jours : 18,00 € par jour (exemple 1)", () => {
    const lignes = [depense(1000, il(0)), depense(600, il(45), { source: "apple_pay" }), depense(20, il(89))];
    expect(calculerRythme(lignes, PERSO, AUJ)).toEqual({ etat: "calcule", parJour: 18, total: 1620, jours: 90 });
  });

  it("arrondi au centime", () => {
    expect(calculerRythme([depense(1625.5, il(3))], PERSO, AUJ)).toMatchObject({ parJour: 18.06 });
  });

  it("ne compte que les dépenses du compte, sur les 90 derniers jours, hors prélèvements et factures", () => {
    const lignes = [
      depense(90, il(10)),
      depense(1000, il(10), { source: "subscription" }),
      depense(1000, il(10), { source: "invoice" }),
      depense(1000, il(10), { type: "income" }),
      depense(1000, il(10), { type: "savings" }),
      depense(1000, il(10), { account_id: "pro" }),
      depense(1000, il(90)),
      depense(1000, addDaysToDateString(AUJ, 1)),
      depense(90, il(10), { source: "bank_sync" }),
      depense(90, il(10), { source: null }),
    ];
    expect(calculerRythme(lignes, PERSO, AUJ)).toMatchObject({ etat: "calcule", total: 270, parJour: 3 });
  });

  it("compte récent : la moyenne depuis le solde de départ", () => {
    const compte = { id: "perso", starting_balance_date: il(40) };
    const lignes = [depense(400, il(5)), depense(1000, il(40)), depense(1000, il(60))];
    expect(calculerRythme(lignes, compte, AUJ)).toEqual({ etat: "calcule", parJour: 10, total: 400, jours: 40 });
  });

  it("moins de 14 jours de recul : pas encore de rythme", () => {
    expect(calculerRythme([depense(50, il(1))], { id: "perso", starting_balance_date: il(5) }, AUJ)).toEqual({ etat: "recent", encore: 9 });
    expect(calculerRythme([depense(50, il(1))], { id: "perso", starting_balance_date: il(13) }, AUJ)).toEqual({ etat: "recent", encore: 1 });
    expect(calculerRythme([depense(70, il(1))], { id: "perso", starting_balance_date: il(14) }, AUJ)).toEqual({ etat: "calcule", parJour: 5, total: 70, jours: 14 });
  });

  it("aucune dépense qui compte", () => {
    expect(calculerRythme([depense(100, il(3), { source: "subscription" })], PERSO, AUJ)).toEqual({ etat: "aucune", jours: 90 });
  });

  it("quelques centimes en 90 jours : 0,01 € par jour, jamais 0", () => {
    expect(calculerRythme([depense(0.3, il(3))], PERSO, AUJ)).toMatchObject({ etat: "calcule", parJour: 0.01 });
  });
});
