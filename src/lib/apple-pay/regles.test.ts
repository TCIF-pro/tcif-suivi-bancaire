import { describe, expect, it } from "vitest";
import {
  choisirCompte,
  empreinte,
  lireMontantIphone,
  motifExact,
  nettoyer,
  signatureAchat,
} from "./regles";

describe("lireMontantIphone", () => {
  it.each([
    ["12,50 €", 12.5],
    ["7,90 €", 7.9], // format réel envoyé par iOS 27.2.1 (étape 6)
    ["1 234,56 €", 1234.56], // espaces insécables, comme l'iPhone en français
    ["12.50", 12.5],
    ["€12,50", 12.5],
    ["12,50 EUR", 12.5],
    ["10 000 €", 10000],
    [12.5, 12.5],
    // Autres formats possibles du champ « Montant » de l'iPhone.
    ["12,50", 12.5], // sans symbole : des euros
    ["12,5 €", 12.5],
    ["12 €", 12],
    ["€ 12,50", 12.5],
    ["EUR 12,50", 12.5],
    ["1\u202f234,56\u00a0€", 1234.56], // espace fine insécable (iOS en français)
  ])("%s → %s €", (envoye, attendu) => {
    expect(lireMontantIphone(envoye)).toBe(attendu);
  });

  it.each([
    ["", "montant"],
    ["0,00 €", "montant"],
    ["abc", "montant"],
    [undefined, "montant"],
    [null, "montant"],
    ["$12.50", "devise"],
    ["12,50 USD", "devise"],
    ["£3", "devise"],
    // Formats ambigus : refusés plutôt que mal lus.
    ["1,234.56", "montant"],
    ["1.234,56 €", "montant"],
    ["12,505 €", "montant"],
    ["+12,50 €", "montant"],
    ["-12,50 €", "inhabituel"],
    ["−12,50 €", "inhabituel"],
    ["10 000,01 €", "inhabituel"],
  ])("%s → refus « %s »", (envoye, raison) => {
    expect(lireMontantIphone(envoye)).toBe(raison);
  });
});

describe("choisirCompte", () => {
  const perso = { id: "perso", name: "Perso", kind: "checking", is_archived: false };
  const pro = { id: "pro", name: "Pro", kind: "checking", is_archived: false };
  const epargne = { id: "epargne", name: "Épargne", kind: "savings", is_archived: false };

  it("garde le compte de la carte, même masqué", () => {
    expect(choisirCompte("pro", [perso, { ...pro, is_archived: true }])).toBe("pro");
  });

  it("carte sans compte : Perso", () => {
    expect(choisirCompte(null, [pro, perso])).toBe("perso");
  });

  it("Perso reconnu sans tenir compte des majuscules ni des espaces", () => {
    expect(choisirCompte(null, [pro, { ...perso, name: " perso " }])).toBe("perso");
  });

  it("Perso masqué, renommé ou supprimé : premier compte courant visible", () => {
    expect(choisirCompte(null, [epargne, { ...perso, is_archived: true }, pro])).toBe("pro");
    expect(choisirCompte(null, [epargne, { ...perso, name: "Courant" }, pro])).toBe("perso");
    expect(choisirCompte(null, [epargne, pro])).toBe("pro");
  });

  it("jamais un compte épargne, même nommé Perso", () => {
    expect(choisirCompte(null, [{ ...epargne, name: "Perso" }, pro])).toBe("pro");
  });

  it("aucun compte courant visible : pas de compte", () => {
    expect(choisirCompte(null, [epargne, { ...pro, is_archived: true }])).toBeNull();
  });
});

describe("empreinte et signature", () => {
  it("SHA-256 en hexadécimal", () => {
    expect(empreinte("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("même achat, majuscules différentes : même signature", () => {
    expect(signatureAchat(12.5, "Boulangerie")).toBe(signatureAchat(12.5, "BOULANGERIE"));
  });

  it("montant ou commerçant différent : signature différente", () => {
    expect(signatureAchat(12.5, "Boulangerie")).not.toBe(signatureAchat(3.2, "Boulangerie"));
    expect(signatureAchat(12.5, "Boulangerie")).not.toBe(signatureAchat(12.5, "Pharmacie"));
  });
});

describe("textes envoyés par l'iPhone", () => {
  it("nettoyer : espaces réduits, 100 caractères au plus, rien si ce n'est pas du texte", () => {
    expect(nettoyer("  Boulangerie   du  Centre ")).toBe("Boulangerie du Centre");
    expect(nettoyer("x".repeat(150))).toHaveLength(100);
    expect(nettoyer(42)).toBe("");
  });

  it("motifExact neutralise les jokers % et _", () => {
    expect(motifExact("100%_bio\\")).toBe("100\\%\\_bio\\\\");
  });
});
