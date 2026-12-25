import { BoutonRetour } from "./BoutonRetour";

// Mise en forme commune des pages légales, en V4 : ‹ retour, titre, date de
// mise à jour, puis les sections numérotées dans une seule carte blanche.

export function PageLegale({
  titre,
  miseAJour,
  children,
}: {
  titre: string;
  miseAJour: string;
  children: React.ReactNode;
}) {
  return (
    <article className="v4-texte w-full max-w-2xl self-start text-v4-encre">
      <BoutonRetour />
      <h1 className="mt-5 text-[28px] font-semibold leading-tight">{titre}</h1>
      <p className="mt-1.5 text-sm text-v4-discret">Dernière mise à jour : {miseAJour}</p>
      <div className="squircle mt-6 flex flex-col divide-y divide-dashed divide-v4-trait bg-v4-carte px-5 leading-relaxed lg:px-7">
        {children}
      </div>
    </article>
  );
}

export function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 py-5">
      <h2 className="text-[17px] font-semibold">{titre}</h2>
      <div className="flex flex-col gap-3 text-[15px] text-v4-discret [&_strong]:font-semibold [&_strong]:text-v4-encre">{children}</div>
    </section>
  );
}
