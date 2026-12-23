import { redirect } from "next/navigation";
import { choisirCompte, LIEN_RACCOURCI } from "@/lib/apple-pay/regles";
import { voitApplePay, voitInterfaceV4 } from "@/lib/auth/roles";
import { jourAParis } from "@/lib/dates";
import { formatHeure, formatJourMois } from "@/lib/format";
import { createClient, utilisateurConnecte } from "@/lib/supabase/server";
import { ApplePayV4 } from "./ApplePayV4";

// « Apple Pay automatique » de la V4 (chantier 8, étape D, maquette 11) : les
// vraies étapes d'aujourd'hui (celles de l'ancienne section), le bloc « Ça
// marche » une fois un achat arrivé, les cartes et leur compte, Désactiver.
// Seulement avec le marqueur apple_pay ; l'ancienne interface garde sa section.

export default async function PageApplePay() {
  const user = await utilisateurConnecte();
  if (!voitApplePay(user)) redirect("/settings");
  if (!voitInterfaceV4(user)) redirect("/settings#apple-pay");

  const supabase = await createClient();
  const [{ data: cle }, { data: cartes }, { data: comptes }, { data: achats }] = await Promise.all([
    supabase.from("apple_pay_cles").select("dernier_achat_le").maybeSingle(),
    supabase.from("apple_pay_cartes").select("id, nom, account_id").order("cree_le", { ascending: true }),
    supabase.from("accounts").select("id, name, kind, is_archived").order("created_at", { ascending: true }),
    supabase
      .from("transactions")
      .select("id, label, amount, created_at, occurred_on, account_id")
      .eq("source", "apple_pay")
      .order("created_at", { ascending: false })
      .limit(1),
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
    />
  );
}
