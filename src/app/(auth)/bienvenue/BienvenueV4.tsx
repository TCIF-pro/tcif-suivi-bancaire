"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BoutonEnregistrer, ErreurBas, useEnregistrerPuis } from "@/components/v4/Enregistrement";
import { Feuille } from "@/components/v4/Feuille";
import { Tourne } from "@/components/v4/Icone";
import { marquerTutorielVu } from "../../(app)/actions";
import { FormulaireAbonnementV4 } from "../../(app)/subscriptions/(liste)/FeuilleAbonnementV4";
import { BOUTON_NOIR, ECRAN_PLEIN, LIEN_BAS, MILIEU_ECRAN, rang } from "../formes-v4";
import { soldesDuMatinV4 } from "./actions";

// Premier lancement V4 (maquette 17), textes validés par Tom le 23/12/2026 :
// 1. le solde de ce matin, 2. la paie et les prélèvements, 3. Apple Pay
// (iPhone seulement). « Je le ferai plus tard » passe à l'écran suivant ; le
// parcours est retenu comme vu à la fin (tutoriel_vu_le), sinon il revient à
// la prochaine ouverture.

const EVENEMENT_ABONNEMENT = "v4:bienvenue-abonnement";
const ETIQUETTE = "v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret";

interface Props {
  prenom: string | null;
  comptes: { id: string; nom: string }[];
  /** Depuis la carte de l'accueil : l'écran du solde seul. */
  seulSolde: boolean;
  applePay: boolean;
  abonnements: { id: string; nom: string; rythme: string; montant: string; entree: boolean }[];
  formulaire: Omit<React.ComponentProps<typeof FormulaireAbonnementV4>, "abonnement" | "sensDeDepart" | "nomDeDepart">;
}

export function BienvenueV4(props: Props) {
  const router = useRouter();
  const total = props.applePay ? 3 : 2;
  const [etape, setEtape] = useState(1);
  const [fin, demarrerFin] = useTransition();

  // Nouvel écran : le focus sur son titre (sinon il resterait sur un bouton disparu).
  useEffect(() => {
    if (etape > 1) document.getElementById("bienvenue-titre")?.focus();
  }, [etape]);

  /** Fin du parcours : retenu comme vu, puis l'accueil (ou l'installation d'Apple Pay). */
  function terminer(vers = "/dashboard") {
    demarrerFin(async () => {
      await marquerTutorielVu().catch(() => {});
      router.push(vers);
    });
  }
  const suivant = () => (etape < total ? setEtape(etape + 1) : terminer());

  return (
    <div className={ECRAN_PLEIN}>
      {!props.seulSolde && (
        <div className="flex shrink-0 items-center gap-3 pt-4 ecran-bas:pt-1 sm:pt-0">
          <span className="grid flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={`h-[5px] rounded-full transition-colors duration-300 ${i < etape ? "bg-v4-encre" : "bg-v4-trait"}`} />
            ))}
          </span>
          <span className="v4-etiquette text-[10px] tracking-[0.12em]">
            {etape} / {total}
          </span>
        </div>
      )}

      {etape === 1 ? (
        <EcranSolde
          {...props}
          total={total}
          apres={props.seulSolde ? () => router.push("/dashboard") : suivant}
        />
      ) : etape === 2 ? (
        <EcranAbonnements {...props} dernier={total === 2} fin={fin} suivant={suivant} terminer={() => terminer()} />
      ) : (
        <EcranApplePay fin={fin} terminer={terminer} />
      )}
    </div>
  );
}

