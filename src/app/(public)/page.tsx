import Link from "next/link";
import { redirect } from "next/navigation";
import { etapesEnTexte } from "@/lib/pwa/etapes";
import { createClient } from "@/lib/supabase/server";
import { phrasePrix } from "@/lib/abonnement/regles";
import { genreOperation, metaOperation, montantOperation, type DonneesAccueilV4 } from "@/lib/accueil-v4";
import { BoutonDemo } from "@/components/BoutonDemo";
import { BandeauNavigateurIntegre } from "@/components/NavigateurIntegre";
import { VueAccueilV4 } from "../(app)/dashboard/AccueilV4";

// Page d'accueil publique, en V4 comme la connexion. Déjà connecté : direction l'accueil de l'app.
//
// Règle fixée par Tom : l'aperçu montre de VRAIS écrans de l'app, jamais une
// interface inventée. Il affiche donc l'accueil de l'app lui-même
// (VueAccueilV4), avec des données fictives.

// « Aujourd'hui » de l'aperçu, fixe : les dates restent les mêmes d'un jour à
// l'autre. Perso passe sous zéro le 5 octobre.
const AUJOURDHUI_APERCU = "2026-09-27";

// Opérations fictives, mises en forme par les fonctions mêmes de l'accueil.
const OPERATIONS_APERCU = [
  { id: "boulangerie", label: "Boulangerie", type: "expense", amount: 4.6, source: "apple_pay", occurred_on: "2026-09-27", created_at: "2026-09-27T06:41:00Z", categorie: "Courses" },
  { id: "courses", label: "Supermarché", type: "expense", amount: 62.35, source: "manual", occurred_on: "2026-09-26", created_at: "2026-09-26T16:20:00Z", categorie: "Courses" },
  { id: "client", label: "Studio Martin", type: "income", amount: 850, source: "manual", occurred_on: "2026-09-25", created_at: "2026-09-25T09:05:00Z", categorie: null },
  { id: "electricite", label: "Électricité", type: "expense", amount: 74, source: "subscription", occurred_on: "2026-09-24", created_at: "2026-09-24T05:00:00Z", categorie: "Logement" },
  { id: "essence", label: "Station essence", type: "expense", amount: 58.2, source: "manual", occurred_on: "2026-09-23", created_at: "2026-09-23T17:48:00Z", categorie: "Transport" },
];

const APERCU: DonneesAccueilV4 = {
  comptes: [
    { id: "perso", nom: "Perso", nature: "checking", solde: 180 },
    { id: "pro", nom: "Pro", nature: "checking", solde: 1842.5 },
  ],
  tresorerie: { nom: "Perso", jours: 8, jusquau: "2026-10-05", rythme: null },
  prelevements: [
    { id: "hebergement", nom: "Hébergement web", montant: 12.99, date: "2026-10-01" },
    { id: "compta", nom: "Logiciel de comptabilité", montant: 24, date: "2026-10-03" },
    { id: "assurance", nom: "Assurance pro", montant: 160, date: "2026-10-05" },
  ],
  operations: OPERATIONS_APERCU.map(({ categorie, ...t }) => ({
    id: t.id,
    libelle: t.label,
    montant: montantOperation(t, new Map()),
    meta: metaOperation({ ...t, categorie }, AUJOURDHUI_APERCU),
    metaPc: metaOperation(t, AUJOURDHUI_APERCU),
    categorie,
    genre: genreOperation(t),
  })),
  depenses: {
    total: 1181.9,
    categories: [
      { nom: "Logement", montant: 688.5 },
      { nom: "Courses", montant: 268.9 },
      { nom: "Transport", montant: 131.6 },
      { nom: "Abonnements", montant: 92.9 },
    ],
  },
};

