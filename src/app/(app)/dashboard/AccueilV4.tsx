import Link from "next/link";
import { comptesV4, createClient } from "@/lib/supabase/server";
import { todayDateString } from "@/lib/dates";
import { chargerAccueilV4, dateCourte, type DonneesAccueilV4, type GenreOperation } from "@/lib/accueil-v4";
import { ChiffresQuiRoulent, MontantV4 } from "@/components/v4/MontantV4";
import { montantV4 } from "@/lib/montant-v4";
import { ligneAccueil, rythmeDemande } from "@/lib/rythme-v4";
import { Bloc, EcranDeChargement } from "@/components/Squelette";
import { BoutonAjout } from "../components/AjoutV4";
import { FeuilleRythme, LigneRythme } from "../components/RythmeV4";
import { BandeEntreesV4, CarteEntreesV4 } from "../components/EntreesV4";
import { dansLaBande, echeanceApres, questionDue, type EntreeAttendue, type EntreeEnAvance } from "@/lib/entrees-v4";

// Accueil de la V4 (chantier 3), affiché par dashboard/page.tsx. Une seule page pour toutes les largeurs (maquettes « Accueil »
// et « PC 1 ») :
// - téléphone : soldes qui glissent, jours restants et gros bouton,
//   prélèvements, dernières opérations ;
// - 768 px : mêmes blocs les uns sous les autres, sans le gros bouton (le
//   menu de gauche a le sien), plus « Dépensé en décembre » ;
// - 1024 px : trois colonnes, comme la maquette PC.
// Les cartes montent l'une après l'autre (--rang), les chiffres roulent, les
// barres se remplissent ; tout reste immobile si l'appareil demande moins
// d'animations.

const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

// Caractères d'un montant, signe compris (« −1 250,00 » : 9). Sur téléphone,
// les plus longs prennent une taille plus petite pour tenir dans leur carte à
// 375 px (mesuré : soldes dès « −123 456,78 », tuiles dès « −1 250,00 »).
// ponytail: au-delà (solde de 14 caractères, prélèvement de 100 000 €), ça
// déborde encore ; une taille de plus si ça arrive.
// « 1 460 » jours : espace insécable normale entre milliers, comme les montants V4.
const enJours = (jours: number) => jours.toLocaleString("fr-FR").replace(/\s/g, "\u00a0");

const longueur = (valeur: number, solde = false) => {
  const { signe, chiffres } = montantV4(valeur, { solde });
  return signe.length + chiffres.length;
};

// Formes partagées avec le squelette de chargement (SqueletteAccueilV4).
const GRILLE = "v4-texte grid-cols-2 gap-2.5 text-v4-encre lg:grid-cols-3 lg:gap-4";
const SOLDES =
  "col-span-full -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:scroll-px-0 md:px-0 lg:flex-wrap lg:gap-4 lg:overflow-visible [&::-webkit-scrollbar]:hidden";
const CARTE_SOLDE =
  "squircle flex h-[124px] w-[86%] max-w-[334px] shrink-0 snap-start flex-col justify-between bg-v4-carte px-5 py-4 lg:max-w-none lg:flex-[1_1_260px] lg:px-[22px] lg:py-5";
const CARTE_NOIRE =
  "squircle flex min-h-[156px] flex-col justify-between bg-v4-inverse p-4 text-v4-sur-inverse md:col-span-2 lg:col-span-1 lg:items-center lg:justify-center lg:gap-1.5 lg:px-[22px] lg:py-5 lg:text-center";
const PRELEVEMENTS = "v4-carte col-span-2 flex flex-col gap-2 lg:gap-3 lg:px-[22px]";
const TUILES = "grid grid-cols-3 gap-2 lg:gap-2.5";
const TUILE = "squircle-sm flex min-w-0 flex-col gap-1 bg-v4-tuile px-2.5 pt-2.5 pb-2 lg:px-3.5 lg:py-3";
const OPERATIONS = "v4-carte col-span-2 flex flex-col gap-1 lg:px-[22px] lg:pt-4 lg:pb-2";
const LIGNE_OPERATION =
  "flex items-center gap-3 py-2 lg:h-[58px] lg:gap-3.5 lg:border-t lg:border-dashed lg:border-v4-trait lg:py-0";
