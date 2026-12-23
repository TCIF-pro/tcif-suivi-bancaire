import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { addDaysToDateString } from "@/lib/dates";
import { computeRunway } from "./compute";
import { tresorerieDuCompte, type CompteBrut } from "./compte";

// Une fausse base qui note chaque lecture (table et filtres) et répond selon
// la lecture : de quoi prouver que, sans rythme, la trésorerie lit exactement
// ce qu'elle lisait avant (chantier 8, étape E).
function fausseBase(reponse: (lecture: { table: string; filtres: string[] }) => unknown[]) {
  const lectures: { table: string; filtres: string[] }[] = [];
  const base = {
    from(table: string) {
      const lecture = { table, filtres: [] as string[] };
      lectures.push(lecture);
      const requete: object = new Proxy(
        {},
        {
          get: (_, nom) =>
            nom === "then"
              ? (ok: (r: unknown) => void) => ok({ data: reponse(lecture), error: null })
              : (...args: unknown[]) => {
                  lecture.filtres.push(`${String(nom)}(${args.join(",")})`);
                  return requete;
                },
        },
      );
      return requete;
    },
  };
  return { base: base as unknown as SupabaseClient, lectures };
}

const AUJ = "2026-12-23";
const PERSO: CompteBrut = { id: "perso", name: "Perso", kind: "checking", starting_balance: 900, starting_balance_date: "2026-01-01" };
const DEPENSES = [{ type: "expense", amount: 1620, source: "manual", account_id: "perso", occurred_on: addDaysToDateString(AUJ, -3) }];
// Les dépenses ne répondent qu'à la lecture du rythme ; rien à venir, aucun abonnement.
const reponse = (l: { filtres: string[] }) => (l.filtres.includes("eq(type,expense)") ? DEPENSES : []);

describe("tresorerieDuCompte et le rythme de dépense", () => {
  it("sans rythme : les deux mêmes lectures qu'avant, et le calcul d'avant", async () => {
    const { base, lectures } = fausseBase(reponse);
    const r = await tresorerieDuCompte(base, PERSO, AUJ, 900);
    expect(lectures.map((l) => l.table)).toEqual(["transactions", "subscriptions"]);
    expect(lectures[0].filtres).toContain(`gt(occurred_on,${AUJ})`);
    expect(r).toEqual(computeRunway(900, AUJ, []));
    expect(r).not.toHaveProperty("rythme");
  });

  it("avec rythme : une lecture de plus, les dépenses du compte sur 90 jours", async () => {
    const { base, lectures } = fausseBase(reponse);
    const r = await tresorerieDuCompte(base, PERSO, AUJ, 900, true);
    expect(lectures).toHaveLength(3);
    expect(lectures[2]).toEqual({
      table: "transactions",
      filtres: [
        "select(type, amount, source, account_id, occurred_on)",
        "eq(account_id,perso)",
        "eq(type,expense)",
        `gt(occurred_on,${addDaysToDateString(AUJ, -90)})`,
        `lte(occurred_on,${AUJ})`,
      ],
    });
    // Exemple 1 : 1 620 € en 90 jours, 900 € → 50 jours.
    expect(r).toEqual({
      currentBalance: 900,
      zeroDate: "2027-02-11",
      daysRemaining: 50,
      jamaisAZero: false,
      rythme: { etat: "calcule", parJour: 18, total: 1620, jours: 90 },
    });
  });

  it("compte trop récent : pas de lecture des dépenses, le calcul d'avant", async () => {
    const { base, lectures } = fausseBase(reponse);
    const recent = { ...PERSO, starting_balance_date: addDaysToDateString(AUJ, -5) };
    const r = await tresorerieDuCompte(base, recent, AUJ, 900, true);
    expect(lectures).toHaveLength(2);
    expect(r).toEqual({ ...computeRunway(900, AUJ, []), rythme: { etat: "recent", encore: 9 } });
  });
});

