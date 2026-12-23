import Link from "next/link";
import { createClient, utilisateurConnecte } from "@/lib/supabase/server";
import { voitInterfaceV4 } from "@/lib/auth/roles";
import { InvoiceFilters } from "../components/InvoiceFilters";
import { InvoiceList, type InvoiceRow } from "../components/InvoiceList";
import { FacturesV4 } from "./FacturesV4";

interface InvoicesPageProps {
  // V4 seulement (FacturesV4.tsx) : le compte affiché, la facture ou
  // l'import à ouvrir à l'arrivée (anciennes adresses, voir upload/ et [id]/).
  searchParams: Promise<{ doc_type?: string; status?: string; compte?: string; facture?: string; importer?: string }>;
}

export default async function InvoicesPage({ searchParams }: InvoicesPageProps) {
  const params = await searchParams;
  // Comptes V4 : la nouvelle page. Sans le marqueur, rien ne change.
  if (voitInterfaceV4(await utilisateurConnecte())) {
    return <FacturesV4 compte={params.compte} facture={params.facture} importer={params.importer === "1"} />;
  }

  const supabase = await createClient();

  let query = supabase
    .from("invoices")
    .select("id, doc_type, party_name, amount, issued_date, status")
    .order("created_at", { ascending: false });

  if (params.doc_type) query = query.eq("doc_type", params.doc_type);
  if (params.status) query = query.eq("status", params.status);

  const { data: invoices } = await query;

  const rows: InvoiceRow[] = (invoices ?? []).map((i) => ({
    id: i.id,
    docType: i.doc_type,
    partyName: i.party_name,
    amount: i.amount !== null ? Number(i.amount) : null,
    issuedDate: i.issued_date,
    status: i.status,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Factures &amp; devis
        </h1>
        <Link
          href="/invoices/upload"
          className="inline-flex h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
        >
          Importer un PDF
        </Link>
      </div>

      <InvoiceFilters values={params} />

      <InvoiceList rows={rows} />
    </div>
  );
}
