"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "../actions";

/** La connexion, partagée par la page actuelle et la page V4. */
export function useConnexion() {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState(false);
  // Champ contrôlé : React vide les champs d'un formulaire après chaque envoi
  // (formulaire à action). Sans ça, un mot de passe erroné obligeait à
  // retaper aussi l'email. Le mot de passe, lui, est bien vidé.
  const [email, setEmail] = useState("");
  const [nonConfirme, setNonConfirme] = useState(false);

  function seConnecter(formData: FormData) {
    setErreur(false);
    demarrer(async () => {
      const result = await signIn(formData);

      setNonConfirme(result.nonConfirme);
      if (result.error) {
        setErreur(true);
        return;
      }

      // Navigation client pure (History API) : jamais de redirect() serveur
      // sur cette transition, pour rester en mode standalone sur iOS. Un
      // compte au mot de passe provisoire part directement vers le formulaire
      // de changement, sans détour par le tableau de bord.
      router.push(result.doitChangerMotDePasse ? "/changer-mot-de-passe" : "/dashboard");
    });
  }

  return { email, setEmail, enCours, erreur, nonConfirme, seConnecter };
}
