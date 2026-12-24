import { redirect } from "next/navigation";

// Ancienne adresse, gardée : la feuille « Nouvel abonnement » de la liste.
export default function NewSubscriptionPage() {
  redirect("/subscriptions?nouveau=1");
}