const QUESTIONS = [
  {
    question: "Comment est calculé le nombre de jours ?",
    reponse:
      "TCIF part de ton solde actuel et déroule le calendrier : chaque prélèvement d'abonnement, chaque opération à venir déjà saisie, jusqu'au jour où le solde passe à zéro. Un salaire pas encore saisi n'est pas compté, d'où la mention «\u00a0si rien ne rentre\u00a0» dans les alertes.",
  },
  {
    question: "Je suis indépendant : je peux séparer perso et pro ?",
    reponse:
      "Oui. Chaque compte (perso, pro, livret d'épargne) a son solde, sa trésorerie et ses chiffres du mois. Le tableau de bord les montre côte à côte ou un par un.",
  },
  {
    question: "Ça marche sur téléphone ?",
    reponse:
      `Oui : installe-la sur ton écran d'accueil, elle s'ouvre en plein écran comme une app, avec les notifications d'alerte. Sur iPhone, dans Safari : ${etapesEnTexte("ios").join(" ")} Sur Android, dans Chrome : ${etapesEnTexte("android").join(" ")}`,
  },
  {
    question: "Apple Pay, comment ça marche ?",
    reponse:
      "Sur iPhone seulement, pour les paiements en magasin. Tu installes une fois le raccourci «\u00a0Ajouter à TCIF\u00a0» depuis les Réglages de l'app : 2 minutes. Ensuite, à chaque paiement Apple Pay, ton iPhone envoie à TCIF le montant, le nom du magasin et le nom de la carte, et la dépense s'ajoute toute seule. Le numéro de ta carte et tes identifiants bancaires ne sont jamais transmis.",
  },
];

const SECTION = "mx-auto w-full max-w-6xl px-4 md:px-8";
const TITRE = "text-[28px] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[40px]";
const CARTE = "squircle bg-v4-carte";
/** Une carte blanche, ses lignes séparées par des pointillés (comme dans Réglages). */
const CARTE_LIGNES = `${CARTE} flex flex-col px-5 [&>*+*]:border-t [&>*+*]:border-dashed [&>*+*]:border-v4-trait lg:px-7`;
/** Titre à gauche, contenu à droite sur PC. */
const DEUX_COLONNES = "grid gap-6 md:grid-cols-[1fr_1.4fr] md:gap-10";

/** « Créer un compte », la démo et le prix : en haut, et sur la carte noire du bas. */
function Appel({ prix, surNoir = false }: { prix: string; surNoir?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Link
          href="/inscription"
          className={`v4-appui squircle flex h-[52px] shrink-0 items-center justify-center px-6 text-[15px] font-semibold ${
            surNoir ? "bg-v4-sur-inverse text-v4-inverse" : "bg-v4-inverse text-v4-sur-inverse"
          }`}
        >
          Créer un compte
        </Link>
        <div className="flex flex-col gap-2">
          <BoutonDemo surNoir={surNoir} />
        </div>
      </div>
      <p className={`text-sm ${surNoir ? "text-v4-discret-inverse" : "text-v4-discret"}`}>{prix}</p>
    </div>
  );
}

