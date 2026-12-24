import { ERREUR_PAIEMENT } from "@/lib/abonnement-v4";
import { ReglagesV4 } from "./ReglagesV4";

// Retours en erreur des actions d'abonnement (abonnement-actions.ts, `?erreur=`).
const MESSAGES_ERREUR: Record<string, string> = {
  abonnement: ERREUR_PAIEMENT,
  resiliation: "La résiliation n'a pas abouti. Retente dans un instant, ou écris au support : on s'en occupe.",
};

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; abonnement?: string }>;
}) {
  const { erreur, abonnement } = await searchParams;
  const message = erreur ? (MESSAGES_ERREUR[erreur] ?? "L'opération a échoué. Retente dans un instant.") : null;
  return (
    <>
      {message && (
        <p role="alert" className="v4-texte squircle-sm mb-2.5 bg-v4-depense-fond px-4 py-2.5 text-center text-sm text-v4-depense-petit lg:mb-4">
          {message}
        </p>
      )}
      <ReglagesV4 abonnementSigne={abonnement === "signe"} />
    </>
  );
}
