// Écran de chargement par défaut (celui de (app)/loading.tsx), redéclaré à
// ce niveau pour qu'il s'affiche aussi quand on vient de la liste de la même
// rubrique : sans lui, Next garderait la liste affichée jusqu'à l'arrivée du
// formulaire.
// V4 : rien, la page renvoie tout de suite sur la feuille d'ajout de l'accueil.
import Chargement from "../../loading";

export default function ChargementAjout() {
  return (
    <div className="v4:hidden">
      <Chargement />
    </div>
  );
}
