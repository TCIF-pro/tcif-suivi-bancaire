import { AbonnementsV4 } from "./AbonnementsV4";

export default async function SubscriptionsPage({
  searchParams,
}: {
  // Le compte affiché, la feuille ou le détail à ouvrir à l'arrivée
  // (anciennes adresses, voir new/ et [id]/edit/).
  searchParams: Promise<{ compte?: string; nouveau?: string; abo?: string }>;
}) {
  const { compte, nouveau, abo } = await searchParams;
  return <AbonnementsV4 compte={compte} nouveau={nouveau === "1"} abo={abo} />;
}
