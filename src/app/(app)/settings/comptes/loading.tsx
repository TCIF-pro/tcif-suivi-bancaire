import Chargement from "../../loading";
import { SqueletteMesComptesV4 } from "./MesComptesV4";

// Sans lui, le squelette des Réglages s'afficherait. L'ancienne interface est
// renvoyée sur les Réglages : son écran de chargement habituel en attendant.
export default function ChargementMesComptes() {
  return (
    <>
      <SqueletteMesComptesV4 className="hidden v4:flex" />
      <div className="v4:hidden">
        <Chargement />
      </div>
    </>
  );
}