const DEPENSE = "v4-carte col-span-2 hidden flex-col gap-4 md:flex lg:col-span-1 lg:px-[22px]";

// Icônes des opérations (traits des maquettes).
const ICONES: Record<GenreOperation, string> = {
  apple_pay: "M3 6h14v9H3zM3 9h14M6 12.5h3",
  epargne: "M10 3v10M6 9l4 4 4-4M4 17h12",
  abonnement: "M15.5 7.5a6 6 0 1 0 .8 4.5M16 3v4.5h-4.5",
  entree: "M15 5L5 15M5 8v7h7",
  depense: "M4 6h12l-1.2 9.5H5.2zM7.5 6a2.5 2.5 0 0 1 5 0",
};

function Icone({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function EnTete({ titre, lien }: { titre: string; lien: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="v4-etiquette text-v4-discret">{titre}</h2>
      <Link href={lien} className="v4-etiquette flex min-h-8 items-center tracking-[0.12em]">
        Tout →
      </Link>
    </div>
  );
}

// Le gros bouton du téléphone, qui ouvre la feuille d'ajout. Dès 768 px,
// celui du menu de gauche suffit.
function BoutonAjouter({ seul, className = "", style }: { seul: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    <BoutonAjout
      className={`squircle flex min-h-[156px] flex-col justify-between bg-v4-accent p-4 text-left text-v4-sur-accent md:hidden ${seul ? "col-span-2" : ""} ${className}`}
      style={style}
    >
      <span className="squircle-sm flex h-11 w-11 items-center justify-center bg-black/10">
        <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M10 4v12M4 10h12" />
        </svg>
      </span>
      <span className="text-[19px] font-semibold leading-tight">
        Ajouter une
        <br />
        dépense
      </span>
    </BoutonAjout>
  );
}

const nomDuMois = (date: string) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

export async function AccueilV4() {
  const supabase = await createClient();
  const today = todayDateString();
  // Lu à part : sans la migration 0036, le rythme reste simplement éteint.
  const [tous, { data: reglage }, { data: aConfirmer }] = await Promise.all([
    comptesV4(today),
    supabase.from("user_settings").select("rythme_depense").maybeSingle(),
    // « Tu as bien reçu ta paie ? » et « Ajouter ma paie » (étape F) : les entrées « Me demander ».
    supabase
      .from("subscriptions")
      .select("id, name, amount, frequency, jour_prelevement, next_billing_date, redemander_le, account_id, sens, confirmer")
      .eq("is_active", true)
      .eq("sens", "income")
      .eq("confirmer", true)
      .order("next_billing_date"),
  ]);
  const versEntree = (d: NonNullable<typeof aConfirmer>[number]): EntreeAttendue[] => {
    const compte = tous.find((c) => c.id === d.account_id);
    return compte ? [{ id: d.id, nom: d.name, montant: Number(d.amount), date: d.next_billing_date, compte: compte.name }] : [];
  };
  // La carte : la question du jour. La bande : à 15 jours ou moins, hors question du jour.
  const entrees = (aConfirmer ?? []).filter((d) => questionDue(d, today)).flatMap(versEntree);
  const enAvance: EntreeEnAvance[] = (aConfirmer ?? [])
    .filter((d) => dansLaBande(d, today))
    .flatMap((d) => versEntree(d).map((e) => ({ ...e, suivante: echeanceApres(d.next_billing_date, d.frequency, d.jour_prelevement, today) })));
  const donnees = await chargerAccueilV4(supabase, today, tous, rythmeDemande(reglage?.rythme_depense));
  // « Renseigne ton solde » (chantier 9) : tant que tous les comptes courants
  // sont à 0,00 € et qu'aucune opération n'existe. Compté seulement dans ce cas.
  const courants = tous.filter((c) => c.kind === "checking");
  const soldeARemplir =
    courants.length > 0 &&
    courants.every((c) => Number(c.starting_balance) === 0) &&
    (await supabase.from("transactions").select("id", { count: "exact", head: true })).count === 0;

  return <VueAccueilV4 donnees={donnees} today={today} entrees={entrees} enAvance={enAvance} soldeARemplir={soldeARemplir} />;
}

/**
 * L'accueil affiché, sans lecture en base : celui de l'app (ci-dessus), et
 * l'aperçu de l'accueil public, avec des données fictives ((public)/page.tsx).
 */
export function VueAccueilV4({
  donnees,
  today,
  entrees = [],
  enAvance = [],
  soldeARemplir = false,
}: {
  donnees: DonneesAccueilV4;
  today: string;
  entrees?: EntreeAttendue[];
  enAvance?: EntreeEnAvance[];
  soldeARemplir?: boolean;
}) {
  const { comptes, tresorerie, prelevements, operations, depenses } = donnees;
  const rythme = tresorerie?.rythme ?? null;
  const plusGrosse = Math.max(0, ...depenses.categories.map((c) => c.montant));

  return (
    <div className={`v4-accueil grid ${GRILLE}`}>
      <h1 className="sr-only">Accueil</h1>

      <CarteEntreesV4 entrees={entrees} style={rang(0)} />

      {soldeARemplir && (
        <div className="v4-monte v4-carte col-span-full flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" style={rang(0)}>
          <div className="flex flex-col gap-1">
            <h2 className="text-[17px] font-semibold">Renseigne ton solde</h2>
            <p className="text-[15px] leading-snug text-v4-discret">
              Pour que tes jours restants soient justes, recopie le solde de ton compte. Ça prend 1 minute.
            </p>
          </div>
          <Link href="/bienvenue?solde=1" className="v4-bouton shrink-0">
            Renseigner
          </Link>
        </div>
      )}

      {/* 1. Soldes : une carte par compte ; on glisse sur téléphone, côte à côte sur PC. */}
      {comptes.length > 0 && (
        <div className={`v4-monte ${SOLDES}`} style={rang(0)}>
          {comptes.map((c, i) => {
            const contenu = (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className="v4-etiquette truncate text-v4-discret">
                    {c.nom} · {c.nature === "savings" ? "Épargne" : "Disponible"}
                  </span>
                  {comptes.length > 1 && (
                    <span
                      role="img"
                      aria-label={`Compte ${i + 1} sur ${comptes.length}, glisse pour changer`}
                      className="flex shrink-0 items-center gap-1 lg:hidden"
                    >
                      {comptes.map((_, j) => (
                        <span
                          key={j}
                          className={`h-1.5 rounded-full ${j === i ? "w-4 bg-v4-encre" : "w-1.5 bg-v4-trait"}`}
                        />
                      ))}
                    </span>
                  )}
                </div>
                <MontantV4
                  valeur={c.solde}
                  solde
                  className={`text-[56px] ${longueur(c.solde, true) > 12 ? "max-md:text-[42px]" : longueur(c.solde, true) > 10 ? "max-md:text-[48px]" : ""}`}
                />
              </>
            );
            // La carte d'un livret mène à sa page Épargne (Déposer, Retirer, mouvements).
            return c.nature === "savings" ? (
              <Link key={c.id} href={`/dashboard/epargne?compte=${c.id}`} className={`v4-appui ${CARTE_SOLDE}`}>
                {contenu}
              </Link>
            ) : (
              <section key={c.id} aria-label={c.nom} className={CARTE_SOLDE}>
                {contenu}
              </section>
            );
          })}
        </div>
      )}

      {/* « Ajouter ma paie » : sous les soldes, sur toute la largeur. */}
      <BandeEntreesV4 entrees={enAvance} today={today} style={rang(1)} />

      {/* 2. Jours restants (compte principal) et le gros bouton. */}
      {tresorerie && (
        <section className={`v4-monte ${CARTE_NOIRE}`} style={rang(1)}>
          <h2 className="v4-etiquette text-v4-discret-inverse">
            Jours restants<span className="hidden lg:inline"> · {tresorerie.nom}</span>
          </h2>
          {tresorerie.jours === null ? (
            <span className="v4-chiffres text-[64px] lg:text-[96px] lg:leading-[0.9]">
              <span aria-hidden="true">∞</span>
              <span className="sr-only">Sans limite</span>
            </span>
          ) : (
            <span className="v4-chiffres inline-flex text-[64px] tabular-nums lg:text-[96px] lg:leading-[0.9]">
              <span className="sr-only">{enJours(tresorerie.jours)}</span>
              <span aria-hidden="true" className="inline-flex">
                <ChiffresQuiRoulent texte={enJours(tresorerie.jours)} depart={0.45} />
              </span>
            </span>
          )}
          <span className="v4-etiquette tracking-[0.1em] text-v4-discret-inverse">
            {tresorerie.jusquau
              ? `Jusqu'au ${dateCourte(tresorerie.jusquau, true)}`
              : rythme?.etat === "calcule" && tresorerie.jours === null
                ? "Tes entrées couvrent tes dépenses"
                : "Aucune dépense prévue"}
          </span>
          {/* Rythme de dépense allumé : pourquoi ce chiffre ; un appui l'explique. */}
          {rythme && <LigneRythme morceaux={ligneAccueil(rythme)} />}
        </section>
      )}
      {tresorerie?.rythme && <FeuilleRythme comptes={[{ nom: tresorerie.nom, rythme: tresorerie.rythme }]} />}
      <BoutonAjouter seul={!tresorerie} className="v4-monte" style={rang(1)} />

      {/* 3. Les 3 prochains prélèvements. */}
      <section className={`v4-monte ${PRELEVEMENTS}`} style={rang(2)}>
        <EnTete titre="Prélèvements à venir" lien="/subscriptions" />
        {prelevements.length === 0 ? (
          <p className="text-[15px] text-v4-discret">Aucun prélèvement prévu.</p>
        ) : (
          <div className={TUILES}>
            {prelevements.map((p) => (
              <div key={p.id} className={TUILE}>
                <span className="v4-etiquette text-[10px] tracking-[0.1em] text-v4-discret">Le {dateCourte(p.date)}</span>
                <span className="truncate text-sm font-semibold lg:text-[15px]">{p.nom}</span>
                <MontantV4
                  valeur={-p.montant}
                  taille="petit"
                  className={`text-[18px] lg:text-[22px] ${longueur(-p.montant) > 9 ? "max-md:text-[15px]" : longueur(-p.montant) > 8 ? "max-md:text-[16px]" : ""}`}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Les 5 dernières opérations ; sur PC, la catégorie a sa colonne. */}
      <section className={`v4-monte ${OPERATIONS}`} style={rang(3)}>
        <EnTete titre="Dernières opérations" lien="/transactions" />
        {operations.length === 0 ? (
          <p className="text-[15px] text-v4-discret">Aucune opération pour l&apos;instant.</p>
        ) : (
          <ul className="flex flex-col">
            {operations.map((o) => (
              <li key={o.id} className={LIGNE_OPERATION}>
                <span className="squircle-sm flex h-[38px] w-[38px] shrink-0 items-center justify-center bg-v4-tuile">
                  <Icone d={ICONES[o.genre]} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-semibold">{o.libelle}</span>
                  <span className="v4-etiquette truncate text-[10px] tracking-[0.1em] text-v4-discret lg:hidden">{o.meta}</span>
                  <span className="v4-etiquette hidden truncate text-[10px] tracking-[0.1em] text-v4-discret lg:block">{o.metaPc}</span>
                </span>
                <span className="hidden w-[90px] shrink-0 truncate text-[13px] text-v4-discret lg:block">{o.categorie}</span>
                <MontantV4
                  valeur={o.montant}
                  taille="petit"
                  className="text-[19px] lg:inline-block lg:min-w-[100px] lg:text-right lg:text-[20px]"
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 5. Dépensé ce mois-ci, par catégorie (dès 768 px). */}
      <section className={`v4-monte ${DEPENSE}`} style={rang(4)}>
        <h2 className="v4-etiquette text-v4-discret">Dépensé en {nomDuMois(today)}</h2>
        <MontantV4 valeur={-depenses.total} className="text-[40px] leading-none" />
        {depenses.categories.length === 0 ? (
          <p className="text-[15px] text-v4-discret">Aucune dépense ce mois-ci.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {depenses.categories.map((c, i) => (
              <li key={c.nom} className="flex flex-col gap-1.5">
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-semibold">{c.nom}</span>
                  <MontantV4 valeur={c.montant} taille="petit" solde className="text-[17px]" />
                </span>
                <span className="block h-2.5 overflow-hidden rounded-[5px] bg-v4-tuile">
                  <span
                    className="v4-remplit block h-full rounded-[5px] bg-v4-encre"
                    style={{ width: `${(c.montant / plusGrosse) * 100}%`, animationDelay: `${0.25 + i * 0.05}s` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/**
 * Squelette de l'accueil V4, pendant le chargement (dashboard/loading.tsx) :
 * les mêmes formes que la page. Ce qu'on connaît déjà (titres, gros bouton)
 * est affiché pour de vrai.
 */
export function SqueletteAccueilV4({ className = "" }: { className?: string }) {
  return (
    <EcranDeChargement quoi="de l'accueil" className={`${GRILLE} ${className}`}>
      <div className={SOLDES}>
        {[0, 1, 2].map((i) => (
          <div key={i} className={CARTE_SOLDE}>
            <Bloc className="h-3 w-32" />
            <Bloc className="h-12 w-44" />
          </div>
        ))}
      </div>

      <div className={CARTE_NOIRE}>
        <span className="v4-etiquette text-v4-discret-inverse">Jours restants</span>
        <Bloc className="h-14 w-20" />
        <Bloc className="h-3 w-28" />
      </div>
      <BoutonAjouter seul={false} />

      <div className={PRELEVEMENTS}>
        <EnTete titre="Prélèvements à venir" lien="/subscriptions" />
        <div className={TUILES}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={TUILE}>
              <Bloc className="h-2.5 w-12" />
              <Bloc className="h-4 w-full" />
              <Bloc className="h-5 w-14" />
            </div>
          ))}
        </div>
      </div>

      <div className={OPERATIONS}>
        <EnTete titre="Dernières opérations" lien="/transactions" />
        <ul className="flex flex-col">
          {["w-32", "w-24", "w-40", "w-28", "w-36"].map((largeur) => (
            <li key={largeur} className={LIGNE_OPERATION}>
              <Bloc className="h-[38px] w-[38px] shrink-0" />
              <span className="flex flex-1 flex-col gap-1.5">
                <Bloc className={`h-4 ${largeur}`} />
                <Bloc className="h-2.5 w-24" />
              </span>
              <Bloc className="h-5 w-16" />
            </li>
          ))}
        </ul>
      </div>

      <div className={DEPENSE}>
        <Bloc className="h-3 w-40" />
        <Bloc className="h-10 w-36" />
        {["w-full", "w-4/5", "w-1/2", "w-1/4"].map((largeur) => (
          <div key={largeur} className="flex flex-col gap-1.5">
            <Bloc className="h-3.5 w-24" />
            <Bloc className={`h-2.5 rounded-[5px] ${largeur}`} />
          </div>
        ))}
      </div>
    </EcranDeChargement>
  );
}
