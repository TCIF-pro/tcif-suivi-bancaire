"use client";

import { useEffect, useState, useTransition } from "react";
import { useFermerFeuille } from "@/components/v4/Feuille";
import { Bloc } from "@/components/Squelette";
import { Tourne, Trace } from "@/components/v4/Icone";
import { coutParAn, echeance, rythmeTexte, type AbonnementV4 } from "@/lib/abonnements-v4";
import { dateCourte } from "@/lib/accueil-v4";
import { montantV4 } from "@/lib/montant-v4";
import { derniersPrelevementsV4, supprimerAbonnementV4 } from "../actions";
import { ReponseEntree } from "../../components/EntreesV4";
import { enAttenteDepuis } from "@/lib/entrees-v4";
import { iconeAbonnement } from "./formes-v4";

// Détail d'un abonnement (chantier 6, étape C, maquette 06) : feuille du bas
// sur téléphone, panneau qui glisse depuis la droite sur PC
// (ListeAbonnementsV4.tsx). Pas de pause en V4 (décision de Tom).
// - Les 3 derniers prélèvements sont lus à l'ouverture (petit squelette en
//   attendant).
// - Supprimer : un second appui confirme, pendant quelques secondes.
// - Modifier : la feuille « Nouvel abonnement », préremplie, s'ouvre par-dessus.
// - Supprimer et Modifier restent toujours visibles, collés en bas (feuille
//   ou panneau) : s'il manque de la place, le détail défile au-dessus
//   (décision de Tom).
// - Abonnement « Entrée » (0035) : en vert, « + », et « Dernières entrées ».

const CONFIRMATION_MS = 6000;
const ETIQUETTE = "v4-etiquette text-[10px] tracking-[0.12em]";

type Prelevements = { date: string; montant: number }[] | "indisponible" | null;

const moisAnnee = (horodatage: string) =>
  new Date(horodatage).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "Europe/Paris" });