function Titre({ etiquette, titre, phrase }: { etiquette: string; titre: string; phrase?: string }) {
  return (
    <div className="v4-monte mt-10 flex flex-col gap-2.5 ecran-bas:mt-5" style={rang(0)}>
      <span className={ETIQUETTE}>{etiquette}</span>
      <h1 id="bienvenue-titre" tabIndex={-1} className="text-[28px] font-semibold leading-tight outline-none ecran-bas:text-[24px]">
        {titre}
      </h1>
      {phrase && <p className="text-[15px] leading-snug text-v4-discret">{phrase}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Le solde de ce matin

function EcranSolde({ prenom, comptes, seulSolde, total, apres }: Props & { total: number; apres: () => void }) {
  const router = useRouter();
  const { etat, lancer } = useEnregistrerPuis(apres);
  const [saisies, setSaisies] = useState<Record<string, string>>({});
  const [decouverts, setDecouverts] = useState<Record<string, boolean>>({});
  const rempli = Object.values(saisies).some((t) => t.replace(/,$/, "") !== "");

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!rempli) return;
    const donnees = new FormData(e.currentTarget);
    lancer(() => soldesDuMatinV4(donnees));
  }

  return (
    <form onSubmit={envoyer} className="flex min-h-0 flex-1 flex-col">
      <div className={MILIEU_ECRAN}>
        <Titre etiquette={prenom ? `Bienvenue, ${prenom}` : "Bienvenue"} titre="Combien as-tu sur tes comptes ?" />

        <div className="v4-monte mt-6 flex flex-col gap-2 ecran-bas:mt-4" style={rang(1)}>
          <div className="px-1 text-[15px] leading-snug">
            <p className="font-semibold">Ton solde de ce matin</p>
            <p className="text-v4-discret">Regarde-le dans ton app de banque.</p>
          </div>
          {comptes.map((c) => {
            const decouvert = decouverts[c.id] ?? false;
            return (
              <div key={c.id} className="squircle-sm flex items-center gap-3 bg-v4-carte py-2 pr-4 pl-2">
                <input type="hidden" name={`decouvert-${c.id}`} value={decouvert ? "1" : ""} />
                <div role="group" aria-label={`Signe du solde ${c.nom}`} className="squircle-sm grid shrink-0 grid-cols-2 gap-1 bg-v4-tuile p-1">
                  {[false, true].map((negatif) => (
                    <button
                      key={String(negatif)}
                      type="button"
                      aria-pressed={decouvert === negatif}
                      aria-label={negatif ? "À découvert" : "Positif"}
                      onClick={() => setDecouverts((d) => ({ ...d, [c.id]: negatif }))}
                      className={`v4-appui squircle-sm h-9 w-9 text-lg font-bold ${decouvert === negatif ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"}`}
                    >
                      {negatif ? "−" : "+"}
                    </button>
                  ))}
                </div>
                <label className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="v4-etiquette shrink-0 truncate text-[11px] tracking-[0.12em] text-v4-discret">{c.nom}</span>
                  <input
                    name={`montant-${c.id}`}
                    inputMode="decimal"
                    enterKeyHint="done"
                    autoComplete="off"
                    placeholder="0,00"
                    aria-label={`Ton solde de ce matin, ${c.nom}`}
                    value={saisies[c.id] ?? ""}
                    onChange={(e) => {
                      const texte = e.target.value.replace(".", ",").replace(/\s/g, "");
                      if (/^\d{0,7}(,\d{0,2})?$/.test(texte)) setSaisies((s) => ({ ...s, [c.id]: texte }));
                    }}
                    className="v4-chiffres w-full min-w-0 bg-transparent text-right text-[30px] tabular-nums outline-none placeholder:text-v4-discret/50"
                  />
                  <span aria-hidden="true" className="v4-chiffres text-[18px] text-v4-discret">
                    €
                  </span>
                </label>
              </div>
            );
          })}
          <p className="px-1 text-sm text-v4-discret">Un compte que tu n&apos;utilises pas ? Laisse-le vide.</p>
        </div>

        {!seulSolde && (
          <div className="v4-monte mt-6 flex flex-col gap-2.5 px-1 ecran-bas:mt-4" style={rang(2)}>
            <span className={ETIQUETTE}>Ensuite</span>
            {["Ta paie et tes prélèvements", ...(total === 3 ? ["Apple Pay automatique"] : [])].map((texte, i) => (
              <span key={texte} className="flex items-center gap-3 text-[15px] text-v4-discret">
                <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-v4-discret/60 text-xs font-semibold">
                  {i + 2}
                </span>
                {texte}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-1.5 pt-3">
        <ErreurBas etat={etat} />
        <BoutonEnregistrer etat={etat} desactive={!rempli}>
          Continuer
        </BoutonEnregistrer>
        <button type="button" onClick={seulSolde ? () => router.push("/dashboard") : apres} className={LIEN_BAS}>
          Je le ferai plus tard
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// 2. La paie et les prélèvements

function EcranAbonnements({
  abonnements,
  formulaire,
  dernier,
  fin,
  suivant,
  terminer,
}: Props & { dernier: boolean; fin: boolean; suivant: () => void; terminer: () => void }) {
  // La feuille d'abonnement déjà faite (chantier 6), en Entrée « Paie » ou en Dépense.
  const [feuille, setFeuille] = useState<{ sens: "income" | "expense"; tour: number } | null>(null);
  useEffect(() => {
    if (feuille) window.dispatchEvent(new Event(EVENEMENT_ABONNEMENT));
  }, [feuille]);
  const ouvrir = (sens: "income" | "expense") => setFeuille((f) => ({ sens, tour: (f?.tour ?? 0) + 1 }));

  return (
    <>
      <div className={MILIEU_ECRAN}>
        <Titre
          etiquette="Chaque mois"
          titre="Ta paie et tes prélèvements"
          phrase="Ajoute ce qui revient tous les mois : ta paie, ton loyer, ton téléphone… Ensuite, TCIF les note tout seul chaque mois et en tient compte dans tes jours restants."
        />
        <div className="v4-monte mt-6 grid gap-2 ecran-bas:mt-4" style={rang(1)}>
          {(
            [
              ["income", "Ajouter ma paie"],
              ["expense", "Ajouter un prélèvement"],
            ] as const
          ).map(([sens, texte]) => (
            <button
              key={sens}
              type="button"
              onClick={() => ouvrir(sens)}
              className="v4-appui squircle-sm flex h-14 items-center gap-3 bg-v4-carte px-4 text-left text-[15px] font-semibold"
            >
              <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-v4-inverse text-v4-sur-inverse">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M6 1.5v9M1.5 6h9" />
                </svg>
              </span>
              {texte}
            </button>
          ))}
        </div>
        <div className="v4-monte v4-carte mt-3 flex flex-col py-3" style={rang(2)}>
          {abonnements.length === 0 ? (
            <p className="py-1 text-[15px] text-v4-discret">Rien d&apos;ajouté pour l&apos;instant.</p>
          ) : (
            abonnements.map((a) => (
              <div key={a.id} className="flex items-center gap-3 border-t border-dashed border-v4-trait py-2.5 first:border-t-0">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[15px] font-semibold">{a.nom}</span>
                  <span className="text-[13px] text-v4-discret">{a.rythme}</span>
                </span>
                <span className={`v4-montant shrink-0 text-[15px] font-semibold tabular-nums ${a.entree ? "text-v4-entree-petit" : ""}`}>{a.montant}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-1.5 pt-3">
        <button type="button" onClick={suivant} disabled={abonnements.length === 0 || fin} aria-live="polite" className={BOUTON_NOIR}>
          {fin ? <Tourne /> : dernier ? "Terminer" : "Continuer"}
        </button>
        <button type="button" onClick={dernier ? terminer : suivant} disabled={fin} className={LIEN_BAS}>
          Je le ferai plus tard
        </button>
      </div>

      <Feuille titre="Nouvel abonnement" evenement={EVENEMENT_ABONNEMENT}>
        {feuille && (
          <FormulaireAbonnementV4
            key={feuille.tour}
            abonnement={null}
            {...formulaire}
            sensDeDepart={feuille.sens}
            nomDeDepart={feuille.sens === "income" ? "Paie" : ""}
          />
        )}
      </Feuille>
    </>
  );
}

// ---------------------------------------------------------------------------
// 3. Apple Pay (iPhone seulement)

function EcranApplePay({ fin, terminer }: { fin: boolean; terminer: (vers?: string) => void }) {
  return (
    <>
      <div className={MILIEU_ECRAN}>
        <Titre
          etiquette="Apple Pay automatique"
          titre="Tes achats Apple Pay s'ajoutent tout seuls"
          phrase="Tu paies avec ton iPhone, TCIF ajoute la dépense : le bon montant et le nom du magasin."
        />
        <div className="v4-monte v4-carte-noire mt-6 flex items-center gap-3.5" style={rang(1)}>
          <span aria-hidden="true" className="squircle-sm flex h-11 w-11 shrink-0 items-center justify-center bg-white/10">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="10" cy="10" r="7.5" />
              <path d="M10 5.5V10l3 2" />
            </svg>
          </span>
          <span className="text-[15px] leading-snug">2 minutes, une seule fois, sur ton iPhone. Après, tu n&apos;as plus rien à taper.</span>
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-1.5 pt-3">
        <button type="button" onClick={() => terminer("/settings/apple-pay")} disabled={fin} aria-live="polite" className={BOUTON_NOIR}>
          {fin ? <Tourne /> : "Installer maintenant"}
        </button>
        <button type="button" onClick={() => terminer()} disabled={fin} className={LIEN_BAS}>
          Je le ferai plus tard
        </button>
      </div>
    </>
  );
}
