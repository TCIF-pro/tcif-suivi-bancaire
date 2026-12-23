"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BOUTON_BAS, ErreurBas, useEnregistrerPuis } from "@/components/v4/Enregistrement";
import { Feuille, useFermerFeuille } from "@/components/v4/Feuille";
import { Tourne } from "@/components/v4/Icone";
import { montantSaisi } from "@/lib/ajout-v4";
import {
  AUTRE_MONTANT,
  bandeEntrees,
  BOUTONS_ENTREE,
  boutonAutreMontant,
  detailEntree,
  ETIQUETTE_ENTREES,
  ligneGroupe,
  ligneSuivante,
  PAS_ENCORE_OK,
  PHRASE_ATTENTE,
  phraseAutreMontant,
  phraseRecu,
  QUEL_ARGENT,
  questionEntree,
  RETOUR,
  titreGroupe,
  titreRecu,
  type EntreeAttendue,
  type EntreeEnAvance,
} from "@/lib/entrees-v4";
import { confirmerEntreeV4, pasEncoreEntreeV4 } from "../subscriptions/actions";

// « Tu as bien reçu ta paie ? » (V4, étape F, textes validés par Tom) : la
// carte de l'accueil (une entrée : la question et ses 3 boutons ; plusieurs :
// une ligne par entrée, qui ouvre la même question dans une feuille), et les
// 3 boutons seuls, repris dans le détail d'un abonnement.
// Après la réponse, la page est relue (router.refresh) : la carte disparaît
// et les jours restants comptent l'entrée. Les actions ne relisent pas la
// page elles-mêmes, pour laisser « Enregistré ✓ » le temps de s'afficher.

const ETIQUETTE = "v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret";
const SECONDAIRE = "v4-appui squircle-sm flex h-12 items-center justify-center px-4 text-[15px] font-semibold bg-v4-tuile disabled:opacity-40";
const PAS_ENCORE_MS = 1500;

/** Les 3 réponses. `apres` : une fois la réponse enregistrée (fermer une feuille). */
export function ReponseEntree({ entree, apres }: { entree: EntreeAttendue; apres?: () => void }) {
  const router = useRouter();
  // « Enregistré ✓ » reste affiché jusqu'à ce que la carte disparaisse.
  const [fini, setFini] = useState(false);
  const fin = () => {
    setFini(true);
    apres?.();
    router.refresh();
  };
  const { etat: etatBrut, lancer } = useEnregistrerPuis(fin);
  const etat = fini ? "fait" : etatBrut;
  const [pasEncore, setPasEncore] = useState<"repos" | "encours" | "fait" | { erreur: string }>("repos");
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuterie.current), []);
  const occupe = etat !== "repos" && typeof etat !== "object";

  async function plusTard() {
    setPasEncore("encours");
    const r = await pasEncoreEntreeV4(entree.id).catch(() => ({ erreur: "Pas enregistré. Retente dans un instant." }));
    if (r.erreur) return setPasEncore({ erreur: r.erreur });
    setPasEncore("fait");
    minuterie.current = setTimeout(fin, PAS_ENCORE_MS);
  }

  if (pasEncore === "fait") {
    return (
      <p role="status" className="text-[15px] font-semibold">
        {PAS_ENCORE_OK}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <button
          type="button"
          disabled={occupe || pasEncore === "encours"}
          aria-live="polite"
          onClick={() => lancer(() => confirmerEntreeV4(entree.id))}
          className="v4-appui squircle-sm col-span-2 inline-flex h-12 items-center justify-center gap-2 bg-v4-entree px-6 text-[15px] font-semibold text-[#141414] disabled:opacity-60 sm:min-w-28"
        >
          {etat === "fait" ? (
            "Enregistré ✓"
          ) : etat === "encours" ? (
            <>
              <Tourne taille={14} />
              Enregistrement…
            </>
          ) : (
            BOUTONS_ENTREE.oui
          )}
        </button>
        <Feuille titre={AUTRE_MONTANT.titre} bouton={BOUTONS_ENTREE.autre} classeBouton={SECONDAIRE}>
          <AutreMontant entree={entree} apres={apres} />
        </Feuille>
        <button type="button" disabled={occupe || pasEncore === "encours"} onClick={plusTard} className={SECONDAIRE}>
          {pasEncore === "encours" ? <Tourne taille={14} /> : BOUTONS_ENTREE.pasEncore}
        </button>
      </div>
      {typeof etat === "object" && <ErreurBas etat={etat} />}
      {typeof pasEncore === "object" && <ErreurBas etat={pasEncore} />}
    </div>
  );
}

