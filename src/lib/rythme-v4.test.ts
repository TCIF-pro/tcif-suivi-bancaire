import { describe, expect, it } from "vitest";
import { enTexte, ligneAccueil, ligneMoyenne, phraseReglages, rythmeDemande, type RythmeCompte } from "./rythme-v4";

// Les textes validés par Tom le 23/12/2026, mot pour mot (espaces insécables
// des montants remises en espaces normales pour la lecture).
const lu = (morceaux: Parameters<typeof enTexte>[0]) => enTexte(morceaux).replace(/ /g, " ");

const perso: RythmeCompte = { nom: "Perso", rythme: { etat: "calcule", parJour: 25, total: 2250, jours: 90 } };
const pro: RythmeCompte = { nom: "Pro", rythme: { etat: "calcule", parJour: 12.4, total: 1116, jours: 90 } };
const proRecent: RythmeCompte = { nom: "Pro", rythme: { etat: "recent", encore: 9 } };

describe("phraseReglages", () => {
  it("allumé, 1 compte", () => {
    expect(lu(phraseReglages([perso], true))).toBe(
      "Tu dépenses en moyenne 25,00 € par jour sur Perso. On retire ce montant chaque jour de ton solde pour estimer combien de temps tu tiens.",
    );
  });

  it("allumé, 2 comptes", () => {
    expect(lu(phraseReglages([perso, pro], true))).toBe(
      "Tu dépenses en moyenne 25,00 € par jour sur Perso et 12,40 € par jour sur Pro. On retire ces montants chaque jour de ton solde pour estimer combien de temps tu tiens.",
    );
  });

  it("éteint", () => {
    expect(lu(phraseReglages([perso], false))).toBe(
      "Tu dépenses en moyenne 25,00 € par jour sur Perso. Allumé, on retire ce montant chaque jour de ton solde pour estimer combien de temps tu tiens.",
    );
  });

  it("compte trop récent", () => {
    expect(lu(phraseReglages([proRecent], true))).toBe("Pas encore assez de recul pour calculer ton rythme sur Pro (encore 9 jours).");
    expect(lu(phraseReglages([{ nom: "Pro", rythme: { etat: "recent", encore: 1 } }], true))).toBe(
      "Pas encore assez de recul pour calculer ton rythme sur Pro (encore 1 jour).",
    );
  });

  it("un compte calculé, l'autre récent", () => {
    expect(lu(phraseReglages([perso, proRecent], true))).toBe(
      "Tu dépenses en moyenne 25,00 € par jour sur Perso. Sur Pro, pas encore assez de recul (encore 9 jours). On retire ce montant chaque jour de ton solde pour estimer combien de temps tu tiens.",
    );
  });

  it("aucune dépense en 90 jours", () => {
    expect(lu(phraseReglages([{ nom: "Perso", rythme: { etat: "aucune", jours: 90 } }], true))).toBe(
      "Aucune dépense sur Perso ces 90 derniers jours : rien à retirer pour l'instant.",
    );
  });

  it("trois comptes, et aucun compte courant", () => {
    expect(lu(phraseReglages([perso, pro, { nom: "Joint", rythme: { etat: "calcule", parJour: 3.1, total: 279, jours: 90 } }], true))).toMatch(
      /^Tu dépenses en moyenne 25,00 € par jour sur Perso, 12,40 € par jour sur Pro et 3,10 € par jour sur Joint\. On retire ces montants/,
    );
    expect(lu(phraseReglages([], true))).toBe("Les jours restants tiennent compte de ce que tu dépenses en moyenne chaque jour.");
  });

  it("le montant reste à part, pour « Cacher les montants »", () => {
    expect(phraseReglages([perso], true)).toContain(25);
  });
});

describe("ligneAccueil et ligneMoyenne", () => {
  it("sous « Jours restants »", () => {
    expect(lu(ligneAccueil(perso.rythme))).toBe("Prélèvements + tes dépenses habituelles (25,00 €/jour)");
    expect(lu(ligneAccueil(proRecent.rythme))).toBe("Pas encore assez de recul pour ton rythme (encore 9 jours)");
    expect(lu(ligneAccueil({ etat: "aucune", jours: 90 }))).toBe("Prélèvements seulement : aucune dépense ces 90 derniers jours");
  });

  it("dans la feuille « Comment ça marche ? »", () => {
    expect(lu(ligneMoyenne(perso))).toBe("Sur Perso : 2 250,00 € dépensés en 90 jours, soit 25,00 € par jour.");
    expect(lu(ligneMoyenne(proRecent))).toBe("Sur Pro : pas encore assez de recul (encore 9 jours).");
  });
});

describe("rythmeDemande", () => {
  const v4 = { app_metadata: { interface_v4: true } };
  it("seulement V4 et interrupteur allumé", () => {
    expect(rythmeDemande(v4, true)).toBe(true);
    expect(rythmeDemande(v4, false)).toBe(false);
    expect(rythmeDemande(v4, null)).toBe(false);
    expect(rythmeDemande({ app_metadata: {} }, true)).toBe(false);
    expect(rythmeDemande(null, true)).toBe(false);
  });
});
