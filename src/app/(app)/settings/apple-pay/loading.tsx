import { Bloc, EcranDeChargement } from "@/components/Squelette";
import Chargement from "../../loading";
import { PAGE } from "../formes-v4";

// Sans lui, le squelette des Réglages s'afficherait. L'ancienne interface est
// renvoyée sur les Réglages : son écran de chargement habituel en attendant.
export default function ChargementApplePay() {
  return (
    <>
      <EcranDeChargement quoi="d'Apple Pay automatique" className={`hidden v4:flex ${PAGE}`}>
        <div className="flex items-center gap-3 lg:gap-4 lg:px-1 lg:pt-1.5">
          <Bloc className="squircle-sm h-11 w-11 shrink-0" />
          <Bloc className="h-3 w-40 lg:h-8 lg:w-80" />
        </div>
        <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
          <Bloc className="squircle h-[170px]" />
          <Bloc className="squircle h-[120px]" />
        </div>
      </EcranDeChargement>
      <div className="v4:hidden">
        <Chargement />
      </div>
    </>
  );
}
