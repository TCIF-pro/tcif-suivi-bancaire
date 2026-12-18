import Link from "next/link";
import {
  Bloc,
  CarteSquelette,
  EcranDeChargement,
  ListeSquelette,
  TitreDePage,
} from "@/components/Squelette";
import { SqueletteAbonnementsV4 } from "./AbonnementsV4";

// Même disposition que page.tsx : le coût mensuel par compte, puis la liste.
//
// Rangé dans « (liste) », invisible dans l'adresse, pour ne couvrir que la
// liste : placé plus haut, il s'afficherait aussi pendant le chargement des
// formulaires d'ajout et de modification.
// Les deux squelettes sont dans la page : le CSS montre celui de l'interface
// affichée (variante « v4: », globals.css), sans lire qui est connecté.
export default function ChargementAbonnements() {
  return (
    <>
      <SqueletteAbonnementsV4 className="hidden v4:flex" />
      <ChargementAncien />
    </>
  );
}

function ChargementAncien() {
  return (
    <EcranDeChargement quoi="des abonnements" className="flex flex-col gap-6 v4:hidden">
      <div className="flex items-center justify-between">
        <TitreDePage>Abonnements</TitreDePage>
        <Link
          href="/subscriptions/new"
          className="inline-flex h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
        >
          Ajouter
        </Link>
      </div>

      {/* Coût par compte et total : deux cartes, puis le total en pleine
          largeur sur téléphone (comme page.tsx). */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:max-w-3xl">
        {[0, 1, 2].map((i) => (
          <CarteSquelette key={i} className={`p-4 sm:p-5 ${i === 2 ? "col-span-2 sm:col-span-1" : ""}`}>
            <Bloc className="h-4 w-16" />
            <Bloc className="mt-2 h-8 w-24" />
          </CarteSquelette>
        ))}
      </div>

      <ListeSquelette lignes={5} />
    </EcranDeChargement>
  );
}
