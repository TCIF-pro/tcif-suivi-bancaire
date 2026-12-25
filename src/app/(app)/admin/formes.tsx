// Formes de l'Administration V4, partagées par la page (serveur) et la liste
// des comptes (client) : un fichier sans « use client ».

export type Ton = "noir" | "vert" | "rouge" | "gris" | "pointille";

const TONS: Record<Ton, string> = {
  noir: "bg-v4-inverse text-v4-sur-inverse",
  vert: "bg-v4-entree-fond text-v4-entree-petit",
  rouge: "bg-v4-depense-fond text-v4-depense-petit",
  gris: "bg-v4-tuile text-v4-encre",
  pointille: "border border-dashed border-v4-discret/60 text-v4-discret",
};

/** Petite étiquette (« TRAITÉ », « INSCRIPTION »…), comme celles des factures. */
export function Pastille({ ton, children }: { ton: Ton; children: React.ReactNode }) {
  return (
    <span className={`v4-etiquette shrink-0 rounded-md px-1.5 py-[3px] text-[9px] tracking-[0.1em] whitespace-nowrap ${TONS[ton]}`}>
      {children}
    </span>
  );
}

/** Petit bouton des messages et du mot de passe (comme ceux des Réglages) ; son fond est donné à côté. */
export const PETIT_BOUTON =
  "v4-appui squircle-sm inline-flex h-10 shrink-0 items-center justify-center gap-1.5 px-3.5 text-sm font-semibold disabled:opacity-50";
