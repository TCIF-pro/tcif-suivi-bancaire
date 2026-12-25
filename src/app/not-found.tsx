import Link from "next/link";
import { BOUTON_NOIR } from "./(auth)/formes-v4";

// Page introuvable, pour toute l'app : une adresse qui ne mène nulle part, ou
// notFound() (par exemple /admin pour qui n'est pas admin). Sans compte, une
// adresse inconnue mène d'abord à la connexion (middleware). « Retour à
// l'accueil » mène à l'accueil de l'app si on est connecté. Dans l'app, la
// page s'affiche sous la ligne du haut et au-dessus du menu, sur leur fond.
export default function PageIntrouvable() {
  return (
    <div className="flex flex-1 items-center justify-center px-5 py-6">
      <div className="v4-texte flex w-full max-w-md flex-col text-v4-encre">
        <h1 className="text-[28px] leading-tight font-semibold">Page introuvable</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-v4-discret">Cette adresse ne mène à aucune page de TCIF.</p>
        <Link href="/" className={`${BOUTON_NOIR} mt-8`}>
          {"Retour à l'accueil"}
        </Link>
      </div>
    </div>
  );
}
