import type { IconeCategorie } from "@/lib/ajout-v4";
import type { IconeOperation } from "@/lib/operations-v4";

// Icônes de la V4 (traits des maquettes, dessinées sur 20 × 20), partagées
// par la feuille d'ajout et la page Opérations.

export const ICONES_CATEGORIE: Record<IconeCategorie, string> = {
  panier: "M3 4h2l1.6 7.4a1 1 0 0 0 1 .8h6.3a1 1 0 0 0 1-.8L16.5 7H6M8.5 15.5h.01M14 15.5h.01",
  pompe: "M4 17V4.5A1.5 1.5 0 0 1 5.5 3h5A1.5 1.5 0 0 1 12 4.5V17M3 17h10M12 8.5h1.5a1 1 0 0 1 1 1V13a1 1 0 0 0 2 0V7.5l-2-2",
  couverts: "M6 3v6a2 2 0 0 0 4 0V3M8 9v8M14 3c-1.5 1-2 3-2 5s1 3 2 3v6",
  coeur: "M10 16.5s-6-3.6-6-8A3.3 3.3 0 0 1 10 6.3 3.3 3.3 0 0 1 16 8.5c0 4.4-6 8-6 8z",
  ticket:
    "M3 7.5V5.5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v2a2.5 2.5 0 0 0 0 5v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2a2.5 2.5 0 0 0 0-5z",
  abonnement: "M15.5 7.5a6 6 0 1 0 .8 4.5M16 3v4.5h-4.5",
  maison: "M3 9l7-5 7 5v8h-4v-5H7v5H3z",
  mallette: "M3 7h14v9H3zM7 7V5.5A1.5 1.5 0 0 1 8.5 4h3A1.5 1.5 0 0 1 13 5.5V7M3 11h14",
  personne: "M10 3.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 17c.8-3 3.2-4.5 6-4.5s5.2 1.5 6 4.5",
  autre: "M5 10h.01M10 10h.01M15 10h.01",
};

export const ICONES_OPERATION: Record<IconeOperation, string> = {
  ...ICONES_CATEGORIE,
  entree: "M10 16V4M5 9l5-5 5 5",
  virement: "M4 7h11l-3-3M16 13H5l3 3",
  especes: "M3.5 5.5h13a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM10 8.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z",
  depense: "M4 6h12l-1.2 9.5H5.2zM7.5 6a2.5 2.5 0 0 1 5 0",
};

/** L'œil des comptes : montré sur l'accueil, ou caché (barré). */
export const OEIL = "M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10zM10 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z";
export const OEIL_BARRE =
  "M3 3l14 14M8.2 5a8 8 0 0 1 1.8-.5c5 0 8 5.5 8 5.5a14 14 0 0 1-2.4 3M5.6 6.6C3.4 8 2 10 2 10s3 5.5 8 5.5a8 8 0 0 0 3.4-.8";

export function Trace({ d, epaisseur = 1.6, taille = 20 }: { d: string; epaisseur?: number; taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Petit rond qui tourne : une attente en cours. Fixe si le téléphone demande moins d'animations. */
export function Tourne({ taille = 16 }: { taille?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
      style={{ width: taille, height: taille }}
    />
  );
}
