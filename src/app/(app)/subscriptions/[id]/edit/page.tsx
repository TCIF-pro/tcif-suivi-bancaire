import { notFound, redirect } from "next/navigation";
import { createClient, utilisateurConnecte } from "@/lib/supabase/server";
import { voitInterfaceV4 } from "@/lib/auth/roles";
import { SubscriptionForm } from "../../components/SubscriptionForm";
import { updateSubscription } from "../../actions";

interface EditSubscriptionPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erreur?: string }>;
}

export default async function EditSubscriptionPage({
  params,
  searchParams,
}: EditSubscriptionPageProps) {
  const { id } = await params;
  // Comptes V4 : le détail de l'abonnement, sur la liste.
  if (voitInterfaceV4(await utilisateurConnecte())) redirect(`/subscriptions?abo=${encodeURIComponent(id)}`);

  const { erreur } = await searchParams;
  const supabase = await createClient();

  const [{ data: subscription }, { data: categories }, { data: accounts }] =
    await Promise.all([
      supabase
        .from("subscriptions")
        .select(
          "id, name, amount, frequency, next_billing_date, category_id, account_id, notes, is_active, is_savings, transfer_account_id",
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

  if (!subscription) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
        Modifier l&apos;abonnement
      </h1>
      <SubscriptionForm
        action={updateSubscription.bind(null, id)}
        categories={categories ?? []}
        accounts={accounts ?? []}
        erreur={erreur}
        submitLabel="Enregistrer"
        defaultValues={{
          name: subscription.name,
          amount: Number(subscription.amount),
          frequency: subscription.frequency,
          next_billing_date: subscription.next_billing_date,
          category_id: subscription.category_id,
          account_id: subscription.account_id,
          notes: subscription.notes,
          is_active: subscription.is_active,
          is_savings: subscription.is_savings,
          transfer_account_id: subscription.transfer_account_id,
        }}
      />
    </div>
  );
}
