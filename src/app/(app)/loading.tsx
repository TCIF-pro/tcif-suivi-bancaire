import { Bloc, CarteSquelette, EcranDeChargement } from "@/components/Squelette";
import { PAGE } from "./settings/formes-v4";

// Écran de chargement par défaut, pour les pages qui n'ont pas le leur
// (Support, Administration) : le retour et le titre, puis une carte. Les
// pages principales ont un squelette à leur forme, dans leur propre dossier.
export default function Chargement() {
  return (
    <EcranDeChargement quoi="de la page" className={PAGE}>
      <div className="flex items-center gap-3 lg:gap-4 lg:px-1 lg:pt-1.5">
        <Bloc className="squircle-sm h-11 w-11 shrink-0" />
        <Bloc className="h-4 w-40 lg:h-9 lg:w-72" />
      </div>
      <CarteSquelette className="flex flex-col gap-4 lg:max-w-xl">
        <Bloc className="h-4 w-3/4" />
        <Bloc className="squircle-sm h-12 w-full" />
        <Bloc className="squircle-sm h-32 w-full" />
        <Bloc className="squircle-sm h-12 w-full" />
      </CarteSquelette>
    </EcranDeChargement>
  );
}
