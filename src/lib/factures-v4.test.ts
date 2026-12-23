import { describe, expect, it } from "vitest";
import {
  dateFacture,
  etatFacture,
  etatTexte,
  filtresFactures,
  montantSigne,
  ordreFactures,
  resteAPayer,
  type FactureV4,
} from "./factures-v4";

const facture = (champs: Partial<FactureV4>): FactureV4 => ({
  id: "f",
  nom: "Électricité",
  etat: "a_payer",
  envoyee: false,
  montant: 64.2,
  date: "2026-12-05",
  compteId: "perso",
  compte: "Perso",
  creeLe: "2026-12-06T10:00:00Z",
  ...champs,
});

describe("état affiché", () => {
  it("facture : à payer tant qu'elle attend, payée une fois confirmée", () => {
    expect(etatFacture({ doc_type: "facture", status: "pending_review", operation: false })).toBe("a_payer");
    expect(etatFacture({ doc_type: "facture", status: "confirmed", operation: true })).toBe("payee");
  });

  it("archivée : payée si elle a son opération, cachée sinon", () => {
    expect(etatFacture({ doc_type: "facture", status: "archived", operation: true })).toBe("payee");
    expect(etatFacture({ doc_type: "facture", status: "archived", operation: false })).toBeNull();
    expect(etatFacture({ doc_type: "devis", status: "archived", operation: false })).toBeNull();
  });

  it("devis : en attente, confirmé ou non ; caché une fois transformé", () => {
    expect(etatFacture({ doc_type: "devis", status: "pending_review", operation: false })).toBe("devis");
    expect(etatFacture({ doc_type: "devis", status: "confirmed", operation: false })).toBe("devis");
    expect(etatFacture({ doc_type: "devis", status: "converted", operation: false })).toBeNull();
  });
});

describe("mots", () => {
  it("reçue : à payer, payée ; envoyée : à encaisser, encaissée", () => {
    expect(etatTexte({ etat: "a_payer", envoyee: false })).toBe("À payer");
    expect(etatTexte({ etat: "payee", envoyee: false })).toBe("Payée");
    expect(etatTexte({ etat: "a_payer", envoyee: true })).toBe("À encaisser");
    expect(etatTexte({ etat: "payee", envoyee: true })).toBe("Encaissée");
    expect(etatTexte({ etat: "devis", envoyee: true })).toBe("Devis en attente");
    expect(filtresFactures(true).map((f) => f.nom)).toEqual(["Tout", "À encaisser", "Encaissées", "Devis"]);
  });

  it("le montant compte en moins si reçue, en plus si envoyée", () => {
    expect(montantSigne({ montant: 64.2, envoyee: false })).toBe(-64.2);
    expect(montantSigne({ montant: 650, envoyee: true })).toBe(650);
    expect(montantSigne({ montant: null, envoyee: false })).toBeNull();
  });
});

describe("date", () => {
  it("sans l'année cette année, avec avant", () => {
    expect(dateFacture("2026-12-05", "2026-12-23")).toBe("05.12");
    expect(dateFacture("2025-03-28", "2026-12-23")).toBe("28.03.25");
  });
});

describe("ordre", () => {
  it("à payer, devis, payées ; la plus récente d'abord ; sans date, le jour de l'import", () => {
    const liste = [
      facture({ id: "payee-vieille", etat: "payee", date: "2026-11-28" }),
      facture({ id: "devis", etat: "devis", date: "2026-12-10" }),
      facture({ id: "a-payer-vieille", date: "2026-12-05" }),
      facture({ id: "payee-recente", etat: "payee", date: "2026-12-01" }),
      facture({ id: "a-payer-sans-date", date: null, creeLe: "2026-12-20T08:00:00Z" }),
      facture({ id: "a-payer-recente", date: "2026-12-14" }),
    ];
    expect(ordreFactures(liste).map((f) => f.id)).toEqual([
      "a-payer-sans-date",
      "a-payer-recente",
      "a-payer-vieille",
      "devis",
      "payee-recente",
      "payee-vieille",
    ]);
  });
});

describe("carte noire", () => {
  it("compte les factures à payer et les additionne au centime, sans les devis ni les payées", () => {
    const liste = [
      facture({ montant: 64.2 }),
      facture({ montant: 101.61 }),
      facture({ montant: null }),
      facture({ etat: "devis", montant: 312 }),
      facture({ etat: "payee", montant: 8.39 }),
    ];
    expect(resteAPayer(liste)).toEqual({ nombre: 3, total: -165.81 });
    expect(resteAPayer([facture({ envoyee: true, montant: 650.1 })])).toEqual({ nombre: 1, total: 650.1 });
    expect(resteAPayer([])).toEqual({ nombre: 0, total: 0 });
  });
});
