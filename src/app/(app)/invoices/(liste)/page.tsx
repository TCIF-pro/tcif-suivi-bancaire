import { FacturesV4 } from "./FacturesV4";

export default async function InvoicesPage({
  searchParams,
}: {
  // Le compte affiché, la facture ou l'import à ouvrir à l'arrivée
  // (anciennes adresses, voir upload/ et [id]/).
  searchParams: Promise<{ compte?: string; facture?: string; importer?: string }>;
}) {
  const params = await searchParams;
  return <FacturesV4 compte={params.compte} facture={params.facture} importer={params.importer === "1"} />;
}
