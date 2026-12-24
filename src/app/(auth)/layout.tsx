export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Le fond à points, et peu de marge pour les écrans qui prennent toute la
  // hauteur (connexion, premier lancement, abonnement).
  return (
    <div className="v4-fond-points flex flex-1 items-center justify-center px-5 py-6">
      {children}
    </div>
  );
}
