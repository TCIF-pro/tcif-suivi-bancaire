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
