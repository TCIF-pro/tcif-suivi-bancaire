import { describe, expect, it } from "vitest";
import {
  coutParAn,
  echeance,
  gardeAbonnement,
  nouvelleEcheance,
  premiereEcheance,
  joursAvant,
  parEcheance,
  rythmeTexte,
  totauxAbonnements,
  type AbonnementV4,
} from "./abonnements-v4";

const TODAY = "2026-12-18";

const abo = (champs: Partial<AbonnementV4>): AbonnementV4 => ({
  id: "a",
  nom: "Box internet",
  montant: 29.99,
  rythme: "monthly",
  prochain: "2026-12-20",
  jour: 20,
  parMois: 29.99,
  categorieId: null,
  categorie: null,
  compteId: "perso",
  compte: "Perso",
  epargne: false,
  entree: false,
  confirmer: false,
  versId: null,
  vers: null,
  notes: null,
  creeLe: "2026-03-02T10:00:00Z",
  ...champs,
});

describe("échéance", () => {
  it("compte les jours, jamais en dessous de zéro", () => {
    expect(joursAvant("2026-12-21", TODAY)).toBe(3);
    expect(joursAvant(TODAY, TODAY)).toBe(0);
    // Tâche du matin pas encore passée : l'échéance d'hier est « aujourd'hui ».
    expect(joursAvant("2026-12-17", TODAY)).toBe(0);
  });

  it("dit aujourd'hui, demain, puis dans N jours ; proche jusqu'à 3 jours", () => {
    expect(echeance(TODAY, TODAY)).toMatchObject({ texte: "Aujourd'hui", court: "Aujourd'hui", proche: true });
    expect(echeance("2026-12-19", TODAY)).toMatchObject({ texte: "Demain", court: "Demain", proche: true });
    expect(echeance("2026-12-21", TODAY)).toMatchObject({ texte: "Dans 3 j", court: "3 j", proche: true });
    expect(echeance("2026-12-22", TODAY)).toMatchObject({ texte: "Dans 4 j", proche: false });
    expect(echeance("2027-03-12", TODAY).jours).toBe(84);
  });
});

describe("rythme", () => {
  it("mensuel : le jour choisi, même ramené au 28 février", () => {
    expect(rythmeTexte(abo({}))).toBe("Tous les mois · le 20");
    expect(rythmeTexte(abo({ jour: 31, prochain: "2027-02-28" }))).toBe("Tous les mois · le 31");
  });

  it("annuel : le jour et le mois de l'échéance", () => {
    expect(rythmeTexte(abo({ rythme: "annual", jour: 12, prochain: "2027-03-12" }))).toBe("Tous les ans · le 12.03");
  });
});

describe("totaux", () => {
  const liste = [
    abo({ id: "1", montant: 29.99, parMois: 29.99 }),
    abo({ id: "2", montant: 13.49, parMois: 13.49 }),
    // Annuel : la base ramène 12 € à 1 € par mois.
    abo({ id: "3", rythme: "annual", montant: 12, parMois: 1 }),
    // Épargne : comptée, comme sur l'ancienne page.
    abo({ id: "4", montant: 50, parMois: 50, epargne: true, vers: "Livret A" }),
  ];

  it("par mois = coûts ramenés au mois par la base ; par an = vraies échéances de l'année", () => {
    expect(totauxAbonnements(liste)).toEqual({
      parMois: 94.48,
      parAn: 29.99 * 12 + 13.49 * 12 + 12 + 600,
      parJour: Math.round(((29.99 * 12 + 13.49 * 12 + 12 + 600) / 365) * 100) / 100,
      nombre: 4,
    });
    expect(coutParAn(abo({}))).toBe(359.88);
    expect(coutParAn(abo({ rythme: "annual", montant: 12 }))).toBe(12);
  });

  it("rien : zéro partout", () => {
    expect(totauxAbonnements([])).toEqual({ parMois: 0, parAn: 0, parJour: 0, nombre: 0 });
  });

  it("sans entrée, rien de plus (les dépenses comme avant)", () => {
    expect(totauxAbonnements(liste).entrees).toBeUndefined();
  });

  it("avec des entrées : dépenses à part, entrées et différence, au centime", () => {
    const clients = [
      abo({ id: "c1", nom: "Client A", montant: 20, parMois: 20, entree: true }),
      abo({ id: "c2", nom: "Client B", montant: 20, parMois: 20, entree: true }),
      abo({ id: "c3", nom: "Client C", rythme: "annual", montant: 120, parMois: 10, entree: true }),
    ];
    const t = totauxAbonnements([...liste, ...clients]);
    // Les dépenses ne bougent pas.
    expect({ ...t, entrees: undefined, nombre: 4 }).toEqual(totauxAbonnements(liste));
    expect(t.nombre).toBe(7);
    expect(t.entrees).toEqual({ parMois: 50, parAn: 600, differenceParMois: -44.48, differenceParAn: -533.76 });
  });
});

