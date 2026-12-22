"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ICONES_CATEGORIE, Trace } from "@/components/v4/Icone";
import { iconeCategorie } from "@/lib/ajout-v4";
import { creerCategorie } from "../transactions/actions";

// Champs V4 partagés par la feuille d'ajout (AjoutV4.tsx) et le détail d'une
// opération (transactions/(liste)/DetailOperationV4.tsx).

export const RANGEE_QUI_GLISSE = "-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
export const CHAMP =
  "squircle-sm flex h-12 min-w-0 items-center gap-3 bg-v4-carte px-3.5 outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent";
// 16 px au moins : en dessous, l'iPhone zoome sur le champ.
export const SAISIE_TEXTE =
  "min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-normal placeholder:text-v4-discret";

/**
 * Case « COMPTE Perso ⌄ » ou « DATE Aujourd'hui » : le vrai champ (liste ou
 * date) est posé dessus, invisible, et ouvre le sélecteur du téléphone.
 */
export function Choix({
  etiquette,
  valeur,
  large = false,
  children,
}: {
  etiquette: string;
  valeur: string;
  large?: boolean;
  children: React.ReactElement;
}) {
  return (
    <label
      className={`squircle-sm relative flex h-12 min-w-0 items-center justify-between gap-2 bg-v4-carte px-3.5 outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent ${
        large ? "col-span-2" : ""
      }`}
    >
      <span className="v4-etiquette shrink-0 text-[10px] tracking-[0.12em] text-v4-discret">{etiquette}</span>
      <span className="truncate text-sm font-semibold">{valeur}</span>
      <span className="absolute inset-0 opacity-0 [&>*]:h-full [&>*]:w-full [&>*]:cursor-pointer">{children}</span>
    </label>
  );
}

/** Le champ date d'une case Choix : sur ordinateur, un clic n'importe où ouvre le calendrier. */
export function ChampDate({ valeur, onChange }: { valeur: string; onChange: (date: string) => void }) {
  return (
    <input
      type="date"
      required
      value={valeur}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      onClick={(e) => {
        try {
          e.currentTarget.showPicker();
        } catch {
          // Navigateur sans showPicker : le champ s'ouvre comme d'habitude.
        }
      }}
    />
  );
}

type Categorie = { id: string; name: string };

// Vignettes moins hautes sur un écran bas, PC ou téléphone (feuille d'ajout, AjoutV4.tsx).
const HAUTEUR_VIGNETTE = "h-[72px] ecran-bas:h-[60px]";
// Un clic de souris ne prend pas le focus : il reste où il était (le montant
// de la feuille d'ajout, où Entrée ajoute). Au clavier, Tab y va toujours.
export const GARDE_LE_FOCUS = (e: React.MouseEvent) => e.preventDefault();

/**
 * Catégories en vignettes qui glissent, dans l'ordre des Réglages ; un second
 * appui enlève la catégorie. « + Nouvelle » crée la catégorie tout de suite
 * (décision de Tom) et la choisit : sa vignette s'allume aussitôt, avant la
 * réponse du serveur ; si la création échoue, elle s'efface et le champ du
 * nom revient avec le message.
 */
