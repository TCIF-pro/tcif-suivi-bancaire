import { OperationsV4 } from "./OperationsV4";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ compte?: string; mois?: string; op?: string; q?: string }>;
}) {
  const params = await searchParams;
  return <OperationsV4 demande={{ compte: params.compte, mois: params.mois, op: params.op, q: params.q }} />;
}
