import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const envoyerPush = vi.fn(async () => ({ envoyes: 1, expires: 0, echecs: 0 }));
vi.mock("@/lib/push/envoyer", () => ({ envoyerPush }));

const { envoyerEntreesAConfirmer } = await import("./entrees-a-confirmer");

// Fausse base : chaque table répond sa liste ; la lecture des entrées dues
// garde ses filtres, pour vérifier qu'elle ne prend que celles du jour.
function fausseBase(tables: Record<string, object[]>, utilisateurs: object[]) {
  const filtres: string[] = [];
  const base = {
    auth: { admin: { listUsers: async () => ({ data: { users: utilisateurs }, error: null }) } },
    from(table: string) {
      const requete: object = new Proxy(
        {},
        {
          get: (_, nom) =>
            nom === "then"
              ? (ok: (r: unknown) => void) => ok({ data: tables[table] ?? [], error: null })
              : (...args: unknown[]) => {
                  if (table === "subscriptions") filtres.push(`${String(nom)}(${args.join(",")})`);
                  return requete;
                },
        },
      );
      return requete;
    },
  };
  return { base: base as unknown as SupabaseClient, filtres };
}

const AUJ = "2026-12-27";
const vrai = (id: string) => ({ id, email: `${id}@exemple.fr`, app_metadata: {}, user_metadata: {} });

describe("envoyerEntreesAConfirmer (tâche du matin)", () => {
  it("une notification par compte, le jour prévu ; rien si l'interrupteur est coupé", async () => {
    const { base, filtres } = fausseBase(
      {
        subscriptions: [
          { id: "p", user_id: "u1", name: "Paie", amount: 1550, next_billing_date: AUJ, account_id: "perso" },
          { id: "c", user_id: "u2", name: "Studio Martin", amount: 480, next_billing_date: AUJ, account_id: "pro" },
        ],
        user_settings: [{ user_id: "u2", notif_entree: false }],
        accounts: [{ id: "perso", name: "Perso" }, { id: "pro", name: "Pro" }],
      },
      [vrai("u1"), vrai("u2")],
    );
    expect(await envoyerEntreesAConfirmer(base, AUJ)).toEqual({ comptes: 1, envoyes: 1 });
    expect(filtres).toEqual(expect.arrayContaining(["eq(sens,income)", "eq(confirmer,true)", `eq(next_billing_date,${AUJ})`, "is(redemander_le,)"]));
    expect(envoyerPush).toHaveBeenCalledTimes(1);
    expect(envoyerPush).toHaveBeenCalledWith(base, "u1", {
      title: "Argent à confirmer",
      body: "Ta paie de 1 550,00 € devait arriver aujourd'hui sur Perso. Tu l'as reçue ?",
      url: "http://localhost:3000/dashboard",
    });
  });
});
