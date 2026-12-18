"use client";

import { Suspense, use, useEffect, useRef, useState, useTransition } from "react";
import { Feuille, useFermerFeuille } from "@/components/v4/Feuille";
import type { CompteV4 } from "@/lib/accueil-v4";
import {
  iconeCategorie,
  jourAffiche,
  libelleParDefaut,
  montantSaisi,
  saisieAffichee,
  taperTouche,
  type DonneesAjoutV4,
  type IconeCategorie,
} from "@/lib/ajout-v4";
import { todayDateString } from "@/lib/dates";
import { montantV4 } from "@/lib/montant-v4";
import type { TransactionType } from "@/lib/transactions/types";
import { ajouterOperation, creerCategorie } from "../transactions/actions";

// Feuille « Ajouter une dépense » de la V4 (chantier 4, maquette « Ajout »),
// posée une seule fois par la mise en page V4. Le « + » de la barre du bas,
// le bouton du menu PC et celui de l'accueil l'ouvrent avec ouvrirAjout().
// Même enregistrement que l'ancien formulaire (transactions/actions.ts), qui
// reste celui de l'adresse /transactions/new.
// Les catégories et les libellés rapides sont lus par la mise en page, avec
// les comptes : la feuille s'ouvre sans attendre.

const EVENEMENT = "v4:ajouter";

/** Ouvre la feuille d'ajout. */
export function ouvrirAjout() {
  window.dispatchEvent(new Event(EVENEMENT));
}

/** Bouton qui ouvre la feuille, pour les pages rendues côté serveur (accueil). */
export function BoutonAjout(props: React.ComponentProps<"button">) {
  return <button type="button" onClick={ouvrirAjout} {...props} />;
}

const ORDRE: TransactionType[] = ["expense", "income", "savings"];
// Bouton du bas : texte noir sur le rouge et le vert (le blanc n'y est pas
// assez lisible, décision de Tom), blanc sur le noir du virement.
const TYPES: Record<
  TransactionType,
  { nom: string; titre: string; verbe: string; signe: string; couleur: string; bouton: string }
> = {
  expense: {
    nom: "Dépense",
    titre: "Nouvelle dépense",
    verbe: "Ajouter la dépense",
    signe: "−",
    couleur: "text-v4-depense",
    bouton: "bg-v4-depense text-[#141414]",
  },
  income: {
    nom: "Entrée",
    titre: "Nouvelle entrée",
    verbe: "Ajouter l'entrée",
    signe: "+",
    couleur: "text-v4-entree",
    bouton: "bg-v4-entree text-[#141414]",
  },
  savings: {
    nom: "Virement",
    titre: "Nouveau virement",
    verbe: "Faire le virement",
    signe: "",
    couleur: "text-v4-encre",
    bouton: "bg-v4-inverse text-v4-sur-inverse",
  },
};

const TOUCHES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "effacer"];

// Icônes des catégories (traits des maquettes), choisies d'après le nom.
const ICONES_CATEGORIE: Record<IconeCategorie, string> = {
  panier: "M3 4h2l1.6 7.4a1 1 0 0 0 1 .8h6.3a1 1 0 0 0 1-.8L16.5 7H6M8.5 15.5h.01M14 15.5h.01",
  pompe: "M4 17V4.5A1.5 1.5 0 0 1 5.5 3h5A1.5 1.5 0 0 1 12 4.5V17M3 17h10M12 8.5h1.5a1 1 0 0 1 1 1V13a1 1 0 0 0 2 0V7.5l-2-2",
  couverts: "M6 3v6a2 2 0 0 0 4 0V3M8 9v8M14 3c-1.5 1-2 3-2 5s1 3 2 3v6",
  coeur: "M10 16.5s-6-3.6-6-8A3.3 3.3 0 0 1 10 6.3 3.3 3.3 0 0 1 16 8.5c0 4.4-6 8-6 8z",
  ticket:
    "M3 7.5V5.5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v2a2.5 2.5 0 0 0 0 5v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2a2.5 2.5 0 0 0 0-5z",
  abonnement: "M15.5 7.5a6 6 0 1 0 .8 4.5M16 3v4.5h-4.5",
  maison: "M3 9l7-5 7 5v8h-4v-5H7v5H3z",
  mallette: "M3 7h14v9H3zM7 7V5.5A1.5 1.5 0 0 1 8.5 4h3A1.5 1.5 0 0 1 13 5.5V7M3 11h14",
  personne: "M10 3.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 17c.8-3 3.2-4.5 6-4.5s5.2 1.5 6 4.5",
  autre: "M5 10h.01M10 10h.01M15 10h.01",
};