export function DetailAbonnementV4({
  a,
  today,
  onModifier,
  onFerme,
}: {
  a: AbonnementV4;
  today: string;
  onModifier: () => void;
  /** Par défaut : la fermeture animée de la feuille. */
  onFerme?: () => void;
}) {
  const fermerFeuille = useFermerFeuille();
  const fermer = onFerme ?? fermerFeuille;
  const [prelevements, setPrelevements] = useState<Prelevements>(null);
  const [confirmer, setConfirmer] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  useEffect(() => {
    let parti = false;
    derniersPrelevementsV4(a.id).then(
      (r) => !parti && setPrelevements(r.prelevements ?? "indisponible"),
      () => !parti && setPrelevements("indisponible"),
    );
    return () => {
      parti = true;
    };
  }, [a.id]);

  // « Confirmer la suppression » redevient « Supprimer » au bout de quelques secondes.
  useEffect(() => {
    if (!confirmer) return;
    const minuterie = setTimeout(() => setConfirmer(false), CONFIRMATION_MS);
    return () => clearTimeout(minuterie);
  }, [confirmer]);

  function supprimer() {
    if (enCours) return;
    if (!confirmer) return setConfirmer(true);
    setErreur(null);
    demarrer(async () => {
      let r: { erreur?: string };
      try {
        r = await supprimerAbonnementV4(a.id);
      } catch {
        r = { erreur: "Pas de connexion : l'abonnement n'a pas été supprimé." };
      }
      if (r.erreur) setErreur(r.erreur);
      else fermer();
    });
  }

  const quand = echeance(a.prochain, today);
  const couleur = a.epargne ? "text-v4-encre" : a.entree ? "text-v4-entree" : "text-v4-depense";
  const signe = a.entree ? "+" : "−";
  const derniers = a.entree ? "Dernières entrées" : "Derniers prélèvements";
  const ou = a.epargne ? `→ ${a.vers ?? "livret"}` : a.compte;
  const chiffres = montantV4(a.montant).chiffres;
  // Plus petit quand il est long : il tient dans le panneau PC (340 px).
  const taille = chiffres.length > 7 ? "text-[44px]" : chiffres.length > 5 ? "text-[54px]" : "text-[64px]";

  return (
    // Le focus va sur le détail à l'ouverture, pas sur ✕ (pas de contour au clic).
    <div tabIndex={-1} data-focus-initial className="flex min-h-0 flex-1 flex-col gap-2.5 outline-none lg:gap-4">
      {/* Ce qui défile s'il manque de la place. */}
      <div className="flex min-h-0 flex-col gap-2.5 overflow-y-auto lg:gap-4">
        {/* Qui est-ce : icône, nom, rythme et compte. */}
        <div className="flex items-center gap-3.5 pt-1">
          <span className="squircle-sm flex h-[52px] w-[52px] shrink-0 items-center justify-center bg-v4-carte">
            <Trace d={iconeAbonnement(a)} taille={24} />
          </span>
          <span className="flex min-w-0 flex-col gap-1.5">
            <span className="truncate text-xl leading-tight font-semibold lg:text-[22px]">{a.nom}</span>
            <span className={`${ETIQUETTE} leading-snug text-v4-discret`}>{[rythmeTexte(a), ou].filter(Boolean).join(" · ")}</span>
          </span>
        </div>

        <div className="flex h-20 items-center justify-center gap-2 lg:h-[104px]">
          <span className={`v4-chiffres v4-montant flex items-end tabular-nums ${taille} ${couleur}`}>
            {signe}
            {chiffres}
            <span className="text-[0.46em] leading-[1.6] text-v4-discret">&nbsp;€</span>
          </span>
          <span className={`${ETIQUETTE} self-end pb-4 text-v4-discret lg:pb-5`}>/ {a.rythme === "monthly" ? "mois" : "an"}</span>
        </div>

        {/* Entrée « Me demander » sans réponse (étape F) : les 3 réponses, comme sur l'accueil. */}
        {a.confirmer && a.prochain <= today && (
          <div className="squircle-sm flex flex-col gap-3 bg-v4-carte px-4 py-3.5">
            <p className="text-[15px] font-semibold">{enAttenteDepuis(a.prochain)}</p>
            <ReponseEntree entree={{ id: a.id, nom: a.nom, montant: a.montant, date: a.prochain, compte: a.compte }} />
          </div>
        )}

        {/* Deux tuiles de même hauteur ; leurs petites lignes passent à la ligne au besoin, rien n'est coupé. */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="squircle-sm flex min-w-0 flex-col gap-2 bg-v4-inverse px-4 py-3.5 text-v4-sur-inverse lg:py-4">
            <span className={`${ETIQUETTE} text-v4-sur-inverse/60`}>Prochain</span>
            {/* « Aujourd'hui » et « Demain » plus petits que « Dans 3 j », à la même hauteur. */}
            <span className="flex min-h-7 items-center">
              <span className={`v4-chiffres uppercase ${quand.jours <= 1 ? "text-xl" : "text-[28px]"}`}>{quand.texte}</span>
            </span>
            <span className="text-[13px] leading-snug font-medium text-v4-sur-inverse/75">Le {dateCourte(a.prochain, true).toLowerCase()}</span>
          </div>
          <div className="squircle-sm flex min-w-0 flex-col gap-2 bg-v4-carte px-4 py-3.5 lg:py-4">
            <span className={`${ETIQUETTE} text-v4-discret`}>Par an</span>
            <span className={`v4-chiffres v4-montant flex min-h-7 items-end text-[28px] tabular-nums ${couleur}`}>
              {signe}
              {montantV4(coutParAn(a)).chiffres}
              <span className="text-[0.5em] leading-[1.5] text-v4-discret">&nbsp;€</span>
            </span>
            <span className="text-[13px] leading-snug text-v4-discret">
              Depuis {moisAnnee(a.creeLe).replace(" ", "\u00a0")}
            </span>
          </div>
        </div>

        <section aria-label={derniers} className="squircle-sm flex flex-col bg-v4-carte px-4 pt-3 pb-1.5">
          <h3 className={`${ETIQUETTE} pb-1.5 text-v4-discret`}>{derniers}</h3>
          {prelevements === null ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="flex h-11 items-center justify-between border-t border-dashed border-v4-trait">
                <Bloc className="h-3 w-20" />
                <Bloc className="h-4 w-16" />
              </div>
            ))
          ) : prelevements === "indisponible" || prelevements.length === 0 ? (
            <p className="flex h-11 items-center border-t border-dashed border-v4-trait text-sm text-v4-discret">
              {prelevements === "indisponible"
                ? `${a.entree ? "Entrées" : "Prélèvements"} indisponibles pour l'instant.`
                : `${a.entree ? "Aucune entrée" : "Aucun prélèvement"} pour l'instant.`}
            </p>
          ) : (
            <ul>
              {prelevements.map((p) => (
                <li key={p.date} className="flex h-11 items-center justify-between border-t border-dashed border-v4-trait">
                  <span className="v4-etiquette text-xs tracking-[0.06em]">{dateCourte(p.date, true)}</span>
                  <span
                    className={`v4-chiffres v4-montant text-[17px] font-extrabold whitespace-nowrap tabular-nums [font-stretch:75%] ${
                      a.epargne ? "" : a.entree ? "text-v4-entree-petit" : "text-v4-depense-petit"
                    }`}
                  >
                    {signe}
                    {montantV4(p.montant).chiffres}&nbsp;€
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Toujours visibles, collés en bas. */}
      <div className="mt-auto flex shrink-0 flex-col gap-2 pt-1">
        {erreur && (
          <p role="alert" className="text-center text-sm font-semibold text-v4-depense-petit">
            {erreur}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={supprimer}
            aria-busy={enCours}
            aria-live="polite"
            className={`v4-appui squircle-sm inline-flex min-h-[56px] items-center justify-center gap-2 border-[1.5px] px-3 text-[15px] leading-tight font-semibold ${
              confirmer ? "border-transparent bg-v4-depense text-[#141414]" : "border-v4-depense-petit text-v4-depense-petit"
            }`}
          >
            {enCours ? (
              <>
                <Tourne />
                Suppression…
              </>
            ) : confirmer ? (
              "Confirmer la suppression"
            ) : (
              "Supprimer"
            )}
          </button>
          <button
            type="button"
            onClick={onModifier}
            disabled={enCours}
            className="v4-appui squircle-sm inline-flex min-h-[56px] items-center justify-center bg-v4-inverse px-3 text-[15px] font-semibold text-v4-sur-inverse disabled:opacity-40"
          >
            Modifier
          </button>
        </div>
      </div>
    </div>
  );
}
