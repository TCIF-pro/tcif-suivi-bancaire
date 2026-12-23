import Link from "next/link";

/** Bandeau V4 (essai, impayé) : une carte au-dessus de la page, le lien en gras. */
export function BandeauV4({ texte, lien, action, alerte = false }: { texte: string; lien: string; action: string; alerte?: boolean }) {
  return (
    <div className="px-4 pt-3 md:px-2 md:pt-2">
      <p
        role={alerte ? "alert" : undefined}
        className={`v4-texte squircle-sm mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2.5 text-center text-sm ${
          alerte ? "bg-v4-depense-fond text-v4-depense-petit" : "bg-v4-carte text-v4-encre"
        }`}
      >
        <span>{texte}</span>
        <Link href={lien} className="v4-appui font-semibold underline underline-offset-2">
          {action}
        </Link>
      </p>
    </div>
  );
}
