import { redirect } from "next/navigation";
import { PARAMETRES_AJOUT } from "@/lib/ajout-v4";

// Adresse gardée pour les raccourcis iOS et les boutons d'ajout : la feuille
// d'ajout s'ouvre sur l'accueil, avec les mêmes paramètres (compte et
// catégorie par leur NOM, qu'un raccourci peut connaître).
export default async function NewTransactionPage({
  searchParams,
}: {
  searchParams: Promise<Partial<Record<keyof typeof PARAMETRES_AJOUT, string>>>;
}) {
  const params = await searchParams;
  const suite = new URLSearchParams({ ajouter: "1" });
  for (const nom of Object.keys(PARAMETRES_AJOUT) as (keyof typeof PARAMETRES_AJOUT)[]) {
    const valeur = params[nom];
    if (typeof valeur === "string" && valeur) suite.set(nom, valeur);
  }
  redirect(`/dashboard?${suite}`);
}
