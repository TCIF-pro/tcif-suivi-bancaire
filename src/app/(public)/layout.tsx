import Link from "next/link";
import { CompteurVisites } from "@/components/CompteurVisites";

// Cadre de l'accueil public, en V4 comme la connexion, lisible sans compte
// (voir PAGES_PUBLIQUES dans src/lib/supabase/middleware.ts).
const LIEN_PIED = "v4-appui inline-flex min-h-11 items-center hover:text-v4-encre";

export default function LayoutPublic({ children }: { children: React.ReactNode }) {
  return (
    <div className="v4-texte v4-fond-points flex min-h-full flex-1 flex-col text-v4-encre">
      <header className="sticky top-0 z-10 bg-v4-fond/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-2.5 md:px-8">
          <Link href="/" className="v4-chiffres v4-appui text-[32px] leading-none">
            TCIF
          </Link>
          <nav aria-label="Compte" className="flex items-center gap-1">
            <Link href="/login" className="v4-appui inline-flex h-11 items-center px-3 text-sm font-semibold text-v4-discret hover:text-v4-encre">
              Se connecter
            </Link>
            <Link
              href="/inscription"
              className="v4-appui squircle-sm inline-flex h-11 items-center bg-v4-inverse px-4 text-sm font-semibold text-v4-sur-inverse"
            >
              Créer un compte
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <CompteurVisites />

      <footer className="border-t border-dashed border-v4-trait">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-v4-discret md:flex-row md:items-center md:justify-between md:px-8">
          <p>© {new Date().getFullYear()} TCIF</p>
          <nav aria-label="Informations légales" className="flex flex-wrap gap-x-5">
            <Link href="/mentions-legales" className={LIEN_PIED}>
              Mentions légales
            </Link>
            <Link href="/conditions" className={LIEN_PIED}>
              Conditions générales
            </Link>
            <Link href="/confidentialite" className={LIEN_PIED}>
              Confidentialité
            </Link>
            <a href="mailto:contact@tcif-pro.fr" className={LIEN_PIED}>
              contact@tcif-pro.fr
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
