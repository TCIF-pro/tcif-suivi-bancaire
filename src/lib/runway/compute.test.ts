import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { addDaysToDateString, daysBetween } from "@/lib/dates";
import { nextOccurrence, type SubscriptionFrequency } from "@/lib/subscriptions/compute";
import {
  computeRunway,
  type RunwayOneOffInput,
  type RunwaySubscriptionInput,
} from "./compute";

const AUJOURDHUI = "2026-09-27";

function abonnement(
  amount: number,
  nextBillingDate: string,
  frequency: SubscriptionFrequency = "monthly",
): RunwaySubscriptionInput {
  return { id: `${amount}-${nextBillingDate}`, amount, frequency, nextBillingDate };
}

// Simulation de référence, volontairement naïve : un prélèvement après
// l'autre, sans aucun raccourci. Lente, mais évidente à relire. Le vrai calcul
// (avec son saut d'années) doit toujours donner EXACTEMENT le même résultat.
function simulationNaive(
  solde: number,
  subs: RunwaySubscriptionInput[],
  ponctuels: RunwayOneOffInput[],
  maxEvenements = 20_000,
  // Au-delà, « jamais » (pour les entrées qui couvrent les dépenses).
  limite = "9999-12-31",
): string | null {
  let centimes = Math.round(solde * 100);
  const evts = [
    ...subs.map((s) => ({ date: s.nextBillingDate, delta: (s.sens === "income" ? 1 : -1) * Math.round(s.amount * 100), f: s.frequency as SubscriptionFrequency | null, jour: Number(s.nextBillingDate.slice(8, 10)) })),
    ...ponctuels.map((o) => ({ date: o.date, delta: Math.round(o.amount * 100), f: null as SubscriptionFrequency | null, jour: 0 })),
  ];
  for (let i = 0; i < maxEvenements && evts.length > 0; i++) {
    evts.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const e = evts[0];
    if (e.date > limite) return null;
    centimes += e.delta;
    if (centimes <= 0) return e.date;
    if (e.f === null) evts.shift();
    else e.date = nextOccurrence(e.date, e.f, e.jour);
  }
  return null;
}

describe("computeRunway — cas simples", () => {
  it("compte vide ou négatif : rupture aujourd'hui", () => {
    expect(computeRunway(0, AUJOURDHUI, [abonnement(10, "2026-10-01")])).toMatchObject({
      zeroDate: AUJOURDHUI,
      daysRemaining: 0,
      jamaisAZero: false,
    });
  });

  it("aucun abonnement ni dépense à venir : trésorerie infinie", () => {
    expect(computeRunway(500, AUJOURDHUI, [])).toMatchObject({
      zeroDate: null,
      daysRemaining: null,
      jamaisAZero: true,
    });
  });

  it("seulement des revenus à venir : infinie aussi", () => {
    const r = computeRunway(500, AUJOURDHUI, [], [{ id: "salaire", amount: 2000, date: "2026-10-28" }]);
    expect(r.jamaisAZero).toBe(true);
  });

  it("une dépense à venir qui ne vide pas le compte, et rien d'autre : infinie", () => {
    const r = computeRunway(500, AUJOURDHUI, [], [{ id: "achat", amount: -200, date: "2026-10-05" }]);
    expect(r.jamaisAZero).toBe(true);
  });

  it("une dépense à venir qui vide le compte : rupture à sa date", () => {
    const r = computeRunway(500, AUJOURDHUI, [], [{ id: "achat", amount: -600, date: "2026-10-05" }]);
    expect(r).toMatchObject({ zeroDate: "2026-10-05", daysRemaining: 8, jamaisAZero: false });
  });
});

