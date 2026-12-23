import { decouperChiffres, montantV4, type SensMontant } from "@/lib/montant-v4";

// Montant de la V4. Le signe et la couleur viennent de la valeur
// (lib/montant-v4.ts) : rouge « − » dépense, vert « + » entrée, gris à zéro ;
// `solde` : en noir sans « + », rouge « − » à découvert.
// - gros (24 px et plus) : couleur vive, chiffres qui roulent façon casino ;
// - petit (moins de 24 px) : nuance plus foncée pour rester lisible, fixe.
// La taille du texte se donne par className.

const COULEURS: Record<"gros" | "petit", Record<SensMontant, string>> = {
  gros: { depense: "text-v4-depense", entree: "text-v4-entree", solde: "text-v4-encre", zero: "text-v4-discret" },
  petit: {
    depense: "text-v4-depense-petit",
    entree: "text-v4-entree-petit",
    solde: "text-v4-encre",
    zero: "text-v4-discret",
  },
};

// Deux tours de 0 à 9 : la colonne s'arrête au second, après avoir défilé.
const COLONNE = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0\n1\n2\n3\n4\n5\n6\n7\n8\n9";

/**
 * Les chiffres d'un texte (« 1 284,50 », « 23 ») qui roulent : chacun part
 * après `depart` secondes et s'arrête 0,12 s après le précédent. À poser dans
 * un élément aria-hidden, à côté du texte lu par le lecteur d'écran.
 */
export function ChiffresQuiRoulent({ texte, depart = 0.25 }: { texte: string; depart?: number }) {
  return decouperChiffres(texte).map((c, i) =>
    "chiffre" in c ? (
      <span key={i} className="v4-roue">
        {/* Délai calculé en CSS (globals.css, .v4-roue) : l'accueil le resserre. */}
        <span
          style={
            { transform: `translateY(-${10 + c.chiffre}em)`, "--depart": `${depart}s`, "--i": c.rang } as React.CSSProperties
          }
        >
          {COLONNE}
        </span>
      </span>
    ) : (
      <span key={i} className="whitespace-pre">
        {c.texte}
      </span>
    ),
  );
}

export function MontantV4({
  valeur,
  taille = "gros",
  solde = false,
  className = "",
}: {
  valeur: number;
  taille?: "gros" | "petit";
  solde?: boolean;
  className?: string;
}) {
  const { sens, signe, chiffres } = montantV4(valeur, { solde });
  const classes = `v4-chiffres v4-montant whitespace-nowrap tabular-nums ${COULEURS[taille][sens]} ${className}`;

  if (taille === "petit") {
    return (
      <span className={`${classes} font-extrabold [font-stretch:75%]`}>
        {signe}
        {chiffres}&nbsp;€
      </span>
    );
  }

  return (
    <span className={`${classes} inline-flex items-end`}>
      {/* Le lecteur d'écran lit le montant, pas les colonnes qui défilent. */}
      <span className="sr-only">
        {signe}
        {chiffres} €
      </span>
      <span aria-hidden="true" className="inline-flex items-end">
        {signe}
        <ChiffresQuiRoulent texte={chiffres} />
        {/* « € » plus petit et gris, comme dans les maquettes. */}
        <span className="text-[0.46em] leading-[1.6] text-v4-discret">&nbsp;€</span>
      </span>
    </span>
  );
}
