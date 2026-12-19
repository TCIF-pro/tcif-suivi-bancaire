import { Trace } from "./Icone";

/**
 * Le compte affiché (Opérations, Abonnements) : une pastille avec fond,
 * bordure et flèche, à côté du titre. Le menu natif est posé, invisible,
 * dessus : la liste du téléphone, le clavier sur PC. Un seul choix : pas de
 * flèche ni de menu.
 */
export function PastilleCompte({
  options,
  valeur,
  onChange,
}: {
  options: { id: string; nom: string }[];
  valeur: string;
  onChange: (id: string) => void;
}) {
  const plusieurs = options.length > 1;
  return (
    <div
      className={`squircle-sm relative flex h-11 w-fit max-w-full shrink-0 items-center gap-2 border border-v4-trait bg-v4-carte pl-4 text-[15px] font-semibold text-v4-encre outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent lg:h-10 ${
        plusieurs ? "v4-appui pr-1.5" : "pr-4"
      }`}
    >
      <span className="truncate">{options.find((c) => c.id === valeur)?.nom}</span>
      {plusieurs && (
        <>
          <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-v4-tuile">
            <Trace d="M5 7.5l5 5 5-5" epaisseur={2} taille={14} />
          </span>
          {/* 16 px : en dessous, l'iPhone zoome. */}
          <select
            aria-label="Compte affiché"
            value={valeur}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer text-base opacity-0"
          >
            {options.map((c) => (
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