describe("computeRunway — sans limite de durée", () => {
  it("1 an : 1 200 € et 100 €/mois → vide au 12e prélèvement", () => {
    const r = computeRunway(1200, AUJOURDHUI, [abonnement(100, "2026-10-01")]);
    expect(r.zeroDate).toBe("2027-09-01");
    expect(r.daysRemaining).toBe(daysBetween(AUJOURDHUI, "2027-09-01"));
  });

  it("5 ans, au-delà des 24 mois de l'ancienne limite", () => {
    const r = computeRunway(6000, AUJOURDHUI, [abonnement(100, "2026-10-01")]);
    expect(r.zeroDate).toBe("2031-09-01");
    expect(r.jamaisAZero).toBe(false);
  });

  it("300 ans, en un instant", () => {
    const debut = performance.now();
    const r = computeRunway(360_000, AUJOURDHUI, [abonnement(100, "2026-10-01")]);
    expect(r.zeroDate).toBe("2326-09-01");
    expect(r.daysRemaining).toBe(daysBetween(AUJOURDHUI, "2326-09-01"));
    expect(performance.now() - debut).toBeLessThan(50);
  });

  it("abonnement du 31 : le prélèvement de février compte (il était sauté avant le 27/09/2026)", () => {
    // 100 € et 50 € le 31 : deux prélèvements, le 31 janvier puis le 28 février.
    const r = computeRunway(100, "2027-01-15", [abonnement(50, "2027-01-31")]);
    expect(r.zeroDate).toBe("2027-02-28");
  });

  it("un salaire à venir repousse la rupture", () => {
    const sans = computeRunway(1200, AUJOURDHUI, [abonnement(100, "2026-10-01")]);
    const avec = computeRunway(1200, AUJOURDHUI, [abonnement(100, "2026-10-01")], [
      { id: "salaire", amount: 600, date: "2026-11-15" },
    ]);
    expect(avec.zeroDate).toBe("2028-03-01");
    expect(avec.daysRemaining!).toBeGreaterThan(sans.daysRemaining!);
  });

  it("solde démesuré (au-delà de l'an 9999) : un nombre de jours, sans date, sans planter", () => {
    const r = computeRunway(1_000_000_000, AUJOURDHUI, [abonnement(1, "2026-10-01")]);
    expect(r.jamaisAZero).toBe(false);
    expect(r.zeroDate).toBeNull();
    // 1 milliard d'euros à 12 € par an : environ 83 millions d'années.
    expect(r.daysRemaining! / 365.2425 / 1e6).toBeCloseTo(83.3, 0);
  });
});

