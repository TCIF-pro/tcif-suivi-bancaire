"use server";

import { redirect } from "next/navigation";
import { lireMontant } from "@/lib/montant";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { extractPdfText } from "@/lib/pdf/extract";
import { parseInvoiceFields } from "@/lib/pdf/parse-fields";
import { estDemo } from "@/lib/auth/roles";
import { todayDateString } from "@/lib/dates";
import { compteParDefautFacture } from "@/lib/factures-v4";

export interface FichierImporte {
  // Chemin du PDF que le navigateur vient de déposer dans Storage.
  chemin: string;
  nomFichier: string;
  docType: string;
  direction: string;
}

export type ResultatImport = { id: string } | { erreur: string };

// Chemin attendu : "{id de l'utilisateur}/{uuid}.pdf". L'uuid devient l'id de
// la facture, ce qui empêche aussi d'enregistrer deux fois le même fichier.
const FORMAT_CHEMIN = /^([0-9a-f-]{36})\/([0-9a-f-]{36})\.pdf$/;

// Deuxième moitié de l'import. Le PDF n'arrive PAS ici : Vercel refuse tout
// envoi de plus de 4,5 Mo vers le serveur, avant même que ce code tourne. Le
// navigateur le dépose donc directement dans Supabase Storage (voir
// FormulaireImport.tsx), puis n'envoie ici que son chemin — quelques octets.
// Le serveur relit le fichier depuis Storage, où la limite de Vercel ne
// s'applique pas, pour en extraire le texte.
export async function enregistrerFactureImportee(
  fichier: FichierImporte,
): Promise<ResultatImport> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: "session" };
  // Refusé aussi par le stockage lui-même (migration 0017).
  if (estDemo(user)) return { erreur: "demo" };

  // Le chemin vient du navigateur : on n'en fait rien sans vérifier qu'il est
  // bien dans le dossier de l'utilisateur connecté. (Storage refuserait de
  // toute façon de lire le dossier d'un autre, grâce à ses règles d'accès.)
  const format = FORMAT_CHEMIN.exec(fichier.chemin);
  if (!format || format[1] !== user.id) return { erreur: "fichier-vide" };
  const id = format[2];

  const docType = fichier.docType === "devis" ? "devis" : "facture";
  const direction = fichier.direction === "sent" ? "sent" : "received";

  const { data: contenu, error: erreurLecture } = await supabase.storage
    .from("invoices")
    .download(fichier.chemin);
  if (erreurLecture || !contenu) {
    console.error("[invoices] PDF déposé introuvable dans le Storage", erreurLecture);
    return { erreur: "storage" };
  }

  const buffer = Buffer.from(await contenu.arrayBuffer());

  // Le stockage ne vérifie que le type ANNONCÉ par le navigateur. Un vrai PDF
  // commence toujours par "%PDF" : sinon, on retire le fichier et on refuse.
  if (buffer.subarray(0, 4).toString("latin1") !== "%PDF") {
    await supabase.storage.from("invoices").remove([fichier.chemin]);
    return { erreur: "pas-un-pdf" };
  }

  // Volontairement hors de tout garde-fou d'erreur : `extractPdfText` ne lève
  // jamais. Un PDF illisible renvoie une chaîne vide et la facture est créée
  // quand même, en attente de correction manuelle.
  const text = await extractPdfText(buffer);
  const parsed = parseInvoiceFields(text);
  const hasUsableExtraction = parsed.confidence !== "failed";

  const { error: erreurFacture } = await supabase.from("invoices").insert({
    id,
    user_id: user.id,
    doc_type: docType,
    direction,
    status: "pending_review",
    file_path: fichier.chemin,
    file_name: fichier.nomFichier.slice(0, 255) || "facture.pdf",
    extracted_amount: parsed.amount,
    extracted_date: parsed.date,
    extracted_party_name: parsed.partyName,
    extraction_confidence: parsed.confidence,
    amount: hasUsableExtraction ? parsed.amount : null,
    issued_date: hasUsableExtraction ? parsed.date : null,
    party_name: hasUsableExtraction ? parsed.partyName : null,
  });
  if (erreurFacture) {
    // Sans facture, le fichier ne serait rattaché à rien : on le retire.
    console.error("[invoices] facture non créée après l'envoi du PDF", erreurFacture);
    await supabase.storage.from("invoices").remove([fichier.chemin]);
    return { erreur: "enregistrement" };
  }

  revalidatePath("/invoices");
  // Pas de redirect() ici : le formulaire attend cette réponse pour savoir si
  // tout s'est bien passé, puis navigue lui-même vers la facture.
  return { id };
}

