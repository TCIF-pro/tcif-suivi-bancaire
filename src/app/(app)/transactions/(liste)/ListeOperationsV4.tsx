"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { dateCourte } from "@/lib/accueil-v4";
import { montantV4, type SensMontant } from "@/lib/montant-v4";
import { FILTRES, garde, parJour, type FiltreOperations, type OperationV4 } from "@/lib/operations-v4";
import { ICONES_OPERATION, Trace } from "@/components/v4/Icone";

// Partie vivante de la page Opérations V4 (OperationsV4.tsx) : le choix du
// compte, les filtres et la liste. Les filtres trient ce qui est déjà là,
// sans recharger la page.

const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

/** Le compte affiché : un menu natif posé, invisible, sur le bouton. */
export function ChoixCompteV4({
  comptes,
  compte,
  mois,
}: {
  comptes: { id: string; nom: string }[];
  compte: string;
  mois: string;
}) {
  const router = useRouter();
  const plusieurs = comptes.length > 1;

  return (
    <div className="squircle-sm relative flex h-11 w-fit max-w-full items-center gap-2 bg-v4-carte px-4 text-[15px] font-semibold outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent lg:v4-etiquette lg:h-auto lg:bg-transparent lg:p-0 lg:font-normal lg:text-v4-discret">
      <span className="truncate">{comptes.find((c) => c.id === compte)?.nom}</span>
      {plusieurs && (
        <>
          <Trace d="M5 7.5l5 5 5-5" epaisseur={1.8} taille={12} />
          {/* 16 px : en dessous, l'iPhone zoome. */}
          <select
            aria-label="Compte affiché"
            value={compte}
            onChange={(e) => router.push(`/transactions?compte=${e.target.value}&mois=${mois}`)}
            className="absolute inset-0 cursor-pointer text-base opacity-0"
          >
            {comptes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}

// Petits montants des lignes : la nuance foncée des maquettes. Un virement
// n'est ni une entrée ni une dépense : en noir, avec son signe. À venir : gris.
const COULEURS: Record<SensMontant, string> = {
  depense: "text-v4-depense-petit",
  entree: "text-v4-entree-petit",
  solde: "text-v4-encre",
  zero: "text-v4-discret",
};

function Montant({ op, className = "" }: { op: OperationV4; className?: string }) {
  const { sens, signe, chiffres } = montantV4(op.montant);
  const couleur = op.aVenir ? "text-v4-discret" : op.type === "savings" ? "text-v4-encre" : COULEURS[sens];
  return (
    <span className={`v4-chiffres shrink-0 whitespace-nowrap font-extrabold tabular-nums [font-stretch:75%] ${couleur} ${className}`}>
      {signe}
      {chiffres}&nbsp;€
    </span>
  );
}

function texteMontant(valeur: number) {
  const { signe, chiffres } = montantV4(valeur);
  return `${signe}${chiffres} €`;
}

export function ListeOperationsV4({ operations, today }: { operations: OperationV4[]; today: string }) {
  const [filtre, setFiltre] = useState<FiltreOperations>("tout");
  const visibles = operations.filter((o) => garde(filtre, o));
  const vide =
    filtre === "avenir"
      ? "Rien de prévu pour l'instant."
      : operations.length === 0
        ? "Aucune opération ce mois-ci."
        : "Aucune opération de ce genre ce mois-ci.";

  return (
    <>
      <div
        role="group"
        aria-label="Filtrer les opérations"
        className="v4-monte -mx-4 flex shrink-0 gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 lg:flex-wrap lg:gap-2 [&::-webkit-scrollbar]:hidden"
        style={rang(1)}
      >
        {FILTRES.map((f) => {
          const actif = f.id === filtre;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={actif}
              onClick={() => setFiltre(f.id)}
              className={`squircle-sm h-[38px] shrink-0 border-[1.5px] px-3.5 text-[13px] font-semibold transition-colors lg:px-4 lg:text-sm ${
                actif
                  ? "border-transparent bg-v4-inverse text-v4-sur-inverse"
                  : f.id === "avenir"
                    ? "border-dashed border-v4-discret/60"
                    : "border-transparent bg-v4-carte"
              }`}
            >
              {f.nom}
            </button>
          );
        })}
      </div>

      {visibles.length === 0 ? (
        <p className="v4-monte v4-carte text-[15px] text-v4-discret" style={rang(2)}>
          {vide}
        </p>
      ) : (
        <>
          {/* Téléphone et fenêtre moyenne : par jour, « À venir » en tête. */}
          <div className="v4-monte flex flex-col lg:hidden" style={rang(2)}>
            {parJour(visibles, today).map((g) => (
              <section key={g.cle} aria-labelledby={`jour-${g.cle}`}>
                <div className="flex items-baseline justify-between gap-3 px-1 pt-3.5 pb-1.5 text-v4-discret">
                  <h2 id={`jour-${g.cle}`} className="v4-etiquette">
                    {g.titre}
                  </h2>
                  {g.total !== 0 && (
                    <span className="font-[family-name:var(--font-geist-mono)] text-[11px] tracking-[0.06em] tabular-nums">
                      {texteMontant(g.total)}
                    </span>
                  )}
                </div>
                <ul className="flex flex-col gap-1.5">
                  {g.operations.map((o) => (
                    <li
                      key={o.id}
                      className={`squircle-sm flex min-h-[58px] items-center gap-3 border-[1.5px] py-2 pr-3.5 pl-2.5 ${
                        o.aVenir ? "border-dashed border-v4-trait" : "border-transparent bg-v4-carte"
                      }`}
                    >
                      <span
                        className={`squircle-sm flex h-10 w-10 shrink-0 items-center justify-center ${
                          o.aVenir ? "text-v4-discret" : "bg-v4-tuile"
                        }`}
                      >
                        <Trace d={ICONES_OPERATION[o.icone]} taille={19} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                        <span className={`truncate text-[15px] font-semibold ${o.aVenir ? "text-v4-discret" : ""}`}>
                          {o.libelle}
                        </span>
                        <span className="v4-etiquette truncate text-[10px] tracking-[0.1em] text-v4-discret">{o.meta}</span>
                      </span>
                      <Montant op={o} className="text-[19px]" />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {/* PC : le tableau. */}
          <div className="v4-monte squircle hidden bg-v4-carte px-[18px] pt-2 pb-2.5 lg:block" style={rang(2)}>
            <table className="w-full table-fixed border-separate border-spacing-y-1 text-left">
              <thead className="v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret">
                <tr>
                  <th scope="col" className="w-[90px] px-1.5 py-2.5 font-normal">
                    Date
                  </th>
                  <th scope="col" className="px-1.5 py-2.5 font-normal">
                    Libellé
                  </th>
                  <th scope="col" className="w-[20%] px-1.5 py-2.5 font-normal">
                    Catégorie
                  </th>
                  <th scope="col" className="w-[17%] px-1.5 py-2.5 font-normal">
                    Source
                  </th>
                  <th scope="col" className="w-[120px] px-1.5 py-2.5 text-right font-normal">
                    Montant
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((o) => (
                  <tr
                    key={o.id}
                    className={`[&>td]:h-[52px] [&>td]:truncate [&>td]:px-1.5 ${
                      o.aVenir
                        ? "text-v4-discret [&>td]:border-y-[1.5px] [&>td]:border-dashed [&>td]:border-v4-trait [&>td:first-child]:rounded-l-2xl [&>td:first-child]:border-l-[1.5px] [&>td:last-child]:rounded-r-2xl [&>td:last-child]:border-r-[1.5px]"
                        : ""
                    }`}
                  >
                    <td className="font-[family-name:var(--font-geist-mono)] text-xs">{dateCourte(o.date)}</td>
                    <td className="text-[15px] font-semibold">{o.libelle}</td>
                    <td className="text-sm text-v4-discret">{o.categorie ?? (o.type === "savings" ? "Virement" : "—")}</td>
                    <td className="v4-etiquette text-[11px] tracking-[0.08em] text-v4-discret">{o.source}</td>
                    <td className="text-right">
                      <Montant op={o} className="text-[19px]" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
