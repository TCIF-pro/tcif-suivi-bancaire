import { describe, expect, it } from "vitest";
import {
  estEspeces,
  garde,
  moisAffiche,
  nomMois,
  operationV4,
  parJour,
  prelevementsAVenir,
  titreJour,
  totauxDuMois,
  type AbonnementPrevu,
  type OperationV4,
} from "./operations-v4";

const TODAY = "2026-12-18";

const ligne = (champs: Partial<Parameters<typeof operationV4>[0]>) =>
  operationV4(
    {
      id: "t",
      type: "expense",
      amount: 10,
      label: "Achat",
      occurred_on: TODAY,
      created_at: "2026-12-18T11:41:00Z",
      source: "manual",
      account_id: "perso",
      transfer_account_id: null,
      categorie: null,
      ...champs,
    },
    "perso",
    TODAY,
  );

describe("une opération vue depuis le compte affiché", () => {
  it("montant signé par la règle du solde", () => {
    expect(ligne({ amount: "23.40" }).montant).toBe(-23.4);
    expect(ligne({ type: "income", amount: 35 }).montant).toBe(35);
    const versLivret = { type: "savings", amount: 50, account_id: "perso", transfer_account_id: "livret" };
    expect(ligne(versLivret).montant).toBe(-50);
    expect(operationV4({ ...ligne({}), ...versLivret, label: "V", occurred_on: TODAY, created_at: "", source: null, id: "v", categorie: null }, "livret", TODAY).montant).toBe(50);
  });

  it("ligne grise, source et icône", () => {
    const ap = ligne({ source: "apple_pay", categorie: "Courses" });
    expect(ap.meta).toBe("Apple Pay · 12:41");
    expect(ap.source).toBe("Apple Pay");
    expect(ap.icone).toBe("panier");
    expect(ligne({ categorie: "Cadeaux" }).meta).toBe("Cadeaux");
    expect(ligne({ categorie: "Cadeaux" }).icone).toBe("depense");
    expect(ligne({ type: "income" }).meta).toBe("Entrée");
    expect(ligne({ type: "income" }).icone).toBe("entree");
    expect(ligne({ source: "subscription" }).meta).toBe("Prélèvement");
    const recu = ligne({ type: "savings", account_id: "livret", transfer_account_id: "perso" });
    expect([recu.meta, recu.source, recu.icone]).toEqual(["Virement reçu", "Virement", "virement"]);
  });

  it("à venir : daté après aujourd'hui, avec sa date", () => {
    const futur = ligne({ type: "income", occurred_on: "2026-12-27", categorie: "Salaire" });
    expect(futur.aVenir).toBe(true);
    expect(futur.meta).toBe("Salaire · le 27.12");
    expect(futur.source).toBe("À venir");
    expect(ligne({}).aVenir).toBe(false);
  });

  it("espèces : une dépense dont le libellé ou la catégorie en parle, accents ou pas", () => {
    expect(estEspeces("expense", "Retrait espèces", null)).toBe(true);
    expect(estEspeces("expense", "DAB", "Especes")).toBe(true);
    expect(estEspeces("income", "Dépôt espèces", null)).toBe(false);
    expect(estEspeces("expense", "Boulangerie", "Courses")).toBe(false);
    const retrait = ligne({ label: "Retrait espèces" });
    expect([retrait.especes, retrait.meta, retrait.source, retrait.icone]).toEqual([true, "Espèces", "Espèces", "especes"]);
  });
});

describe("filtres", () => {
  const ops = {
    avenir: ligne({ occurred_on: "2026-12-20" }),
    depense: ligne({}),
    entree: ligne({ type: "income" }),
    virement: ligne({ type: "savings", transfer_account_id: "livret" }),
    applepay: ligne({ source: "apple_pay" }),
    especes: ligne({ label: "Retrait espèces" }),
  };
  const ids = (filtre: Parameters<typeof garde>[0]) =>
    Object.entries(ops)
      .filter(([, op]) => garde(filtre, op))
      .map(([id]) => id);

  it("Tout montre tout, À venir seulement l'avenir", () => {
    expect(ids("tout")).toHaveLength(6);
    expect(ids("avenir")).toEqual(["avenir"]);
  });

  it("les autres filtres ne montrent que le passé", () => {
    expect(ids("depense")).toEqual(["depense", "applepay", "especes"]);
    expect(ids("entree")).toEqual(["entree"]);
    expect(ids("virement")).toEqual(["virement"]);
    expect(ids("applepay")).toEqual(["applepay"]);
    expect(ids("especes")).toEqual(["especes"]);
  });
});

