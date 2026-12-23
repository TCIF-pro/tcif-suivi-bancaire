import { ConnexionActuelle } from "./ConnexionActuelle";
import { ConnexionV4 } from "./ConnexionV4";

// `?v4=1` : la connexion de la nouvelle interface (chantier 9), jusqu'à la
// bascule (chantier 10). Le middleware fait alors habiller la page en V4
// (src/app/layout.tsx) ; un compte V4 qui se déconnecte arrive ici.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ v4?: string }> }) {
  const { v4 } = await searchParams;
  return v4 === "1" ? <ConnexionV4 /> : <ConnexionActuelle />;
}
