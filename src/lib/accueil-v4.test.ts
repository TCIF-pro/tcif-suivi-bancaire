import { describe, expect, it } from "vitest";
import type { AccountKind } from "./accounts/balance";
import { dateCourte, genreOperation, jourCourt, metaOperation, montantOperation } from "./accueil-v4";

const natures = new Map<string, AccountKind>([
  ["perso", "checking"],
  ["pro", "checking"],
  ["livret", "savings"],
  ["livret2", "savings"],
]);

describe("montant d'une opération sur l'accueil", () => {
  it("dépense en moins, revenu en plus", () => {
    expect(montantOperation({ type: "expense", amount: "23.40", account_id: "perso" }, natures)).toBe(-23.4);
    expect(montantOperation({ type: "income", amount: 35, account_id: "perso" }, natures)).toBe(35);
  });

  it("virement d'épargne : sort d'un compte courant, y revient du livret", () => {
    const versLivret = { type: "savings", amount: 100, account_id: "perso", transfer_account_id: "livret" };
    const retraitLivret = { type: "savings", amount: 50, account_id: "livret", transfer_account_id: "perso" };
    expect(montantOperation(versLivret, natures)).toBe(-100);
    expect(montantOperation(retraitLivret, natures)).toBe(50);
  });

  it("virement entre deux livrets, ou vers un compte inconnu : une sortie", () => {
    expect(montantOperation({ type: "savings", amount: 10, account_id: "livret", transfer_account_id: "livret2" }, natures)).toBe(-10);
    expect(montantOperation({ type: "savings", amount: 10, account_id: "perso", transfer_account_id: null }, natures)).toBe(-10);
  });
});

describe("dates courtes", () => {
  it("jour.mois, avec ou sans le jour de la semaine", () => {
    expect(dateCourte("2027-01-05")).toBe("05.01");
    expect(dateCourte("2027-01-05", true)).toBe("MAR 05.01");
  });

  it("jour d'une opération : aujourd'hui, hier, cette semaine, avant", () => {
    const today = "2026-12-17"; // un jeudi
    expect(jourCourt("2026-12-17", today)).toBe("AUJ.");
    expect(jourCourt("2026-12-16", today)).toBe("HIER");
    expect(jourCourt("2026-12-14", today)).toBe("LUN 14");
    expect(jourCourt("2026-12-11", today)).toBe("VEN 11");
    expect(jourCourt("2026-12-10", today)).toBe("10.12");
  });
});

describe("ligne grise d'une opération", () => {
  const today = "2026-12-17";
  const base = { amount: 1, occurred_on: today, created_at: "2026-12-17T11:41:00Z" };

  it("Apple Pay : l'heure (de Paris) le jour même seulement", () => {
    expect(metaOperation({ ...base, type: "expense", source: "apple_pay" }, today)).toBe("APPLE PAY · AUJ. 12:41");
    expect(metaOperation({ ...base, type: "expense", source: "apple_pay", occurred_on: "2026-12-16" }, today)).toBe(
      "APPLE PAY · HIER",
    );
  });

  it("saisie à la main : la catégorie, sinon dépense ou entrée", () => {
    expect(metaOperation({ ...base, type: "expense", source: "manual", categorie: "Courses" }, today)).toBe("COURSES · AUJ.");
    expect(metaOperation({ ...base, type: "income", source: "manual" }, today)).toBe("ENTRÉE · AUJ.");
  });

  it("épargne et prélèvement d'abonnement", () => {
    expect(genreOperation({ type: "savings", amount: 1 })).toBe("epargne");
    expect(metaOperation({ ...base, type: "expense", source: "subscription", categorie: "Loisirs" }, today)).toBe(
      "PRÉLÈVEMENT · AUJ.",
    );
  });
});
