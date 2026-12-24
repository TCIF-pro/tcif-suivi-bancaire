import { redirect } from "next/navigation";

// Ancienne adresse, gardée : le détail de l'abonnement, sur la liste.
export default async function EditSubscriptionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/subscriptions?abo=${encodeURIComponent(id)}`);
}
