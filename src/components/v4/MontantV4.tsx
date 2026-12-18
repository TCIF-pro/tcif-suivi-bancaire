import { decouperChiffres, montantV4, type SensMontant } from "@/lib/montant-v4";

// Montant de la V4. Le signe et la couleur viennent de la valeur
// (lib/montant-v4.ts) : rouge « − » dépense, vert « + » entrée, gris à zéro.
// - gros (24 px et plus) : couleur vive, chiffres qui roulent façon casino ;
// - petit (moins de 24 px) : nuance plus foncée pour rester lisible, fixe.
// La taille du texte se donne par className.

const COULEURS: Record<"gros" | "petit", Record<SensMontant, string>> = {
  gros: { depense: "text-v4-depense", entree: "text-v4-entree", zero: "text-v4-discret" },
  petit: { depense: "text-v4-depense-petit", entree: "text-v4-entree-petit", zero: "text-v4-discret" },
};

// Deux tours de 0 à 9 : la colonne s'arrête au second, après avoir défilé.
const COLONNE = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0\n1\n2\n3\n4\n5\n6\n7\n8\n9";

export function MontantV4({
  valeur,
  taille = "gros",
  className = "",
}: {
  valeur: number;
  taille?: "gros" | "petit";
  className?: string;
}) {
  const { sens, signe, chiffres } = montantV4(valeur);
  const classes = `v4-chiffres whitespace-nowrap tabular-nums ${COULEURS[taille][sens]} ${className}`;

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
        {decouperChiffres(chiffres).map((c, i) =>
          "chiffre" in c ? (
            <span key={i} className="v4-roue">
              {/* Chaque chiffre s'arrête 0,12 s après le précédent. */}
              <span style={{ transform: `translateY(-${10 + c.chiffre}em)`, animationDelay: `${0.25 + c.rang * 0.12}s` }}>
                {COLONNE}
              </span>
            </span>
          ) : (
            <span key={i} className="whitespace-pre">
              {c.texte}
            </span>
          ),
        )}
        {/* « € » plus petit et gris, comme dans les maquettes. */}
        <span className="text-[0.46em] leading-[1.6] text-v4-discret">&nbsp;€</span>
      </span>
    </span>
  );
}
