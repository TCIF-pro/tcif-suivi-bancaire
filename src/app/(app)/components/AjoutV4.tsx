"use client";

import { Suspense, use, useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { Feuille, useFermerFeuille } from "@/components/v4/Feuille";
import type { CompteV4 } from "@/lib/accueil-v4";
import {
  jourAffiche,
  libelleParDefaut,
  montantSaisi,
  PARAMETRES_AJOUT,
  saisieAffichee,
  saisieDepuis,
  type Remplissage,
  taperTouche,
  type DonneesAjoutV4,
} from "@/lib/ajout-v4";
import { todayDateString } from "@/lib/dates";
import { montantV4 } from "@/lib/montant-v4";
import type { TransactionType } from "@/lib/transactions/types";
import { ajouterOperation } from "../transactions/actions";
import { CHAMP, ChampDate, Choix, ChoixCategorie, GARDE_LE_FOCUS, RANGEE_QUI_GLISSE, SAISIE_TEXTE } from "./ChampsV4";

// Feuille « Ajouter une dépense » de la V4 (chantier 4, maquette « Ajout »),
// posée une seule fois par la mise en page V4. Le « + » de la barre du bas,
// le bouton du menu PC et celui de l'accueil l'ouvrent avec ouvrirAjout().
// Même enregistrement que l'ancien formulaire (transactions/actions.ts), qui
// reste celui de l'adresse /transactions/new.
// Les catégories et les libellés rapides sont lus par la mise en page, avec
// les comptes : la feuille s'ouvre sans attendre.
// Sur PC (1 024 px), la feuille tient dans l'écran : le montant en haut, le
// pavé et le bouton en bas, toujours visibles ; seul le milieu (type,
// catégories, libellé, compte, date) défile si la place manque. Sur un écran
// bas (820 px ou moins), tout se resserre. Téléphone : la feuille défile en
// entier, comme avant.
// La feuille peut s'ouvrir déjà remplie (Déposer et Retirer de la page
// Épargne) ; /transactions/new (raccourci iOS, lien des emails) renvoie les
// comptes V4 sur /dashboard?ajouter=1 avec ses paramètres, lus ici.

const EVENEMENT = "v4:ajouter";
const OUVRIR = "v4:ajouter-ouvrir";

/** Ouvre la feuille d'ajout, vide ou en partie remplie. */
export function ouvrirAjout(remplir: Remplissage = {}) {
  window.dispatchEvent(new CustomEvent(EVENEMENT, { detail: remplir }));
}

/** Bouton qui ouvre la feuille, pour les pages rendues côté serveur (accueil). */
export function BoutonAjout(props: React.ComponentProps<"button">) {
  return <button type="button" onClick={() => ouvrirAjout()} {...props} />;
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


export function AjoutV4({ comptes, donnees }: { comptes: Promise<CompteV4[]>; donnees: Promise<DonneesAjoutV4> }) {
  const [type, setType] = useState<TransactionType>("expense");
  const [remplir, setRemplir] = useState<Remplissage>({});
  // Chaque ouverture repart d'un formulaire neuf (recréé), vide ou rempli.
  const [tour, setTour] = useState(0);

  useEffect(() => {
    function recevoir(e: Event) {
      const r = (e as CustomEvent<Remplissage>).detail ?? {};
      // Le formulaire neuf est rendu avant l'ouverture : le focus va sur son montant.
      flushSync(() => {
        setRemplir(r);
        setType(ORDRE.find((t) => t === r.type) ?? "expense");
        setTour((t) => t + 1);
      });
      window.dispatchEvent(new Event(OUVRIR));
    }
    window.addEventListener(EVENEMENT, recevoir);

    // Arrivée par /transactions/new : la feuille s'ouvre, l'adresse redevient propre.
    const minuteur = new URLSearchParams(location.search).has("ajouter")
      ? setTimeout(() => {
          const url = new URL(location.href);
          const r: Record<string, string> = {};
          for (const [nom, cle] of Object.entries(PARAMETRES_AJOUT)) {
            const valeur = url.searchParams.get(nom);
            if (valeur) r[cle] = valeur;
            url.searchParams.delete(nom);
          }
          url.searchParams.delete("ajouter");
          history.replaceState(null, "", url);
          ouvrirAjout(r);
        })
      : undefined;
    return () => {
      window.removeEventListener(EVENEMENT, recevoir);
      clearTimeout(minuteur);
    };
  }, []);

  return (
    <Feuille titre={TYPES[type].titre} evenement={OUVRIR}>
      <Suspense fallback={<p className="py-16 text-center text-sm text-v4-discret">Chargement…</p>}>
        <Formulaire key={tour} comptes={comptes} donnees={donnees} remplir={remplir} type={type} setType={setType} />
      </Suspense>
    </Feuille>
  );
}

/** Un compte ou une catégorie désigné par son id, sinon par son nom (sans tenir compte de la casse). */
function trouver<T extends { id: string; name: string }>(liste: T[], valeur?: string): T | undefined {
  if (!valeur) return undefined;
  return liste.find((x) => x.id === valeur) ?? liste.find((x) => x.name.toLowerCase() === valeur.toLowerCase());
}

function Formulaire({
  comptes: promesse,
  donnees,
  remplir,
  type,
  setType,
}: {
  comptes: Promise<CompteV4[]>;
  donnees: Promise<DonneesAjoutV4>;
  remplir: Remplissage;
  type: TransactionType;
  setType: (type: TransactionType) => void;
}) {
  const comptes = use(promesse);
  const { categories: lues, libelles } = use(donnees);
  const fermer = useFermerFeuille();
  const [choixCategorie, setChoixCategorie] = useState<DonneesAjoutV4["categories"][number] | null>(
    () => trouver(lues, remplir.categorie) ?? null,
  );
  const [libelle, setLibelle] = useState((remplir.libelle ?? "").slice(0, 80));
  const [saisie, setSaisie] = useState(() => saisieDepuis(remplir.montant));
  // Un nom inconnu (faute de frappe dans un raccourci) retombe sur le compte par défaut, visible avant d'ajouter.
  const [choixCompte, setChoixCompte] = useState(() => trouver(comptes, remplir.compte)?.id ?? null);
  const [choixVers, setChoixVers] = useState(() => trouver(comptes, remplir.vers)?.id ?? null);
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
  const categorie = type === "savings" ? null : choixCategorie;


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

  // Libellé rapide : remplit le libellé, le type et la catégorie, comme dans
  // l'ancien formulaire. Le montant reste à taper.
  function appliquer(rapide: DonneesAjoutV4["libelles"][number]) {
    setErreur(null);
    setLibelle(rapide.label);
    setType(rapide.type);
    setChoixCategorie(lues.find((c) => c.id === rapide.categoryId) ?? null);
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
  // ajouter quand le focus est sur le montant. Les boutons de la feuille
  // (pavé, type, catégories, libellés rapides) ne prennent pas le focus au
  // clic : il reste sur le montant, et Entrée ajoute au lieu de rappuyer sur
  // le dernier bouton cliqué.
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
    <form onSubmit={envoyer} onKeyDown={auClavier} className="flex min-h-0 flex-col gap-2 ecran-bas:gap-1.5">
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
        className={`v4-chiffres flex h-[84px] shrink-0 items-center justify-center whitespace-nowrap tabular-nums outline-none ecran-bas:h-[60px] ${
          montant > 0 ? t.couleur : "text-v4-discret"
        } ${
          affiche.length > 9
            ? "text-[44px] ecran-bas:text-[36px]"
            : affiche.length > 6
              ? "text-[56px] ecran-bas:text-[44px]"
              : "text-[70px] ecran-bas:text-[52px]"
        }`}
      >
        {montant > 0 && t.signe}
        {affiche}
        <span className="text-[0.48em] text-v4-discret">&nbsp;€</span>
      </output>

      {/* Le milieu : il défile seul si la feuille manque de place, le pavé et
          le bouton restent visibles en bas (marges négatives : la rangée des catégories garde ses bords). */}
      <div className="-mx-4 -my-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-4 py-1 ecran-bas:gap-1.5 [&>*]:shrink-0">
        <div role="group" aria-label="Type d'opération" className="squircle-sm grid grid-cols-3 gap-1 bg-v4-carte p-1">
          {ORDRE.map((choix) => (
            <button
              key={choix}
              type="button"
              aria-pressed={type === choix}
              onMouseDown={GARDE_LE_FOCUS}
              onClick={() => {
                setErreur(null);
                setType(choix);
              }}
              className={`squircle-sm h-10 text-sm font-semibold ecran-bas:h-9 ${
                type === choix ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"
              }`}
            >
              {TYPES[choix].nom}
            </button>
          ))}
        </div>

        {/* Catégories : toutes celles de l'utilisateur, dans l'ordre des
            Réglages ; un second appui enlève la catégorie. Pas pour un virement. */}
        {type !== "savings" && <ChoixCategorie categories={lues} choisie={categorie} onChoisir={setChoixCategorie} />}

        {/* Libellé facultatif : le texte grisé montre ce qui sera enregistré. */}
        <label className={`${CHAMP} ecran-bas:h-10`}>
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
                onMouseDown={GARDE_LE_FOCUS}
                onClick={() => appliquer(rapide)}
                className="squircle-sm flex h-9 shrink-0 ecran-bas:h-8 items-center gap-1.5 bg-v4-carte px-3 text-sm font-semibold whitespace-nowrap"
              >
                <span aria-hidden="true" className={rapide.type === "income" ? "text-v4-entree-petit" : "text-v4-depense-petit"}>
                  {rapide.type === "income" ? "+" : "−"}
                </span>
                {rapide.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 ecran-bas:[&>label]:h-10">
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
            <ChampDate valeur={date ?? today} onChange={setDate} />
          </Choix>
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-3 gap-2 ecran-bas:gap-1.5">
        {TOUCHES.map((touche) => (
          <button
            key={touche}
            type="button"
            aria-label={touche === "effacer" ? "Effacer (appui long : tout effacer)" : touche === "," ? "Virgule" : undefined}
            onMouseDown={GARDE_LE_FOCUS}
            onClick={() => taper(touche)}
            onPointerDown={() => {
              if (touche !== "effacer") return;
              appuiLong.current = window.setTimeout(() => taper("tout"), 500);
            }}
            onPointerUp={() => clearTimeout(appuiLong.current)}
            onPointerLeave={() => clearTimeout(appuiLong.current)}
            onPointerCancel={() => clearTimeout(appuiLong.current)}
            onContextMenu={(e) => e.preventDefault()}
            className="squircle-sm v4-chiffres flex h-12 items-center justify-center bg-v4-carte text-[28px] font-extrabold ecran-bas:h-[38px] ecran-bas:text-2xl select-none [-webkit-touch-callout:none] [font-stretch:75%] transition-transform duration-100 active:scale-[0.94] motion-reduce:transition-none"
          >
            {touche === "effacer" ? "⌫" : touche}
          </button>
        ))}
      </div>

      {erreur && (
        <p role="alert" className="shrink-0 text-center text-sm font-semibold text-v4-depense-petit">
          {erreur}
        </p>
      )}

      <button
        type="submit"
        disabled={!pret || enCours}
        aria-busy={enCours}
        className={`squircle flex h-[62px] shrink-0 items-center ecran-bas:h-[52px] justify-between gap-3 px-6 disabled:opacity-40 ${t.bouton}`}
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
