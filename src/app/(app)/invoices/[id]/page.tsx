import { redirect } from "next/navigation";

// Ancienne adresse, gardée : le détail s'ouvre dans la page Factures.
export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/invoices?facture=${encodeURIComponent(id)}`);
}