describe("liste", () => {
  it("triée par prochaine échéance, puis par nom", () => {
    const triee = parEcheance([
      abo({ id: "c", nom: "Streaming", prochain: "2026-12-28" }),
      abo({ id: "b", nom: "Crédit", prochain: "2026-12-20" }),
      abo({ id: "a", nom: "Box internet", prochain: "2026-12-20" }),
    ]);
    expect(triee.map((a) => a.id)).toEqual(["a", "b", "c"]);
  });

  it("filtres Tous, Mensuels, Annuels", () => {
    const mensuel = abo({});
    const annuel = abo({ rythme: "annual" });
    expect([gardeAbonnement("tous", mensuel), gardeAbonnement("tous", annuel)]).toEqual([true, true]);
    expect([gardeAbonnement("mensuels", mensuel), gardeAbonnement("mensuels", annuel)]).toEqual([true, false]);
    expect([gardeAbonnement("annuels", mensuel), gardeAbonnement("annuels", annuel)]).toEqual([false, true]);
  });
});

describe("première échéance", () => {
  const today = "2026-12-19";
  it("mensuel : ce mois-ci si le jour n'est pas passé, aujourd'hui compris ; sinon le mois suivant", () => {
    expect(premiereEcheance("monthly", 20, 0, today)).toBe("2026-12-20");
    expect(premiereEcheance("monthly", 19, 0, today)).toBe("2026-12-19");
    expect(premiereEcheance("monthly", 5, 0, today)).toBe("2027-01-05");
  });

  it("29, 30, 31 ramenés à la fin des mois courts", () => {
    expect(premiereEcheance("monthly", 31, 0, "2027-02-10")).toBe("2027-02-28");
    expect(premiereEcheance("monthly", 30, 0, "2027-01-31")).toBe("2027-02-28");
    expect(premiereEcheance("annual", 29, 2, "2027-12-01")).toBe("2028-02-29");
  });

  it("annuel : ce mois-là cette année, sinon l'an prochain", () => {
    expect(premiereEcheance("annual", 12, 3, today)).toBe("2027-03-12");
    expect(premiereEcheance("annual", 24, 12, today)).toBe("2026-12-24");
    expect(premiereEcheance("annual", 19, 12, today)).toBe("2026-12-19");
    expect(premiereEcheance("annual", 18, 12, today)).toBe("2027-12-18");
  });

  it("modifier : la date ne change que si le rythme, le jour ou le mois change", () => {
    const actuel = { rythme: "monthly" as const, jour: 31, prochain: "2027-02-28" };
    expect(nouvelleEcheance(actuel, { rythme: "monthly", jour: 31, mois: 7 }, today)).toBeNull();
    expect(nouvelleEcheance(actuel, { rythme: "monthly", jour: 5, mois: 2 }, today)).toBe("2027-01-05");
    expect(nouvelleEcheance(actuel, { rythme: "annual", jour: 31, mois: 2 }, today)).toBe("2027-02-28");
    const annuel = { rythme: "annual" as const, jour: 12, prochain: "2027-03-12" };
    expect(nouvelleEcheance(annuel, { rythme: "annual", jour: 12, mois: 3 }, today)).toBeNull();
    expect(nouvelleEcheance(annuel, { rythme: "annual", jour: 12, mois: 4 }, today)).toBe("2027-04-12");
  });
});
