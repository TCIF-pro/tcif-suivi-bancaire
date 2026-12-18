import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { todayDateString } from "@/lib/dates";
import { chargerAccueilV4, dateCourte, type GenreOperation } from "@/lib/accueil-v4";
import { ChiffresQuiRoulent, MontantV4 } from "@/components/v4/MontantV4";

// Accueil de la V4 (chantier 3), affiché par dashboard/page.tsx aux seuls
// comptes V4. Étape A : la mise en page téléphone (maquette « Accueil »).
// Les cartes montent l'une après l'autre (--rang), les chiffres roulent ;
// tout reste immobile si l'appareil demande moins d'animations.

const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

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

export async function AccueilV4() {
  const supabase = await createClient();
  const today = todayDateString();
  const { comptes, tresorerie, prelevements, operations } = await chargerAccueilV4(supabase, today);

  return (
    <div className="v4-texte flex flex-col gap-2.5 text-v4-encre">
      <h1 className="sr-only">Accueil</h1>

      {/* 1. Soldes : une carte par compte, on glisse pour changer. */}
      {comptes.length > 0 && (
        <div
          className="v4-monte -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={rang(0)}
        >
          {comptes.map((c, i) => (
            <section
              key={c.id}
              aria-label={c.nom}
              className="squircle flex h-[124px] w-[86%] max-w-[334px] shrink-0 snap-start flex-col justify-between bg-v4-carte px-5 py-4"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="v4-etiquette truncate text-v4-discret">
                  {c.nom} · {c.nature === "savings" ? "Épargne" : "Disponible"}
                </span>
                {comptes.length > 1 && (
                  <span
                    role="img"
                    aria-label={`Compte ${i + 1} sur ${comptes.length}, glisse pour changer`}
                    className="flex shrink-0 items-center gap-1"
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
              <MontantV4 valeur={c.solde} solde className="text-[56px]" />
            </section>
          ))}
        </div>
      )}

      {/* 2. Jours restants (compte principal) et le gros bouton. */}
      <div className="v4-monte grid grid-cols-2 gap-2.5" style={rang(1)}>
        {tresorerie && (
          <section className="squircle flex min-h-[156px] flex-col justify-between bg-v4-inverse p-4 text-v4-sur-inverse">
            <h2 className="v4-etiquette text-v4-discret-inverse">Jours restants</h2>
            {tresorerie.jours === null ? (
              <span className="v4-chiffres text-[64px]">
                <span aria-hidden="true">∞</span>
                <span className="sr-only">Sans limite</span>
              </span>
            ) : (
              <span className="v4-chiffres inline-flex text-[64px] tabular-nums">
                <span className="sr-only">{tresorerie.jours.toLocaleString("fr-FR")}</span>
                <span aria-hidden="true" className="inline-flex">
                  <ChiffresQuiRoulent texte={tresorerie.jours.toLocaleString("fr-FR")} depart={0.45} />
                </span>
              </span>
            )}
            <span className="v4-etiquette tracking-[0.1em] text-v4-discret-inverse">
              {tresorerie.jusquau ? `Jusqu'au ${dateCourte(tresorerie.jusquau, true)}` : "Aucune dépense prévue"}
            </span>
          </section>
        )}
        <Link
          href="/transactions/new"
          className={`squircle flex min-h-[156px] flex-col justify-between bg-v4-accent p-4 text-v4-sur-accent ${tresorerie ? "" : "col-span-2"}`}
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
        </Link>
      </div>

      {/* 3. Les 3 prochains prélèvements. */}
      <section className="v4-carte v4-monte flex flex-col gap-2" style={rang(2)}>
        <EnTete titre="Prélèvements à venir" lien="/subscriptions" />
        {prelevements.length === 0 ? (
          <p className="text-[15px] text-v4-discret">Aucun prélèvement prévu.</p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {prelevements.map((p) => (
              <div key={p.id} className="squircle-sm flex min-w-0 flex-col gap-1 bg-v4-tuile px-2.5 pt-2.5 pb-2">
                <span className="v4-etiquette text-[10px] tracking-[0.1em] text-v4-discret">Le {dateCourte(p.date)}</span>
                <span className="truncate text-sm font-semibold">{p.nom}</span>
                <MontantV4 valeur={-p.montant} taille="petit" className="text-[18px]" />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Les 5 dernières opérations. */}
      <section className="v4-carte v4-monte flex flex-col gap-1" style={rang(3)}>
        <EnTete titre="Dernières opérations" lien="/transactions" />
        {operations.length === 0 ? (
          <p className="text-[15px] text-v4-discret">Aucune opération pour l&apos;instant.</p>
        ) : (
          <ul className="flex flex-col">
            {operations.map((o) => (
              <li key={o.id} className="flex items-center gap-3 py-2">
                <span className="squircle-sm flex h-[38px] w-[38px] shrink-0 items-center justify-center bg-v4-tuile">
                  <Icone d={ICONES[o.genre]} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-semibold">{o.libelle}</span>
                  <span className="v4-etiquette truncate text-[10px] tracking-[0.1em] text-v4-discret">{o.meta}</span>
                </span>
                <MontantV4 valeur={o.montant} taille="petit" className="text-[19px]" />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
