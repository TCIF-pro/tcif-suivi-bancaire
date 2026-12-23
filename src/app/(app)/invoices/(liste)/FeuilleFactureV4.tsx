"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useFermerFeuille } from "@/components/v4/Feuille";
import { Tourne } from "@/components/v4/Icone";
import { montantSaisi } from "@/lib/ajout-v4";
import type { FactureV4 } from "@/lib/factures-v4";
import { CHAMP, ChampDate, Choix, ChoixCategorie, SAISIE_TEXTE } from "../../components/ChampsV4";
import { modifierFactureV4, supprimerFactureV4 } from "../actions";

// Feuille « Modifier » d'une facture ou d'un devis (chantier 7, étape B),
// posée dans la Feuille de la page (ListeFacturesV4.tsx) : montant, nom,
// date, compte (comptes courants), catégorie. Elle ne rend jamais une facture
// payée (c'est le gros bouton du détail) ; sur une payée, l'opération suit les
// changements, sauf sa date (le jour du paiement, décision de Tom).
// - Supprimer : seulement une facture à payer ou un devis, un second appui
//   confirme ; le détail se ferme avec la feuille.
// - Comme les autres feuilles V4 : seul le milieu défile, les boutons restent
//   en bas ; Entrée enregistre sur PC ; « Enregistrement… » puis
//   « Enregistré ✓ » un court instant avant de fermer.

const ENREGISTRE_MS = 600;
const CONFIRMATION_MS = 6000;
const ETIQUETTE = "v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret";

