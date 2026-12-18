import Link from "next/link";
import { comptesV4, createClient, donneesAjoutV4 } from "@/lib/supabase/server";
import { todayDateString } from "@/lib/dates";
import { chargerOperationsV4, detailParCategorie, MAX_RESULTATS, nomMois } from "@/lib/operations-v4";
import { MontantV4 } from "@/components/v4/MontantV4";
import { Trace } from "@/components/v4/Icone";
import { Bloc, EcranDeChargement } from "@/components/Squelette";
import { ListeIndisponible } from "../../components/ListeIndisponible";
import { ChoixCompteV4, ListeOperationsV4, RechercheV4 } from "./ListeOperationsV4";
import { CourbeV4 } from "./CourbeV4";
import { DetailCategoriesV4 } from "./DetailCategoriesV4";

// Page Opérations de la V4 (chantier 5, maquettes « Opérations » et « PC 2 »),
// affichée par page.tsx aux seuls comptes V4. Un compte et un mois à la fois,
// dans l'adresse (?compte=…&mois=2026-11) : le retour arrière et le
// rechargement les gardent.
// Recherche (?q=…) : la carte du mois et la courbe laissent la place au nombre
// de résultats ; les filtres restent et trient les résultats.
// - téléphone : le compte, la carte du mois, les filtres, la liste par jour ;
// - 1024 px : le titre, deux cartes côte à côte, le tableau.

const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

// Formes partagées avec le squelette (SqueletteOperationsV4).
const PAGE = "v4-texte flex flex-col gap-2.5 text-v4-encre lg:gap-4";
const CARTE_MOIS =
  "squircle flex flex-col gap-2 bg-v4-carte px-5 py-3.5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-4 lg:bg-transparent lg:p-0";
const NAVIGATION_MOIS =
  "-mx-2 -mt-1 flex items-center justify-between gap-2 lg:squircle lg:m-0 lg:bg-v4-carte lg:px-4 lg:py-3.5";
const TOTAUX = "grid grid-cols-2 gap-2.5 lg:squircle lg:flex lg:gap-[30px] lg:bg-v4-carte lg:px-[22px] lg:py-3.5";
// Téléphone : dans la carte du mois. PC : sa carte « Ton argent », pleine largeur.
const COURBE = "flex flex-col gap-2 lg:squircle lg:col-span-2 lg:gap-3 lg:bg-v4-carte lg:px-[22px] lg:py-4";
// « Détail par catégorie » : en bas de la carte du mois (téléphone), à côté
// de « Ton argent » (PC). Un seul bouton, déplacé par `order`.
const ENTETE_COURBE = "contents lg:flex lg:items-center lg:justify-between lg:gap-3";
const BOUTON_DETAIL = "order-last lg:order-none";

const FLECHE = "squircle-sm flex h-9 w-9 shrink-0 items-center justify-center lg:h-10 lg:w-10";

function FlecheMois({ vers, sens }: { vers: string | null; sens: "precedent" | "suivant" }) {
  const nom = sens === "precedent" ? "Mois précédent" : "Mois suivant";
  const trace = <Trace d={sens === "precedent" ? "M12.5 4L6.5 10l6 6" : "M7.5 4l6 6-6 6"} epaisseur={2} taille={14} />;
  if (!vers) {
    return (
      <span aria-hidden="true" className={`${FLECHE} text-v4-trait`}>
        {trace}
      </span>
    );
  }
  return (
    <Link href={vers} scroll={false} aria-label={nom} className={`${FLECHE} bg-v4-tuile`}>
      {trace}
    </Link>
  );
}

function Total({ valeur, nom }: { valeur: number; nom: string }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <MontantV4 valeur={valeur} className="text-[32px]" />
      <span className="v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret">{nom}</span>
    </span>
  );
}

