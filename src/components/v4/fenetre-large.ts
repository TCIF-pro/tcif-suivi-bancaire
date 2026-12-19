import { useSyncExternalStore } from "react";

// Panneau du détail à côté du tableau (Opérations, Abonnements) : seulement
// quand la fenêtre en laisse la place.
export const LARGE = "(min-width: 1280px)";

/** La fenêtre laisse-t-elle la place au panneau à côté du tableau ? (faux côté serveur) */
export function useFenetreLarge() {
  return useSyncExternalStore(
    (prevenir) => {
      const requete = matchMedia(LARGE);
      requete.addEventListener("change", prevenir);
      return () => requete.removeEventListener("change", prevenir);
    },
    () => matchMedia(LARGE).matches,
    () => false,
  );
}