describe("computeRunway — le saut d'années donne le même résultat que la simulation pas à pas", () => {
  it("échéances en fin de mois (29, 30, 31) et 29 février", () => {
    const subs = [
      abonnement(9.99, "2026-10-31"),
      abonnement(15.5, "2026-11-30"),
      abonnement(4.2, "2027-01-29"),
      abonnement(120, "2028-02-29", "annual"),
    ];
    for (const solde of [50, 1234.56, 9876.54, 25_000]) {
      const r = computeRunway(solde, AUJOURDHUI, subs);
      expect(r.zeroDate).toBe(simulationNaive(solde, subs, []));
    }
  });

  it("300 situations tirées au hasard", () => {
    // Générateur pseudo-aléatoire à graine fixe : les mêmes 300 cas à chaque
    // lancement, pour qu'un échec soit reproductible.
    let graine = 42;
    const hasard = () => ((graine = (graine * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const date = (depuis: number) => {
      const d = new Date(Date.UTC(2026, 8, 28 + Math.floor(hasard() * depuis)));
      return d.toISOString().slice(0, 10);
    };

    for (let cas = 0; cas < 300; cas++) {
      const subs = Array.from({ length: 1 + Math.floor(hasard() * 4) }, () =>
        abonnement(
          Math.round((1 + hasard() * 80) * 100) / 100,
          date(400),
          hasard() < 0.25 ? "annual" : "monthly",
        ),
      );
      const ponctuels = Array.from({ length: Math.floor(hasard() * 3) }, (_, i) => ({
        id: `p${i}`,
        amount: Math.round((hasard() * 1500 - 500) * 100) / 100,
        date: date(700),
      }));
      const solde = Math.round(hasard() * 20_000 * 100) / 100 + 0.01;

      const attendu = simulationNaive(solde, subs, ponctuels);
      const r = computeRunway(solde, AUJOURDHUI, subs, ponctuels);
      expect(r.zeroDate, `cas n°${cas}`).toBe(attendu);
    }
  });
});

// Générateur pseudo-aléatoire à graine fixe : les mêmes cas à chaque
// lancement, pour qu'un échec soit reproductible.
function hasardDepuis(graine: number) {
  return () => ((graine = (graine * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

describe("computeRunway — abonnements « Entrée » (migration 0035)", () => {
  // Empreinte des résultats complets (date, jours, « jamais à zéro ») de
  // 3 000 situations sans entrée, calculée avec le code d'avant les entrées
  // (commit 9ace985). Si elle change, un résultat d'aujourd'hui a changé.
  it("sans entrée, exactement les mêmes résultats qu'avant (3 000 situations)", () => {
    const hasard = hasardDepuis(2026);
    const date = (depuis: number) => new Date(Date.UTC(2026, 8, 28 + Math.floor(hasard() * depuis))).toISOString().slice(0, 10);
    const resultats = [];
    for (let cas = 0; cas < 3000; cas++) {
      const subs = Array.from({ length: Math.floor(hasard() * 6) }, (_, i) => {
        const nextBillingDate = date(900);
        return {
          id: `s${i}`,
          amount: Math.round((0.01 + hasard() * 400) * 100) / 100,
          frequency: (hasard() < 0.3 ? "annual" : "monthly") as SubscriptionFrequency,
          nextBillingDate,
          jourPrelevement: hasard() < 0.2 ? 31 : hasard() < 0.5 ? null : Number(nextBillingDate.slice(8, 10)),
        };
      });
      const ponctuels = Array.from({ length: Math.floor(hasard() * 4) }, (_, i) => ({
        id: `p${i}`,
        amount: Math.round((hasard() * 3000 - 1500) * 100) / 100,
        date: date(900),
      }));
      // De quelques centimes à un milliard : le saut d'années et l'au-delà de 9999 sont couverts.
      const solde = Math.round(10 ** (hasard() * 11 - 2) * 100) / 100 - (hasard() < 0.05 ? 50 : 0);
      resultats.push(computeRunway(solde, AUJOURDHUI, subs, ponctuels));
      // « Dépense » écrit en toutes lettres : le même résultat qu'absent.
      expect(computeRunway(solde, AUJOURDHUI, subs.map((s) => ({ ...s, sens: "expense" as const })), ponctuels)).toEqual(resultats.at(-1));
    }
    const empreinte = createHash("sha256").update(JSON.stringify(resultats)).digest("hex");
    expect(empreinte).toBe("233292eca432e8874e3b1c4315181f77436744f7fc1c6f3893bce5dae236c545");
  });

  it("une entrée repousse la rupture, au jour près", () => {
    const subs = [abonnement(100, "2026-10-05")];
    const avec = [...subs, { ...abonnement(60, "2026-10-14"), sens: "income" as const }];
    expect(computeRunway(1000, AUJOURDHUI, subs).zeroDate).toBe("2027-07-05");
    expect(computeRunway(1000, AUJOURDHUI, avec).zeroDate).toBe(simulationNaive(1000, avec, []));
    expect(computeRunway(1000, AUJOURDHUI, avec).zeroDate! > "2027-07-05").toBe(true);
  });

  it("des entrées qui couvrent les dépenses : jamais à zéro, et vite", () => {
    const subs = [abonnement(30, "2026-10-01"), { ...abonnement(20, "2026-10-14"), sens: "income" as const }, { ...abonnement(20, "2026-10-14"), id: "b", sens: "income" as const }];
    const debut = performance.now();
    expect(computeRunway(100, AUJOURDHUI, subs)).toEqual({ currentBalance: 100, zeroDate: null, daysRemaining: null, jamaisAZero: true });
    expect(performance.now() - debut).toBeLessThan(50);
  });

  it("une dépense qui passe avant la première entrée vide quand même le compte", () => {
    const subs = [abonnement(150, "2026-10-05"), { ...abonnement(500, "2026-10-14"), sens: "income" as const }];
    expect(computeRunway(100, AUJOURDHUI, subs).zeroDate).toBe("2026-10-05");
  });

  it("une entrée qui ne commence que dans 3 ans ne compte pas avant", () => {
    const subs = [abonnement(100, "2026-10-05"), { ...abonnement(60, "2029-10-14"), sens: "income" as const }];
    expect(computeRunway(10_000, AUJOURDHUI, subs).zeroDate).toBe(simulationNaive(10_000, subs, []));
  });

  it("400 situations tirées au hasard avec des entrées : le même résultat que le pas à pas", () => {
    const hasard = hasardDepuis(7);
    // Dépenses les jours pairs, entrées les jours impairs : jamais une entrée
    // et une dépense le même jour (leur ordre dans la journée n'est pas connu).
    const date = (depuis: number, pair: boolean) => {
      const d = new Date(Date.UTC(2026, 8, 28 + Math.floor(hasard() * depuis)));
      const jour = Math.min(28, d.getUTCDate());
      d.setUTCDate(jour % 2 === (pair ? 0 : 1) ? jour : jour - 1 || 2);
      return d.toISOString().slice(0, 10);
    };
    const LIMITE = "2300-01-01";
    let jamais = 0;
    let lointains = 0;
    for (let cas = 0; cas < 400; cas++) {
      const depenses = Array.from({ length: 1 + Math.floor(hasard() * 4) }, (_, i) => ({
        ...abonnement(Math.round((5 + hasard() * 120) * 100) / 100, date(500, true), hasard() < 0.2 ? "annual" : "monthly"),
        id: `d${i}`,
      }));
      const entrees = Array.from({ length: 1 + Math.floor(hasard() * 3) }, (_, i) => ({
        ...abonnement(Math.round((5 + hasard() * 80) * 100) / 100, date(1200, false), hasard() < 0.2 ? "annual" : "monthly"),
        id: `e${i}`,
        sens: "income" as const,
      }));
      const ponctuels = Array.from({ length: Math.floor(hasard() * 3) }, (_, i) => ({
        id: `p${i}`,
        amount: Math.round((hasard() * 1500 - 700) * 100) / 100,
        date: date(700, true),
      }));
      const subs = [...depenses, ...entrees];
      const solde = Math.round(hasard() * 6000 * 100) / 100 + 0.01;
      const r = computeRunway(solde, AUJOURDHUI, subs, ponctuels);
      const attendu = simulationNaive(solde, subs, ponctuels, 400_000, LIMITE);
      // Le pas à pas s'arrête en 2300 : une rupture plus lointaine n'y est pas vérifiée.
      if (attendu === null && r.zeroDate !== null && r.zeroDate > LIMITE) lointains++;
      else expect(r.zeroDate, `cas n°${cas}`).toBe(attendu);
      expect(r.jamaisAZero, `cas n°${cas}`).toBe(r.zeroDate === null && r.daysRemaining === null);
      if (r.jamaisAZero) jamais++;
    }
    // Les trois cas sont bien là : rupture vérifiée, jamais à zéro, très lointaine (rare).
    expect(jamais).toBeGreaterThan(40);
    expect(400 - jamais - lointains).toBeGreaterThan(250);
    expect(lointains).toBeLessThan(20);
  });
});

describe("computeRunway — rythme de dépense (chantier 8, étape E)", () => {
  // Empreinte des résultats complets (date, jours, « jamais à zéro ») de
  // 3 000 situations, entrées et opérations à venir comprises, calculée avec
  // le code d'avant le rythme de dépense (commit 916a156). Sans rythme, le
  // calcul doit redonner exactement la même : si elle change, un résultat
  // d'aujourd'hui a changé.
  it("sans rythme, exactement les mêmes résultats qu'avant (3 000 situations)", () => {
    const hasard = hasardDepuis(2027);
    const JOURS = ["2026-09-27", "2027-01-31", "2028-02-29", "2026-12-23"];
    const resultats = [];
    for (let cas = 0; cas < 3000; cas++) {
      const today = JOURS[cas % JOURS.length];
      const date = (de: number, a: number) => addDaysToDateString(today, de + Math.floor(hasard() * (a - de)));
      const entrees = hasard() < 0.3;
      const subs = Array.from({ length: Math.floor(hasard() * 6) }, (_, i) => {
        const nextBillingDate = date(-3, 900);
        const r = hasard();
        return {
          id: `s${i}`,
          amount: Math.round((0.01 + hasard() * 400) * 100) / 100,
          frequency: (hasard() < 0.3 ? "annual" : "monthly") as SubscriptionFrequency,
          nextBillingDate,
          jourPrelevement: r < 0.1 ? 29 : r < 0.2 ? 30 : r < 0.3 ? 31 : r < 0.6 ? null : Number(nextBillingDate.slice(8, 10)),
          ...(entrees && hasard() < 0.4 ? { sens: "income" as const } : {}),
        };
      });
      const ponctuels = Array.from({ length: Math.floor(hasard() * 4) }, (_, i) => ({
        id: `p${i}`,
        amount: Math.round((hasard() * 3000 - 1500) * 100) / 100,
        date: date(1, 900),
      }));
      // De quelques centimes à un milliard : saut d'années et au-delà de 9999 compris.
      const solde = Math.round(10 ** (hasard() * 11 - 2) * 100) / 100 - (hasard() < 0.05 ? 50 : 0);
      resultats.push(computeRunway(solde, today, subs, ponctuels));
      // Un rythme à 0 € : le même résultat qu'absent.
      expect(computeRunway(solde, today, subs, ponctuels, 0)).toEqual(resultats.at(-1));
    }
    const empreinte = createHash("sha256").update(JSON.stringify(resultats)).digest("hex");
    // Les trois cas sont bien là : rupture datée, jamais à zéro, après l'an 9999.
    expect(resultats.filter((r) => r.jamaisAZero).length).toBe(656);
    expect(resultats.filter((r) => r.zeroDate === null && !r.jamaisAZero).length).toBe(324);
    expect(empreinte).toBe("bb40cb2b91c5e5defaa3a479110cb588c0866b818c8adc68ebdb09d282e64617");
  });

  // Les exemples montrés à Tom avant le code (23/12/2026).
  it("exemple 1 : 900 €, 18 € par jour, aucun prélèvement → 50 jours", () => {
    expect(computeRunway(900, "2026-12-23", [])).toMatchObject({ jamaisAZero: true });
    expect(computeRunway(900, "2026-12-23", [], [], 18)).toEqual({ currentBalance: 900, zeroDate: "2027-02-11", daysRemaining: 50, jamaisAZero: false });
  });

  it("exemple 2 : 1 500 €, loyer 650 € le 5, 25 € par jour → 34 jours au lieu de 72", () => {
    const loyer = [abonnement(650, "2027-01-05")];
    expect(computeRunway(1500, "2026-12-23", loyer)).toMatchObject({ zeroDate: "2027-03-05", daysRemaining: 72 });
    expect(computeRunway(1500, "2026-12-23", loyer, [], 25)).toMatchObject({ zeroDate: "2027-01-26", daysRemaining: 34 });
  });

  it("exemple 3 : 200 €, loyer 650 € le 5, 22 € par jour → 10 jours au lieu de 13", () => {
    const loyer = [abonnement(650, "2027-01-05")];
    expect(computeRunway(200, "2026-12-23", loyer)).toMatchObject({ zeroDate: "2027-01-05", daysRemaining: 13 });
    expect(computeRunway(200, "2026-12-23", loyer, [], 22)).toMatchObject({ zeroDate: "2027-01-02", daysRemaining: 10 });
  });

  it("le jour d'un prélèvement, la dépense moyenne passe avant", () => {
    // 90 € : 10 € par jour du 28/09 au 1/10 (4 jours, 40 €), puis 50 € le 1/10.
    expect(computeRunway(90, AUJOURDHUI, [abonnement(50, "2026-10-01")], [], 10).zeroDate).toBe("2026-10-01");
    expect(computeRunway(90.01, AUJOURDHUI, [abonnement(50, "2026-10-01")], [], 10).zeroDate).toBe("2026-10-02");
  });

  it("un salaire à venir repousse la fin, puis la dépense moyenne vide le compte", () => {
    // 500 € + 600 € le 27/10, 10 € par jour : 110 jours.
    const r = computeRunway(500, AUJOURDHUI, [], [{ id: "salaire", amount: 600, date: "2026-10-27" }], 10);
    expect(r).toMatchObject({ zeroDate: addDaysToDateString(AUJOURDHUI, 110), daysRemaining: 110 });
  });

  it("des entrées qui couvrent aussi la dépense moyenne : jamais à zéro, et vite", () => {
    const subs = [abonnement(1200, "2026-10-05"), { ...abonnement(2500, "2026-10-14"), sens: "income" as const }];
    const debut = performance.now();
    expect(computeRunway(3000, AUJOURDHUI, subs, [], 40).jamaisAZero).toBe(true);
    // 45 € par jour, c'est trop : 2 500 − 1 200 − 45 × 365,25 < 0 sur un an.
    expect(computeRunway(3000, AUJOURDHUI, subs, [], 45).jamaisAZero).toBe(false);
    expect(performance.now() - debut).toBeLessThan(50);
  });

  it("très loin : un nombre de jours, sans date au-delà de l'an 9999, sans planter", () => {
    const r = computeRunway(1_000_000_000, AUJOURDHUI, [], [], 0.01);
    expect(r).toEqual({ currentBalance: 1_000_000_000, zeroDate: null, daysRemaining: 100_000_000_000, jamaisAZero: false });
    const avec = computeRunway(1_000_000_000, AUJOURDHUI, [abonnement(1, "2026-10-01")], [], 0.01);
    expect(avec.zeroDate).toBeNull();
    // 1 milliard d'euros à 12 € + 3,65 € par an : environ 64 millions d'années.
    expect(avec.daysRemaining! / 365.2425 / 1e6).toBeCloseTo(63.9, 0);
  });

  it("600 situations tirées au hasard : le même résultat qu'une simulation jour par jour", () => {
    const hasard = hasardDepuis(23);
    // Dépenses les jours pairs, entrées les jours impairs (voir plus haut).
    const date = (depuis: number, pair: boolean) => {
      const d = new Date(Date.UTC(2026, 8, 28 + Math.floor(hasard() * depuis)));
      const jour = Math.min(28, d.getUTCDate());
      d.setUTCDate(jour % 2 === (pair ? 0 : 1) ? jour : jour - 1 || 2);
      return d.toISOString().slice(0, 10);
    };
    const LIMITE = "2150-01-01";
    const vus = { date: 0, jamais: 0, loin: 0 };
    for (let cas = 0; cas < 600; cas++) {
      const avecEntrees = hasard() < 0.4;
      const depenses = Array.from({ length: Math.floor(hasard() * 4) }, (_, i) => ({
        ...abonnement(Math.round((5 + hasard() * 300) * 100) / 100, date(500, true), hasard() < 0.2 ? "annual" : "monthly"),
        id: `d${i}`,
      }));
      const entrees = avecEntrees
        ? Array.from({ length: 1 + Math.floor(hasard() * 2) }, (_, i) => ({
            ...abonnement(Math.round((100 + hasard() * 1500) * 100) / 100, date(300, false), "monthly"),
            id: `e${i}`,
            sens: "income" as const,
          }))
        : [];
      const ponctuels = Array.from({ length: Math.floor(hasard() * 3) }, (_, i) => ({
        id: `p${i}`,
        amount: Math.round((hasard() * 1500 - 700) * 100) / 100,
        date: date(400, true),
      }));
      const subs = [...depenses, ...entrees];
      // Soldes jusqu'à 200 000 € : le saut d'années sert aussi.
      const solde = Math.round(10 ** (hasard() * 5.3) * 100) / 100;
      const parJour = Math.round((0.01 + hasard() * 60) * 100) / 100;
      const r = computeRunway(solde, AUJOURDHUI, subs, ponctuels, parJour);
      const attendu = simulationJourParJour(solde, subs, ponctuels, parJour, LIMITE);
      if (attendu === null && r.zeroDate !== null && r.zeroDate > LIMITE) vus.loin++;
      else {
        expect(r.zeroDate, `cas n°${cas}`).toBe(attendu);
        if (r.jamaisAZero) vus.jamais++;
        else vus.date++;
      }
      expect(r.jamaisAZero, `cas n°${cas}`).toBe(r.zeroDate === null && r.daysRemaining === null);
    }
    expect(vus.date).toBeGreaterThan(400);
    expect(vus.jamais).toBeGreaterThan(20);
  });
});

// Simulation de référence pour le rythme, volontairement naïve : un jour après
// l'autre depuis demain, la dépense moyenne puis les événements du jour.
function simulationJourParJour(
  solde: number,
  subs: RunwaySubscriptionInput[],
  ponctuels: RunwayOneOffInput[],
  parJour: number,
  limite: string,
): string | null {
  let centimes = Math.round(solde * 100);
  const moyenne = Math.round(parJour * 100);
  const evts = [
    ...subs.map((s) => ({ date: s.nextBillingDate, delta: (s.sens === "income" ? 1 : -1) * Math.round(s.amount * 100), f: s.frequency as SubscriptionFrequency | null, jour: Number(s.nextBillingDate.slice(8, 10)) })),
    ...ponctuels.map((o) => ({ date: o.date, delta: Math.round(o.amount * 100), f: null as SubscriptionFrequency | null, jour: 0 })),
  ];
  // Aujourd'hui : ses événements, sans dépense moyenne (elle est déjà dans le solde).
  for (const e of evts.filter((x) => x.date === AUJOURDHUI)) {
    centimes += e.delta;
    if (centimes <= 0) return AUJOURDHUI;
    e.date = e.f === null ? "" : nextOccurrence(e.date, e.f, e.jour);
  }
  for (let jour = addDaysToDateString(AUJOURDHUI, 1); jour <= limite; jour = addDaysToDateString(jour, 1)) {
    centimes -= moyenne;
    if (centimes <= 0) return jour;
    for (const e of evts.filter((x) => x.date === jour)) {
      centimes += e.delta;
      if (centimes <= 0) return jour;
      e.date = e.f === null ? "" : nextOccurrence(e.date, e.f, e.jour);
    }
  }
  return null;
}
