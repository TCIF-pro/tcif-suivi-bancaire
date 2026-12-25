import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Un abonnement enregistré pour aujourd'hui (retour de Tom, « Gîte » créé le
// 25 vers 19 h) : en « Ajouter tout seul », l'opération est créée tout de
// suite ; en « Me demander », rien ne change. Une fausse base en mémoire :
// un seul abonnement, chaque écriture notée dans `ecrits`.
const etat = vi.hoisted(() => ({ base: null as unknown }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => etat.base }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

import { creerAbonnementV4, modifierAbonnementV4 } from "./actions";

type Ecrit = { table: string; action: string; valeur: Record<string, unknown>; options?: unknown };

function fausseBase(depart?: Record<string, unknown>) {
  const ecrits: Ecrit[] = [];
  let abo = depart ?? null;
  const repondre = (table: string, [action, args]: [string, unknown[]]) => {
    const valeur = args[0] as Record<string, unknown>;
    if (action !== "select") ecrits.push({ table, action, valeur, options: args[1] });
    if (table !== "subscriptions") return { data: null, error: null };
    if (action === "insert") abo = { id: "abo-1", user_id: "u1", ...valeur };
    if (action === "update") abo = { ...abo, ...valeur };
    return { data: action === "update" ? null : abo, error: null };
  };
  etat.base = {
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    from(table: string) {
      const appels: [string, unknown[]][] = [];
      const requete: object = new Proxy(
        {},
        {
          get: (_, nom) =>
            nom === "then"
              ? (ok: (r: unknown) => void) => ok(repondre(table, appels[0]))
              : (...args: unknown[]) => {
                  appels.push([String(nom), args]);
                  return requete;
                },
        },
      );
      return requete;
    },
  };
  return { ecrits, abo: () => abo };
}

function formulaire(champs: Record<string, string>) {
  const f = new FormData();
  const tout = { name: "Gîte", amount: "20", frequency: "monthly", jour: "25", mois: "12", account_id: "pro", sens: "income", ...champs };
  for (const [cle, valeur] of Object.entries(tout)) f.set(cle, valeur);
  return f;
}

const operations = (ecrits: Ecrit[]) => ecrits.filter((e) => e.table === "transactions");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-25T18:00:00Z")); // le 25, 19 h à Paris : la tâche du matin est passée
});
afterEach(() => vi.useRealTimers());

describe("abonnement enregistré pour aujourd'hui", () => {
  it("« Ajouter tout seul » : l'opération du jour tout de suite, prochaine date le mois suivant", async () => {
    const { ecrits, abo } = fausseBase();
    expect(await creerAbonnementV4(formulaire({ confirmer: "" }))).toEqual({});

    expect(operations(ecrits)).toEqual([
      {
        table: "transactions",
        action: "upsert",
        valeur: {
          user_id: "u1",
          type: "income",
          transfer_account_id: null,
          amount: 20,
          occurred_on: "2026-12-25",
          label: "Gîte",
          category_id: null,
          account_id: "pro",
          source: "subscription",
          subscription_id: "abo-1",
        },
        // La même protection que la tâche du matin : une seule opération par abonnement et par date.
        options: { onConflict: "subscription_id,occurred_on", ignoreDuplicates: true },
      },
    ]);
    expect(abo()?.next_billing_date).toBe("2027-01-25");
  });

  it("une dépense du jour aussi (même règle que la tâche du matin)", async () => {
    const { ecrits, abo } = fausseBase();
    await creerAbonnementV4(formulaire({ name: "Logiciel", sens: "expense" }));
    expect(operations(ecrits).map((e) => [e.valeur.type, e.valeur.occurred_on])).toEqual([["expense", "2026-12-25"]]);
    expect(abo()?.next_billing_date).toBe("2027-01-25");
  });

  it("« Me demander » : aucune opération, la question reste pour aujourd'hui", async () => {
    const { ecrits, abo } = fausseBase();
    await creerAbonnementV4(formulaire({ confirmer: "1" }));
    expect(operations(ecrits)).toEqual([]);
    expect(abo()).toMatchObject({ confirmer: true, next_billing_date: "2026-12-25" });
  });

  it("jour déjà passé : rien ce mois-ci, première date le mois suivant (inchangé)", async () => {
    const { ecrits, abo } = fausseBase();
    await creerAbonnementV4(formulaire({ jour: "10" }));
    expect(operations(ecrits)).toEqual([]);
    expect(abo()?.next_billing_date).toBe("2027-01-10");
  });

  it("jour changé pour aujourd'hui : l'opération tout de suite ; sans changement de jour, rien", async () => {
    const depart = {
      id: "abo-1",
      user_id: "u1",
      name: "Gîte",
      amount: 20,
      frequency: "monthly",
      next_billing_date: "2027-01-02",
      jour_prelevement: 2,
      category_id: null,
      account_id: "pro",
      is_savings: false,
      transfer_account_id: null,
      sens: "income",
      confirmer: false,
      is_active: true,
    };
    const meme = fausseBase(depart);
    await modifierAbonnementV4("abo-1", formulaire({ jour: "2" }));
    expect(operations(meme.ecrits)).toEqual([]);

    const change = fausseBase(depart);
    await modifierAbonnementV4("abo-1", formulaire({ jour: "25" }));
    expect(operations(change.ecrits).map((e) => [e.valeur.label, e.valeur.occurred_on])).toEqual([["Gîte", "2026-12-25"]]);
    expect(change.abo()?.next_billing_date).toBe("2027-01-25");
  });
});
