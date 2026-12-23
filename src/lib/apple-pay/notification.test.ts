import { describe, expect, it } from "vitest";
import type { RunwayResult } from "@/lib/runway/compute";
import { accesBloque, notificationAchat } from "./notification";

// Intl met une espace insécable fine avant « € » : on la remplace pour lire
// les textes attendus comme on les écrit.
const lisible = (t: string) => t.replace(/[  ]/g, " ");

const jours = (n: number): RunwayResult => ({
  currentBalance: 0,
  zeroDate: "2027-01-05",
  daysRemaining: n,
  jamaisAZero: false,
});

function texte(compte: Parameters<typeof notificationAchat>[0]["compte"]) {
  const n = notificationAchat({ montant: 23.4, commercant: "Supermarché", compte, url: "/transactions/t1/edit" });
  return { title: lisible(n.title), body: lisible(n.body), url: n.url };
}

describe("notificationAchat", () => {
  it("montant, commerçant, compte, reste et jours (texte de la maquette)", () => {
    expect(texte({ nom: "Perso", solde: 389.2, tresorerie: jours(19) })).toEqual({
      title: "-23,40 € · Supermarché",
      body: "Ajouté tout seul sur Perso. Il te reste 389,20 €, de quoi tenir 19 jours.",
      url: "/transactions/t1/edit",
    });
  });

  it("1 jour au singulier, 0 jour dit autrement", () => {
    expect(texte({ nom: "Perso", solde: 10, tresorerie: jours(1) }).body).toBe(
      "Ajouté tout seul sur Perso. Il te reste 10,00 €, de quoi tenir 1 jour.",
    );
    expect(texte({ nom: "Perso", solde: 10, tresorerie: jours(0) }).body).toBe(
      "Ajouté tout seul sur Perso. Il te reste 10,00 €, mais pas de quoi tenir jusqu'à demain.",
    );
  });

  it("compte qui n'arrive jamais à zéro : pas de nombre de jours", () => {
    const jamais = { currentBalance: 0, zeroDate: null, daysRemaining: null, jamaisAZero: true };
    expect(texte({ nom: "Pro", solde: 1873.2, tresorerie: jamais }).body).toBe(
      "Ajouté tout seul sur Pro. Il te reste 1 873,20 €.",
    );
  });

  it("compte à zéro ou en dessous", () => {
    expect(texte({ nom: "Perso", solde: -12.3, tresorerie: jours(0) }).body).toBe(
      "Ajouté tout seul sur Perso, qui est à -12,30 €.",
    );
  });

  it("achat sans compte", () => {
    expect(texte(null).body).toBe("Ajouté tout seul.");
  });
});

describe("notificationAchat avec le rythme de dépense (étape E)", () => {
  it("« à ton rythme » quand le rythme est compté", () => {
    const tresorerie = { ...jours(34), rythme: { etat: "calcule" as const, parJour: 25, total: 2250, jours: 90 } };
    expect(texte({ nom: "Perso", solde: 1476.6, tresorerie }).body).toBe(
      "Ajouté tout seul sur Perso. Il te reste 1 476,60 €, de quoi tenir 34 jours à ton rythme.",
    );
  });

  it("compte récent ou aucune dépense : le texte d'avant", () => {
    for (const rythme of [{ etat: "recent" as const, encore: 3 }, { etat: "aucune" as const, jours: 90 }]) {
      expect(texte({ nom: "Perso", solde: 389.2, tresorerie: { ...jours(19), rythme } }).body).toBe(
        "Ajouté tout seul sur Perso. Il te reste 389,20 €, de quoi tenir 19 jours.",
      );
    }
  });
});

describe("accesBloque", () => {
  const inscription = "2026-10-01T10:00:00Z"; // essai fini le 1er décembre 2026
  const options = { configure: true, aujourdhui: "2026-12-17" };
  const personne = (app_metadata: Record<string, unknown> = {}) => ({ app_metadata, created_at: inscription });
  const actif = { statut: "actif" as const, impaye_depuis: null, acces_jusqu_au: null };

  it("abonné : pas bloqué", () => {
    expect(accesBloque(personne(), actif, options)).toBe(false);
  });

  it("essai fini sans abonnement : bloqué", () => {
    expect(accesBloque(personne(), null, options)).toBe(true);
  });

  it("accès suspendu pour impayé : bloqué", () => {
    expect(accesBloque(personne({ acces_suspendu: true }), actif, options)).toBe(true);
  });

  it("jamais bloqués : admin, gratuit à vie, démo", () => {
    expect(accesBloque(personne({ role: "admin" }), null, options)).toBe(false);
    expect(accesBloque(personne({ gratuit_a_vie: true, acces_suspendu: true }), null, options)).toBe(false);
    expect(accesBloque(personne({ role: "demo" }), null, options)).toBe(false);
  });

  it("GoCardless pas configuré (local, aperçu) : personne n'est bloqué faute d'abonnement", () => {
    expect(accesBloque(personne(), null, { ...options, configure: false })).toBe(false);
  });
});