function Trace({ d, epaisseur = 1.6 }: { d: string; epaisseur?: number }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const RANGEE_QUI_GLISSE = "-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const CHAMP =
  "squircle-sm flex h-12 min-w-0 items-center gap-3 bg-v4-carte px-3.5 outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent";
// 16 px au moins : en dessous, l'iPhone zoome sur le champ.
const SAISIE_TEXTE =
  "min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-normal placeholder:text-v4-discret";

export function AjoutV4({ comptes, donnees }: { comptes: Promise<CompteV4[]>; donnees: Promise<DonneesAjoutV4> }) {
  const [type, setType] = useState<TransactionType>("expense");
  // Chaque fermeture repart d'une feuille vide : le formulaire est recréé.
  const [tour, setTour] = useState(0);

  return (
    <Feuille
      titre={TYPES[type].titre}
      evenement={EVENEMENT}
      onFerme={() => {
        setType("expense");
        setTour((t) => t + 1);
      }}
    >
      <Suspense fallback={<p className="py-16 text-center text-sm text-v4-discret">Chargement…</p>}>
        <Formulaire key={tour} comptes={comptes} donnees={donnees} type={type} setType={setType} />
      </Suspense>
    </Feuille>
  );
}

function Formulaire({
  comptes: promesse,
  donnees,
  type,
  setType,
}: {
  comptes: Promise<CompteV4[]>;
  donnees: Promise<DonneesAjoutV4>;
  type: TransactionType;
  setType: (type: TransactionType) => void;
}) {
  const comptes = use(promesse);
  const { categories: lues, libelles } = use(donnees);
  const fermer = useFermerFeuille();
  const [choixCategorie, setChoixCategorie] = useState<string | null>(null);
  const [libelle, setLibelle] = useState("");
  // « + Nouvelle » : le champ du nom remplace la rangée le temps de le taper.
  const [nouvelle, setNouvelle] = useState(false);
  const [nomNouvelle, setNomNouvelle] = useState("");
  const [erreurCategorie, setErreurCategorie] = useState<string | null>(null);
  const [ajoutees, setAjoutees] = useState<{ id: string; name: string }[]>([]);
  const [creation, demarrerCreation] = useTransition();
  const rangee = useRef<HTMLDivElement>(null);
  const [saisie, setSaisie] = useState("");
  const [choixCompte, setChoixCompte] = useState<string | null>(null);
  const [choixVers, setChoixVers] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null); // null : aujourd'hui
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const montantAffiche = useRef<HTMLOutputElement>(null);
  const appuiLong = useRef<number | undefined>(undefined);

  const today = todayDateString();
  // Par défaut : Perso, sinon le premier compte courant (comme l'ancien
  // formulaire) ; pour un virement, vers le premier livret.
  const compte =
    comptes.find((c) => c.id === choixCompte) ??
    comptes.find((c) => c.kind === "checking" && c.name.toLowerCase() === "perso") ??
    comptes.find((c) => c.kind === "checking") ??
    comptes[0];
  const autres = comptes.filter((c) => c.id !== compte?.id);
  const vers = autres.find((c) => c.id === choixVers) ?? autres.find((c) => c.kind === "savings") ?? autres[0];

  // Une catégorie créée ici apparaît tout de suite, avant que la liste relue
  // par la mise en page n'arrive.
  const categories = [...lues, ...ajoutees.filter((a) => !lues.some((c) => c.id === a.id))];
  const categorie = type === "savings" ? undefined : categories.find((c) => c.id === choixCategorie);

  // En quittant le champ « Nouvelle », la rangée montre la catégorie choisie.
  useEffect(() => {
    if (!nouvelle) rangee.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [nouvelle]);

  const t = TYPES[type];
  const montant = montantSaisi(saisie);
  const pret = montant > 0 && Boolean(compte) && (type !== "savings" || Boolean(vers));
  const affiche = saisieAffichee(saisie);
  // Libellé enregistré si le champ reste vide (décision de Tom).
  const defaut = libelleParDefaut(type, categorie?.name ?? null, vers?.name ?? null);

  function taper(touche: string) {
    setErreur(null);
    setSaisie((s) => taperTouche(s, touche));
  }

  function fermerNouvelle() {
    setNouvelle(false);
    setNomNouvelle("");
    setErreurCategorie(null);
  }

  function creer() {
    const nom = nomNouvelle.trim();
    if (!nom || creation) return;
    // Nom déjà dans la rangée : on la choisit, sans rien créer.
    const deja = categories.find((c) => c.name.toLocaleLowerCase("fr") === nom.toLocaleLowerCase("fr"));
    if (deja) {
      setChoixCategorie(deja.id);
      return fermerNouvelle();
    }
    demarrerCreation(async () => {
      let reponse: Awaited<ReturnType<typeof creerCategorie>>;
      try {
        reponse = await creerCategorie(nom);
      } catch {
        reponse = { erreur: "Pas de connexion : la catégorie n'a pas été créée." };
      }
      const creee = reponse.categorie;
      if (!creee) return setErreurCategorie(reponse.erreur ?? "La catégorie n'a pas été créée.");
      setAjoutees((a) => [...a, creee]);
      setChoixCategorie(creee.id);
      fermerNouvelle();
    });
  }

  // Libellé rapide : remplit le libellé, le type et la catégorie, comme dans
  // l'ancien formulaire. Le montant reste à taper.
  function appliquer(rapide: DonneesAjoutV4["libelles"][number]) {
    setErreur(null);
    setLibelle(rapide.label);
    setType(rapide.type);
    setChoixCategorie(rapide.categoryId);
  }

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pret || enCours) return;
    const donnees = new FormData(e.currentTarget);
    demarrer(async () => {
      let reponse: { erreur?: string };
      try {
        reponse = await ajouterOperation(donnees);
      } catch {
        reponse = { erreur: "Pas de connexion : l'opération n'a pas été enregistrée." };
      }
      if (reponse.erreur) setErreur(reponse.erreur);
      else fermer();
    });
  }

  // Au clavier (PC) : chiffres, virgule ou point, Effacer, et Entrée pour
  // ajouter quand le focus est sur le montant. Les touches du pavé ne
  // prennent pas le focus au clic : Entrée ajoute, au lieu de retaper le
  // dernier chiffre.
  function auClavier(e: React.KeyboardEvent<HTMLFormElement>) {
    const cible = e.target as HTMLElement;
    if (cible.closest("input, select, textarea")) return;
    if (/^[0-9]$/.test(e.key)) taper(e.key);
    else if (e.key === "," || e.key === ".") taper(",");
    else if (e.key === "Backspace") taper("effacer");
    else if (e.key === "Enter" && cible === montantAffiche.current) e.currentTarget.requestSubmit();
    else return;
    e.preventDefault();
  }

  return (
    <form onSubmit={envoyer} onKeyDown={auClavier} className="flex flex-col gap-2">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="amount" value={saisie.replace(/,$/, "")} />
      <input type="hidden" name="occurred_on" value={date ?? today} />
      <input type="hidden" name="account_id" value={compte?.id ?? ""} />
      {type === "savings" && <input type="hidden" name="transfer_account_id" value={vers?.id ?? ""} />}
      <input type="hidden" name="category_id" value={categorie?.id ?? ""} />
      <input type="hidden" name="label" value={libelle.trim() || defaut} />

      {/* Gros montant : rouge dépense, vert entrée, noir virement, gris à 0. */}
      <output
        ref={montantAffiche}
        data-focus-initial
        tabIndex={-1}
        className={`v4-chiffres flex h-[84px] items-center justify-center whitespace-nowrap tabular-nums outline-none ${
          montant > 0 ? t.couleur : "text-v4-discret"
        } ${affiche.length > 9 ? "text-[44px]" : affiche.length > 6 ? "text-[56px]" : "text-[70px]"}`}
      >
        {montant > 0 && t.signe}
        {affiche}
        <span className="text-[0.48em] text-v4-discret">&nbsp;€</span>
      </output>

      <div role="group" aria-label="Type d'opération" className="squircle-sm grid grid-cols-3 gap-1 bg-v4-carte p-1">
        {ORDRE.map((choix) => (
          <button
            key={choix}
            type="button"
            aria-pressed={type === choix}
            onClick={() => {
              setErreur(null);
              setType(choix);
            }}
            className={`squircle-sm h-10 text-sm font-semibold ${
              type === choix ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"
            }`}
          >
            {TYPES[choix].nom}
          </button>
        ))}
      </div>

      {/* Catégories : toutes celles de l'utilisateur, dans l'ordre des
          Réglages ; un second appui enlève la catégorie. Pas pour un virement. */}
      {type !== "savings" &&
        (nouvelle ? (
          <div className="flex flex-col gap-1">
            <div className="flex h-[72px] items-center gap-2">
              <label className={`${CHAMP} flex-1`}>
                <span className="v4-etiquette shrink-0 text-[10px] tracking-[0.12em] text-v4-discret">
                  Nom<span className="sr-only"> de la nouvelle catégorie</span>
                </span>
                <input
                  autoFocus
                  value={nomNouvelle}
                  maxLength={40}
                  enterKeyHint="done"
                  autoCapitalize="sentences"
                  onChange={(e) => {
                    setErreurCategorie(null);
                    setNomNouvelle(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    // Entrée crée la catégorie (pas l'opération) ; Échap
                    // revient aux vignettes sans fermer la feuille.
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
                disabled={!nomNouvelle.trim() || creation}
                className="squircle-sm h-12 shrink-0 bg-v4-inverse px-4 text-sm font-semibold text-v4-sur-inverse disabled:opacity-40"
              >
                {creation ? "…" : "Créer"}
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
            {erreurCategorie && (
              <p role="alert" className="text-sm font-semibold text-v4-depense-petit">
                {erreurCategorie}
              </p>
            )}
          </div>
        ) : (
          <div ref={rangee} role="group" aria-label="Catégorie" className={RANGEE_QUI_GLISSE}>
            {categories.map((c) => {
              const choisie = c.id === categorie?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={choisie}
                  title={c.name}
                  onClick={() => setChoixCategorie(choisie ? null : c.id)}
                  className={`squircle-sm flex h-[72px] w-[76px] shrink-0 flex-col items-center justify-center gap-1.5 px-1.5 text-xs font-semibold ${
                    choisie ? "bg-v4-inverse text-v4-sur-inverse" : "bg-v4-carte"
                  }`}
                >
                  <Trace d={ICONES_CATEGORIE[iconeCategorie(c.name)]} />
                  <span className="w-full truncate text-center">{c.name}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setNouvelle(true)}
              className="squircle-sm flex h-[72px] w-[76px] shrink-0 flex-col items-center justify-center gap-1.5 border-[1.5px] border-dashed border-v4-discret/50 text-xs font-semibold text-v4-discret"
            >
              <Trace d="M10 4v12M4 10h12" epaisseur={1.8} />
              Nouvelle
            </button>
          </div>
        ))}

      {/* Libellé facultatif : le texte grisé montre ce qui sera enregistré. */}
      <label className={CHAMP}>
        <span className="v4-etiquette shrink-0 text-[10px] tracking-[0.12em] text-v4-discret">
          Libellé<span className="sr-only"> (facultatif)</span>
        </span>
        <input
          value={libelle}
          maxLength={80}
          placeholder={defaut}
          onChange={(e) => setLibelle(e.target.value)}
          className={`${SAISIE_TEXTE} text-right`}
        />
      </label>

      {libelles.length > 0 && (
        <div role="group" aria-label="Libellés rapides" className={RANGEE_QUI_GLISSE}>
          {libelles.map((rapide) => (
            <button
              key={rapide.id}
              type="button"
              onClick={() => appliquer(rapide)}
              className="squircle-sm flex h-9 shrink-0 items-center gap-1.5 bg-v4-carte px-3 text-sm font-semibold whitespace-nowrap"
            >
              <span aria-hidden="true" className={rapide.type === "income" ? "text-v4-entree-petit" : "text-v4-depense-petit"}>
                {rapide.type === "income" ? "+" : "−"}
              </span>
              {rapide.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Choix etiquette={type === "savings" ? "De" : "Compte"} valeur={`${compte?.name ?? "Aucun"} ⌄`}>
          <select value={compte?.id ?? ""} onChange={(e) => setChoixCompte(e.target.value)}>
            {comptes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Choix>
        {type === "savings" && (
          <Choix etiquette="Vers" valeur={`${vers?.name ?? "Aucun"} ⌄`}>
            <select value={vers?.id ?? ""} onChange={(e) => setChoixVers(e.target.value)}>
              {autres.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Choix>
        )}
        <Choix etiquette="Date" valeur={jourAffiche(date ?? today, today)} large={type === "savings"}>
          <input
            type="date"
            required
            value={date ?? today}
            onChange={(e) => setDate(e.target.value || null)}
            // Sur ordinateur, un clic n'importe où ouvre le calendrier.
            onClick={(e) => {
              try {
                e.currentTarget.showPicker();
              } catch {
                // Navigateur sans showPicker : le champ s'ouvre comme d'habitude.
              }
            }}
          />
        </Choix>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {TOUCHES.map((touche) => (
          <button
            key={touche}
            type="button"
            aria-label={touche === "effacer" ? "Effacer (appui long : tout effacer)" : touche === "," ? "Virgule" : undefined}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => taper(touche)}
            onPointerDown={() => {
              if (touche !== "effacer") return;
              appuiLong.current = window.setTimeout(() => taper("tout"), 500);
            }}
            onPointerUp={() => clearTimeout(appuiLong.current)}
            onPointerLeave={() => clearTimeout(appuiLong.current)}
            onPointerCancel={() => clearTimeout(appuiLong.current)}
            onContextMenu={(e) => e.preventDefault()}
            className="squircle-sm v4-chiffres flex h-12 items-center justify-center bg-v4-carte text-[28px] font-extrabold select-none [-webkit-touch-callout:none] [font-stretch:75%] transition-transform duration-100 active:scale-[0.94] motion-reduce:transition-none"
          >
            {touche === "effacer" ? "⌫" : touche}
          </button>
        ))}
      </div>

      {erreur && (
        <p role="alert" className="text-center text-sm font-semibold text-v4-depense-petit">
          {erreur}
        </p>
      )}

      <button
        type="submit"
        disabled={!pret || enCours}
        aria-busy={enCours}
        className={`squircle flex h-[62px] shrink-0 items-center justify-between gap-3 px-6 disabled:opacity-40 ${t.bouton}`}
      >
        <span className="text-[17px] font-semibold">{enCours ? "Enregistrement…" : t.verbe}</span>
        {montant > 0 && (
          <span className="v4-chiffres text-[22px] font-extrabold whitespace-nowrap [font-stretch:75%]">
            {t.signe}
            {montantV4(montant).chiffres}&nbsp;€
          </span>
        )}
      </button>
    </form>
  );
}

/**
 * Case « COMPTE Perso ⌄ » ou « DATE Aujourd'hui » : le vrai champ (liste ou
 * date) est posé dessus, invisible, et ouvre le sélecteur du téléphone.
 */
function Choix({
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