/**
 * Feuille « Autre montant » : le vrai montant reçu ; l'abonnement garde le sien.
 * `avance` (bande « Ajouter ma paie ») : le montant prévu déjà rempli, et le
 * focus sur la feuille plutôt que sur le montant (le clavier du téléphone ne
 * s'ouvre pas tout seul ; Entrée valide sur PC).
 */
function AutreMontant({ entree, apres, avance }: { entree: EntreeAttendue; apres?: () => void; avance?: { today: string; suivante: string } }) {
  const router = useRouter();
  const fermer = useFermerFeuille();
  const formulaire = useRef<HTMLFormElement>(null);
  // Ouverte après un choix dans la liste : le focus suit (fermée, sans effet).
  useEffect(() => formulaire.current?.focus(), []);
  const [texte, setTexte] = useState(avance ? entree.montant.toFixed(2).replace(".", ",") : "");
  const [fini, setFini] = useState(false);
  const { etat: etatBrut, lancer } = useEnregistrerPuis(() => {
    setFini(true);
    fermer();
    apres?.();
    router.refresh();
  });
  const etat = fini ? "fait" : etatBrut;
  const montant = montantSaisi(texte);

  function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (montant > 0) lancer(() => confirmerEntreeV4(entree.id, texte.replace(/,$/, ""), !!avance));
  }

  return (
    <form
      ref={avance ? formulaire : undefined}
      onSubmit={envoyer}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) {
          e.preventDefault();
          e.currentTarget.requestSubmit();
        }
      }}
      tabIndex={avance ? -1 : undefined}
      data-focus-initial={avance ? "" : undefined}
      className="flex min-h-0 flex-col gap-3 outline-none"
    >
      <label className="flex h-[84px] shrink-0 flex-col items-center justify-center gap-0.5">
        <span className={ETIQUETTE}>{AUTRE_MONTANT.etiquette}</span>
        <span className={`v4-chiffres flex items-end text-[60px] tabular-nums ${montant > 0 ? "text-v4-entree" : "text-v4-discret"}`}>
          {montant > 0 && <span aria-hidden="true">+</span>}
          <input
            data-focus-initial={avance ? undefined : ""}
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="0,00"
            aria-label={AUTRE_MONTANT.etiquette}
            value={texte}
            onChange={(e) => {
              const t = e.target.value.replace(".", ",").replace(/\s/g, "");
              if (/^\d{0,6}(,\d{0,2})?$/.test(t)) setTexte(t);
            }}
            style={{ "--largeur": `${Math.max(texte.length, 4)}ch` } as React.CSSProperties}
            className="w-[var(--largeur)] bg-transparent text-center tabular-nums outline-none placeholder:text-v4-discret/60 [field-sizing:content] supports-[field-sizing:content]:w-auto supports-[field-sizing:content]:min-w-[1ch] focus-visible:underline focus-visible:decoration-2 focus-visible:underline-offset-8"
          />
          <span aria-hidden="true" className="text-[0.46em] leading-[1.6] text-v4-discret">
            &nbsp;€
          </span>
        </span>
      </label>
      {avance ? (
        <div className="flex flex-col gap-1 text-center text-[15px] leading-snug text-v4-discret">
          <p>{phraseRecu(entree, avance.today)}</p>
          <p className="font-semibold text-v4-encre">{ligneSuivante(entree, avance.suivante)}</p>
        </div>
      ) : (
        <p className="text-center text-[15px] leading-snug text-v4-discret">{phraseAutreMontant(entree.montant)}</p>
      )}
      <ErreurBas etat={etat} />
      <button
        type="submit"
        disabled={montant <= 0 || etat === "encours" || etat === "fait"}
        aria-live="polite"
        className={`${BOUTON_BAS} bg-v4-entree text-[#141414]`}
      >
        {etat === "fait" ? (
          "Enregistré ✓"
        ) : etat === "encours" ? (
          <>
            <Tourne />
            Enregistrement…
          </>
        ) : (
          boutonAutreMontant(montant)
        )}
      </button>
    </form>
  );
}

/** La question dans une feuille ouverte depuis une ligne de la carte groupée. */
function QuestionEnFeuille({ entree }: { entree: EntreeAttendue }) {
  const fermer = useFermerFeuille();
  return (
    <div className="flex flex-col gap-3 pb-2">
      <p className="text-[19px] leading-snug font-semibold">{questionEntree(entree)}</p>
      <p className="text-[15px] leading-snug text-v4-discret">{detailEntree(entree)}</p>
      <ReponseEntree entree={entree} apres={fermer} />
    </div>
  );
}

