import { describe, expect, it } from "vitest";
import {
  boutonAutreMontant,
  detailEntree,
  enAttente,
  enAttenteDepuis,
  ligneGroupe,
  metaAVenir,
  notificationEntrees,
  phraseAutreMontant,
  questionDue,
  questionEntree,
  titreGroupe,
} from "./entrees-v4";

// Les textes validés par Tom le 23/12/2026, mot pour mot (espaces insécables
// dans les montants :  ).
const paie = { id: "p", nom: "Paie", montant: 1550, date: "2026-12-27", compte: "Perso" };
const client = { id: "c", nom: "Studio Martin", montant: 480, date: "2027-01-10", compte: "Pro" };
const n = (texte: string) => texte.replace(/ /g, " ");

describe("textes « Tu as bien reçu ta paie ? »", () => {
  it("la question, la date et la phrase d'attente", () => {
    expect(n(questionEntree(paie))).toBe("Tu as bien reçu ta paie de 1 550,00 € ?");
    expect(n(questionEntree({ nom: "Salaire Mairie", montant: 1550 }))).toBe("Tu as bien reçu ta paie de 1 550,00 € ?");
    expect(n(questionEntree(client))).toBe("Tu as bien reçu les 480,00 € de Studio Martin ?");
    expect(detailEntree(paie)).toBe(
      "Date prévue : 27 décembre, sur Perso. Tant que tu n'as pas répondu, cet argent n'est pas compté dans tes jours restants.",
    );
    expect(detailEntree({ date: "2027-01-01", compte: "Pro" }).startsWith("Date prévue : 1er janvier, sur Pro.")).toBe(true);
  });

  it("la carte groupée, l'autre montant, la liste et « À venir »", () => {
    expect(titreGroupe(2)).toBe("2 entrées à confirmer");
    expect(n(ligneGroupe(paie))).toBe("Paie · 1 550,00 € · le 27 déc.");
    expect(n(ligneGroupe(client))).toBe("Studio Martin · 480,00 € · le 10 janv.");
    expect(n(phraseAutreMontant(1550))).toBe("Prévu : 1 550,00 €. L'abonnement garde ce montant pour les mois suivants.");
    expect(n(boutonAutreMontant(1720))).toBe("Ajouter 1 720,00 €");
    expect(boutonAutreMontant(0)).toBe("Ajouter");
    expect(enAttenteDepuis("2026-12-27")).toBe("En attente depuis le 27 décembre.");
    expect(metaAVenir("2027-01-27")).toBe("À confirmer · le 27 janv.");
  });

  it("la notification", () => {
    const url = "https://app.exemple.fr/dashboard";
    expect(n(notificationEntrees([paie], url).body)).toBe("Ta paie de 1 550,00 € devait arriver aujourd'hui sur Perso. Tu l'as reçue ?");
    expect(n(notificationEntrees([client], url).body)).toBe("Les 480,00 € de Studio Martin devaient arriver aujourd'hui sur Pro. Tu les as reçus ?");
    expect(n(notificationEntrees([paie, client], url).body)).toBe("2 entrées devaient arriver aujourd'hui (2 030,00 €). Tu les as reçues ?");
    expect(notificationEntrees([paie], url)).toMatchObject({ title: "Argent à confirmer", url });
  });
});

describe("quand la question est posée", () => {
  const ligne = { sens: "income", confirmer: true, next_billing_date: "2026-12-27", redemander_le: null };
  it("due le jour prévu, pas avant ; « Pas encore » la cache jusqu'au lendemain", () => {
    expect(questionDue(ligne, "2026-12-26")).toBe(false);
    expect(questionDue(ligne, "2026-12-27")).toBe(true);
    expect(questionDue({ ...ligne, redemander_le: "2026-12-28" }, "2026-12-27")).toBe(false);
    expect(questionDue({ ...ligne, redemander_le: "2026-12-28" }, "2026-12-28")).toBe(true);
    // Toujours en attente pour la liste, même après « Pas encore ».
    expect(enAttente(ligne, "2026-12-27")).toBe(true);
  });
  it("jamais pour une dépense ni pour une entrée « Ajouter tout seul »", () => {
    expect(questionDue({ ...ligne, sens: "expense" }, "2026-12-27")).toBe(false);
    expect(questionDue({ ...ligne, confirmer: false }, "2026-12-27")).toBe(false);
    expect(enAttente({ ...ligne, confirmer: false }, "2026-12-27")).toBe(false);
  });
});
