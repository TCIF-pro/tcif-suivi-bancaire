import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// « Voir le PDF » du détail V4 : ouvert dans un nouvel onglet, renvoie vers un
// lien signé de 10 minutes (comme l'ancien détail). La lecture passe par les
// règles d'accès de la base : seulement une facture de la personne connectée.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.nextUrl.origin));

  const { data: facture } = await supabase.from("invoices").select("file_path").eq("id", id).eq("user_id", user.id).maybeSingle();
  const { data: lien } = facture
    ? await supabase.storage.from("invoices").createSignedUrl(facture.file_path, 600)
    : { data: null };
  if (!lien) {
    return new NextResponse("Ce PDF n'est pas disponible pour l'instant.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  return NextResponse.redirect(lien.signedUrl);
}