export function ChoixCategorie({
  categories: lues,
  choisie,
  onChoisir,
  enGrille = false,
}: {
  categories: Categorie[];
  choisie: Categorie | null;
  onChoisir: (categorie: Categorie | null) => void;
  /** Panneau étroit sur PC : les vignettes passent à la ligne au lieu de glisser. */
  enGrille?: boolean;
}) {
  // « + Nouvelle » : le champ du nom remplace la rangée le temps de le taper.
  const [nouvelle, setNouvelle] = useState(false);
  const [nom, setNom] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [ajoutees, setAjoutees] = useState<Categorie[]>([]);
  // Nom de la catégorie en cours de création : sa vignette, allumée, en attendant.
  const [enAttente, setEnAttente] = useState<string | null>(null);
  const [creation, demarrerCreation] = useTransition();
  const rangee = useRef<HTMLDivElement>(null);
  // Qui avait le focus avant « + Nouvelle » : il le retrouve en quittant le champ.
  const focusAvant = useRef<HTMLElement | null>(null);

  // Une catégorie créée ici apparaît tout de suite, avant que la liste relue
  // n'arrive ; celle d'une opération reste visible même masquée depuis.
  const categories = [...lues, ...ajoutees, ...(choisie ? [choisie] : [])].filter(
    (c, i, toutes) => toutes.findIndex((autre) => autre.id === c.id) === i,
  );

  // La vignette choisie est dans la rangée visible : à l'ouverture (une image
  // plus tard, la feuille est alors ouverte) et en quittant « Nouvelle ».
  // En grille, tout est déjà visible : rien ne défile.
  useEffect(() => {
    if (nouvelle || enGrille) return;
    const image = requestAnimationFrame(() =>
      rangee.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: "nearest", block: "nearest" }),
    );
    return () => cancelAnimationFrame(image);
  }, [nouvelle, enGrille]);

  const largeur = enGrille ? "min-w-0" : "w-[76px] shrink-0";

  function rendreFocus() {
    if (focusAvant.current?.isConnected) focusAvant.current.focus({ preventScroll: true });
  }

  function fermerNouvelle() {
    rendreFocus();
    setNouvelle(false);
    setNom("");
    setErreur(null);
  }

  function creer() {
    const propre = nom.trim();
    if (!propre || creation || enAttente) return;
    // Nom déjà dans la rangée : on la choisit, sans rien créer.
    const deja = categories.find((c) => c.name.toLocaleLowerCase("fr") === propre.toLocaleLowerCase("fr"));
    if (deja) {
      onChoisir(deja);
      return fermerNouvelle();
    }
    setEnAttente(propre);
    rendreFocus();
    setNouvelle(false);
    demarrerCreation(async () => {
      let reponse: Awaited<ReturnType<typeof creerCategorie>>;
      try {
        reponse = await creerCategorie(propre);
      } catch {
        reponse = { erreur: "Pas de connexion : la catégorie n'a pas été créée." };
      }
      setEnAttente(null);
      const creee = reponse.categorie;
      if (!creee) {
        // Le champ revient, le nom tapé toujours là.
        setNouvelle(true);
        return setErreur(reponse.erreur ?? "La catégorie n'a pas été créée.");
      }
      setAjoutees((a) => [...a, creee]);
      onChoisir(creee);
      fermerNouvelle();
    });
  }

  if (nouvelle) {
    return (
      <div className="flex flex-col gap-1">
        <div className={`flex ${HAUTEUR_VIGNETTE} items-center gap-2`}>
          <label className={`${CHAMP} flex-1`}>
            <span className="v4-etiquette shrink-0 text-[10px] tracking-[0.12em] text-v4-discret">
              Nom<span className="sr-only"> de la nouvelle catégorie</span>
            </span>
            <input
              autoFocus
              value={nom}
              maxLength={40}
              enterKeyHint="done"
              autoCapitalize="sentences"
              onChange={(e) => {
                setErreur(null);
                setNom(e.target.value);
              }}
              onKeyDown={(e) => {
                // Entrée crée la catégorie (pas l'opération) ; Échap revient
                // aux vignettes sans fermer la feuille.
                if (e.key === "Enter") {
                  e.preventDefault();
                  creer();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  fermerNouvelle();
                }
              }}
              className={SAISIE_TEXTE}
            />
          </label>
          <button
            type="button"
            onClick={creer}
            disabled={!nom.trim()}
            className="v4-appui squircle-sm h-12 shrink-0 bg-v4-inverse px-4 text-sm font-semibold text-v4-sur-inverse disabled:opacity-40"
          >
            Créer
          </button>
          <button
            type="button"
            onClick={fermerNouvelle}
            aria-label="Annuler la nouvelle catégorie"
            className="squircle-sm flex h-12 w-12 shrink-0 items-center justify-center bg-v4-carte"
          >
            <Trace d="M5 5l10 10M15 5L5 15" epaisseur={2} />
          </button>
        </div>
        {erreur && (
          <p role="alert" className="text-sm font-semibold text-v4-depense-petit">
            {erreur}
          </p>
        )}
      </div>
    );
  }

  return (
    <div ref={rangee} role="group" aria-label="Catégorie" className={enGrille ? "grid grid-cols-4 gap-2" : RANGEE_QUI_GLISSE}>
      {categories.map((c) => {
        const estChoisie = !enAttente && c.id === choisie?.id;
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={estChoisie}
            title={c.name}
            onMouseDown={GARDE_LE_FOCUS}
            onClick={() => onChoisir(estChoisie ? null : c)}
            className={`v4-appui squircle-sm flex ${HAUTEUR_VIGNETTE} ${largeur} flex-col items-center justify-center gap-1.5 px-1.5 text-xs font-semibold ${
              estChoisie ? "bg-v4-inverse text-v4-sur-inverse" : "bg-v4-carte"
            }`}
          >
            <Trace d={ICONES_CATEGORIE[iconeCategorie(c.name)]} />
            <span className="w-full truncate text-center">{c.name}</span>
          </button>
        );
      })}
      {enAttente && (
        <button
          type="button"
          aria-pressed="true"
          aria-disabled="true"
          aria-busy="true"
          title={enAttente}
          className={`squircle-sm flex ${HAUTEUR_VIGNETTE} ${largeur} animate-pulse cursor-default flex-col items-center justify-center gap-1.5 bg-v4-inverse px-1.5 text-xs font-semibold text-v4-sur-inverse motion-reduce:animate-none`}
        >
          <Trace d={ICONES_CATEGORIE[iconeCategorie(enAttente)]} />
          <span className="w-full truncate text-center">{enAttente}</span>
        </button>
      )}
      <button
        type="button"
        onMouseDown={GARDE_LE_FOCUS}
        onClick={() => {
          focusAvant.current = document.activeElement as HTMLElement | null;
          setNouvelle(true);
        }}
        className={`v4-appui squircle-sm flex ${HAUTEUR_VIGNETTE} ${largeur} flex-col items-center justify-center gap-1.5 border-[1.5px] border-dashed border-v4-discret/50 text-xs font-semibold text-v4-discret`}
      >
        <Trace d="M10 4v12M4 10h12" epaisseur={1.8} />
        Nouvelle
      </button>
    </div>
  );
}
