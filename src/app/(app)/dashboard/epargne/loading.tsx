import { Bloc, EcranDeChargement } from "@/components/Squelette";
import { BOUTON, BOUTONS, CARTE_EPARGNE, CARTE_MOUVEMENTS, COLONNES, PAGE_EPARGNE } from "./formes";

// Sans lui, le squelette de l'accueil s'afficherait.
export default function ChargementEpargne() {
  return (
    <EcranDeChargement quoi="de l'épargne" className={PAGE_EPARGNE}>
      <div className="flex items-center gap-3 lg:gap-4 lg:px-1 lg:pt-1.5">
        <Bloc className="squircle-sm h-11 w-11 shrink-0" />
        <Bloc className="h-3 w-32 lg:h-8 lg:w-64" />
      </div>
      <div className={COLONNES}>
        <div className="flex flex-col gap-2.5 lg:gap-4">
          <div className={`${CARTE_EPARGNE} h-[150px]`} />
          <div className={BOUTONS}>
            <div className={BOUTON} />
            <div className={BOUTON} />
          </div>
        </div>
        <div className={`${CARTE_MOUVEMENTS} h-[260px]`} />
      </div>
    </EcranDeChargement>
  );
}
