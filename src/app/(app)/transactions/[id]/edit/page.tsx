import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Adresse gardée (c'est celle des notifications Apple Pay) : le détail
// s'ouvre dans la page Opérations, sur le compte et le mois de l'opération.
export default async function EditTransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: operation } = await supabase
    .from("transactions")
    .select("account_id, occurred_on")
    .eq("id", id)
    .maybeSingle();
  if (!operation) notFound();
  const adresse = new URLSearchParams({ mois: operation.occurred_on.slice(0, 7), op: id });
  if (operation.account_id) adresse.set("compte", operation.account_id);
  redirect(`/transactions?${adresse}`);
}