export async function OperationsV4({ demande }: { demande: { compte?: string; mois?: string; op?: string; q?: string } }) {
  const supabase = await createClient();
  const today = todayDateString();
  const [donnees, { categories }] = await Promise.all([
    chargerOperationsV4(supabase, today, await comptesV4(today), demande),
    donneesAjoutV4(),
  ]);

  if (!donnees) {
    return (
      <div className={PAGE}>
        <h1 className="text-[32px] font-semibold">Opérations</h1>
        <p className="v4-carte text-[15px] text-v4-discret">Aucun compte pour l&apos;instant : ajoute-en un dans les Réglages.</p>
      </div>
    );
  }

  const { compte, mois, recherche } = donnees;
  const lien = (m: string | null) => m && `/transactions?compte=${compte.id}&mois=${m}`;
  const livret = compte.nature === "savings";

  return (
    <div className={PAGE}>
      {/* Le compte ; sur PC, au-dessus du titre, la recherche sur sa ligne. */}
      <div className="flex items-center justify-between gap-3 lg:items-end lg:px-1 lg:pt-1.5">
        <div className="flex min-w-0 flex-col gap-1">
          <ChoixCompteV4 comptes={donnees.comptes} compte={compte.id} mois={mois.slice(0, 7)} q={recherche?.texte} />
          <h1 className="sr-only lg:not-sr-only lg:text-[32px] lg:font-semibold lg:tracking-[-0.01em]">Opérations</h1>
        </div>
        <RechercheV4 q={recherche?.texte} compte={compte.id} mois={mois.slice(0, 7)} />
      </div>

      {recherche ? (
        !donnees.indisponible && (
          <p role="status" className="v4-monte px-1 text-[15px] text-v4-discret" style={rang(0)}>
            {recherche.nombre > MAX_RESULTATS
              ? `${MAX_RESULTATS} premiers résultats : précise ta recherche.`
              : `${recherche.nombre} ${recherche.nombre > 1 ? "résultats" : "résultat"} pour « ${recherche.texte} »`}
          </p>
        )
      ) : (
        <section aria-label={`Mois de ${nomMois(mois)}`} className={`v4-monte ${CARTE_MOIS}`} style={rang(0)}>
          <div className={NAVIGATION_MOIS}>
            <FlecheMois vers={lien(donnees.precedent)} sens="precedent" />
            <h2 className="v4-etiquette text-xs" aria-live="polite">
              {nomMois(mois)}
            </h2>
            <FlecheMois vers={lien(donnees.suivant)} sens="suivant" />
          </div>
          <div className={TOTAUX}>
            <Total valeur={donnees.entrees} nom={livret ? "Versé" : "Entrées"} />
            <Total valeur={donnees.sorties} nom={livret ? "Retiré" : "Sorties"} />
          </div>
          <section aria-labelledby="ton-argent" className={COURBE}>
            <div className={ENTETE_COURBE}>
              <h2 id="ton-argent" className="v4-etiquette sr-only text-v4-discret lg:not-sr-only">
                Ton argent
              </h2>
              {/* Livret : ni dépenses ni catégories. */}
              {!livret && !donnees.indisponible && (
                <DetailCategoriesV4 detail={detailParCategorie(donnees.operations, mois, today)} mois={mois} className={BOUTON_DETAIL} />
              )}
            </div>
            {/* Nouvelle à chaque compte et à chaque mois : retour sur 1M. */}
            <CourbeV4 key={`${compte.id}-${mois}`} serie={donnees.serie} mois={mois} today={today} />
          </section>
        </section>
      )}

      {donnees.indisponible ? (
        <ListeIndisponible quoi="des opérations" />
      ) : (
        <ListeOperationsV4
          // Le filtre suit d'un mois à l'autre ; un lien ?op=… (notification)
          // repart d'une liste neuve, qui ouvre ce détail.
          key={demande.op ?? ""}
          operations={donnees.operations}
          today={today}
          comptes={donnees.comptes}
          categories={categories}
          ouverte={demande.op}
          recherche={Boolean(recherche)}
        />
      )}
    </div>
  );
}

/**
 * Squelette de la page, pendant le chargement ((liste)/loading.tsx) : les
 * mêmes formes. Les filtres, connus d'avance, sont dessinés pour de vrai.
 */
export function SqueletteOperationsV4({ className = "" }: { className?: string }) {
  return (
    <EcranDeChargement quoi="des opérations" className={`${PAGE} ${className}`}>
      <div className="flex items-center justify-between gap-3 lg:items-end lg:px-1 lg:pt-1.5">
        <div className="flex flex-col gap-2">
          <Bloc className="h-11 w-28 lg:h-3 lg:w-16" />
          <span className="hidden text-[32px] font-semibold tracking-[-0.01em] lg:block">Opérations</span>
        </div>
        <Bloc className="squircle-sm h-11 w-11 lg:mb-1.5 lg:h-9 lg:w-[220px]" />
      </div>
      <div className={CARTE_MOIS}>
        <div className={NAVIGATION_MOIS}>
          <Bloc className={FLECHE} />
          <Bloc className="h-3 w-32" />
          <Bloc className={FLECHE} />
        </div>
        <div className={TOTAUX}>
          {[0, 1].map((i) => (
            <span key={i} className="flex flex-col gap-1.5">
              <Bloc className="h-8 w-28" />
              <Bloc className="h-2.5 w-14" />
            </span>
          ))}
        </div>
        <div className={COURBE}>
          <div className={ENTETE_COURBE}>
            <span className="v4-etiquette hidden text-v4-discret lg:block">Ton argent</span>
            <Bloc className={`squircle-sm h-10 w-full lg:h-[38px] lg:w-48 ${BOUTON_DETAIL}`} />
          </div>
          <Bloc className="squircle-sm h-[38px] w-full" />
          <div className="flex justify-between">
            <Bloc className="h-2.5 w-24" />
            <Bloc className="h-5 w-20" />
          </div>
          <Bloc className="h-16 w-full lg:h-[120px]" />
          <Bloc className="h-2.5 w-full" />
        </div>
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-hidden px-4 lg:mx-0 lg:px-0">
        {["w-14", "w-20", "w-24", "w-20", "w-24", "w-24", "w-20"].map((largeur, i) => (
          <Bloc key={i} className={`squircle-sm h-[38px] shrink-0 ${largeur}`} />
        ))}
      </div>
      <div className="flex flex-col gap-1.5 lg:squircle lg:bg-v4-carte lg:px-[18px] lg:py-3">
        <Bloc className="mx-1 mt-3 mb-1 h-2.5 w-36 lg:hidden" />
        {["w-32", "w-24", "w-40", "w-28", "w-36", "w-24"].map((largeur, i) => (
          // Clé = rang : deux lignes ont la même largeur.
          <div key={i} className="squircle-sm flex min-h-[58px] items-center gap-3 bg-v4-carte py-2 pr-3.5 pl-2.5 lg:min-h-[52px] lg:px-1.5">
            <Bloc className="h-10 w-10 shrink-0 lg:hidden" />
            <span className="flex flex-1 flex-col gap-1.5">
              <Bloc className={`h-4 ${largeur}`} />
              <Bloc className="h-2.5 w-20 lg:hidden" />
            </span>
            <Bloc className="h-5 w-16" />
          </div>
        ))}
      </div>
    </EcranDeChargement>
  );
}
