"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { BOUTON_BAS, BoutonEnregistrer, ErreurBas, MILIEU, useEnregistrerPuis } from "@/components/v4/Enregistrement";
import { Feuille } from "@/components/v4/Feuille";
import { ICONES_CATEGORIE, Trace } from "@/components/v4/Icone";
import { iconeCategorie } from "@/lib/ajout-v4";
import { PERIODES_EXPORT } from "@/lib/export-csv";
import { CHAMP, Choix, SAISIE_TEXTE } from "../components/ChampsV4";
import {
  creerCategorieV4,
  creerLibelleV4,
  modifierLibelleV4,
  renommerCategorieV4,
  supprimerCategorieV4,
  supprimerLibelleV4,
  usagesCategorieV4,
} from "./actions-v4";
import { CARTE_SECTION, ETIQUETTE } from "./formes-v4";

// Feuilles « Mon organisation » des Réglages V4 (chantier 8, étape C) :
// catégories, libellés rapides, export CSV. Une feuille montre sa liste ; on
// touche une ligne pour la modifier, « + » pour en ajouter : la feuille change
// de vue, puis revient à la liste une fois enregistré. Sur PC, panneau à droite.

export const EVENEMENT_CATEGORIES = "v4:categories";
export const EVENEMENT_LIBELLES = "v4:libelles";
export const EVENEMENT_EXPORT = "v4:export";

type Categorie = { id: string; name: string };
export type LibelleRapide = { id: string; label: string; type: string; categoryId: string | null };

const RACINE = "flex min-h-0 flex-1 flex-col gap-3";
const LIGNE = "v4-appui flex min-h-14 w-full items-center gap-3 py-2 text-left";
const AIDE = "px-1 text-[15px] leading-snug text-v4-discret";
const CHEVRON = (
  <svg width="8" height="13" viewBox="0 0 8 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-v4-trait">
    <path d="M1.5 1.5l5 5-5 5" />
  </svg>
);

function Retour({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="v4-appui flex min-h-11 items-center gap-2 self-start pr-2 text-sm font-semibold text-v4-discret">
      <svg width="8" height="13" viewBox="0 0 8 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6.5 1.5l-5 5 5 5" />
      </svg>
      {children}
    </button>
  );
}

/** Le titre d'une vue : le focus y va quand la feuille change de vue (lecteur d'écran, clavier). */
function TitreVue({ children }: { children: React.ReactNode }) {
  const titre = useRef<HTMLHeadingElement>(null);
  useEffect(() => titre.current?.focus({ preventScroll: true }), []);
  return (
    <h3 ref={titre} tabIndex={-1} className="px-1 text-lg font-semibold outline-none">
      {children}
    </h3>
  );
}

function Champ({ etiquette, ...props }: { etiquette: string } & React.ComponentProps<"input">) {
  return (
    <label className={CHAMP}>
      <span className={`${ETIQUETTE} w-16 shrink-0 text-v4-discret`}>{etiquette}</span>
      <input autoComplete="off" enterKeyHint="done" className={SAISIE_TEXTE} {...props} />
    </label>
  );
}

const BOUTON_AJOUT = `${BOUTON_BAS} bg-v4-inverse text-v4-sur-inverse`;

// ---------------------------------------------------------------------------
// Catégories

type VueCategories = { quoi: "liste" } | { quoi: "nouvelle" } | { quoi: "une"; categorie: Categorie };

export function FeuilleCategories({ categories }: { categories: Categorie[] }) {
  const [vue, setVue] = useState<VueCategories>({ quoi: "liste" });
  const liste = () => setVue({ quoi: "liste" });

  return (
    <Feuille titre="Catégories" evenement={EVENEMENT_CATEGORIES} droite onFerme={liste}>
      {vue.quoi === "nouvelle" ? (
        <NouvelleCategorie retour={liste} />
      ) : vue.quoi === "une" ? (
        <UneCategorie key={vue.categorie.id} categorie={vue.categorie} autres={categories.filter((c) => c.id !== vue.categorie.id)} retour={liste} />
      ) : (
        <div className={RACINE}>
          <div className={`${MILIEU} flex-1`}>
            <p className={AIDE}>Pour les opérations, les abonnements, les factures et les libellés rapides.</p>
            {categories.length > 0 ? (
              <div className={CARTE_SECTION}>
                {categories.map((c) => (
                  <button key={c.id} type="button" onClick={() => setVue({ quoi: "une", categorie: c })} className={LIGNE}>
                    <span className="squircle-sm flex h-9 w-9 shrink-0 items-center justify-center bg-v4-tuile">
                      <Trace d={ICONES_CATEGORIE[iconeCategorie(c.name)]} taille={18} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{c.name}</span>
                    {CHEVRON}
                  </button>
                ))}
              </div>
            ) : (
              <p className={AIDE}>Aucune catégorie pour l&apos;instant.</p>
            )}
          </div>
          <button type="button" onClick={() => setVue({ quoi: "nouvelle" })} className={BOUTON_AJOUT}>
            <Trace d="M10 4v12M4 10h12" epaisseur={2} taille={16} />
            Nouvelle catégorie
          </button>
        </div>
      )}
    </Feuille>
  );
}

