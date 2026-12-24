import { redirect } from "next/navigation";

// Ancienne adresse, gardée : l'import se fait dans la page Factures.
export default function UploadInvoicePage() {
  redirect("/invoices?importer=1");
}
