import { CompteurVisites } from "@/components/CompteurVisites";

// Inscription et pages légales : lisibles sans compte (PAGES_PUBLIQUES du
// middleware) et habillées en V4 comme la connexion (PAGES_V4_SANS_COMPTE).
// Leurs visites restent comptées comme celles de l'accueil.
export default function LayoutPagesPubliquesV4({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CompteurVisites />
    </>
  );
}