/** La carte de l'accueil. */
export function CarteEntreesV4({ entrees, style }: { entrees: EntreeAttendue[]; style?: React.CSSProperties }) {
  if (entrees.length === 0) return null;
  const [seule] = entrees;
  return (
    <section aria-label={ETIQUETTE_ENTREES} className="v4-monte v4-carte col-span-full flex flex-col gap-3" style={style}>
      <span className={ETIQUETTE}>{ETIQUETTE_ENTREES}</span>
      {entrees.length === 1 ? (
        <>
          <h2 className="text-[17px] leading-snug font-semibold">{questionEntree(seule)}</h2>
          <p className="-mt-1 text-[15px] leading-snug text-v4-discret">{detailEntree(seule)}</p>
          <ReponseEntree entree={seule} />
        </>
      ) : (
        <>
          <h2 className="text-[17px] leading-snug font-semibold">{titreGroupe(entrees.length)}</h2>
          <p className="-mt-1 text-[15px] leading-snug text-v4-discret">{PHRASE_ATTENTE}</p>
          <ul className="flex flex-col gap-1.5">
            {entrees.map((e) => (
              <li key={e.id}>
                <Feuille
                  titre={ETIQUETTE_ENTREES}
                  classeBouton="v4-appui squircle-sm flex min-h-12 w-full items-center justify-between gap-3 bg-v4-tuile px-4 py-2 text-left text-[15px] font-semibold"
                  bouton={
                    <>
                      <span className="min-w-0">{ligneGroupe(e)}</span>
                      <span aria-hidden="true" className="text-v4-discret">
                        ›
                      </span>
                    </>
                  }
                >
                  <QuestionEnFeuille entree={e} />
                </Feuille>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/**
 * La bande « Ajouter ma paie » de l'accueil (retouche 2 de l'étape F) : pour
 * une paie arrivée en avance, ou plus tôt dans la journée après « Pas encore ».
 * Une entrée : sa feuille, montant prévu déjà rempli. Plusieurs : la feuille
 * demande laquelle. Les entrées viennent de l'accueil (dansLaBande).
 */
export function BandeEntreesV4({ entrees, today, style }: { entrees: EntreeEnAvance[]; today: string; style?: React.CSSProperties }) {
  const [choisie, setChoisie] = useState<EntreeEnAvance | null>(null);
  // Dès l'envoi, la feuille garde son contenu jusqu'à ce qu'elle soit fermée :
  // la page relue (l'action la relit dès sa réponse) ne le change pas.
  const [figees, setFigees] = useState<EntreeEnAvance[] | null>(null);
  const liste = figees ?? entrees;
  if (liste.length === 0) return null;
  const { titre, detail } = bandeEntrees(liste);
  const seule = liste.length === 1 ? liste[0] : null;
  const e = seule ?? choisie;
  return (
    <div className="v4-monte col-span-full" style={style}>
      <Feuille
        titre={seule ? titreRecu(seule) : titre}
        onFerme={() => {
          setChoisie(null);
          setFigees(null);
        }}
        classeBouton="v4-appui squircle flex w-full items-center gap-3 bg-v4-entree-fond px-4 py-3 text-left lg:px-[22px]"
        bouton={
          <>
            <span className="squircle-sm flex h-[38px] w-[38px] shrink-0 items-center justify-center bg-v4-entree text-[#141414]">
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 5L5 15M5 8v7h7" />
              </svg>
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-[16px] font-semibold">{titre}</span>
              <span className="truncate text-[13px] text-v4-entree-petit">{detail}</span>
            </span>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="shrink-0">
              <path d="M10 4v12M4 10h12" />
            </svg>
          </>
        }
      >
        {e ? (
          <div onSubmitCapture={() => setFigees(liste)} className="flex min-h-0 flex-col gap-2">
            {!seule && (
              <>
                <button type="button" onClick={() => setChoisie(null)} className="v4-appui flex min-h-11 items-center self-start text-[15px] font-semibold">
                  {RETOUR}
                </button>
                <p className="text-center text-[19px] leading-snug font-semibold">{titreRecu(e)}</p>
              </>
            )}
            <AutreMontant key={e.id} entree={e} avance={{ today, suivante: e.suivante }} />
          </div>
        ) : (
          <div className="flex flex-col gap-3 pb-2">
            <p className="text-[19px] leading-snug font-semibold">{QUEL_ARGENT}</p>
            <ul className="flex flex-col gap-1.5">
              {liste.map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    onClick={() => setChoisie(x)}
                    className="v4-appui squircle-sm flex min-h-12 w-full items-center justify-between gap-3 bg-v4-tuile px-4 py-2 text-left text-[15px] font-semibold"
                  >
                    <span className="min-w-0">{ligneGroupe(x)}</span>
                    <span aria-hidden="true" className="text-v4-discret">
                      ›
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Feuille>
    </div>
  );
}
