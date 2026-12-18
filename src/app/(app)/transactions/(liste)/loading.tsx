import Link from "next/link";
import {
  Bloc,
  EcranDeChargement,
  ListeSquelette,
  TitreDePage,
} from "@/components/Squelette";
import { SqueletteOperationsV4 } from "./OperationsV4";

// Même disposition que page.tsx. Le bouton « Ajouter » est le vrai : il ne
//
// Rangé dans « (liste) », invisible dans l'adresse, pour ne couvrir que la
// liste : placé plus haut, il s'afficherait aussi pendant le chargement des
// formulaires d'ajout et de modification.
// dépend d'aucune donnée, on peut donc le toucher avant la fin du chargement.
// Les deux squelettes sont dans la page : le CSS montre celui de l'interface
// affichée (variante « v4: », globals.css), sans lire qui est connecté.
export default function ChargementTransactions() {
  return (
    <>
      <SqueletteOperationsV4 className="hidden v4:flex" />
      <ChargementAncien />
    </>
  );
}

function ChargementAncien() {
  return (
    <EcranDeChargement quoi="des transactions" className="flex flex-col gap-6 v4:hidden">
      <div className="flex items-center justify-between">
        <TitreDePage>Transactions</TitreDePage>
        <Link
          href="/transactions/new"
          className="inline-flex h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
        >
          Ajouter
        </Link>
      </div>

      {/* Bouton « Filtrer » (replié sur téléphone), puis la liste. */}
      <Bloc className="h-11 w-28 rounded-xl" />
      <ListeSquelette lignes={8} />
    </EcranDeChargement>
  );
}
