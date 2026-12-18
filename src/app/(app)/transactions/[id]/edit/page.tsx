import { notFound, redirect } from "next/navigation";
import { createClient, utilisateurConnecte } from "@/lib/supabase/server";
import { voitInterfaceV4 } from "@/lib/auth/roles";
import { formatHeure, formatJourMois } from "@/lib/format";
import { TransactionForm } from "../../components/TransactionForm";
import { updateTransaction } from "../../actions";

interface EditTransactionPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditTransactionPage({
  params,
}: EditTransactionPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  // Comptes V4 : le détail s'ouvre dans la page Opérations, sur le compte et
  // le mois de l'opération (c'est l'adresse des notifications Apple Pay).
  // Sans le marqueur, rien ne change.
  if (voitInterfaceV4(await utilisateurConnecte())) {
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

  const [{ data: transaction }, { data: categories }, { data: accounts }] =
    await Promise.all([
      supabase
        .from("transactions")
        .select(
          "id, type, amount, occurred_on, label, category_id, account_id, notes, transfer_account_id, source, created_at",
        )
        .eq("id", id)
        .single(),
      supabase
        .from("categories")
        .select("id, name")
        .eq("is_archived", false)
        .order("created_at", { ascending: true }),
      supabase
        .from("accounts")
        .select("id, name, kind")
        .eq("is_archived", false)
        .order("created_at", { ascending: true }),
    ]);

  if (!transaction) {
    notFound();
  }

  const { data: quickLabels } = await supabase
    .from("quick_labels")
    .select("id, label, type, category_id")
    .order("position", { ascending: true });

  const libellesRapides = (quickLabels ?? []).map((q) => ({
    id: q.id,
    label: q.label,
    type: q.type,
    categoryId: q.category_id,
  }));

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
        Modifier la transaction
      </h1>
      {transaction.source === "apple_pay" && (
        <p className="-mt-4 text-sm text-muted">
          Ajouté tout seul par Apple Pay, le {formatJourMois(transaction.created_at)} à{" "}
          {formatHeure(transaction.created_at)}
        </p>
      )}
      <TransactionForm
        action={updateTransaction.bind(null, id)}
        categories={categories ?? []}
        accounts={accounts ?? []}
        libellesRapides={libellesRapides}
        submitLabel="Enregistrer"
        defaultValues={{
          type: transaction.type,
          amount: Number(transaction.amount),
          occurred_on: transaction.occurred_on,
          label: transaction.label,
          category_id: transaction.category_id,
          account_id: transaction.account_id,
          notes: transaction.notes,
          transfer_account_id: transaction.transfer_account_id,
        }}
      />
    </div>
  );
}
