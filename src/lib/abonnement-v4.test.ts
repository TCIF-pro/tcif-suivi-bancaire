import { describe, expect, it } from "vitest";
import {
  accesJusquAuImpaye,
  AIDE_RELANCE,
  AIDE_RIB,
  bandeauEssai,
  bandeauImpaye,
  blocAbonnementV4,
  ecranAbonnementV4,
  etatBlocAbonnement,
  FORMULE,
  RESILIER,
} from "./abonnement-v4";

// Les textes validés par Tom le 23/12/2026, mot pour mot (espaces insécables
// remises en espaces normales pour la lecture).
const lu = (texte: string | null) => texte?.replace(/ /g, " ") ?? null;

describe("dates de l'impayé", () => {
  it("accès jusqu'à la veille de la pause (7 jours après le premier impayé)", () => {
    expect(accesJusquAuImpaye("2026-12-18")).toBe("2026-12-24");
  });
});

describe("écran d'abonnement", () => {
  it("aides et formule", () => {
    expect(AIDE_RIB).toBe(
      "Tu donnes ton RIB sur la page sécurisée de GoCardless, notre partenaire de paiement. TCIF ne voit jamais ton RIB en entier.",
    );
    expect(lu(AIDE_RELANCE)).toBe(
      "Vérifie qu'il y a assez d'argent sur ton compte : on représente le prélèvement de 3,99 € à ta banque, sur le même RIB.",
    );
    expect(FORMULE.phrase).toBe("Sans engagement. Tu arrêtes quand tu veux, depuis Réglages.");
  });

  it("cas 1 : essai en cours, date connue", () => {
    const e = ecranAbonnementV4("essai", { jours: 12, premier: "2027-02-01" });
    expect(e.titre).toBe("Ajoute ton RIB pour la suite");
    expect(e.phrase).toBe("Ton essai gratuit dure encore 12 jours. Rien à payer aujourd'hui.");
    expect(e.date).toBe("Premier prélèvement le 1er février 2027, à la fin de ton essai.");
    expect(e.bouton).toBe("Ajouter mon RIB");
    expect(e.aide).toBe(AIDE_RIB);
    expect(e.retour).toBe("Plus tard, revenir à l'app");
    expect(e.encadre).toBeNull();
  });

  it("cas 1 : moins de 7 jours, 1 jour", () => {
    const e = ecranAbonnementV4("essai", { jours: 1, premier: null });
    expect(e.phrase).toBe("Ton essai gratuit dure encore 1 jour. Rien à payer aujourd'hui.");
    expect(e.date).toBe("Premier prélèvement d'ici quelques jours. Tu reçois la date exacte par email.");
  });

  it("cas 2 : essai fini", () => {
    const e = ecranAbonnementV4("fini");
    expect(e.titre).toBe("Ton essai gratuit est fini. Tu continues ?");
    expect(e.phrase).toBe("Tes comptes et tes opérations sont gardés. Ajoute ton RIB pour les retrouver.");
    expect(e.date).toBe("Premier prélèvement d'ici quelques jours, puis chaque mois. Tu reçois la date exacte par email.");
    expect(lu(e.bouton)).toBe("Continuer pour 3,99 € / mois");
    expect(e.retour).toBeNull();
  });

  it("cas 3 : abonnement terminé", () => {
    const e = ecranAbonnementV4("termine");
    expect(e.titre).toBe("Ton abonnement est terminé. Tu reviens ?");
    expect(e.phrase).toBe("Tes comptes et tes opérations sont gardés. Ajoute ton RIB pour les retrouver.");
    expect(lu(e.bouton)).toBe("Reprendre pour 3,99 € / mois");
  });

  it("cas 4 : c'est fait", () => {
    const e = ecranAbonnementV4("signe");
    expect(e.titre).toBe("C'est fait, merci !");
    expect(e.phrase).toBe("Ton abonnement s'active. Ça prend quelques secondes.");
    expect(e.bouton).toBe("Ouvrir l'app");
    expect(e.action).toBe("ouvrir");
    expect(e.formule).toBe(false);
  });

  it("cas 5 : prélèvement raté", () => {
    const e = ecranAbonnementV4("paiement", { accesJusquAu: "2026-12-24" });
    expect(e.encadre).toEqual({
      gras: "Ton dernier prélèvement n'est pas passé.",
      suite: "Pas de panique, ça arrive. Tu as encore accès à l'app jusqu'au 24 décembre 2026.",
    });
    expect(e.titre).toBe("On règle ça en 1 minute ?");
    expect(e.bouton).toBe("Relancer le paiement");
    expect(e.action).toBe("relance");
    expect(e.aide).toBe(AIDE_RELANCE);
    expect(e.retour).toBe("Revenir à l'app");
  });

  it("cas 6 : la banque refuse", () => {
    const e = ecranAbonnementV4("mandat", { accesJusquAu: "2026-12-24" });
    expect(e.encadre).toEqual({
      gras: "Ta banque n'accepte plus le prélèvement sur ce RIB (compte fermé, opposition…).",
      suite: "Tu as encore accès à l'app jusqu'au 24 décembre 2026.",
    });
    expect(e.bouton).toBe("Donner un nouveau RIB");
    expect(e.action).toBe("rib");
    expect(e.aide).toBe(AIDE_RIB);
    expect(e.retour).toBe("Revenir à l'app");
  });

  it("cas 7 : accès en pause, les deux raisons", () => {
    const p = ecranAbonnementV4("pause-paiement");
    expect(p.encadre).toEqual({
      gras: "Ton accès à l'app est en pause.",
      suite: "Tes données sont intactes : tout revient dès que c'est réglé.",
    });
    expect(p.titre).toBe("On règle ça en 1 minute ?");
    expect(p.phrase).toBe("Ton dernier prélèvement n'est pas passé.");
    expect([p.bouton, p.action, p.aide, p.retour]).toEqual(["Relancer le paiement", "relance", AIDE_RELANCE, null]);
    const m = ecranAbonnementV4("pause-mandat");
    expect(m.phrase).toBe("Ta banque n'accepte plus le prélèvement sur ce RIB.");
    expect([m.bouton, m.action, m.aide, m.retour]).toEqual(["Donner un nouveau RIB", "rib", AIDE_RIB, null]);
  });
});