// Enregistre les corrections manuelles et, selon l'état de la facture/devis :
// - pas encore confirmée + champs complets -> confirme et crée la transaction
//   liée (facture uniquement) ;
// - déjà confirmée -> pas de nouvelle transaction, mais la transaction liée
//   existante est resynchronisée sur les nouvelles valeurs.
export async function saveInvoice(id: string, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  // « 12,50 » comme « 12.50 » ; vide ou illisible : pas de montant.
  const amount = lireMontant(formData.get("amount"));
  const issuedDate = formData.get("issued_date")
    ? String(formData.get("issued_date"))
    : null;
  const partyName = formData.get("party_name")
    ? String(formData.get("party_name"))
    : null;
  const categoryId = formData.get("category_id")
    ? String(formData.get("category_id"))
    : null;
  // Le compte sur lequel la facture est réglée. Il vit sur la facture, qui fait
  // foi, et il est recopié sur la transaction liée à chaque enregistrement.
  const accountId = formData.get("account_id")
    ? String(formData.get("account_id"))
    : null;

  const { data: current } = await supabase
    .from("invoices")
    .select("doc_type, direction, status, file_name")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();
  if (!current) return;

  const wasConfirmed = current.status === "confirmed";
  const canConfirmNow = amount !== null && issuedDate !== null;
  const nextStatus =
    !wasConfirmed && current.status === "pending_review" && canConfirmNow
      ? "confirmed"
      : current.status;

  await supabase
    .from("invoices")
    .update({
      amount,
      issued_date: issuedDate,
      party_name: partyName,
      category_id: categoryId,
      account_id: accountId,
      status: nextStatus,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (current.doc_type === "facture") {
    if (!wasConfirmed && nextStatus === "confirmed") {
      await supabase.from("transactions").insert({
        user_id: user.id,
        type: current.direction === "received" ? "expense" : "income",
        amount,
        occurred_on: issuedDate,
        label: partyName ?? current.file_name,
        category_id: categoryId,
        // Sans compte, la transaction comptait dans « Tous » mais disparaissait
        // du filtre Pro comme du filtre Perso.
        account_id: accountId,
        source: "invoice",
        invoice_id: id,
      });
    } else if (wasConfirmed) {
      await supabase
        .from("transactions")
        .update({
          amount,
          occurred_on: issuedDate,
          label: partyName ?? current.file_name,
          category_id: categoryId,
          account_id: accountId,
        })
        .eq("invoice_id", id)
        .eq("user_id", user.id);
    }
  }

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
}

export async function convertDevisToFacture(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { data: devis } = await supabase
    .from("invoices")
    .select(
      "direction, amount, issued_date, party_name, category_id, account_id, file_path, file_name",
    )
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!devis) return;

  const newId = crypto.randomUUID();

  await supabase.from("invoices").insert({
    id: newId,
    user_id: user.id,
    doc_type: "facture",
    direction: devis.direction,
    status: "pending_review",
    file_path: devis.file_path,
    file_name: devis.file_name,
    amount: devis.amount,
    issued_date: devis.issued_date,
    party_name: devis.party_name,
    category_id: devis.category_id,
    account_id: devis.account_id,
    converted_from_devis_id: id,
  });

  await supabase
    .from("invoices")
    .update({ status: "converted", converted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  redirect(`/invoices/${newId}`);
}

export async function archiveInvoice(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from("invoices")
    .update({ status: "archived" })
    .eq("id", id)
    .eq("user_id", user.id);

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
}

export async function deleteInvoice(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { data: invoice } = await supabase
    .from("invoices")
    .select("file_path, status")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!invoice || invoice.status !== "pending_review") return;

  await supabase.storage.from("invoices").remove([invoice.file_path]);
  await supabase.from("invoices").delete().eq("id", id).eq("user_id", user.id);

  revalidatePath("/invoices");
  redirect("/invoices");
}

// ---------------------------------------------------------------------------
// V4 (chantier 7) : le détail et la feuille « Modifier ». Comme les autres
// feuilles V4, ces actions répondent `{ erreur }` au lieu de changer de page.
// Les actions ci-dessus (ancienne interface) ne changent pas. Règles tenues
// ici, quoi que la page envoie :
// - « Je l'ai payée » (ou encaissée) crée l'opération à la DATE DU JOUR
//   (décision de Tom, propre à la V4), sur le compte de la facture, sinon Pro ;
// - un devis ne touche jamais le solde : « Devis accepté » le transforme en
//   facture à payer, comme l'ancienne interface, sans changer de page ;
// - Modifier ne rend jamais une facture payée ; sur une payée, l'opération
//   suit les changements, sauf sa date (celle du paiement) ;
// - Supprimer : seulement une facture à payer ou un devis en attente.
// ---------------------------------------------------------------------------

type ReponseV4 = { erreur?: string };

const SESSION = "Session expirée : reconnecte-toi.";

// Les soldes du menu et de l'accueil changent avec les opérations.
const revaliderTout = () => revalidatePath("/", "layout");

export async function payerFactureV4(id: string): Promise<ReponseV4> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: SESSION };

  const { data: f } = await supabase
    .from("invoices")
    .select("doc_type, direction, status, amount, issued_date, party_name, file_name, category_id, account_id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!f) return { erreur: "Cette facture n'existe plus." };
  if (f.doc_type !== "facture") return { erreur: "Un devis se paie une fois accepté." };
  // Déjà payée (second appui, autre onglet) : rien à refaire.
  if (f.status !== "pending_review") return {};
  if (f.amount === null || f.issued_date === null) return { erreur: "Complète d'abord le montant et la date." };

  let compte: string | null = f.account_id;
  if (!compte) {
    const { data: comptes } = await supabase
      .from("accounts")
      .select("id, name, kind")
      .eq("is_archived", false)
      .order("created_at", { ascending: true });
    compte = compteParDefautFacture(comptes ?? [])?.id ?? null;
    if (!compte) return { erreur: "Ajoute d'abord un compte courant dans les Réglages." };
  }

  // L'opération d'abord : une facture payée a toujours la sienne. Une seule
  // par facture (invoice_id unique) : un second appui simultané est refusé ici.
  const { error: erreurOperation } = await supabase.from("transactions").insert({
    user_id: user.id,
    type: f.direction === "received" ? "expense" : "income",
    amount: f.amount,
    occurred_on: todayDateString(),
    label: f.party_name ?? f.file_name,
    category_id: f.category_id,
    account_id: compte,
    source: "invoice",
    invoice_id: id,
  });
  if (erreurOperation) {
    if (erreurOperation.code === "23505") return {};
    console.error("[factures-v4] opération non créée", erreurOperation);
    return { erreur: "Ce n'est pas enregistré. Réessaie." };
  }

  const { error } = await supabase
    .from("invoices")
    .update({ status: "confirmed", account_id: compte })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("status", "pending_review");
  if (error) {
    // Pas d'opération sans facture payée : on la retire.
    console.error("[factures-v4] facture non marquée payée", error);
    await supabase.from("transactions").delete().eq("invoice_id", id).eq("user_id", user.id);
    return { erreur: "Ce n'est pas enregistré. Réessaie." };
  }

  revaliderTout();
  return {};
}

/** « Devis accepté » : la facture à payer qui le remplace (son id), comme convertDevisToFacture. */
export async function accepterDevisV4(id: string): Promise<ReponseV4 & { id?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: SESSION };

  const { data: devis } = await supabase
    .from("invoices")
    .select("doc_type, status, direction, amount, issued_date, party_name, category_id, account_id, file_path, file_name")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!devis || devis.doc_type !== "devis") return { erreur: "Ce devis n'existe plus." };
  if (devis.status === "converted") {
    // Déjà accepté (second appui) : la facture qui le remplace.
    const { data: deja } = await supabase
      .from("invoices")
      .select("id")
      .eq("converted_from_devis_id", id)
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();
    return deja ? { id: deja.id } : { erreur: "Ce devis a déjà été accepté." };
  }
  if (devis.status !== "pending_review" && devis.status !== "confirmed") return { erreur: "Ce devis n'est plus en attente." };

  const nouvelId = crypto.randomUUID();
  const { error: erreurFacture } = await supabase.from("invoices").insert({
    id: nouvelId,
    user_id: user.id,
    doc_type: "facture",
    direction: devis.direction,
    status: "pending_review",
    file_path: devis.file_path,
    file_name: devis.file_name,
    amount: devis.amount,
    issued_date: devis.issued_date,
    party_name: devis.party_name,
    category_id: devis.category_id,
    account_id: devis.account_id,
    converted_from_devis_id: id,
  });
  if (erreurFacture) {
    console.error("[factures-v4] facture non créée depuis le devis", erreurFacture);
    return { erreur: "Ce n'est pas enregistré. Réessaie." };
  }

  const { error } = await supabase
    .from("invoices")
    .update({ status: "converted", converted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) {
    console.error("[factures-v4] devis non marqué accepté", error);
    await supabase.from("invoices").delete().eq("id", nouvelId).eq("user_id", user.id);
    return { erreur: "Ce n'est pas enregistré. Réessaie." };
  }

  revaliderTout();
  return { id: nouvelId };
}

