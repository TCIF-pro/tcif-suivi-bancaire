import { Feuille } from "@/components/v4/Feuille";
import { ChiffresQuiRoulent, MontantV4 } from "@/components/v4/MontantV4";
import { Trace } from "@/components/v4/Icone";
import { montantV4 } from "@/lib/montant-v4";
import { nomMois, type DetailCategories } from "@/lib/operations-v4";

// « Détail par catégorie » des Opérations V4 (étape D, maquettes « Opérations »
// et « PC 2 ») : feuille du bas sur téléphone, panneau à droite sur PC.
// Calculé par detailParCategorie sur les opérations du mois déjà lues.
// Les chiffres roulent et les barres se remplissent à chaque ouverture : la
// feuille fermée n'est pas affichée, ses animations repartent à l'ouverture.

const ETIQUETTE = "v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret";

const texte = (valeur: number) => {
  const { signe, chiffres } = montantV4(valeur);
  return `${signe}${chiffres}`;
};

function Case({ nom, valeur, lu, depart, children }: { nom: string; valeur: string; lu: string; depart: number; children?: React.ReactNode }) {
  return (
    <span className="squircle-sm flex min-w-0 flex-col items-center justify-center gap-1.5 bg-v4-carte px-2 py-3.5 text-center">
      <span className={ETIQUETTE}>{nom}</span>
      <span className="v4-chiffres v4-montant text-[22px] tabular-nums">
        <span className="sr-only">{lu}</span>
        <span aria-hidden="true" className="inline-flex items-end">
          <ChiffresQuiRoulent texte={valeur} depart={depart} />
        </span>
      </span>
      {children}
    </span>
  );
}

export function DetailCategoriesV4({ detail, mois, className = "" }: { detail: DetailCategories; mois: string; className?: string }) {
  const { categories, plusGrosse } = detail;
  const plusGrosseCategorie = categories[0]?.montant ?? 0;
  return (
    <Feuille
      titre={`${nomMois(mois).split(" ")[0]} en détail`}
      droite
      classeBouton={`v4-appui squircle-sm flex h-10 shrink-0 items-center justify-center gap-2 bg-v4-tuile text-sm font-semibold lg:h-[38px] lg:px-4 ${className}`}
      bouton={
        <>
          Détail par catégorie
          <Trace d="M7.5 4l6 6-6 6" epaisseur={2} taille={14} />
        </>
      }
    >
      <div className="squircle flex flex-col gap-1 bg-v4-carte px-5 py-4">
        <span className={ETIQUETTE}>{detail.periode}</span>
        <MontantV4 valeur={detail.total} className="text-[48px]" />
      </div>

      {detail.nombre === 0 ? (
        <p className="v4-carte text-[15px] text-v4-discret">Aucune dépense ce mois-ci.</p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-1.5">
            <Case nom="Par jour" valeur={texte(detail.parJour)} lu={`${texte(detail.parJour)} € par jour`} depart={0.35} />
            <Case nom="Opérations" valeur={String(detail.nombre)} lu={`${detail.nombre} opérations`} depart={0.45} />
            {plusGrosse && (
              <Case nom="La plus grosse" valeur={texte(plusGrosse.montant)} lu={`${texte(plusGrosse.montant)} €`} depart={0.55}>
                <span className="max-w-full truncate text-xs text-v4-discret">
                  {plusGrosse.libelle} · le {plusGrosse.jour}
                </span>
              </Case>
            )}
          </div>

          <ul className="squircle flex flex-col bg-v4-carte px-5 py-1">
            {categories.map((c, i) => (
              <li key={c.nom} className="flex flex-col gap-2 border-t border-dashed border-v4-trait py-3 first:border-t-0">
                <span className="flex items-baseline justify-between gap-2.5">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-[15px] font-semibold">{c.nom}</span>
                    <span className={ETIQUETTE}>
                      {c.nombre} {c.nombre > 1 ? "opérations" : "opération"} · {c.part}&nbsp;%
                    </span>
                  </span>
                  <span className="v4-chiffres v4-montant shrink-0 text-[22px] tabular-nums">{texte(c.montant)}&nbsp;€</span>
                </span>
                <span className="block h-2 overflow-hidden rounded-full bg-v4-tuile">
                  <span
                    className="v4-remplit block h-full rounded-full bg-v4-encre"
                    style={{ width: `${(c.montant / plusGrosseCategorie) * 100}%`, animationDelay: `${0.45 + i * 0.08}s` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Feuille>
  );
}
