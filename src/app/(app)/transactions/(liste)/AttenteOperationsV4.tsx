"use client";

import { createContext, useContext, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { nomMois } from "@/lib/operations-v4";
import { Trace } from "@/components/v4/Icone";

// Réaction immédiate de la page Opérations V4 : changer de mois ou de compte,
// ou lancer une recherche, demande une nouvelle page au serveur (0,3 à 0,7 s).
// Pendant ce temps, la page montre tout de suite où l'on va :
// - mois, compte : le nom du mois change, totaux, courbe et liste passent en
//   squelette ;
// - recherche : un petit rond tourne dans le champ, la liste s'estompe.
// La navigation part dans une transition : React garde la page affichée et
// signale l'attente jusqu'à l'arrivée de la nouvelle.

type Attente = { type: "mois" | "recherche"; mois?: string } | null;

const Contexte = createContext<{
  attente: Attente;
  aller: (adresse: string, type: "mois" | "recherche", options?: { mois?: string; remplacer?: boolean }) => void;
}>({ attente: null, aller: () => {} });

export const useAttente = () => useContext(Contexte);

/** Enveloppe de la page : aria-busy pendant l'attente. */
export function AttenteOperationsV4({ className, children }: { className: string; children: React.ReactNode }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [vise, setVise] = useState<Attente>(null);
  const attente = enCours ? vise : null;

  function aller(adresse: string, type: "mois" | "recherche", { mois, remplacer = false }: { mois?: string; remplacer?: boolean } = {}) {
    setVise({ type, mois });
    demarrer(() => (remplacer ? router.replace(adresse, { scroll: false }) : router.push(adresse, { scroll: false })));
  }

  return (
    <Contexte value={{ attente, aller }}>
      <div aria-busy={attente ? true : undefined} className={className}>
        {children}
      </div>
    </Contexte>
  );
}

/** Pendant un changement de mois ou de compte : le squelette à la place, le contenu gardé (caché). */
export function SiAttente({ squelette, children }: { squelette: React.ReactNode; children: React.ReactNode }) {
  const enAttente = useAttente().attente?.type === "mois";
  return (
    <>
      {enAttente && squelette}
      <div className={enAttente ? "hidden" : "contents"}>{children}</div>
    </>
  );
}

/** « décembre 2026 », ou tout de suite le mois demandé. */
export function TitreMois({ mois }: { mois: string }) {
  const vise = useAttente().attente?.mois;
  return <>{nomMois(vise ? `${vise}-01` : mois)}</>;
}

export function FlecheMois({ vers, mois, sens, className }: { vers: string | null; mois: string | null; sens: "precedent" | "suivant"; className: string }) {
  const { aller } = useAttente();
  const nom = sens === "precedent" ? "Mois précédent" : "Mois suivant";
  const trace = <Trace d={sens === "precedent" ? "M12.5 4L6.5 10l6 6" : "M7.5 4l6 6-6 6"} epaisseur={2} taille={14} />;
  if (!vers || !mois) {
    return (
      <span aria-hidden="true" className={`${className} text-v4-trait`}>
        {trace}
      </span>
    );
  }
  return (
    <Link
      href={vers}
      scroll={false}
      aria-label={nom}
      className={`v4-appui ${className} bg-v4-tuile`}
      onClick={(e) => {
        // Clic simple seulement : Cmd ou Ctrl + clic ouvrent toujours un onglet.
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        aller(vers, "mois", { mois });
      }}
    >
      {trace}
    </Link>
  );
}