function NouvelleCategorie({ retour }: { retour: () => void }) {
  const { etat, lancer } = useEnregistrerPuis(retour);
  const [nom, setNom] = useState("");

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!nom.trim()) return;
    const donnees = new FormData(e.currentTarget);
    lancer(() => creerCategorieV4(donnees));
  }

  return (
    <form onSubmit={envoyer} className={RACINE}>
      <div className={`${MILIEU} flex-1`}>
        <Retour onClick={retour}>Toutes les catégories</Retour>
        <TitreVue>Nouvelle catégorie</TitreVue>
        <Champ etiquette="Nom" name="nom" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={40} required placeholder="Ex. : Assurance" />
      </div>
      <ErreurBas etat={etat} />
      <BoutonEnregistrer etat={etat} desactive={!nom.trim()}>
        Ajouter la catégorie
      </BoutonEnregistrer>
    </form>
  );
}

function UneCategorie({ categorie, autres, retour }: { categorie: Categorie; autres: Categorie[]; retour: () => void }) {
  const { etat, lancer } = useEnregistrerPuis(retour);
  const [nom, setNom] = useState(categorie.name);
  // Suppression : fermée, en lecture du nombre d'éléments, ou ouverte.
  const [usages, setUsages] = useState<number | "lecture" | null>(null);
  const [vers, setVers] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [suppression, demarrer] = useTransition();

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!nom.trim() || nom.trim() === categorie.name) return;
    const donnees = new FormData(e.currentTarget);
    lancer(() => renommerCategorieV4(categorie.id, donnees));
  }

  async function demander() {
    setErreur(null);
    setUsages("lecture");
    const reponse = await usagesCategorieV4(categorie.id).catch(() => ({ erreur: "Pas de connexion. Retente dans un instant.", usages: undefined }));
    if (reponse.erreur || reponse.usages === undefined) {
      setUsages(null);
      setErreur(reponse.erreur ?? "Pas de connexion. Retente dans un instant.");
    } else setUsages(reponse.usages);
  }

  function supprimer() {
    demarrer(async () => {
      const { erreur } = await supprimerCategorieV4(categorie.id, vers || null).catch(() => ({ erreur: "Pas supprimée. Retente dans un instant." }));
      if (erreur) setErreur(erreur);
      else retour();
    });
  }

  return (
    <form onSubmit={envoyer} className={RACINE}>
      <div className={`${MILIEU} flex-1`}>
        <Retour onClick={retour}>Toutes les catégories</Retour>
        <TitreVue>{categorie.name}</TitreVue>
        <Champ etiquette="Nom" name="nom" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={40} required />

        {usages === null ? (
          <button type="button" onClick={demander} className="v4-appui flex min-h-12 items-center self-start px-1 text-[15px] font-semibold text-v4-depense-petit">
            Supprimer la catégorie
          </button>
        ) : (
          <div className="squircle flex flex-col gap-3 bg-v4-carte p-4">
            <p className="text-[15px] leading-snug" aria-live="polite">
              {usages === "lecture"
                ? "Un instant…"
                : usages === 0
                  ? "Aucune opération, aucun abonnement, aucune facture ni aucun libellé ne l'utilise."
                  : `${usages} élément${usages > 1 ? "s l'utilisent" : " l'utilise"} (opérations, abonnements, factures, libellés). ${usages > 1 ? "Ils passent" : "Il passe"} à\u00a0:`}
            </p>
            {typeof usages === "number" && usages > 0 && (
              <Choix etiquette="Vers" valeur={`${autres.find((c) => c.id === vers)?.name ?? "Aucune catégorie"} ⌄`}>
                <select value={vers} onChange={(e) => setVers(e.target.value)} aria-label="Nouvelle catégorie de ses éléments">
                  <option value="">Aucune catégorie</option>
                  {autres.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Choix>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setUsages(null)} className="v4-appui squircle-sm h-12 bg-v4-tuile text-[15px] font-semibold">
                Annuler
              </button>
              <button
                type="button"
                onClick={supprimer}
                disabled={usages === "lecture" || suppression}
                className="v4-appui squircle-sm h-12 bg-v4-depense text-[15px] font-semibold text-[#141414] disabled:opacity-40"
              >
                {suppression ? "Suppression…" : "Supprimer"}
              </button>
            </div>
          </div>
        )}
        {erreur && (
          <p role="alert" className="px-1 text-sm font-semibold text-v4-depense-petit">
            {erreur}
          </p>
        )}
      </div>
      <ErreurBas etat={etat} />
      <BoutonEnregistrer etat={etat} desactive={!nom.trim() || nom.trim() === categorie.name} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Libellés rapides

type VueLibelles = { quoi: "liste" } | { quoi: "nouveau" } | { quoi: "un"; libelle: LibelleRapide };

export function FeuilleLibelles({ libelles, categories }: { libelles: LibelleRapide[]; categories: Categorie[] }) {
  const [vue, setVue] = useState<VueLibelles>({ quoi: "liste" });
  const liste = () => setVue({ quoi: "liste" });
  const nomCategorie = (id: string | null) => categories.find((c) => c.id === id)?.name;

  return (
    <Feuille titre="Libellés rapides" evenement={EVENEMENT_LIBELLES} droite onFerme={liste}>
      {vue.quoi === "liste" ? (
        <div className={RACINE}>
          <div className={`${MILIEU} flex-1`}>
            <p className={AIDE}>Les boutons de la feuille d&apos;ajout : un appui remplit le libellé, le type et la catégorie, jamais le montant.</p>
            {libelles.length > 0 ? (
              <div className={CARTE_SECTION}>
                {libelles.map((l) => (
                  <button key={l.id} type="button" onClick={() => setVue({ quoi: "un", libelle: l })} className={LIGNE}>
                    <span
                      aria-hidden="true"
                      className={`squircle-sm flex h-9 w-9 shrink-0 items-center justify-center bg-v4-tuile text-lg font-bold ${
                        l.type === "income" ? "text-v4-entree-petit" : "text-v4-depense-petit"
                      }`}
                    >
                      {l.type === "income" ? "+" : "−"}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-[15px] font-medium">{l.label}</span>
                      <span className="truncate text-[13px] text-v4-discret">
                        {l.type === "income" ? "Entrée" : "Dépense"}
                        {nomCategorie(l.categoryId) ? ` · ${nomCategorie(l.categoryId)}` : ""}
                      </span>
                    </span>
                    {CHEVRON}
                  </button>
                ))}
              </div>
            ) : (
              <p className={AIDE}>Aucun libellé rapide pour l&apos;instant.</p>
            )}
          </div>
          <button type="button" onClick={() => setVue({ quoi: "nouveau" })} className={BOUTON_AJOUT}>
            <Trace d="M10 4v12M4 10h12" epaisseur={2} taille={16} />
            Nouveau libellé
          </button>
        </div>
      ) : (
        <FormulaireLibelle
          key={vue.quoi === "un" ? vue.libelle.id : "nouveau"}
          libelle={vue.quoi === "un" ? vue.libelle : null}
          categories={categories}
          retour={liste}
        />
      )}
    </Feuille>
  );
}

function FormulaireLibelle({ libelle, categories, retour }: { libelle: LibelleRapide | null; categories: Categorie[]; retour: () => void }) {
  const { etat, lancer } = useEnregistrerPuis(retour);
  const [texte, setTexte] = useState(libelle?.label ?? "");
  const [type, setType] = useState(libelle?.type === "income" ? "income" : "expense");
  const [categorie, setCategorie] = useState(libelle?.categoryId ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  const [suppression, demarrer] = useTransition();

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!texte.trim()) return;
    const donnees = new FormData(e.currentTarget);
    lancer(() => (libelle ? modifierLibelleV4(libelle.id, donnees) : creerLibelleV4(donnees)));
  }

  function supprimer() {
    if (!libelle) return;
    setErreur(null);
    demarrer(async () => {
      const { erreur } = await supprimerLibelleV4(libelle.id).catch(() => ({ erreur: "Pas supprimé. Retente dans un instant." }));
      if (erreur) setErreur(erreur);
      else retour();
    });
  }

  return (
    <form onSubmit={envoyer} className={RACINE}>
      <div className={`${MILIEU} flex-1`}>
        <Retour onClick={retour}>Tous les libellés</Retour>
        <TitreVue>{libelle ? libelle.label : "Nouveau libellé"}</TitreVue>
        <Champ etiquette="Libellé" name="libelle" value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={80} required placeholder="Ex. : Boulangerie" />
        <input type="hidden" name="type" value={type} />
        <div role="group" aria-label="Type" className="squircle-sm grid grid-cols-2 gap-1 bg-v4-carte p-1">
          {(["expense", "income"] as const).map((choix) => (
            <button
              key={choix}
              type="button"
              aria-pressed={type === choix}
              onClick={() => setType(choix)}
              className={`squircle-sm h-10 text-sm font-semibold ${type === choix ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"}`}
            >
              {choix === "income" ? "Entrée" : "Dépense"}
            </button>
          ))}
        </div>
        <Choix etiquette="Catégorie" valeur={`${categories.find((c) => c.id === categorie)?.name ?? "Aucune"} ⌄`}>
          <select name="categorie" value={categorie} onChange={(e) => setCategorie(e.target.value)}>
            <option value="">Aucune</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Choix>
        {libelle && (
          <button
            type="button"
            onClick={supprimer}
            disabled={suppression}
            className="v4-appui flex min-h-12 items-center self-start px-1 text-[15px] font-semibold text-v4-depense-petit disabled:opacity-60"
          >
            {suppression ? "Suppression…" : "Supprimer ce libellé"}
          </button>
        )}
        {erreur && (
          <p role="alert" className="px-1 text-sm font-semibold text-v4-depense-petit">
            {erreur}
          </p>
        )}
      </div>
      <ErreurBas etat={etat} />
      <BoutonEnregistrer etat={etat} desactive={!texte.trim()}>
        {libelle ? "Enregistrer" : "Ajouter le libellé"}
      </BoutonEnregistrer>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Export CSV : un simple formulaire GET vers /settings/export, qui répond par
// le fichier (le navigateur le télécharge, la page ne change pas).

export function FeuilleExport({ comptes }: { comptes: { id: string; nom: string }[] }) {
  const [compte, setCompte] = useState("");
  const [lance, setLance] = useState(false);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuterie.current), []);

  return (
    <Feuille titre="Exporter en CSV" evenement={EVENEMENT_EXPORT}>
      <form
        method="get"
        action="/settings/export"
        onSubmit={() => {
          setLance(true);
          clearTimeout(minuterie.current);
          minuterie.current = setTimeout(() => setLance(false), 2000);
        }}
        // Entrée sur PC, depuis une période aussi (un bouton radio n'envoie pas tout seul).
        onKeyDown={(e) => {
          if (e.key !== "Enter" || (e.target as HTMLElement).closest("select, button")) return;
          e.preventDefault();
          e.currentTarget.requestSubmit();
        }}
        className="flex min-h-0 flex-col gap-3"
      >
        <div className={MILIEU}>
          <p className={AIDE}>Tes opérations jusqu&apos;à aujourd&apos;hui, dans un fichier pour Excel ou Numbers. Sans les factures.</p>
          <fieldset className="flex flex-col gap-2">
            <legend className={`${ETIQUETTE} px-1 pb-2 text-v4-discret`}>Période</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {Object.entries(PERIODES_EXPORT).map(([valeur, nom], i) => (
                <label
                  key={valeur}
                  className="v4-appui squircle-sm flex h-11 cursor-pointer items-center justify-center bg-v4-carte px-2 text-center text-sm font-semibold outline-offset-2 has-[:checked]:bg-v4-inverse has-[:checked]:text-v4-sur-inverse has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent"
                >
                  <input type="radio" name="periode" value={valeur} defaultChecked={i === 0} data-focus-initial={i === 0 || undefined} className="sr-only" />
                  {nom}
                </label>
              ))}
            </div>
          </fieldset>
          <Choix etiquette="Compte" valeur={`${comptes.find((c) => c.id === compte)?.nom ?? "Tous"} ⌄`}>
            <select name="compte" value={compte} onChange={(e) => setCompte(e.target.value)}>
              <option value="">Tous les comptes</option>
              {comptes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </Choix>
        </div>
        <button type="submit" aria-live="polite" className={BOUTON_AJOUT}>
          {lance ? "Téléchargement lancé ✓" : "Télécharger le fichier"}
        </button>
      </form>
    </Feuille>
  );
}
