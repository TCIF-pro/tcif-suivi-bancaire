import { addDaysToDateString, ajouterMoisJourFixe, daysBetween } from "@/lib/dates";
import { jourDe, nextOccurrence, type SubscriptionFrequency } from "@/lib/subscriptions/compute";

// Garde-fou en nombre d'itérations : évite toute boucle infinie si jamais une
// entrée était malformée. Grâce au saut d'années (plus bas), un calcul normal
// n'en fait que quelques centaines, même pour une rupture dans 500 ans.
const MAX_ITERATIONS = 100_000;

// Au-delà de l'an 9999, une date ne s'écrit plus AAAA-MM-JJ et JavaScript ne
// sait plus la manipuler. Seul un solde démesuré face à des prélèvements
// minuscules y arrive : on donne alors un nombre de jours approché, sans date.
const DERNIERE_ANNEE_CALCULABLE = 9999;

// Durée moyenne d'une année (années bissextiles comprises), en jours.
const JOURS_PAR_AN = 365.2425;

// Les montants sont convertis en centimes (nombres entiers) le temps du
// calcul. En euros à virgule, 0,1 + 0,2 ne vaut pas exactement 0,3 : sur des
// milliers de prélèvements, ces écarts s'additionneraient et pourraient
// décaler d'un prélèvement le moment où le solde touche zéro pile.
const enCentimes = (euros: number) => Math.round(euros * 100);

export interface RunwaySubscriptionInput {
  id: string;
  amount: number;
  frequency: SubscriptionFrequency;
  nextBillingDate: string;
  // Jour de prélèvement d'origine (voir nextOccurrence). À défaut, celui de
  // nextBillingDate.
  jourPrelevement?: number | null;
  // Abonnement « Entrée » (migration 0035) : l'argent arrive au lieu de
  // partir. Absent : une dépense, comme tous les abonnements jusqu'ici.
  sens?: "expense" | "income";
}

// Une transaction datée dans le futur : elle ne se produit qu'UNE fois, à sa
// date, contrairement à un abonnement qui revient. `amount` est signé —
// négatif pour une dépense, positif pour un revenu — parce qu'un salaire à
// venir doit repousser la rupture de trésorerie, pas la rapprocher.
export interface RunwayOneOffInput {
  id: string;
  amount: number;
  date: string;
}

export interface RunwayResult {
  currentBalance: number;
  // Date à laquelle le solde atteint zéro. `null` si le solde ne baisse
  // jamais, ou (cas extrême) si elle tombe après l'an 9999.
  zeroDate: string | null;
  // Nombre de jours avant la rupture. `null` seulement si le solde ne baisse
  // jamais.
  daysRemaining: number | null;
  // Aucun prélèvement ne vient jamais faire baisser le solde (pas
  // d'abonnement actif, et les opérations à venir ne suffisent pas à le
  // vider) : la trésorerie est infinie.
  jamaisAZero: boolean;
}

// Un événement de la simulation : un montant signé à une date donnée, et la
// date de sa prochaine occurrence — `null` pour un événement ponctuel, qui
// disparaît après s'être produit.
interface Evenement {
  date: string;
  delta: number;
  frequence: SubscriptionFrequency | null;
  // Jour de prélèvement visé, pour les abonnements.
  jour: number;
}

function suivante(e: Evenement): string | null {
  return e.frequence === null ? null : nextOccurrence(e.date, e.frequence, e.jour);
}

