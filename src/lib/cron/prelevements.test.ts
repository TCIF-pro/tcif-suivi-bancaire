import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { genererPrelevements } from "./prelevements";

vi.mock("server-only", () => ({}));

// Une fausse base : la lecture des abonnements répond `abonnements`, chaque
// écriture (upsert d'une opération, update d'une date) est notée dans `ecrits`.
function fausseBase(abonnements: object[]) {
  const ecrits: unknown[][] = [];
  const base = {
    from(table: string) {
      const appels: unknown[] = [table];
      const requete: object = new Proxy(
        {},
        {
          get: (_, nom) =>
            nom === "then"
              ? (ok: (r: unknown) => void) => {
                  if (appels[1] === "select") return ok({ data: abonnements, error: null });
                  ecrits.push(appels);
                  return ok({ data: null, error: null, count: appels[1] === "upsert" ? 1 : null });
                }
              : (...args: unknown[]) => {
                  appels.push(String(nom), ...args);
                  return requete;
                },
        },
      );
      return requete;
    },
  };
  return { base: base as unknown as SupabaseClient, ecrits };
}

// Générateur pseudo-aléatoire à graine fixe : les mêmes cas à chaque lancement.
function hasardDepuis(graine: number) {
  return () => ((graine = (graine * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

const AUJ = "2026-12-23";

describe("genererPrelevements (tâche du matin)", () => {
  // Empreinte de tout ce qu'écrit la tâche du matin (opérations créées,
  // prochaines dates) sur 2 000 situations : dépenses, épargne, entrées,
  // dates très en retard, jours 29 à 31. Calculée avec le code d'avant
  // l'étape F (« Tu as bien reçu ta paie ? », commit 1fe968e). Si elle
  // change, ce que la tâche écrit aujourd'hui a changé.
  it("exactement les mêmes écritures qu'avant l'étape F (2 000 situations)", async () => {
    const hasard = hasardDepuis(2027);
    const date = () => new Date(Date.UTC(2024, 11, 1 + Math.floor(hasard() * 760))).toISOString().slice(0, 10);
    const traces = [];
    for (let cas = 0; cas < 2000; cas++) {
      const abonnements = Array.from({ length: Math.floor(hasard() * 5) }, (_, i) => {
        const next_billing_date = date();
        const sens = hasard() < 0.35 ? "income" : hasard() < 0.5 ? "expense" : undefined;
        const is_savings = sens !== "income" && hasard() < 0.25;
        return {
          id: `s${cas}-${i}`,
          user_id: `u${cas % 7}`,
          name: `Abonnement ${i}`,
          amount: Math.round((0.01 + hasard() * 2000) * 100) / 100,
          frequency: hasard() < 0.3 ? "annual" : "monthly",
          next_billing_date,
          jour_prelevement: hasard() < 0.2 ? 29 + Math.floor(hasard() * 3) : hasard() < 0.5 ? null : Number(next_billing_date.slice(8, 10)),
          category_id: hasard() < 0.5 ? `c${i}` : null,
          account_id: `a${i % 3}`,
          is_savings,
          transfer_account_id: is_savings ? "livret" : hasard() < 0.1 ? "livret" : null,
          ...(sens ? { sens } : {}),
        };
      });
      const { base, ecrits } = fausseBase(abonnements);
      const resultat = await genererPrelevements(base, AUJ);
      traces.push({ resultat, ecrits });
    }
    // Les cas couvrent bien de tout : 39 981 écritures, dont 17 395 dépenses,
    // 12 956 entrées et 5 755 virements d'épargne créés.
    const types = traces.flatMap((t) => t.ecrits).filter((e) => e[1] === "upsert").map((e) => (e[2] as { type: string }).type);
    expect(["expense", "income", "savings"].map((t) => types.filter((x) => x === t).length)).toEqual([17395, 12956, 5755]);
    const empreinte = createHash("sha256").update(JSON.stringify(traces)).digest("hex");
    expect(empreinte).toBe("d4c559daddea5532eeb6c58e84a25461eb8371a50ef9b4f784c7008364c6beaf");
  });
});

describe("genererPrelevements — entrée « Me demander » (étape F)", () => {
  const paie = {
    id: "paie",
    user_id: "u",
    name: "Paie",
    amount: 1550,
    frequency: "monthly",
    jour_prelevement: 27,
    category_id: null,
    account_id: "perso",
    is_savings: false,
    transfer_account_id: null,
    sens: "income",
    confirmer: true,
  };

  it("due aujourd'hui : rien n'est ajouté, la date reste (l'accueil pose la question)", async () => {
    const { base, ecrits } = fausseBase([{ ...paie, next_billing_date: "2026-12-23" }]);
    expect(await genererPrelevements(base, AUJ)).toEqual({ subscriptionsChecked: 1, created: 0 });
    expect(ecrits).toEqual([]);
  });

  it("sans réponse, la suivante la remplace le jour où elle arrive (et « Pas encore » est oublié)", async () => {
    const { base, ecrits } = fausseBase([{ ...paie, next_billing_date: "2026-10-27" }]);
    expect(await genererPrelevements(base, "2026-12-27")).toEqual({ subscriptionsChecked: 1, created: 0 });
    expect(ecrits).toEqual([["subscriptions", "update", { next_billing_date: "2026-12-27", redemander_le: null }, "eq", "id", "paie"]]);
  });

  it("« Ajouter tout seul » : ajoutée comme avant", async () => {
    const { base, ecrits } = fausseBase([{ ...paie, confirmer: false, next_billing_date: "2026-12-23" }]);
    expect(await genererPrelevements(base, AUJ)).toEqual({ subscriptionsChecked: 1, created: 1 });
    expect(ecrits[0].slice(0, 2)).toEqual(["transactions", "upsert"]);
    expect(ecrits[0][2]).toMatchObject({ type: "income", amount: 1550, occurred_on: "2026-12-23", subscription_id: "paie" });
  });
});