export default async function PageAccueil() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  // Calculée à chaque affichage : exacte pour qui s'inscrit aujourd'hui.
  const prix = phrasePrix();
  const questions = [
    ...QUESTIONS,
    {
      question: "Combien ça coûte ?",
      reponse: `${prix} Aucun prélèvement pendant l'essai, et tu peux résilier à tout moment. La démo, elle, reste gratuite et sans inscription.`,
    },
  ];

  return (
    <div className="flex flex-col gap-16 pb-16 md:gap-24 md:pb-24">
      {/* Accroche : la promesse et les deux boutons, l'animation dessous sur
          téléphone, à droite sur PC. */}
      <section className={`${SECTION} flex flex-col gap-6 pt-10 md:pt-20`}>
        {/* Navigateur de TikTok, Instagram… : ouvrir la page dans Safari (Chrome) pour installer TCIF. */}
        <BandeauNavigateurIntegre />
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_450px] lg:items-center lg:gap-16">
          <div className="flex flex-col gap-6">
            <h1 className="max-w-xl text-[44px] leading-[1.02] font-semibold tracking-[-0.035em] sm:text-5xl lg:text-[56px]">
              Vois où tu en es, avant ton banquier.
            </h1>
            <p className="max-w-[34rem] text-lg leading-relaxed text-v4-discret">
              TCIF déroule tes prélèvements et tes rentrées à venir, et te donne le nombre de jours
              avant que ton compte touche zéro. Perso et pro, séparément.
            </p>
            <Appel prix={prix} />
          </div>
          {/* Boucle de 8 s, muette, 4:5 : la place est gardée (pas de saut), l'image
              de départ s'affiche tout de suite. « Réduire les animations » : la
              source ne correspond pas, rien n'est chargé, l'image reste. */}
          <div
            role="img"
            aria-label="Un paiement Apple Pay de 23,40 € s'ajoute tout seul dans l'app TCIF : le solde passe à 389,20 €."
            className="squircle aspect-[4/5] w-full overflow-hidden bg-v4-carte md:max-w-[450px]"
          >
            <video
              autoPlay
              muted
              loop
              playsInline
              disablePictureInPicture
              poster="/video/tcif-accueil-animation-cover.jpg"
              aria-hidden="true"
              className="h-full w-full object-cover"
            >
              <source src="/video/tcif-accueil-animation.mp4" type="video/mp4" media="(prefers-reduced-motion: no-preference)" />
            </video>
          </div>
        </div>
      </section>

      {/* L'accueil de l'app, tel quel, avec des données fictives. */}
      <section className={SECTION}>
        <div className={`${DEUX_COLONNES} md:items-end`}>
          <h2 className={TITRE}>Le tableau de bord, tel que tu le verras</h2>
          <p className="max-w-xl text-[17px] leading-relaxed text-v4-discret">
            Le solde de chaque compte, et le nombre de jours avant zéro. En dessous, les
            prochains prélèvements et tes dernières opérations.
          </p>
        </div>
        {/* Rien ne s'y touche ni ne s'y lit au clavier : le texte ci-dessus le décrit. */}
        <div inert className="mt-8 select-none md:mt-12">
          <VueAccueilV4 donnees={APERCU} today={AUJOURDHUI_APERCU} />
        </div>
      </section>

      {/* Apple Pay automatique, bien visible (demande de Tom du 27/12/2026), et
          dit vrai : iPhone seulement, paiements en magasin, 2 minutes. */}
      <section aria-labelledby="apple-pay" className={SECTION}>
        <div className="squircle grid gap-8 bg-v4-inverse p-6 text-v4-sur-inverse md:grid-cols-2 md:items-center md:gap-10 md:p-10">
          <div className="flex flex-col gap-4">
            <span className="v4-etiquette text-v4-discret-inverse">Apple Pay automatique · iPhone</span>
            <h2 id="apple-pay" className={TITRE}>
              Tes achats Apple Pay s&apos;ajoutent tout seuls
            </h2>
            <p className="max-w-xl text-[17px] leading-relaxed text-v4-discret-inverse">
              Tu paies en magasin avec ton iPhone, et TCIF ajoute la dépense : le bon montant et le
              nom du magasin, sans rien taper.
            </p>
          </div>
          <div className="flex flex-col gap-5">
            {/* La notification, au vrai format de l'app (lib/apple-pay/notification.ts). */}
            <div className="squircle-sm flex flex-col gap-1 bg-v4-sur-inverse/10 px-4 py-3.5">
              <span className="v4-etiquette text-[10px] text-v4-discret-inverse">
                <span className="sr-only">Exemple de notification : </span>TCIF · maintenant
              </span>
              <span className="text-[15px] font-semibold">−23,40 € · Supermarché</span>
              <span className="text-sm leading-snug text-v4-discret-inverse">
                Ajouté tout seul sur Perso. Il te reste 389,20 €, de quoi tenir 19 jours.
              </span>
            </div>
            <ul className="flex flex-col text-[15px] leading-relaxed [&>*+*]:border-t [&>*+*]:border-dashed [&>*+*]:border-v4-sur-inverse/20">
              <li className="py-3">
                <span className="font-semibold">iPhone seulement.</span>{" "}
                <span className="text-v4-discret-inverse">Il passe par l&apos;app Raccourcis d&apos;Apple, déjà sur ton iPhone.</span>
              </li>
              <li className="py-3">
                <span className="font-semibold">Paiements en magasin.</span>{" "}
                <span className="text-v4-discret-inverse">
                  Ceux faits avec ton iPhone. La carte physique, les espèces et les virements, tu les
                  ajoutes toi-même.
                </span>
              </li>
              <li className="py-3">
                <span className="font-semibold">2 minutes d&apos;installation.</span>{" "}
                <span className="text-v4-discret-inverse">Une seule fois, depuis les Réglages de l&apos;app.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Ce que fait l'app en plus, dit simplement : pas de fausse interface. */}
      <section className={SECTION}>
        <h2 className={`${TITRE} max-w-2xl`}>Le reste se fait presque tout seul</h2>
        <dl className="mt-8 grid gap-2.5 md:mt-12 md:grid-cols-3 md:gap-4">
          <div className={`${CARTE} p-5 lg:p-7`}>
            <dt className="text-[17px] font-semibold">Abonnements</dt>
            <dd className="mt-2 text-[15px] leading-relaxed text-v4-discret">
              Déclarés une fois, ils s&apos;ajoutent à ton suivi le jour du prélèvement, sans rien
              ressaisir. Tu vois ce qu&apos;ils te coûtent vraiment chaque mois.
            </dd>
          </div>
          <div className={`${CARTE} p-5 lg:p-7`}>
            <dt className="text-[17px] font-semibold">Factures</dt>
            <dd className="mt-2 text-[15px] leading-relaxed text-v4-discret">
              Importe le PDF : le fournisseur, la date et le montant sont lus pour toi. Tu vérifies,
              tu valides, et la dépense est ajoutée.
            </dd>
          </div>
          <div className={`${CARTE} p-5 lg:p-7`}>
            <dt className="text-[17px] font-semibold">Alertes</dt>
            <dd className="mt-2 text-[15px] leading-relaxed text-v4-discret">
              Une notification quand un compte passe sous 10 jours de trésorerie, et un rappel si tu
              n&apos;as rien noté depuis une semaine. Chacune se coupe dans les réglages.
            </dd>
          </div>
        </dl>
      </section>

      {/* Ce que TCIF ne fait pas : les vraies inquiétudes d'une app d'argent. */}
      <section className={`${SECTION} ${DEUX_COLONNES}`}>
        <h2 className={TITRE}>Ce que TCIF ne fait pas</h2>
        <ul className={`${CARTE_LIGNES} text-[17px] leading-relaxed`}>
          <li className="py-4 lg:py-5">
            <span className="font-semibold">Se connecter à ta banque.</span>{" "}
            <span className="text-v4-discret">Aucun identifiant bancaire demandé, jamais.</span>
          </li>
          <li className="py-4 lg:py-5">
            <span className="font-semibold">Revendre tes données.</span>{" "}
            <span className="text-v4-discret">Elles restent à Paris, et elles sont à toi.</span>
          </li>
          <li className="py-4 lg:py-5">
            <span className="font-semibold">Te montrer de la pub.</span>{" "}
            <span className="text-v4-discret">{"Ni bannière, ni «\u00a0offre partenaire\u00a0»."}</span>
          </li>
        </ul>
      </section>

      {/* Questions fréquentes : une réponse ouverte à la fois (même `name`). */}
      <section className={`${SECTION} ${DEUX_COLONNES}`}>
        <h2 className={TITRE}>Questions fréquentes</h2>
        <div className={CARTE_LIGNES}>
          {questions.map((q) => (
            <details key={q.question} name="questions" className="group">
              <summary className="v4-appui flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-semibold [&::-webkit-details-marker]:hidden">
                {q.question}
                <svg width="13" height="8" viewBox="0 0 13 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-v4-discret transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none">
                  <path d="M1.5 1.5l5 5 5-5" />
                </svg>
              </summary>
              <p className="pb-5 text-[15px] leading-relaxed text-v4-discret">{q.reponse}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Dernier appel */}
      <section className={SECTION}>
        <div className="squircle flex flex-col gap-6 bg-v4-inverse p-6 text-v4-sur-inverse md:flex-row md:items-center md:justify-between md:p-10">
          <p className="max-w-md text-[26px] leading-tight font-semibold tracking-[-0.02em] sm:text-[32px]">
            Ta prochaine fin de mois, tu la verras venir.
          </p>
          <Appel prix={prix} surNoir />
        </div>
      </section>
    </div>
  );
}
