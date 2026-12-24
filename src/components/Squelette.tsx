// Briques des écrans de chargement (fichiers `loading.tsx`).
//
// Pendant que le serveur prépare une page, Next affiche immédiatement son
// `loading.tsx` à la place du contenu : la barre de navigation reste en place
// et le tap répond tout de suite, au lieu d'un écran figé sur l'ancienne page.
//
// Les squelettes reprennent la forme et la taille du vrai contenu, pour que
// la page ne « saute » pas quand celui-ci arrive. Ce qu'on connaît déjà (le
// titre de la page, le bouton « Ajouter ») est affiché pour de vrai.

// Un bloc gris qui « respire ». Sa taille et sa forme se donnent en classes
// Tailwind (`h-4 w-32`, `rounded-full`...). Le style est dans globals.css.
export function Bloc({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`squelette rounded-lg ${className}`} />;
}

// Enveloppe de chaque écran de chargement. `role="status"` fait annoncer
// « Chargement de … » par les lecteurs d'écran (VoiceOver sur iPhone), qui
// sinon ne verraient qu'une page vide.
export function EcranDeChargement({
  quoi,
  className = "flex flex-col gap-6",
  children,
}: {
  quoi: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">Chargement {quoi}…</span>
      {children}
    </div>
  );
}

// Carte blanche (ou sombre) aux bords arrondis, comme les sections des pages.
export function CarteSquelette({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6 ${className}`}
    >
      {children}
    </div>
  );
}