describe("tresorerieDuCompte — entrée « Me demander » (étape F)", () => {
  const loyer = { id: "loyer", amount: 750, frequency: "monthly", next_billing_date: "2027-01-05", jour_prelevement: 5, sens: "expense" };
  const paie = { id: "paie", amount: 1550, frequency: "monthly", next_billing_date: "2026-12-27", jour_prelevement: 27, sens: "income" };
  const avec = (abonnements: object[]) => fausseBase((l) => (l.table === "subscriptions" ? abonnements : [])).base;

  it("comptée nulle part tant qu'elle n'est pas confirmée : comme si elle n'existait pas", async () => {
    const r = await tresorerieDuCompte(avec([loyer, { ...paie, confirmer: true }]), PERSO, AUJ, 900);
    expect(r).toEqual(await tresorerieDuCompte(avec([loyer]), PERSO, AUJ, 900));
    expect(r.daysRemaining).toBe(44); // 900 € : le loyer du 5 février vide le compte
  });

  it("« Ajouter tout seul » : comptée d'avance, comme avant (plus de rupture)", async () => {
    const r = await tresorerieDuCompte(avec([loyer, { ...paie, confirmer: false }]), PERSO, AUJ, 900);
    expect(r.jamaisAZero).toBe(true);
  });
});

// Générateur pseudo-aléatoire à graine fixe : les mêmes cas à chaque lancement.
function hasardDepuis(graine: number) {
  return () => ((graine = (graine * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

describe("tresorerieDuCompte — empreinte d'avant l'étape F", () => {
  // Empreinte des jours restants complets (solde, date, jours, « jamais à
  // zéro ») de 2 000 comptes : abonnements dépense et entrée, opérations
  // passées et à venir, virements dans les deux sens. Calculée avec le code
  // d'avant l'étape F (« Tu as bien reçu ta paie ? », commit 1fe968e). Si
  // elle change, des jours restants d'aujourd'hui ont changé.
  it("exactement les mêmes jours restants qu'avant l'étape F (2 000 comptes)", async () => {
    const hasard = hasardDepuis(2028);
    const date = (depuis: number, portee: number) => addDaysToDateString(AUJ, depuis + Math.floor(hasard() * portee));
    const operation = (i: number, quand: string) => {
      const type = hasard() < 0.6 ? "expense" : hasard() < 0.6 ? "income" : "savings";
      const versIci = type === "savings" && hasard() < 0.5;
      return {
        id: `t${i}`,
        type,
        amount: Math.round((0.01 + hasard() * 1500) * 100) / 100,
        account_id: versIci ? "livret" : "perso",
        transfer_account_id: type === "savings" ? (versIci ? "perso" : "livret") : null,
        occurred_on: quand,
      };
    };
    const resultats = [];
    for (let cas = 0; cas < 2000; cas++) {
      const abonnements = Array.from({ length: Math.floor(hasard() * 6) }, (_, i) => {
        const next_billing_date = date(-5, 400);
        return {
          id: `s${i}`,
          amount: Math.round((0.01 + hasard() * 1800) * 100) / 100,
          frequency: hasard() < 0.3 ? "annual" : "monthly",
          next_billing_date,
          jour_prelevement: hasard() < 0.2 ? 31 : hasard() < 0.5 ? null : Number(next_billing_date.slice(8, 10)),
          sens: hasard() < 0.35 ? "income" : "expense",
        };
      });
      const passees = Array.from({ length: Math.floor(hasard() * 5) }, (_, i) => operation(i, date(-60, 61)));
      const futures = Array.from({ length: Math.floor(hasard() * 4) }, (_, i) => operation(100 + i, date(1, 300)));
      const compte = { ...PERSO, starting_balance: Math.round((hasard() * 6000 - 500) * 100) / 100, starting_balance_date: date(-90, 30) };
      const { base } = fausseBase((l) =>
        l.table === "subscriptions" ? abonnements : l.filtres.some((f) => f.startsWith("lte(occurred_on")) ? passees : futures,
      );
      // Un compte sur deux : solde déjà connu (accueil), sinon relu.
      const solde = hasard() < 0.5 ? Math.round(hasard() * 5000 * 100) / 100 : undefined;
      resultats.push(await tresorerieDuCompte(base, compte, AUJ, solde));
    }
    // Les cas couvrent bien de tout : jamais à zéro, déjà à zéro, une date.
    expect([resultats.filter((r) => r.jamaisAZero).length, resultats.filter((r) => r.daysRemaining === 0).length]).toEqual([683, 190]);
    const empreinte = createHash("sha256").update(JSON.stringify(resultats)).digest("hex");
    expect(empreinte).toBe("9ea6973652dd52329139ffa1863822651450f66f934bbe85599900dbfe16d288");
  });
});
