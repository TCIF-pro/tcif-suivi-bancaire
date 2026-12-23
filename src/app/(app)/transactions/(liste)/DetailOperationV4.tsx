"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ICONES_OPERATION, Tourne, Trace } from "@/components/v4/Icone";
import { jourAffiche, libelleParDefaut, montantSaisi } from "@/lib/ajout-v4";
import { formatHeure } from "@/lib/format";
import { montantV4 } from "@/lib/montant-v4";
import type { OperationV4 } from "@/lib/operations-v4";
import { modifierOperation, supprimerOperation } from "../actions";
import { CHAMP, ChampDate, Choix, ChoixCategorie, SAISIE_TEXTE } from "../../components/ChampsV4";

// Détail d'une opération (chantier 5, étape C, maquette 13) : feuille du bas
// sur téléphone, panneau à droite sur PC (ListeOperationsV4.tsx). Décisions
// de Tom :
// - saisie à la main ou prélèvement passé : montant, date et compte
//   modifiables ; le type ne change pas ;
// - Apple Pay : montant et date bloqués, compte modifiable ;
// - Supprimer : un second appui confirme, pendant quelques secondes.
// Si l'enregistrement échoue, le détail reste ouvert avec un message.
// Le bouton répond tout de suite : « Enregistrement… », puis « Enregistré ✓ »
// un court instant avant de fermer.

const CONFIRMATION_MS = 6000;
const ENREGISTRE_MS = 600;
const ECLAIR = "M11 2.5L4.5 11H10l-1 6.5L15.5 9H10z";

const enTexte = (montant: number) => montant.toFixed(2).replace(".", ",");