describe("bandeaux", () => {
  it("essai", () => {
    expect(bandeauEssai(12)).toBe("Essai gratuit : encore 12 jours.");
    expect(bandeauEssai(1)).toBe("Essai gratuit : dernier jour.");
  });

  it("impayé", () => {
    expect(bandeauImpaye("paiement", "2026-12-18")).toBe("Ton dernier prélèvement n'est pas passé. Accès jusqu'au 24 décembre 2026.");
    expect(bandeauImpaye("mandat", "2026-12-18")).toBe("Ta banque n'accepte plus ton prélèvement. Accès jusqu'au 24 décembre 2026.");
  });
});

describe("bloc Abonnement des Réglages", () => {
  it("choix de l'état", () => {
    const sans = { enEssai: true, vientDeSigner: false };
    expect(etatBlocAbonnement(null, sans)).toBe("essai");
    expect(etatBlocAbonnement(null, { ...sans, enEssai: false })).toBe("fini");
    expect(etatBlocAbonnement(null, { ...sans, vientDeSigner: true })).toBe("signe");
    expect(etatBlocAbonnement({ statut: "actif", impaye_depuis: null }, { ...sans, vientDeSigner: true })).toBe("actif");
    expect(etatBlocAbonnement({ statut: "en_retard", impaye_depuis: "2026-12-18" }, sans)).toBe("paiement");
    expect(etatBlocAbonnement({ statut: "annule", impaye_depuis: "2026-12-18" }, sans)).toBe("mandat");
    expect(etatBlocAbonnement({ statut: "annule", impaye_depuis: null }, sans)).toBe("resilie");
  });

  it("textes", () => {
    const essai = blocAbonnementV4("essai", { jours: 12, premier: "2027-02-01" });
    expect([essai.texte, essai.date, essai.bouton]).toEqual([
      "Essai gratuit : encore 12 jours. Rien à payer aujourd'hui.",
      "Premier prélèvement le 1er février 2027, à la fin de ton essai.",
      "Ajouter mon RIB",
    ]);
    expect(lu(blocAbonnementV4("actif", { premier: "2027-02-01" }).texte)).toBe(
      "Actif · 3,99 € / mois. Premier prélèvement le 1er février 2027, à la fin de ton essai.",
    );
    expect(lu(blocAbonnementV4("actif").texte)).toBe("Actif · 3,99 € / mois, prélevés sur ton RIB.");
    const paiement = blocAbonnementV4("paiement");
    expect([paiement.texte, paiement.bouton, paiement.aide, paiement.resiliable]).toEqual([
      "Ton dernier prélèvement n'est pas passé.",
      "Relancer le paiement",
      AIDE_RELANCE,
      true,
    ]);
    const mandat = blocAbonnementV4("mandat");
    expect([mandat.texte, mandat.bouton, mandat.resiliable]).toEqual([
      "Ta banque n'accepte plus le prélèvement sur ce RIB.",
      "Donner un nouveau RIB",
      false,
    ]);
    const resilie = blocAbonnementV4("resilie", { accesJusquAu: "2027-01-14" });
    expect([resilie.texte, lu(resilie.bouton)]).toEqual(["Résilié. Tu gardes l'accès jusqu'au 14 janvier 2027.", "Reprendre pour 3,99 € / mois"]);
    expect(blocAbonnementV4("signe").texte).toBe("C'est fait, merci ! Ton abonnement s'active dans quelques secondes.");
    expect(RESILIER.phrase).toBe(
      "Plus aucun prélèvement. Si tu as déjà payé ce mois-ci, tu gardes l'accès jusqu'à la fin du mois payé. Sinon, l'accès s'arrête tout de suite.",
    );
  });
});
