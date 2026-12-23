export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // V4 (`v4:`, sous <html data-interface="v4">) : le fond à points, et moins
  // de marge pour les écrans qui prennent toute la hauteur (connexion,
  // premier lancement, abonnement). Sans la V4, rien ne change.
  return (
    <div className="flex flex-1 items-center justify-center bg-background px-4 py-12 v4:v4-fond-points v4:px-5 v4:py-6">
      {children}
    </div>
  );
}