export function DetailOperationV4({
  op,
  comptes,
  categories,
  today,
  onFerme,
  panneau = false,
}: {
  op: OperationV4;
  comptes: { id: string; nom: string }[];
  categories: { id: string; name: string }[];
  today: string;
  onFerme: () => void;
  /** Dans le panneau PC (340 px) plutôt que la feuille. */
  panneau?: boolean;
}) {
  const d = op.detail!;
  const applePay = d.origine === "apple_pay";
  const virement = op.type === "savings";

  const [texteMontant, setTexteMontant] = useState(enTexte(d.montant));
  const [date, setDate] = useState(op.date);
  const [compteId, setCompteId] = useState(d.compteId ?? comptes[0]?.id ?? "");
  const [choixVers, setVersId] = useState(d.versId ?? "");
  const [categorie, setCategorie] = useState(
    categories.find((c) => c.id === d.categorieId) ??
      (d.categorieId && op.categorie ? { id: d.categorieId, name: op.categorie } : null),
  );
  const [libelle, setLibelle] = useState(op.libelle);
  const [notes, setNotes] = useState(d.notes ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState(false);
  const [enCours, demarrer] = useTransition();
  const [quoi, setQuoi] = useState<"enregistrer" | "supprimer" | null>(null);
  const [fait, setFait] = useState(false);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  const occupe = enCours || fait;

  // Détail fermé pendant « Enregistré ✓ » : la minuterie part avec lui.
  useEffect(() => {
    const m = minuterie;
    return () => clearTimeout(m.current);
  }, []);

  // « Confirmer la suppression » redevient « Supprimer » au bout de quelques secondes.
  useEffect(() => {
    if (!confirmer) return;
    const minuterie = setTimeout(() => setConfirmer(false), CONFIRMATION_MS);
    return () => clearTimeout(minuterie);
  }, [confirmer]);

  const nomCompte = (id: string) => comptes.find((c) => c.id === id)?.nom ?? "Aucun";
  // Virement : jamais le même compte des deux côtés (comme la feuille d'ajout).
  const versId =
    choixVers !== compteId && comptes.some((c) => c.id === choixVers)
      ? choixVers
      : (comptes.find((c) => c.id !== compteId)?.id ?? "");
  const montant = applePay ? d.montant : montantSaisi(texteMontant);
  const pret = montant > 0 && Boolean(compteId) && (!virement || (Boolean(versId) && versId !== compteId));
  const defaut = libelleParDefaut(op.type, virement ? null : (categorie?.name ?? null), versId ? nomCompte(versId) : null);
  // Le signe vu depuis le compte affiché ; couleur du type (virement en noir).
  const signe = op.montant < 0 ? "−" : "+";
  const couleur = virement ? "text-v4-encre" : op.montant < 0 ? "text-v4-depense" : "text-v4-entree";

  function reponse(action: () => Promise<{ erreur?: string }>, horsLigne: string, enregistrer: boolean) {
    setErreur(null);
    setQuoi(enregistrer ? "enregistrer" : "supprimer");
    demarrer(async () => {
      let r: { erreur?: string };
      try {
        r = await action();
      } catch {
        r = { erreur: horsLigne };
      }
      if (r.erreur) setErreur(r.erreur);
      else if (!enregistrer) onFerme();
      else {
        setFait(true);
        minuterie.current = setTimeout(onFerme, ENREGISTRE_MS);
      }
    });
  }

  function enregistrer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pret || occupe) return;
    const donnees = new FormData(e.currentTarget);
    reponse(() => modifierOperation(op.id, donnees), "Pas de connexion : les changements n'ont pas été enregistrés.", true);
  }

  function supprimer() {
    if (occupe) return;
    if (!confirmer) return setConfirmer(true);
    reponse(() => supprimerOperation(op.id), "Pas de connexion : l'opération n'a pas été supprimée.", false);
  }

  return (
    <form onSubmit={enregistrer} className="flex min-h-0 flex-col gap-2">
      <input type="hidden" name="amount" value={texteMontant.replace(/,$/, "")} />
      <input type="hidden" name="occurred_on" value={date} />
      <input type="hidden" name="account_id" value={compteId} />
      {virement && <input type="hidden" name="transfer_account_id" value={versId} />}
      <input type="hidden" name="category_id" value={virement ? "" : (categorie?.id ?? "")} />
      <input type="hidden" name="label" value={libelle.trim() || defaut} />

      {/* Le milieu défile seul si la place manque : les boutons restent
          visibles en bas (marges négatives : la rangée des catégories garde
          ses bords). */}
      <div className="-mx-4 -my-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-4 py-1 [&>*]:shrink-0">
        {/* Qui est-ce : icône, libellé, et d'où vient l'opération si elle est arrivée seule. */}
        <div className="flex items-center gap-3 pt-1">
          <span className="squircle-sm flex h-12 w-12 shrink-0 items-center justify-center bg-v4-carte">
            <Trace d={ICONES_OPERATION[op.icone]} taille={24} />
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="truncate text-[19px] font-semibold">{libelle.trim() || defaut}</span>
            {(applePay || d.origine === "subscription") && (
              <span className="v4-etiquette flex items-center gap-1 text-[10px] tracking-[0.1em] text-v4-discret">
                <Trace d={ECLAIR} taille={10} epaisseur={2} />
                Ajouté tout seul · {applePay ? "Apple Pay" : op.type === "income" ? "Abonnement" : "Prélèvement"}
              </span>
            )}
          </span>
        </div>

        {/* Le montant : bloqué pour Apple Pay, sinon on le touche pour le changer. */}
        <div className="flex flex-col items-center gap-1 py-2">
          {applePay ? (
            <span className={`v4-chiffres v4-montant flex items-end text-[56px] tabular-nums ${couleur}`}>
              {signe}
              {montantV4(d.montant).chiffres}
              <span className="text-[0.46em] leading-[1.6] text-v4-discret">&nbsp;€</span>
            </span>
          ) : (
            <label className={`v4-chiffres flex items-end text-[56px] tabular-nums ${montant > 0 ? couleur : "text-v4-discret"}`}>
              <span className="sr-only">Montant</span>
              <span aria-hidden="true">{signe}</span>
              <input
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                value={texteMontant}
                onChange={(e) => {
                  const texte = e.target.value.replace(".", ",").replace(/\s/g, "");
                  if (/^\d{0,6}(,\d{0,2})?$/.test(texte)) {
                    setErreur(null);
                    setTexteMontant(texte);
                  }
                }}
                // Le champ prend la largeur du montant ; à défaut (vieux
                // navigateurs), une largeur estimée en chiffres.
                style={{ "--largeur": `${Math.max(texteMontant.length, 1)}ch` } as React.CSSProperties}
                className="w-[var(--largeur)] bg-transparent text-center tabular-nums outline-none [field-sizing:content] supports-[field-sizing:content]:w-auto supports-[field-sizing:content]:min-w-[1ch] focus-visible:underline focus-visible:decoration-2 focus-visible:underline-offset-8"
              />
              <span aria-hidden="true" className="text-[0.46em] leading-[1.6] text-v4-discret">
                &nbsp;€
              </span>
            </label>
          )}
          {applePay && (
            <span className="text-sm text-v4-discret">
              {jourAffiche(op.date, today)} à {formatHeure(d.creeLe)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Choix etiquette={virement ? "De" : "Compte"} valeur={`${nomCompte(compteId)} ⌄`} large={applePay && !virement}>
            <select value={compteId} onChange={(e) => setCompteId(e.target.value)}>
              {comptes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </Choix>
          {virement && (
            <Choix etiquette="Vers" valeur={`${versId ? nomCompte(versId) : "Aucun"} ⌄`}>
              <select value={versId} onChange={(e) => setVersId(e.target.value)}>
                {comptes
                  .filter((c) => c.id !== compteId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom}
                    </option>
                  ))}
              </select>
            </Choix>
          )}
          {!applePay && (
            <Choix etiquette="Date" valeur={jourAffiche(date, today)} large={virement}>
              <ChampDate valeur={date} onChange={setDate} />
            </Choix>
          )}
        </div>

        {!virement && (
          <div className="flex flex-col gap-1.5">
            <span className="v4-etiquette px-1 text-[10px] tracking-[0.12em] text-v4-discret">Catégorie</span>
            <ChoixCategorie categories={categories} choisie={categorie} onChoisir={setCategorie} enGrille={panneau} />
          </div>
        )}

        <label className={CHAMP}>
          <span className="v4-etiquette shrink-0 text-[10px] tracking-[0.12em] text-v4-discret">Libellé</span>
          <input
            value={libelle}
            maxLength={80}
            placeholder={defaut}
            onChange={(e) => setLibelle(e.target.value)}
            className={`${SAISIE_TEXTE} text-right`}
          />
        </label>

        <label className="squircle-sm flex flex-col gap-1 bg-v4-carte px-3.5 pt-2.5 pb-2 outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent">
          <span className="v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret">
            Notes<span className="sr-only"> (facultatif)</span>
          </span>
          <textarea
            name="notes"
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="min-h-12 resize-none bg-transparent text-base outline-none"
          />
        </label>
      </div>

      {erreur && (
        <p role="alert" className="shrink-0 text-center text-sm font-semibold text-v4-depense-petit">
          {erreur}
        </p>
      )}

      {/* Le bouton qui travaille reste net ; l'autre se grise. */}
      <div className="grid shrink-0 grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={supprimer}
          disabled={occupe && quoi !== "supprimer"}
          aria-busy={enCours && quoi === "supprimer"}
          aria-live="polite"
          className={`v4-appui squircle-sm inline-flex min-h-[52px] items-center justify-center gap-2 px-3 text-[15px] leading-tight font-semibold disabled:opacity-40 ${
            confirmer ? "bg-v4-depense text-[#141414]" : "bg-v4-carte text-v4-depense-petit"
          }`}
        >
          {enCours && quoi === "supprimer" ? (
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
          type="submit"
          disabled={!pret || (occupe && quoi !== "enregistrer")}
          aria-busy={enCours && !fait && quoi === "enregistrer"}
          aria-live="polite"
          className="v4-appui squircle-sm inline-flex min-h-[52px] items-center justify-center gap-2 bg-v4-inverse px-3 text-[15px] font-semibold text-v4-sur-inverse disabled:opacity-40"
        >
          {fait ? (
            "Enregistré ✓"
          ) : enCours && quoi === "enregistrer" ? (
            <>
              <Tourne />
              Enregistrement…
            </>
          ) : (
            "Enregistrer"
          )}
        </button>
      </div>

      {applePay && <p className="shrink-0 text-center text-xs text-v4-discret">Le montant vient d&apos;Apple Pay, il est exact.</p>}
    </form>
  );
}
