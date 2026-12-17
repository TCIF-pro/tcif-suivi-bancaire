import { after, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { jourAParis } from "@/lib/dates";
import { notifierAchat } from "@/lib/apple-pay/notifier";
import {
  ACHATS_PAR_JOUR,
  FENETRE_DOUBLON_MS,
  MESSAGES,
  type Refus,
  choisirCompte,
  empreinte,
  lireMontantIphone,
  motifExact,
  nettoyer,
  signatureAchat,
} from "@/lib/apple-pay/regles";

// Apple Pay automatique (V4, chantier 1) : reçoit chaque achat envoyé par le
// raccourci « Ajouter à TCIF » de l'iPhone, et en fait une dépense.
//
//   POST /api/apple-pay
//   Authorization: Bearer <clé personnelle>
//   { "montant": "12,50 €", "commercant": "Boulangerie", "carte": "Visa" }
//
// Réponse : { ok: true }, ou { ok: false, message } que le raccourci affiche.
// Puis, après la réponse, la notification « -23,40 € · Supermarché »
// (src/lib/apple-pay/notifier.ts).
//
// Hors du proxy (`/api/` n'y passe pas) : pas de session, la personne est
// reconnue à sa clé. La clé service_role ignore la RLS : CHAQUE requête
// ci-dessous filtre elle-même sur `userId`. Les contrôles de la base (compte
// du même propriétaire, jamais d'épargne pour une carte) s'appliquent quand
// même. La clé n'est jamais écrite dans les journaux.

function refus(raison: Refus, status: number) {
  return NextResponse.json({ ok: false, message: MESSAGES[raison] }, { status });
}

export async function POST(request: Request) {
  const cle = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!cle) return refus("cle", 401);

  const supabase = createAdminClient();
  const { data: proprietaire } = await supabase
    .from("apple_pay_cles")
    .select("user_id")
    .eq("cle_empreinte", empreinte(cle))
    .maybeSingle();
  if (!proprietaire) return refus("cle", 401);
  const userId = proprietaire.user_id as string;

  const corps = await request.json().catch(() => null);
  const montant = lireMontantIphone(corps?.montant);
  if (typeof montant !== "number") return refus(montant, 400);
  const commercant = nettoyer(corps?.commercant) || "Apple Pay";
  const carte = nettoyer(corps?.carte) || "Carte sans nom";
  const aujourdhui = jourAParis();

  try {
    const { count, error: erreurCompte } = await supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("source", "apple_pay")
      .eq("occurred_on", aujourdhui);
    if (erreurCompte) throw erreurCompte;
    if ((count ?? 0) >= ACHATS_PAR_JOUR) return refus("limite", 429);

    // Carte jamais vue : ajoutée, sans compte (elle ira sur Perso).
    const { error: erreurCarte } = await supabase
      .from("apple_pay_cartes")
      .upsert({ user_id: userId, nom: carte }, { onConflict: "user_id,nom", ignoreDuplicates: true });
    if (erreurCarte) throw erreurCarte;

    // Doublon : on note cet achat sur la carte SEULEMENT si le dernier achat
    // noté n'est pas le même (montant + commerçant) depuis moins de 2 minutes.
    // La base fait le test et l'écriture d'un seul coup : deux envois
    // simultanés du même achat ne passent pas tous les deux. Aucune ligne
    // renvoyée = doublon.
    const maintenant = new Date();
    const signature = signatureAchat(montant, commercant);
    const limite = new Date(maintenant.getTime() - FENETRE_DOUBLON_MS).toISOString();
    const { data: fiche, error: erreurFiche } = await supabase
      .from("apple_pay_cartes")
      .update({ dernier_achat_le: maintenant.toISOString(), derniere_signature: signature })
      .eq("user_id", userId)
      .eq("nom", carte)
      .or(`dernier_achat_le.is.null,dernier_achat_le.lt."${limite}",derniere_signature.neq.${signature}`)
      .select("id, account_id")
      .maybeSingle();
    if (erreurFiche) throw erreurFiche;
    if (!fiche) return NextResponse.json({ ok: true, doublon: true });

    const [{ data: comptes }, { data: categories }, { data: precedents }] = await Promise.all([
      supabase
        .from("accounts")
        .select("id, name, kind, is_archived")
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
      supabase.from("categories").select("id").eq("user_id", userId).eq("is_archived", false),
      // La catégorie du dernier achat chez le même commerçant.
      supabase
        .from("transactions")
        .select("category_id")
        .eq("user_id", userId)
        .ilike("label", motifExact(commercant))
        .not("category_id", "is", null)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    const actives = new Set((categories ?? []).map((c) => c.id as string));
    const categorie = (precedents ?? []).find((p) => actives.has(p.category_id as string));

    const accountId = choisirCompte(fiche.account_id as string | null, comptes ?? []);
    const { data: ajout, error: erreurAjout } = await supabase
      .from("transactions")
      .insert({
        user_id: userId,
        type: "expense",
        source: "apple_pay",
        amount: montant,
        occurred_on: aujourdhui,
        label: commercant,
        category_id: categorie?.category_id ?? null,
        account_id: accountId,
      })
      .select("id")
      .single();
    if (erreurAjout) {
      // Achat non enregistré : on oublie la signature, pour qu'un nouvel
      // essai ne passe pas pour un doublon.
      await supabase.from("apple_pay_cartes").update({ derniere_signature: null }).eq("id", fiche.id);
      throw erreurAjout;
    }

    await supabase
      .from("apple_pay_cles")
      .update({ dernier_achat_le: maintenant.toISOString() })
      .eq("user_id", userId);

    // Après la réponse : le raccourci de l'iPhone n'attend pas l'envoi.
    after(() =>
      notifierAchat(supabase, {
        userId,
        transactionId: ajout.id as string,
        accountId,
        montant,
        commercant,
        aujourdhui,
      }),
    );

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (erreur) {
    console.error("[apple-pay] achat non enregistré", erreur);
    return refus("erreur", 500);
  }
}