const enTexte = (montant: number) => montant.toFixed(2).replace(".", ",");
// « 5 déc. 2026 » : tient dans la demi-case du téléphone ; l'année compte pour une facture.
const dateCourteAnnee = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function FormulaireFactureV4({
  f,
  categories,
  comptes,
  compteParDefaut,
  onSupprimee,
}: {
  f: FactureV4;
  categories: { id: string; name: string }[];
  comptes: { id: string; nom: string }[];
  /** Pro : proposé quand la facture n'a pas de compte. */
  compteParDefaut: string;
  onSupprimee: () => void;
}) {
  const fermer = useFermerFeuille();
  const [texteMontant, setTexteMontant] = useState(f.montant !== null ? enTexte(f.montant) : "");
  const [nom, setNom] = useState(f.tiers ?? "");
  const [date, setDate] = useState(f.date ?? "");
  const [compteId, setCompteId] = useState(f.compteId ?? compteParDefaut);
  const [categorie, setCategorie] = useState(f.categorieId ? { id: f.categorieId, name: f.categorie ?? "" } : null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const [enCours, demarrer] = useTransition();
  const [suppression, demarrerSuppression] = useTransition();
  const [fait, setFait] = useState(false);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);

  const payee = f.etat === "payee";
  const montant = montantSaisi(texteMontant);
  const compte = comptes.find((c) => c.id === compteId) ?? comptes[0];
  // Une payée garde son montant et sa date ; le reste peut attendre.
  const pret = !payee || (montant > 0 && date !== "");
  const occupe = enCours || suppression || fait;
  const couleur = montant > 0 ? (f.etat === "devis" ? "text-v4-encre" : f.envoyee ? "text-v4-entree" : "text-v4-depense") : "text-v4-discret";

  // Feuille fermée pendant « Enregistré ✓ » : la minuterie part avec elle.
  useEffect(() => {
    const m = minuterie;
    return () => clearTimeout(m.current);
  }, []);

  // « Confirmer la suppression » redevient « Supprimer » au bout de quelques secondes.
  useEffect(() => {
    if (!confirmer) return;
    const m = setTimeout(() => setConfirmer(false), CONFIRMATION_MS);
    return () => clearTimeout(m);
  }, [confirmer]);

  function changer<T>(maj: (valeur: T) => void) {
    return (valeur: T) => {
      setErreur(null);
      maj(valeur);
    };
  }

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pret || occupe) return;
    const donnees = new FormData(e.currentTarget);
    setErreur(null);
    demarrer(async () => {
      let r: { erreur?: string };
      try {
        r = await modifierFactureV4(f.id, donnees);
      } catch {
        r = { erreur: "Pas de connexion : les changements n'ont pas été enregistrés." };
      }
      if (r.erreur) return setErreur(r.erreur);
      setFait(true);
      minuterie.current = setTimeout(fermer, ENREGISTRE_MS);
    });
  }

  function supprimer() {
    if (occupe) return;
    if (!confirmer) return setConfirmer(true);
    setErreur(null);
    demarrerSuppression(async () => {
      let r: { erreur?: string };
      try {
        r = await supprimerFactureV4(f.id);
      } catch {
        r = { erreur: "Pas de connexion : ce n'est pas supprimé." };
      }
      if (r.erreur) return setErreur(r.erreur);
      onSupprimee();
      fermer();
    });
  }

  // Entrée sur la feuille elle-même ou sur la liste des comptes : enregistre.
  // Dans un champ, le navigateur le fait déjà.
  function auClavier(e: React.KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Enter" || e.defaultPrevented) return;
    if (e.target !== e.currentTarget && (e.target as HTMLElement).tagName !== "SELECT") return;
    e.preventDefault();
    e.currentTarget.requestSubmit();
  }

  return (
    <form
      onSubmit={envoyer}
      onKeyDown={auClavier}
      // Le focus sur la feuille, pas sur le montant : le clavier du téléphone ne s'ouvre pas tout seul.
      tabIndex={-1}
      data-focus-initial
      className="flex min-h-0 flex-col gap-2 outline-none ecran-bas:gap-1.5"
    >
      <input type="hidden" name="amount" value={texteMontant.replace(/,$/, "")} />
      <input type="hidden" name="issued_date" value={date} />
      <input type="hidden" name="account_id" value={compte?.id ?? ""} />
      <input type="hidden" name="category_id" value={categorie?.id ?? ""} />

      {/* Le gros montant : rouge (reçue), vert (envoyée), noir pour un devis, gris tant qu'il manque. */}
      <label className="flex h-[84px] shrink-0 flex-col items-center justify-center gap-0.5 ecran-bas:h-[68px]">
        <span className={ETIQUETTE}>Montant</span>
        <span className={`v4-chiffres flex items-end text-[60px] tabular-nums ecran-bas:text-[48px] ${couleur}`}>
          {montant > 0 && f.etat !== "devis" && <span aria-hidden="true">{f.envoyee ? "+" : "−"}</span>}
          <input
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="0,00"
            value={texteMontant}
            onChange={(e) => {
              const texte = e.target.value.replace(".", ",").replace(/\s/g, "");
              if (/^\d{0,7}(,\d{0,2})?$/.test(texte)) {
                setErreur(null);
                setTexteMontant(texte);
              }
            }}
            style={{ "--largeur": `${Math.max(texteMontant.length, 4)}ch` } as React.CSSProperties}
            className="w-[var(--largeur)] bg-transparent text-center tabular-nums outline-none placeholder:text-v4-discret/60 [field-sizing:content] supports-[field-sizing:content]:w-auto supports-[field-sizing:content]:min-w-[1ch] focus-visible:underline focus-visible:decoration-2 focus-visible:underline-offset-8"
          />
          <span aria-hidden="true" className="text-[0.46em] leading-[1.6] text-v4-discret">
            &nbsp;€
          </span>
        </span>
      </label>

      {/* Le milieu : il défile seul si la feuille manque de place, les boutons restent visibles en bas. */}
      <div className="-mx-4 -my-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-4 py-1 ecran-bas:gap-1.5 [&>*]:shrink-0">
        <label className={`${CHAMP} ecran-bas:h-10`}>
          <span className={`${ETIQUETTE} w-11 shrink-0`}>Nom</span>
          <input
            name="party_name"
            value={nom}
            maxLength={120}
            placeholder={f.envoyee ? "Ex. Client Dupont" : "Ex. EDF"}
            autoCapitalize="sentences"
            enterKeyHint="done"
            onChange={(e) => changer(setNom)(e.target.value)}
            className={SAISIE_TEXTE}
          />
        </label>

        <div className="grid grid-cols-2 gap-2 ecran-bas:[&>*]:h-10">
          <Choix etiquette="Date" valeur={date ? dateCourteAnnee(date) : "À choisir"}>
            <ChampDate valeur={date} onChange={changer(setDate)} />
          </Choix>
          <Choix etiquette="Compte" valeur={`${compte?.nom ?? "Aucun"} ⌄`}>
            <select value={compte?.id ?? ""} onChange={(e) => changer(setCompteId)(e.target.value)}>
              {comptes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </Choix>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={`${ETIQUETTE} px-1 pt-1`}>Catégorie</span>
          <ChoixCategorie categories={categories} choisie={categorie} onChoisir={changer(setCategorie)} />
        </div>

        {payee && (
          <p className="px-1 text-sm text-v4-discret">
            {f.envoyee ? "Encaissée" : "Payée"} : son opération suit ces changements, sauf sa date (le jour du paiement).
          </p>
        )}
      </div>

      {erreur && (
        <p role="alert" className="shrink-0 text-center text-sm font-semibold text-v4-depense-petit">
          {erreur}
        </p>
      )}

      <div className={`grid shrink-0 gap-2.5 ${payee ? "" : "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"}`}>
        {!payee && (
          <button
            type="button"
            onClick={supprimer}
            disabled={enCours || fait}
            aria-busy={suppression}
            aria-live="polite"
            className={`v4-appui squircle inline-flex h-[62px] items-center justify-center gap-2 border-[1.5px] px-3 text-[15px] leading-tight font-semibold ecran-bas:h-[52px] ${
              confirmer ? "border-transparent bg-v4-depense text-[#141414]" : "border-v4-depense-petit text-v4-depense-petit"
            }`}
          >
            {suppression ? (
              <>
                <Tourne />
                Suppression…
              </>
            ) : confirmer ? (
              "Confirmer"
            ) : (
              "Supprimer"
            )}
          </button>
        )}
        <button
          type="submit"
          disabled={!pret || suppression}
          aria-busy={enCours && !fait}
          aria-live="polite"
          className="v4-appui squircle inline-flex h-[62px] items-center justify-center gap-2 bg-v4-inverse px-5 text-[17px] font-semibold text-v4-sur-inverse disabled:opacity-40 ecran-bas:h-[52px]"
        >
          {fait ? (
            "Enregistré ✓"
          ) : enCours ? (
            <>
              <Tourne />
              Enregistrement…
            </>
          ) : (
            "Enregistrer"
          )}
        </button>
      </div>
    </form>
  );
}
