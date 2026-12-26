import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { choisirCompte, LIEN_RACCOURCI } from "@/lib/apple-pay/regles";
import { voitApplePay } from "@/lib/auth/roles";
import { jourAParis } from "@/lib/dates";
import { formatHeure, formatJourMois } from "@/lib/format";
import { createClient, utilisateurConnecte } from "@/lib/supabase/server";
import { ApplePayV4 } from "./ApplePayV4";

// « Apple Pay automatique » de la V4 (chantier 8, étape D, maquette 11) : les
// vraies étapes d'aujourd'hui (celles de l'ancienne section), le bloc « Ça
// marche » une fois un achat arrivé, les cartes et leur compte, Désactiver.
// Tous les comptes sauf la démo (ouvert à tous le 27/12/2026). Hors iPhone,
// pas de clé (`surIPhone`) ; rappel des notifications sauf si « Après un
// achat » est coupé dans Réglages (`notifAchat`).

export default async function PageApplePay() {
  const user = await utilisateurConnecte();
  if (!voitApplePay(user)) redirect("/settings");

  const supabase = await createClient();
  const [{ data: cle }, { data: cartes }, { data: comptes }, { data: achats }, { data: reglage }, entetes] = await Promise.all([
    supabase.from("apple_pay_cles").select("dernier_achat_le").maybeSingle(),
    supabase.from("apple_pay_cartes").select("id, nom, account_id").order("cree_le", { ascending: true }),
    supabase.from("accounts").select("id, name, kind, is_archived").order("created_at", { ascending: true }),
    supabase
      .from("transactions")
      .select("id, label, amount, created_at, occurred_on, account_id")
      .eq("source", "apple_pay")
      .order("created_at", { ascending: false })
      .limit(1),
    supabase.from("user_settings").select("notif_apres_achat").maybeSingle(),
    headers(),
  ]);

  const tous = comptes ?? [];
  const parDefaut = tous.find((c) => c.id === choisirCompte(null, tous))?.name ?? null;
  const achat = cle?.dernier_achat_le ? achats?.[0] : undefined;

  return (
    <ApplePayV4
      installe={Boolean(cle)}
      lien={LIEN_RACCOURCI}
      dernierAchat={
        achat
          ? {
              id: achat.id,
              libelle: achat.label,
              montant: -Number(achat.amount),
              quand: `${jourAParis(achat.created_at) === jourAParis() ? "aujourd'hui" : `le ${formatJourMois(achat.created_at)}`} à ${formatHeure(achat.created_at)}`,
              lien: `/transactions?compte=${achat.account_id}&mois=${achat.occurred_on.slice(0, 7)}&op=${achat.id}`,
            }
          : null
      }
      cartes={(cartes ?? []).map((c) => ({ id: c.id, nom: c.nom, compte: c.account_id ?? "" }))}
      courants={tous.filter((c) => c.kind === "checking").map((c) => ({ id: c.id, nom: c.is_archived ? `${c.name} (masqué)` : c.name }))}
      parDefaut={parDefaut}
      surIPhone={/iPhone/.test(entetes.get("user-agent") ?? "")}
      notifAchat={reglage?.notif_apres_achat !== false}
    />
  );
}