/** Feuille « Modifier » : nom, montant, date, compte, catégorie. */
export async function modifierFactureV4(id: string, formData: FormData): Promise<ReponseV4> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: SESSION };

  const texte = (nom: string) => String(formData.get(nom) ?? "").trim() || null;
  const montant = texte("amount") === null ? null : lireMontant(formData.get("amount"));
  if (texte("amount") !== null && (montant === null || montant <= 0)) return { erreur: "Ce montant n'est pas lisible." };
  const date = texte("issued_date");
  if (date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { erreur: "Cette date n'est pas lisible." };
  const nom = texte("party_name");
  const compte = texte("account_id");
  const categorie = texte("category_id");

  const { data: f } = await supabase
    .from("invoices")
    .select("doc_type, status, file_name, transactions!transactions_invoice_id_fkey(id)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!f || f.status === "converted") return { erreur: "Cette facture n'existe plus." };
  const operation = Array.isArray(f.transactions) ? f.transactions.length > 0 : Boolean(f.transactions);
  // Une payée garde de quoi l'être (contrainte de la base).
  if ((f.status === "confirmed" || operation) && (montant === null || date === null)) {
    return { erreur: "Une facture payée garde son montant et sa date." };
  }

  const { error } = await supabase
    .from("invoices")
    .update({ party_name: nom, amount: montant, issued_date: date, account_id: compte, category_id: categorie })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) {
    console.error("[factures-v4] facture non modifiée", error);
    return { erreur: "Les changements n'ont pas été enregistrés. Réessaie." };
  }

  if (operation) {
    const { error: erreurOperation } = await supabase
      .from("transactions")
      .update({ amount: montant, label: nom ?? f.file_name, category_id: categorie, account_id: compte })
      .eq("invoice_id", id)
      .eq("user_id", user.id);
    if (erreurOperation) {
      console.error("[factures-v4] opération de la facture non suivie", erreurOperation);
      return { erreur: "La facture est enregistrée, mais pas son opération. Réessaie." };
    }
  }

  revaliderTout();
  return {};
}

/** Supprimer (dans Modifier) : une facture à payer ou un devis en attente, et son PDF s'il ne sert plus. */
export async function supprimerFactureV4(id: string): Promise<ReponseV4> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: SESSION };

  const { data: f } = await supabase
    .from("invoices")
    .select("doc_type, status, file_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!f) return {};
  const enAttente = f.status === "pending_review" || (f.doc_type === "devis" && f.status === "confirmed");
  if (!enAttente) return { erreur: "Une facture payée ne se supprime pas." };

  const { error } = await supabase.from("invoices").delete().eq("id", id).eq("user_id", user.id);
  if (error) {
    console.error("[factures-v4] facture non supprimée", error);
    return { erreur: "Ce n'est pas supprimé. Réessaie." };
  }
  // Une facture née d'un devis partage son PDF avec lui : le fichier ne part
  // que si plus rien ne s'en sert.
  const { count } = await supabase
    .from("invoices")
    .select("id", { count: "exact", head: true })
    .eq("file_path", f.file_path)
    .eq("user_id", user.id);
  if (count === 0) await supabase.storage.from("invoices").remove([f.file_path]);

  revaliderTout();
  return {};
}