// Simule chronologiquement ce qui va toucher le compte — prélèvements des
// abonnements actifs ET transactions déjà saisies mais datées dans le futur —
// à partir du solde actuel, jusqu'à ce que le solde atteigne zéro, aussi loin
// que ce soit.
//
// Avant, la simulation s'arrêtait à 24 mois et la carte affichait « Aucune
// rupture en vue » au-delà, sans chiffre. Elle va désormais jusqu'au bout,
// grâce au saut d'années expliqué plus bas.
//
// `depenseParJour` (rythme de dépense, chantier 8, étape E) : ce que la
// personne dépense en moyenne par jour (runway/rythme.ts), retiré du solde
// chaque jour à partir de demain, en plus des prélèvements et des opérations
// à venir ; un jour de prélèvement, la dépense moyenne passe avant. 0 ou
// absent : le calcul d'avant, à l'identique (empreinte de 3 000 situations
// dans compute.test.ts).
export function computeRunway(
  currentBalance: number,
  today: string,
  subscriptions: RunwaySubscriptionInput[],
  oneOffs: RunwayOneOffInput[] = [],
  depenseParJour = 0,
): RunwayResult {
  if (currentBalance <= 0) {
    return { currentBalance, zeroDate: today, daysRemaining: 0, jamaisAZero: false };
  }

  const infini: RunwayResult = {
    currentBalance,
    zeroDate: null,
    daysRemaining: null,
    jamaisAZero: true,
  };

  let restants: Evenement[] = [
    ...subscriptions.map((s) => ({
      date: s.nextBillingDate,
      delta: s.sens === "income" ? enCentimes(s.amount) : -enCentimes(s.amount),
      frequence: s.frequency,
      jour: s.jourPrelevement ?? jourDe(s.nextBillingDate),
    })),
    ...oneOffs.map((o) => ({ date: o.date, delta: enCentimes(o.amount), frequence: null, jour: jourDe(o.date) })),
  ];

  // Ce que prélèvent les abonnements sur une année complète : 12 prélèvements
  // pour un mensuel, 1 pour un annuel. C'est aussi le plus que le solde peut
  // perdre en un an, puisque les entrées ne font que le remonter.
  const parAn = (s: RunwaySubscriptionInput) => enCentimes(s.amount) * (s.frequency === "monthly" ? 12 : 1);
  const depensesAnnuelles = subscriptions.reduce((total, s) => (s.sens === "income" ? total : total + parAn(s)), 0);
  // Ce qu'ils font perdre en un an, entrées déduites : c'est ce qui fait
  // baisser le solde année après année, une fois les opérations ponctuelles
  // passées. Sans entrée, les deux nombres sont égaux.
  const avecEntrees = subscriptions.some((s) => s.sens === "income");
  const coutAnnuel = depensesAnnuelles - subscriptions.reduce((total, s) => (s.sens === "income" ? total + parAn(s) : total), 0);
  // Voir « Les entrées couvrent les dépenses », plus bas.
  let horizon: string | null = null;

  let balance = enCentimes(currentBalance);

  // Rythme de dépense, en centimes par jour, et le dernier jour dont il est
  // déjà retiré : aujourd'hui, dont les dépenses sont déjà dans le solde.
  const parJour = enCentimes(depenseParJour);
  let jour = today;
  // Plus aucun prélèvement ni opération à venir : la dépense moyenne seule
  // finit de vider le compte.
  const videParRythme = (): RunwayResult => {
    const jours = daysBetween(today, jour) + Math.ceil(balance / parJour);
    return {
      currentBalance,
      zeroDate: jours <= daysBetween(today, `${DERNIERE_ANNEE_CALCULABLE}-12-31`) ? addDaysToDateString(today, jours) : null,
      daysRemaining: jours,
      jamaisAZero: false,
    };
  };

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    // Plus rien ne fait baisser le solde : il ne sera jamais à zéro.
    if (parJour === 0 && !restants.some((e) => e.delta < 0)) {
      return infini;
    }
    if (restants.length === 0) return videParRythme();
    const queDesAbonnements = restants.every((e) => e.frequence !== null);

    // --- Les entrées couvrent les dépenses ------------------------------
    //
    // Il ne reste que des abonnements, et ils rapportent sur un an au moins
    // ce qu'ils coûtent : le solde ne baisse plus d'une année sur l'autre.
    // Une fois le dernier commencé, s'il tient 4 ans (un cycle complet du
    // calendrier, 29 février compris) sans toucher zéro, il n'y touchera
    // jamais. Impossible sans abonnement « Entrée ». Avec un rythme, il
    // compte sur les 4 ans (1 461 jours).
    if (4 * coutAnnuel + 1461 * parJour <= 0 && queDesAbonnements && horizon === null) {
      const leDernier = restants.reduce((a, b) => (a.date > b.date ? a : b));
      horizon = ajouterMoisJourFixe(leDernier.date, 48, leDernier.jour);
    }

    // --- Saut d'années ---------------------------------------------------
    //
    // Une fois les opérations ponctuelles passées, il ne reste que des
    // abonnements : chaque année coûte exactement `coutAnnuel`. Plutôt que de
    // simuler des milliers de prélèvements identiques, on saute d'un coup
    // autant d'années entières que le solde le permet, en gardant au moins
    // une année de marge, puis on reprend prélèvement par prélèvement pour
    // trouver le jour exact.
    //
    // Condition : il ne reste que des abonnements. Chaque échéance vise son
    // jour de prélèvement, ramené à la fin des mois courts : sauter 12 × n
    // mois d'un coup tombe donc exactement sur la même date que les avancer
    // un par un.
    //
    // Avec des entrées, la marge d'une année se compte en dépenses seules
    // (une entrée de décembre ne rattrape pas un trou de janvier), et chaque
    // abonnement doit avoir commencé : sauter des années compterait sinon des
    // entrées qui ne sont pas encore arrivées.
    //
    // Avec un rythme, une année coûte en plus 365 ou 366 jours de dépense
    // moyenne : la marge et le nombre d'années se comptent sur 366, le plus
    // qu'une année puisse coûter, puis on retire les jours réels.
    //
    // ponytail: entrées presque égales aux dépenses (écart sous ~0,4 % des
    // dépenses) et solde sous une année de dépenses : le pas à pas peut buter
    // sur MAX_ITERATIONS et répondre « jamais à zéro » pour une rupture à plus
    // de 250 ans. Mesurer le vrai creux d'une année si un jour ça compte.
    const sautPossible = coutAnnuel + 365 * parJour > 0 && queDesAbonnements;
    if (sautPossible) {
      const annees = Math.floor((balance - (depensesAnnuelles + 366 * parJour)) / (coutAnnuel + 366 * parJour));
      const plusProche = restants.reduce((a, b) => (a.date < b.date ? a : b));
      const tousCommences =
        !avecEntrees ||
        restants.every((e) => ajouterMoisJourFixe(e.date, e.frequence === "monthly" ? -1 : -12, e.jour) < plusProche.date);
      if (annees >= 1 && tousCommences) {
        if (Number(plusProche.date.slice(0, 4)) + annees > DERNIERE_ANNEE_CALCULABLE) {
          // Cas extrême : on estime la fin à partir du rythme annuel.
          return {
            currentBalance,
            zeroDate: null,
            daysRemaining: Math.round(
              daysBetween(today, plusProche.date) + (balance / (coutAnnuel + parJour * JOURS_PAR_AN)) * JOURS_PAR_AN,
            ),
            jamaisAZero: false,
          };
        }
        balance -= annees * coutAnnuel;
        restants = restants.map((e) => ({
          ...e,
          date: ajouterMoisJourFixe(e.date, annees * 12, e.jour),
        }));
        if (parJour > 0) {
          const apres = ajouterMoisJourFixe(jour, annees * 12, jourDe(jour));
          balance -= daysBetween(jour, apres) * parJour;
          jour = apres;
        }
      }
    }

    // --- Pas à pas : le prochain événement ------------------------------
    restants.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const prochain = restants[0];
    // La dépense moyenne de chaque jour d'ici là, le sien compris.
    if (parJour > 0 && prochain.date > jour) {
      const jours = daysBetween(jour, prochain.date);
      if (balance - jours * parJour <= 0) return videParRythme();
      balance -= jours * parJour;
      jour = prochain.date;
    }
    if (horizon !== null && prochain.date >= horizon) {
      return infini;
    }

    balance += prochain.delta;

    if (balance <= 0) {
      return {
        currentBalance,
        zeroDate: prochain.date,
        daysRemaining: daysBetween(today, prochain.date),
        jamaisAZero: false,
      };
    }

    // Un abonnement repart à sa prochaine échéance ; une transaction ponctuelle
    // sort de la simulation, elle ne se reproduira pas.
    const dateSuivante = suivante(prochain);
    if (dateSuivante === null) {
      restants = restants.slice(1);
    } else {
      prochain.date = dateSuivante;
    }
  }

  // Jamais atteint pour des entrées normales (voir MAX_ITERATIONS). Faute de
  // mieux, on retombe sur « pas de rupture calculée ».
  return infini;
}
