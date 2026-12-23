"use client";

import { useState, useTransition } from "react";
import { actionFacture, etatTexte, texteAction, type FactureV4 } from "@/lib/factures-v4";
import { Tourne } from "@/components/v4/Icone";
import { accepterDevisV4, payerFactureV4 } from "../actions";

// Pièces partagées par la liste (ListeFacturesV4.tsx) et le détail
// (DetailFactureV4.tsx) : la pastille d'état et le bouton d'action.

/** « À payer » (à faire), « Payée » (fait), « Devis en attente » (en pointillés). */
export function Pastille({ f, className = "px-1.5 py-[3px] text-[9px]" }: { f: FactureV4; className?: string }) {
  const style =
    f.etat === "a_payer"
      ? "bg-v4-depense-fond text-v4-depense-petit"
      : f.etat === "payee"
        ? "bg-v4-entree-fond text-v4-entree-petit"
        : "border border-dashed border-v4-discret/60 text-v4-discret";
  return <span className={`v4-etiquette shrink-0 whitespace-nowrap rounded-md tracking-[0.1em] ${className} ${style}`}>{etatTexte(f)}</span>;
}

/**
 * « Je l'ai payée » (rouge), « Je l'ai encaissée » (vert), « Devis accepté »
 * ou « Compléter » (noirs) : le gros bouton du détail, ou le petit du tableau
 * PC. Rien pour une facture payée. « Enregistrement… » tout de suite, puis la
 * page relue montre le nouvel état ; en cas d'échec, le message s'affiche à
 * côté et rien n'a changé.
 */
export function BoutonActionFacture({
  f,
  grand = false,
  onCompleter,
  onAccepte,
}: {
  f: FactureV4;
  grand?: boolean;
  /** « Compléter » : ouvre Modifier. */
  onCompleter: () => void;
  /** « Devis accepté » : la facture à payer qui le remplace. */
  onAccepte?: (id: string) => void;
}) {
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const action = actionFacture(f);
  if (!action) return null;

  function lancer(e: React.MouseEvent) {
    // Dans le tableau : la ligne n'ouvre pas le détail en plus.
    e.stopPropagation();
    if (enCours) return;
    if (action === "completer") return onCompleter();
    setErreur(null);
    demarrer(async () => {
      let r: { erreur?: string; id?: string };
      try {
        r = action === "payer" ? await payerFactureV4(f.id) : await accepterDevisV4(f.id);
      } catch {
        r = { erreur: "Pas de connexion : ce n'est pas enregistré." };
      }
      if (r.erreur) return setErreur(r.erreur);
      if (r.id) onAccepte?.(r.id);
    });
  }

  const couleur =
    action === "payer"
      ? f.envoyee
        ? "bg-v4-entree text-[#141414]"
        : "bg-v4-depense text-[#141414]"
      : "bg-v4-inverse text-v4-sur-inverse";
  const message = erreur && (
    <p role="alert" className={`font-semibold text-v4-depense-petit ${grand ? "text-center text-sm" : "pt-1 text-right text-xs leading-tight"}`}>
      {erreur}
    </p>
  );

  return (
    <>
      {grand && message}
      <button
        type="button"
        onClick={lancer}
        aria-busy={enCours}
        aria-live="polite"
        className={`v4-appui inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap ${couleur} ${
          grand ? "squircle h-16 w-full text-lg ecran-bas:h-14" : "squircle-sm h-[38px] px-3.5 text-[13px]"
        }`}
      >
        {enCours ? (
          <>
            <Tourne />
            Enregistrement…
          </>
        ) : (
          texteAction(action, f.envoyee)
        )}
      </button>
      {!grand && message}
    </>
  );
}
