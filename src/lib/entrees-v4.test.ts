import { describe, expect, it } from "vitest";
import {
  A_L_ARRIVEE,
  AIDE_CHOIX,
  AIDE_MONTANT,
  ARGENT_RECU,
  bandeEntrees,
  ligneChoix,
  MONTANT_MODIFIABLE,
  QUEL_ARGENT,
  boutonAutreMontant,
  dansLaBande,
  echeanceApres,
  ligneSuivante,
  phraseRecu,
  titreRecu,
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

describe("retouches de l'étape F : « À l'arrivée » et « Ajouter ma paie »", () => {
  it("les deux cartes « À l'arrivée »", () => {
    expect(A_L_ARRIVEE.conseille).toBe("Conseillé pour une paie");
    expect(A_L_ARRIVEE.aideDemander).toBe("TCIF te demande si c'est arrivé. Rien n'est compté avant.");
    expect(A_L_ARRIVEE.aideToutSeul).toBe("Compté d'avance. Pour un paiement sûr, comme GoCardless.");
  });

  it("la bande et sa feuille, avec de vrais chiffres", () => {
    const martin = { ...client, date: "2027-01-05" };
    expect(n(bandeEntrees([paie]).titre)).toBe("Ajouter ma paie");
    expect(n(bandeEntrees([paie]).detail)).toBe("1 550,00 € prévus le 27 déc.");
    expect(n(bandeEntrees([martin]).titre)).toBe("Studio Martin a payé");
    expect(n(bandeEntrees([martin]).detail)).toBe("480,00 € prévus le 5 janv.");
    const deux = bandeEntrees([paie, martin]);
    expect(deux.titre).toBe("Tu as reçu de l'argent ?");
    expect(n(deux.detail + deux.suite)).toBe("Paie, Studio Martin : touche pour choisir");
    expect(bandeEntrees([paie]).suite).toBe("");
    expect(ARGENT_RECU).toBe("Argent reçu");
    expect(QUEL_ARGENT).toBe("Quel argent est arrivé ?");
    expect(AIDE_CHOIX).toBe("Touche l'argent arrivé. Tu pourras changer le montant.");
    expect(ligneChoix(paie)).toBe("Le 27 déc. · sur Perso");
    expect(ligneChoix(martin)).toBe("Le 5 janv. · sur Pro");
    expect(MONTANT_MODIFIABLE).toBe("Montant reçu (tu peux le changer)");
    expect(AIDE_MONTANT).toBe("Heures sup, prime ? Change le montant.");
    expect(titreRecu(paie)).toBe("Paie reçue ?");
    expect(titreRecu(martin)).toBe("Studio Martin a payé ?");
    const AUJ = "2026-12-23";
    expect(phraseRecu(paie, AUJ)).toBe("C'est la paie prévue le 27 décembre. Elle est ajoutée aujourd'hui sur Perso : le 27, TCIF ne te demandera rien.");
    expect(phraseRecu({ ...paie, date: "2026-12-20" }, AUJ)).toBe("C'est la paie prévue le 20 décembre. Elle est ajoutée aujourd'hui sur Perso.");
    expect(phraseRecu({ ...paie, date: AUJ }, AUJ)).toBe("C'est la paie prévue le 23 décembre. Elle est ajoutée aujourd'hui sur Perso.");
    expect(phraseRecu(martin, AUJ)).toBe("C'est le paiement prévu le 5 janvier. Il est ajouté aujourd'hui sur Pro : le 5, TCIF ne te demandera rien.");
    expect(phraseRecu({ ...martin, date: "2027-01-01" }, AUJ)).toContain(": le 1er, TCIF");
    expect(n(ligneSuivante(paie, "2027-01-27"))).toBe("Prochaine paie prévue : 1 550,00 € le 27 janvier.");
    expect(n(ligneSuivante(martin, "2027-02-05"))).toBe("Prochain paiement prévu : 480,00 € le 5 février.");
  });

  it("la bande : à 15 jours ou moins, date passée comprise, sauf le jour de la question", () => {
    const AUJ = "2026-12-23";
    const e = (next_billing_date: string, autres = {}) => ({ sens: "income", confirmer: true, next_billing_date, redemander_le: null, ...autres });
    expect(dansLaBande(e("2027-01-07"), AUJ)).toBe(true); // 15 jours avant
    expect(dansLaBande(e("2027-01-08"), AUJ)).toBe(false); // 16 jours : caché
    expect(dansLaBande(e("2026-12-31"), "2026-12-20")).toBe(true); // paie du 31 versée avant Noël
    expect(dansLaBande(e("2027-01-27"), AUJ)).toBe(false); // juste après l'ajout de la paie
    expect(dansLaBande(e("2026-12-20"), AUJ)).toBe(false); // passée, la carte la pose
    expect(dansLaBande(e("2026-12-20", { redemander_le: "2026-12-24" }), AUJ)).toBe(true); // après « Pas encore »
    expect(dansLaBande(e("2026-12-27", { confirmer: false }), AUJ)).toBe(false); // « Ajouter tout seul »
    expect(dansLaBande(e("2026-12-27", { sens: "expense" }), AUJ)).toBe(false);
  });

  it("la date suivante : la paie ajoutée règle sa date, la suivante vient après", () => {
    const AUJ = "2026-12-23";
    expect(echeanceApres("2026-12-27", "monthly", 27, AUJ)).toBe("2027-01-27"); // en avance
    expect(echeanceApres("2026-12-20", "monthly", 20, AUJ)).toBe("2027-01-20"); // en retard
    expect(echeanceApres(AUJ, "monthly", 23, AUJ)).toBe("2027-01-23"); // le jour même
    expect(echeanceApres("2026-10-23", "monthly", 23, AUJ)).toBe("2027-01-23"); // plusieurs mois sans réponse
    expect(echeanceApres("2026-12-27", "annual", 27, AUJ)).toBe("2027-12-27");
    expect(echeanceApres("2027-01-31", "monthly", 31, "2027-01-25")).toBe("2027-02-28");
  });
});
