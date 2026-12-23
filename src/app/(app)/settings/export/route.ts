import { NextResponse, type NextRequest } from "next/server";
import { todayDateString } from "@/lib/dates";
import { bornesExport, csvOperations, estPeriodeExport, type LigneExport } from "@/lib/export-csv";
import { createClient } from "@/lib/supabase/server";

// « Exporter en CSV » des Réglages V4 : le fichier des opérations de la
// personne connectée (règles d'accès de la base), jusqu'à aujourd'hui, sans
// les factures. ?periode=ce-mois|mois-dernier|cette-annee|an-dernier|tout,
// ?compte=<id> (absent : tous les comptes, masqués compris).

const PAGE = 1000; // lignes par lecture (plafond de la base)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.nextUrl.origin));

  const demande = request.nextUrl.searchParams;
  const periode = estPeriodeExport(demande.get("periode")) ? (demande.get("periode") as Parameters<typeof bornesExport>[0]) : "ce-mois";
  // Un id seulement : la valeur entre dans le filtre de la requête.
  const compte = UUID.test(demande.get("compte") ?? "") ? (demande.get("compte") as string) : null;
  const today = todayDateString();
  const { debut, fin } = bornesExport(periode, today);

  const { data: comptes } = await supabase.from("accounts").select("id, name");
  const noms = new Map((comptes ?? []).map((c) => [c.id as string, c.name as string]));

  const lignes: LigneExport[] = [];
  for (let depuis = 0; ; depuis += PAGE) {
    let requete = supabase
      .from("transactions")
      .select("type, amount, label, occurred_on, account_id, transfer_account_id, categories(name)")
      .lte("occurred_on", fin)
      .order("occurred_on", { ascending: true })
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(depuis, depuis + PAGE - 1);
    if (debut) requete = requete.gte("occurred_on", debut);
    if (compte) requete = requete.or(`account_id.eq.${compte},transfer_account_id.eq.${compte}`);
    const { data, error } = await requete;
    if (error) {
      console.error("[export CSV] lecture impossible", error);
      return new NextResponse("L'export n'a pas pu se faire. Retente dans un instant.", {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
    for (const t of data) lignes.push({ ...t, categorie: (t.categories as unknown as { name: string } | null)?.name ?? null });
    if (data.length < PAGE) break;
  }

  const nomCompte = compte ? `-${(noms.get(compte) ?? "compte").replace(/[^\p{L}\p{N}]+/gu, "-")}` : "";
  const fichier = `tcif-operations-${periode}${nomCompte}-${today}.csv`;
  // BOM UTF-8 : Excel lit alors les accents correctement.
  return new NextResponse(`\uFEFF${csvOperations(lignes, noms, compte)}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${fichier.normalize("NFD").replace(/[\u0300-\u036f]/g, "")}"; filename*=UTF-8''${encodeURIComponent(fichier)}`,
      "cache-control": "no-store",
    },
  });
}
