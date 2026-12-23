import { redirect } from "next/navigation";
import { voitInterfaceV4 } from "@/lib/auth/roles";
import { ceMoisDesLivrets } from "@/lib/comptes-v4";
import { todayDateString } from "@/lib/dates";
import { jourMoisAn } from "@/lib/format";
import { montantV4 } from "@/lib/montant-v4";
import { comptesV4, createClient, utilisateurConnecte } from "@/lib/supabase/server";
import { MesComptesV4 } from "./MesComptesV4";

// « Mes comptes » de la V4 (chantier 8, maquette « Comptes »), ouvert depuis
// les Réglages. L'ancienne interface garde sa section Comptes des Réglages.

const euros = (valeur: number, solde = false) => {
  const { signe, chiffres } = montantV4(valeur, { solde });
  return `${signe}${chiffres}\u00a0€`;
};

/** La ligne grise sous le solde ; le montant à part, flouté par « Cacher les montants ». */
function detail(livret: boolean, depart: number, departLe: string, ceMois: number) {
  if (!livret) return { avant: "Solde de départ : ", montant: euros(depart, true), apres: ` au ${jourMoisAn(departLe)}` };
  if (Math.round(ceMois * 100) === 0) return { avant: "Rien versé ce mois", montant: "", apres: "" };
  return { avant: "", montant: euros(ceMois), apres: ceMois > 0 ? " épargnés ce mois" : " retirés ce mois" };
}

export default async function PageMesComptes() {
  if (!voitInterfaceV4(await utilisateurConnecte())) redirect("/settings");

  const supabase = await createClient();
  const today = todayDateString();
  const comptes = await comptesV4(today);
  const [ceMois, { data: masques }] = await Promise.all([
    ceMoisDesLivrets(
      supabase,
      comptes.filter((c) => c.kind === "savings"),
      today,
    ),
    supabase.from("accounts").select("id, name, kind").eq("is_archived", true).order("created_at", { ascending: true }),
  ]);

  return (
    <MesComptesV4
      comptes={comptes.map((c) => ({
        id: c.id,
        nom: c.name,
        livret: c.kind === "savings",
        solde: c.solde,
        cacheAccueil: c.cacheAccueil,
        depart: Number(c.starting_balance),
        departLe: c.starting_balance_date,
        detail: detail(c.kind === "savings", Number(c.starting_balance), c.starting_balance_date, ceMois.get(c.id) ?? 0),
      }))}
      masques={(masques ?? []).map((m) => ({ id: m.id, nom: m.name, livret: m.kind === "savings" }))}
    />
  );
}
