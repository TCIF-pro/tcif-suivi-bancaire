"use client";

import { BOUTON_BAS, MILIEU } from "@/components/v4/Enregistrement";
import { Feuille, useFermerFeuille } from "@/components/v4/Feuille";
import { enTexte, euros, ligneMoyenne, type Morceau, type RythmeCompte } from "@/lib/rythme-v4";

// Rythme de dépense (chantier 8, étape E2) : la feuille « Comment ça marche ? »
// (textes validés par Tom le 23/12/2026), ouverte depuis les Réglages et
// depuis la petite ligne sous « Jours restants » de l'accueil.

export const EVENEMENT_RYTHME = "v4:rythme";
export const ouvrirRythme = () => window.dispatchEvent(new Event(EVENEMENT_RYTHME));

/** Des morceaux de phrase : les montants dans un .v4-montant (« Cacher les montants »). */
export function Phrase({ morceaux }: { morceaux: Morceau[] }) {
  return morceaux.map((m, i) =>
    typeof m === "number" ? (
      <span key={i} className="v4-montant whitespace-nowrap">
        {euros(m)}
      </span>
    ) : (
      m
    ),
  );
}

/** La petite ligne sous « Jours restants » : un appui ouvre la feuille. */
export function LigneRythme({ morceaux }: { morceaux: Morceau[] }) {
  return (
    <button
      type="button"
      onClick={ouvrirRythme}
      aria-label={`${enTexte(morceaux)}. Comment ça marche ?`}
      className="v4-appui -mx-1 flex min-h-11 items-center gap-2 self-start px-1 text-left text-[13px] leading-snug text-v4-discret-inverse lg:self-center lg:text-center"
    >
      <span>
        <Phrase morceaux={morceaux} />
      </span>
      <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px] font-semibold">
        ?
      </span>
    </button>
  );
}

const BLOC = "squircle flex flex-col gap-1.5 bg-v4-carte px-4 py-3.5";
const TITRE = "text-[15px] font-semibold";
const TEXTE = "text-[15px] leading-snug text-v4-discret";

function Liste({ signe, couleur, lignes }: { signe: string; couleur: string; lignes: string[] }) {
  return (
    <ul className="flex flex-col gap-1">
      {lignes.map((l) => (
        <li key={l} className={`flex gap-2 ${TEXTE}`}>
          <span aria-hidden="true" className={`w-4 shrink-0 font-bold ${couleur}`}>
            {signe}
          </span>
          {l}
        </li>
      ))}
    </ul>
  );
}

export function FeuilleRythme({ comptes }: { comptes: RythmeCompte[] }) {
  return (
    <Feuille titre="Comment ça marche ?" evenement={EVENEMENT_RYTHME}>
      <Explication comptes={comptes} />
    </Feuille>
  );
}

function Explication({ comptes }: { comptes: RythmeCompte[] }) {
  const fermer = useFermerFeuille();
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className={MILIEU}>
        <div className="flex flex-col gap-1 px-1">
          <h2 className="text-[22px] leading-tight font-semibold">Ton rythme de dépense</h2>
          <p className={TEXTE}>Les jours restants disent combien de temps ton argent va durer.</p>
        </div>
        <section className={BLOC}>
          <h3 className={TITRE}>Sans le rythme</h3>
          <p className={TEXTE}>
            On retire seulement tes prélèvements (loyer, abonnements…) et les opérations que tu as prévues, chacune à sa date.
          </p>
        </section>
        <section className={BLOC}>
          <h3 className={TITRE}>Avec le rythme</h3>
          <p className={TEXTE}>On retire aussi, chaque jour, ce que tu dépenses en moyenne.</p>
        </section>
        {comptes.length > 0 && (
          <section className={BLOC}>
            <h3 className={TITRE}>Ta moyenne</h3>
            {comptes.map((c) => (
              <p key={c.nom} className={TEXTE}>
                <Phrase morceaux={ligneMoyenne(c)} />
              </p>
            ))}
          </section>
        )}
        <section className={BLOC}>
          <h3 className={TITRE}>Ce qui compte</h3>
          <Liste signe="✓" couleur="text-v4-entree-petit" lignes={["Tes achats notés à la main", "Tes achats Apple Pay", "Tes retraits d'espèces"]} />
        </section>
        <section className={BLOC}>
          <h3 className={TITRE}>Ce qui ne compte pas</h3>
          <Liste
            signe="✗"
            couleur="text-v4-depense-petit"
            lignes={[
              "Tes prélèvements : ils sont déjà retirés à leur date",
              "Les virements vers ton livret ou entre tes comptes",
              "L'argent qui rentre",
              "Les factures payées",
              "Les opérations prévues plus tard : elles sont retirées à leur date",
            ]}
          />
        </section>
        <section className={BLOC}>
          <h3 className={TITRE}>Exemple</h3>
          <p className={TEXTE}>Il te reste 900 €. Tu dépenses en moyenne 18 € par jour.</p>
          <p className={TEXTE}>900 ÷ 18 = 50. Tu tiens 50 jours.</p>
        </section>
        <section className={BLOC}>
          <h3 className={TITRE}>Bon à savoir</h3>
          <p className={TEXTE}>C&apos;est une estimation : si tu dépenses moins, tu tiens plus longtemps.</p>
          <p className={TEXTE}>Une grosse dépense compte pendant 90 jours, puis elle sort du calcul.</p>
          <p className={TEXTE}>Un compte de moins de 14 jours n&apos;a pas encore de rythme.</p>
        </section>
      </div>
      {/* Le focus sur le bouton : Entrée ferme la feuille sur PC. */}
      <button type="button" onClick={fermer} data-focus-initial="" className={`${BOUTON_BAS} bg-v4-inverse text-v4-sur-inverse`}>
        J&apos;ai compris
      </button>
    </div>
  );
}