describe("groupes par jour", () => {
  it("titres : aujourd'hui, hier, puis le jour", () => {
    expect(titreJour("2026-12-18", TODAY)).toBe("AUJOURD'HUI · VEN 18");
    expect(titreJour("2026-12-17", TODAY)).toBe("HIER · JEU 17");
    expect(titreJour("2026-12-14", TODAY)).toBe("LUN 14");
  });

  it("À VENIR d'un bloc, puis un groupe par jour ; total = dépenses seulement, au centime", () => {
    const ops: OperationV4[] = [
      ligne({ occurred_on: "2026-12-20", amount: 29.99 }),
      ligne({ occurred_on: "2026-12-27", type: "income", amount: 1284 }),
      ligne({ amount: 0.1 }),
      ligne({ amount: 0.2 }),
      ligne({ type: "savings", amount: 50, transfer_account_id: "livret" }),
      ligne({ occurred_on: "2026-12-17", type: "income", amount: 35 }),
    ];
    const groupes = parJour(ops, TODAY);
    expect(groupes.map((g) => [g.titre, g.operations.length, g.total])).toEqual([
      ["À VENIR", 2, -29.99],
      ["AUJOURD'HUI · VEN 18", 3, -0.3],
      ["HIER · JEU 17", 1, 0],
    ]);
  });
});

describe("carte du mois", () => {
  const ops = [
    ligne({ type: "income", amount: 35 }),
    ligne({ amount: 23.4 }),
    ligne({ amount: 0.1 }),
    ligne({ type: "savings", amount: 50, transfer_account_id: "livret" }),
    ligne({ type: "savings", amount: 20, account_id: "livret", transfer_account_id: "perso" }),
    ligne({ occurred_on: "2026-12-20", amount: 100 }),
  ];

  it("compte courant : entrées et sorties, sans virements ni à venir", () => {
    expect(totauxDuMois(ops, "checking")).toEqual({ entrees: 35, sorties: -23.5 });
  });

  it("livret : versé et retiré, virements compris", () => {
    const livret = [
      operationV4({ ...ops[3], id: "a", type: "savings", amount: 50, label: "", occurred_on: TODAY, created_at: "", source: null, account_id: "perso", transfer_account_id: "livret", categorie: null }, "livret", TODAY),
      operationV4({ ...ops[4], id: "b", type: "savings", amount: 20, label: "", occurred_on: TODAY, created_at: "", source: null, account_id: "livret", transfer_account_id: "perso", categorie: null }, "livret", TODAY),
    ];
    expect(totauxDuMois(livret, "savings")).toEqual({ entrees: 50, sorties: -20 });
  });
});

describe("mois affiché", () => {
  it("celui de l'adresse, borné entre le premier mois du compte et le mois en cours", () => {
    expect(moisAffiche(undefined, TODAY, "2025-03-10")).toBe("2026-12-01");
    expect(moisAffiche("2026-11", TODAY, "2025-03-10")).toBe("2026-11-01");
    expect(moisAffiche("2027-01", TODAY, "2025-03-10")).toBe("2026-12-01");
    expect(moisAffiche("2024-01", TODAY, "2025-03-10")).toBe("2025-03-01");
    expect(moisAffiche("2026-13", TODAY, "2025-03-10")).toBe("2026-12-01");
    expect(moisAffiche("n'importe quoi", TODAY, "2025-03-10")).toBe("2026-12-01");
  });

  it("nom du mois", () => {
    expect(nomMois("2026-12-01")).toBe("décembre 2026");
  });
});

describe("prélèvements à venir", () => {
  const abo = (champs: Partial<AbonnementPrevu>): AbonnementPrevu => ({
    id: "box",
    name: "Box internet",
    amount: 29.99,
    frequency: "monthly",
    next_billing_date: "2026-12-20",
    jour_prelevement: null,
    is_savings: false,
    account_id: "perso",
    transfer_account_id: null,
    categorie: "Abonnements",
    ...champs,
  });

  it("les échéances des 30 prochains jours, en moins, avec leur date", () => {
    const prevus = prelevementsAVenir([abo({}), abo({ id: "credit", next_billing_date: "2027-01-05" })], "perso", TODAY);
    expect(prevus.map((p) => [p.date, p.montant, p.meta])).toEqual([
      ["2026-12-20", -29.99, "Prélèvement · le 20.12"],
      ["2027-01-05", -29.99, "Prélèvement · le 05.01"],
    ]);
    expect(prevus.every((p) => p.aVenir && p.prelevement)).toBe(true);
  });

  it("au-delà de 30 jours ou annuel lointain : rien", () => {
    expect(prelevementsAVenir([abo({ next_billing_date: "2027-01-18" })], "perso", TODAY)).toHaveLength(0);
    expect(prelevementsAVenir([abo({ frequency: "annual", next_billing_date: "2027-06-01" })], "perso", TODAY)).toHaveLength(0);
  });

  it("jour de prélèvement d'origine : 31 → 28 février → 31 mars", () => {
    const prevus = prelevementsAVenir([abo({ next_billing_date: "2027-02-28", jour_prelevement: 31 })], "perso", "2027-02-27", 40);
    expect(prevus.map((p) => p.date)).toEqual(["2027-02-28", "2027-03-31"]);
  });

  it("virement d'épargne programmé : en plus sur le livret", () => {
    const versement = abo({ is_savings: true, transfer_account_id: "livret", categorie: null });
    const [prevu] = prelevementsAVenir([versement], "livret", TODAY);
    expect([prevu.montant, prevu.type, prevu.icone]).toEqual([29.99, "savings", "virement"]);
  });
});
