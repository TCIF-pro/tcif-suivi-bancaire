"use client";

import { useEffect } from "react";
import { useFermerFeuille } from "@/components/v4/Feuille";
import { Trace } from "@/components/v4/Icone";
import { actionFacture, aideFacture, dateLongue, montantSigne, type FactureV4 } from "@/lib/factures-v4";
import { montantV4 } from "@/lib/montant-v4";
import { DOCUMENT } from "./formes-v4";
import { BoutonActionFacture, Pastille } from "./PiecesFactureV4";

// Détail d'une facture ou d'un devis (chantier 7, étape B, maquettes
// « Détail facture » et « Détail devis ») : feuille du bas sur téléphone,
// panneau qui glisse depuis la droite sur PC (ListeFacturesV4.tsx).
// Nom, état, gros montant, une ligne (date, compte), « Voir le PDF » (nouvel
// onglet) et « Modifier », puis UN gros bouton collé en bas, toujours visible :
// « Je l'ai payée » / « Je l'ai encaissée », « Devis accepté », « Compléter »
// (montant ou date manquants), ou l'état « Payée » une fois fait. La phrase
// dessous dit ce qui va se passer. Supprimer est dans Modifier.

const CRAYON = "M4 16l.8-3.6L13 4.2a1.4 1.4 0 0 1 2 0l.8.8a1.4 1.4 0 0 1 0 2L7.6 15.2z";
const BOUTON = "v4-appui squircle-sm inline-flex h-10 items-center gap-1.5 bg-v4-carte px-3.5 text-sm font-semibold";

export function DetailFactureV4({
  f,
  today,
  compteParDefaut,
  vientDAccepter,
  supprimee,
  onModifier,
  onAccepte,
}: {
  f: FactureV4;
  today: string;
  /** Le compte pris pour payer une facture qui n'en a pas (Pro). */
  compteParDefaut: string | null;
  vientDAccepter: boolean;
  /** Supprimée depuis Modifier : le détail se ferme aussi. */
  supprimee: boolean;
  onModifier: () => void;
  onAccepte: (id: string) => void;
}) {
  const fermer = useFermerFeuille();
  useEffect(() => {
    if (supprimee) fermer();
  }, [supprimee, fermer]);

  const action = actionFacture(f);
  const valeur = montantSigne(f);
  const { signe, chiffres } = montantV4(valeur ?? 0);
  const couleur = valeur === null || f.etat === "devis" ? "text-v4-discret" : f.envoyee ? "text-v4-entree" : "text-v4-depense";
  // Plus petit quand il est long : il tient dans le panneau PC (340 px).
  const taille = chiffres.length > 7 ? "text-[48px]" : chiffres.length > 5 ? "text-[58px]" : "text-[68px]";
  const genre = f.etat === "devis" ? "Devis" : "Facture";
  const ligne = [f.date ? `${genre} du ${dateLongue(f.date, today)}` : `${genre} sans date`, f.compte ?? "Sans compte"].join(" · ");
  // Le compte nommé sous le bouton : celui qui sera pris pour payer, s'il n'y en a pas encore.
  const compteAide = f.compte ?? (f.etat === "payee" ? null : compteParDefaut);

  return (
    // Le focus va sur le détail à l'ouverture, pas sur ✕ (pas de contour au clic).
    <div tabIndex={-1} data-focus-initial className="flex min-h-0 flex-1 flex-col gap-3 outline-none">
      {/* Ce qui défile s'il manque de la place. */}
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
        <div className="flex flex-col items-start gap-1.5 pt-1">
          <span className="text-[22px] leading-tight font-semibold break-words">{f.nom}</span>
          <Pastille f={f} className="px-2 py-1 text-[10px]" />
        </div>

        <div className="flex flex-col items-center gap-2 py-2 ecran-bas:py-0">
          <span className={`v4-chiffres v4-montant flex items-end tabular-nums ${taille} ${couleur}`}>
            {valeur === null ? (
              <>
                —<span className="sr-only">montant à compléter</span>
              </>
            ) : (
              <>
                {signe}
                {chiffres}
                <span className="text-[0.46em] leading-[1.6] text-v4-discret">&nbsp;€</span>
              </>
            )}
          </span>
          <span className="text-center text-[15px] text-v4-encre/80">{ligne}</span>
        </div>

        <div className="flex justify-center gap-2">
          <a href={`/invoices/${f.id}/pdf`} target="_blank" rel="noopener" className={BOUTON}>
            <Trace d={DOCUMENT} taille={16} />
            Voir le PDF
          </a>
          <button type="button" onClick={onModifier} className={BOUTON}>
            <Trace d={CRAYON} taille={16} />
            Modifier
          </button>
        </div>
      </div>

      {/* Toujours visible, collé en bas. */}
      <div className="mt-auto flex shrink-0 flex-col gap-2 pt-1">
        {action ? (
          <BoutonActionFacture f={f} grand onCompleter={onModifier} onAccepte={onAccepte} />
        ) : (
          <p
            role="status"
            className="squircle flex h-16 items-center justify-center gap-2 bg-v4-entree text-lg font-semibold text-[#141414] ecran-bas:h-14"
          >
            <Trace d="M4.5 10.5l3.5 3.5 7.5-8" epaisseur={2.2} />
            {f.envoyee ? "Encaissée" : "Payée"}
          </p>
        )}
        {/* Payée, la phrase dit le montant (« C'est noté : −64,20 € ») : floue avec lui. */}
        <p className={`px-3 text-center text-sm text-v4-discret ${f.etat === "payee" ? "v4-montant" : ""}`}>
          {aideFacture(f, compteAide, vientDAccepter)}
        </p>
      </div>
    </div>
  );
}
