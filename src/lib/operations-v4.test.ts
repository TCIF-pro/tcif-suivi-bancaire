import { describe, expect, it } from "vitest";
import { deltaPourCompte, netPourCompte } from "./accounts/balance";
import {
  correspond,
  courbeDe,
  detailParCategorie,
  estEspeces,
  garde,
  moisAffiche,
  nomMois,
  operationV4,
  parJour,
  prelevementsAVenir,
  soldeJourParJour,
  texteRecherche,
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

  it("détail : de quoi ouvrir et modifier l'opération", () => {
    const o = ligne({ amount: "23.40", category_id: "k1", notes: "ticket", source: "apple_pay" });
    expect(o.detail).toEqual({
      montant: 23.4,
      categorieId: "k1",
      compteId: "perso",
      versId: null,
      notes: "ticket",
      origine: "apple_pay",
      creeLe: "2026-12-18T11:41:00Z",
    });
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

describe("détail par catégorie", () => {
  const ops = [
    ligne({ id: "a", amount: 23.4, categorie: "Courses", label: "Carrefour", occurred_on: "2026-12-03" }),
    ligne({ id: "b", amount: 186, categorie: "Courses", label: "Drive", occurred_on: "2026-12-11" }),
    ligne({ id: "c", amount: 40, categorie: "Espèces", label: "Retrait" }),
    ligne({ id: "d", amount: 9.99, label: "Sans rien" }),
    ligne({ id: "e", type: "income", amount: 35, categorie: "Salaire" }),
    ligne({ id: "f", type: "savings", amount: 50, transfer_account_id: "livret" }),
    ligne({ id: "g", amount: 100, categorie: "Courses", occurred_on: "2026-12-20" }),
    ...prelevementsAVenir([{ id: "x", name: "Box", amount: 30, frequency: "monthly", next_billing_date: "2026-12-22", jour_prelevement: null, is_savings: false, account_id: "perso", transfer_account_id: null, categorie: "Abonnements" }], "perso", TODAY),
  ];

  it("le total est égal aux « Sorties » de la carte du mois", () => {
    const detail = detailParCategorie(ops, "2026-12-01", TODAY);
    expect(detail.total).toBe(totauxDuMois(ops, "checking").sorties);
    expect(detail.total).toBe(-259.39);
    expect(detail.categories.reduce((s, c) => s + Math.round(c.montant * 100), 0) / 100).toBe(detail.total);
  });

  it("toutes les catégories, de la plus grosse à la plus petite", () => {
    const { categories, nombre, plusGrosse } = detailParCategorie(ops, "2026-12-01", TODAY);
    expect(categories).toEqual([
      { nom: "Courses", montant: -209.4, nombre: 2, part: 81 },
      { nom: "Espèces", montant: -40, nombre: 1, part: 15 },
      { nom: "Sans catégorie", montant: -9.99, nombre: 1, part: 4 },
    ]);
    expect(nombre).toBe(4);
    expect(plusGrosse).toEqual({ montant: -186, libelle: "Drive", jour: 11 });
  });

  it("par jour : jusqu'à aujourd'hui, ou tout un mois passé", () => {
    const enCours = detailParCategorie(ops, "2026-12-01", TODAY);
    expect(enCours.periode).toBe("Dépensé du 1er au 18 déc.");
    expect(enCours.parJour).toBe(-14.41);
    const passe = detailParCategorie([ligne({ amount: 60, occurred_on: "2026-11-04" })], "2026-11-01", TODAY);
    expect(passe.periode).toBe("Dépensé du 1er au 30 nov.");
    expect(passe.parJour).toBe(-2);
  });

  it("rien de dépensé", () => {
    expect(detailParCategorie([], "2026-12-01", TODAY)).toMatchObject({ total: 0, nombre: 0, plusGrosse: null, categories: [] });
  });
});

describe("recherche", () => {
  const cherche = (q: string, op: OperationV4) => correspond(op, texteRecherche(q)!);

  it("2 caractères au moins", () => {
    expect(texteRecherche(undefined)).toBeNull();
    expect(texteRecherche(" a ")).toBeNull();
    expect(texteRecherche(" Café ")).toBe("cafe");
  });

  it("libellé, notes, catégorie : accents et majuscules ignorés", () => {
    const op = ligne({ label: "Café des Arts", categorie: "Sorties", notes: "Avec Léa" });
    expect(cherche("cafe", op)).toBe(true);
    expect(cherche("CAFÉ", op)).toBe(true);
    expect(cherche("lea", op)).toBe(true);
    expect(cherche("sortie", op)).toBe(true);
    expect(cherche("thé", op)).toBe(false);
  });

  it("un nombre cherche aussi le montant", () => {
    const op = ligne({ label: "Courses", amount: 23.4 });
    expect(cherche("23", op)).toBe(true);
    expect(cherche("23,4", op)).toBe(true);
    expect(cherche("23.40", op)).toBe(true);
    expect(cherche("23,5", op)).toBe(false);
    expect(cherche("24", op)).toBe(false);
    // Un virement vu depuis le compte qui le reçoit : même montant.
    expect(cherche("50", ligne({ type: "savings", amount: 50, account_id: "livret", transfer_account_id: "perso" }))).toBe(true);
  });

  it("titres des jours avec le mois, l'année si elle change", () => {
    expect(titreJour("2026-11-14", TODAY, true)).toBe("SAM 14.11");
    expect(titreJour("2025-01-05", TODAY, true)).toBe("DIM 05.01.2025");
    expect(titreJour(TODAY, TODAY, true)).toBe("AUJOURD'HUI · VEN 18.12");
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
    // Pas encore une opération : rien à ouvrir.
    expect(prevus.every((p) => p.aVenir && p.prelevement && p.detail === null)).toBe(true);
  });

  it("entrée « Me demander » : pas celle du jour (en attente de réponse), les suivantes « À confirmer »", () => {
    const paie = abo({ id: "paie", name: "Paie", amount: 1550, sens: "income", confirmer: true, next_billing_date: TODAY, jour_prelevement: 18 });
    expect(prelevementsAVenir([paie], "perso", TODAY, 40).map((p) => [p.date, p.montant, p.meta, p.aConfirmer])).toEqual([
      ["2027-01-18", 1550, "À confirmer · le 18 janv.", true],
    ]);
    // « Ajouter tout seul » : comme avant.
    expect(prelevementsAVenir([{ ...paie, confirmer: false }], "perso", TODAY, 40).map((p) => [p.date, p.meta, p.aConfirmer])).toEqual([
      [TODAY, "Abonnement · le 18.12", undefined],
      ["2027-01-18", "Abonnement · le 18.01", undefined],
    ]);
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

describe("courbe : solde jour par jour", () => {
  // Un compte parti le 28 novembre avec 1 000 €.
  const depart = { date: "2026-11-28", solde: 1000 };
  const lignes = [
    { type: "expense", amount: "23.40", account_id: "perso", transfer_account_id: null, occurred_on: "2026-11-28" }, // jour de départ : déjà dans le solde de départ
    { type: "expense", amount: "0.10", account_id: "perso", transfer_account_id: null, occurred_on: "2026-11-30" },
    { type: "expense", amount: "0.20", account_id: "perso", transfer_account_id: null, occurred_on: "2026-11-30" },
    { type: "income", amount: 35, account_id: "perso", transfer_account_id: null, occurred_on: "2026-12-14" },
    { type: "savings", amount: 50, account_id: "perso", transfer_account_id: "livret", occurred_on: "2026-12-17" },
    { type: "savings", amount: 20, account_id: "livret", transfer_account_id: "perso", occurred_on: TODAY },
  ];
  const passees = lignes.map((t) => ({ date: t.occurred_on, montant: deltaPourCompte(t, "perso") }));
  const prevues = [
    { date: "2026-12-20", montant: -29.99 },
    { date: "2027-01-05", montant: -120 }, // après la fin du mois : hors courbe
  ];
  const soldes = soldeJourParJour(depart, [...passees, ...prevues], "2026-12-31");
  const serie = { debut: depart.date, soldes };

  it("le point « aujourd'hui » vaut le solde affiché (même règle que soldeDuCompte), au centime", () => {
    const apresDepart = lignes.filter((t) => t.occurred_on > depart.date && t.occurred_on <= TODAY);
    const soldeAffiche = depart.solde + netPourCompte(apresDepart, "perso");
    expect(soldes[20]).toBe(Math.round(soldeAffiche * 100) / 100); // 18 décembre
    expect(soldes[20]).toBe(1004.7);
  });

  it("un solde par jour, de la date de départ à la fin du mois, prévu compris", () => {
    expect(soldes).toHaveLength(34);
    expect(soldes[0]).toBe(1000);
    expect(soldes[2]).toBe(999.7);
    expect(soldes.at(-1)).toBe(974.71);
  });

  it("1M du mois en cours : passé jusqu'à aujourd'hui, prévu ensuite, variation du passé seulement", () => {
    const c = courbeDe(serie, "1M", "2026-12-01", TODAY)!;
    expect(c.points).toHaveLength(31);
    expect(c.dernierPasse).toBe(17);
    expect(c.points[17]).toEqual({ date: TODAY, solde: 1004.7, mouvement: 20, prevu: false });
    expect(c.points[19]).toEqual({ date: "2026-12-20", solde: 974.71, mouvement: -29.99, prevu: true });
    expect(c.avant).toBe(999.7);
    expect(c.variation).toBe(5);
  });

  it("1M d'un mois passé : tout est passé ; il commence à la date de départ", () => {
    const c = courbeDe(serie, "1M", "2026-11-01", TODAY)!;
    expect(c.points.map((p) => p.date)).toEqual(["2026-11-28", "2026-11-29", "2026-11-30"]);
    expect(c.points.every((p) => !p.prevu)).toBe(true);
    expect(c.variation).toBe(-0.3);
  });

  it("1S, 3M : jour par jour jusqu'à aujourd'hui, sans prévu", () => {
    const s = courbeDe(serie, "1S", "2026-12-01", TODAY)!;
    expect(s.points.map((p) => p.date)).toEqual(["2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]);
    expect(s.dernierPasse).toBe(6);
    expect(courbeDe(serie, "3M", "2026-12-01", TODAY)!.points).toHaveLength(21);
  });

  it("1A et TOUT : une semaine par point, la dernière finit aujourd'hui", () => {
    const c = courbeDe(serie, "TOUT", "2026-12-01", TODAY)!;
    expect(c.semaine).toBe(true);
    // De 7 en 7 jours en remontant depuis aujourd'hui ; le trait part du solde de départ.
    expect(c.points.map((p) => p.date)).toEqual(["2026-12-04", "2026-12-11", TODAY]);
    expect(c.avant).toBe(1000);
    expect(c.points[2].mouvement).toBe(5); // 11 → 18 décembre : +35, −50, +20
  });

  it("mois d'avant la date de départ : rien à dessiner", () => {
    expect(courbeDe(serie, "1M", "2026-10-01", TODAY)).toBeNull();
  });
});

describe("abonnements « Entrée » (migration 0035)", () => {
  const abo = (champs: Partial<AbonnementPrevu>): AbonnementPrevu => ({
    id: "x", name: "Box", amount: 30, frequency: "monthly", next_billing_date: "2026-12-22", jour_prelevement: null,
    is_savings: false, account_id: "perso", transfer_account_id: null, categorie: "Abonnements", ...champs,
  });

  it("les prélèvements d'avant 0035 ne changent pas, sens absent ou « expense »", () => {
    const avant = prelevementsAVenir([abo({}), abo({ id: "l", is_savings: true, transfer_account_id: "livret" })], "perso", TODAY);
    expect(prelevementsAVenir([abo({ sens: "expense" }), abo({ id: "l", is_savings: true, transfer_account_id: "livret", sens: "expense" })], "perso", TODAY)).toEqual(avant);
    expect(avant.map((o) => [o.montant, o.type, o.meta])).toEqual([[-30, "expense", "Prélèvement · le 22.12"], [-30, "savings", "Prélèvement · le 22.12"]]);
  });

  it("une entrée à venir arrive en plus, avec « Abonnement »", () => {
    const [o] = prelevementsAVenir([abo({ name: "Client Dupont", amount: 20, next_billing_date: "2026-12-29", sens: "income", categorie: null })], "perso", TODAY);
    expect(o).toMatchObject({ montant: 20, type: "income", meta: "Abonnement · le 29.12", libelle: "Client Dupont" });
  });

  it("passée, l'entrée ajoutée par la tâche du matin dit « Abonnement », la dépense « Prélèvement »", () => {
    expect(ligne({ source: "subscription", type: "income", amount: 20 })).toMatchObject({ meta: "Abonnement", source: "Abonnement", montant: 20 });
    expect(ligne({ source: "subscription" })).toMatchObject({ meta: "Prélèvement", source: "Prélèvement" });
  });
});
