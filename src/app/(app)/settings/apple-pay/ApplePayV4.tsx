"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { EnTeteRetour, Statut, useEnregistrement } from "@/components/v4/Enregistrement";
import { ICONES_OPERATION, Tourne, Trace } from "@/components/v4/Icone";
import { MontantV4 } from "@/components/v4/MontantV4";
import { ConseilNavigateur } from "@/components/NavigateurIntegre";
import { useEnvironnement } from "../../components/installation/environnement";
import { Choix } from "../../components/ChampsV4";
import { changerCompteCarteV4, desactiverApplePayV4 } from "../apple-pay-actions";
import { ETAPE_CLE, ETAPES, SI_ACHAT_REFUSE, useCleApplePay } from "../components/InstallationApplePay";
import { RappelNotifications } from "../components/RappelNotifications";
import { CARTE_SECTION, ENTETE_SECTION, ETIQUETTE, PAGE } from "../formes-v4";

// L'écran « Apple Pay automatique » (V4). Les 4 étapes se cochent à la main
// (elles se passent sur l'iPhone, hors de l'app) ; toutes cochées une fois un
// achat arrivé. En attendant le premier achat, l'écran se relit toutes les
// 5 secondes : le bloc passe à « Ça marche » tout seul.

const COCHE = "M4.5 10.5l3.5 3.5 7.5-8";
const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

export function ApplePayV4({
  installe,
  lien,
  dernierAchat,
  cartes,
  courants,
  parDefaut,
  surIPhone,
  notifAchat,
}: {
  installe: boolean;
  lien: string;
  dernierAchat: { id: string; libelle: string; montant: number; quand: string; lien: string } | null;
  cartes: { id: string; nom: string; compte: string }[];
  courants: { id: string; nom: string }[];
  parDefaut: string | null;
  /** Faux (PC, Android, iPad) : pas de clé ici, elle remplacerait celle de l'iPhone. */
  surIPhone: boolean;
  /** « Après un achat » allumé dans Réglages : le rappel des notifications a un sens. */
  notifAchat: boolean;
}) {
  const router = useRouter();
  // Navigateur intégré (TikTok…) : le lien du raccourci et la copie de la clé y marchent mal.
  const integre = useEnvironnement()?.integre ?? false;
  const cle = useCleApplePay(installe, lien);
  const marche = installe && dernierAchat !== null;
  const [cochees, setCochees] = useState<boolean[]>(() => [installe, marche, marche, marche]);
  // La clé créée ici coche la première étape ; un achat arrivé les coche toutes.
  const faites = cochees.map((c, i) => c || marche || (i === 0 && (installe || cle.cle !== null)));
  const nombre = faites.filter(Boolean).length;

  useEffect(() => {
    if (!installe || marche) return;
    const minuterie = setInterval(() => document.visibilityState === "visible" && router.refresh(), 5000);
    return () => clearInterval(minuterie);
  }, [installe, marche, router]);

  const etapes = [{ titre: ETAPE_CLE.titre, texte: ETAPE_CLE.texte }, ...ETAPES];

  return (
    <div className={PAGE}>
      <EnTeteRetour retour="/settings" nomRetour="Réglages" titre="Apple Pay automatique" />

      <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
        <div className="flex min-w-0 flex-col gap-2.5 lg:gap-4">
          <section aria-label="Installation" className="v4-monte squircle flex flex-col gap-2 bg-v4-inverse px-5 py-[18px] text-v4-sur-inverse lg:px-[22px] lg:py-5" style={rang(0)}>
            <span className={`${ETIQUETTE} flex justify-between text-v4-discret-inverse`}>
              <span>Installation</span>
              <span aria-live="polite">{marche ? "Actif" : `${nombre}/4`}</span>
            </span>
            <span className="text-[22px] leading-tight font-semibold">Tes achats Apple Pay arrivent tout seuls dans l&apos;app.</span>
            <span className="text-sm text-v4-discret-inverse">2 minutes, une seule fois, sur ton iPhone. Après, tu n&apos;as plus rien à taper.</span>
            <span aria-hidden="true" className="mt-1 h-1.5 overflow-hidden rounded-full bg-[light-dark(#2e2e2c,#d9d6cd)]">
              <span className="block h-full rounded-full bg-[#1f8a4c] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(nombre / 4) * 100}%` }} />
            </span>
          </section>

          <ol className="v4-monte flex flex-col gap-2.5" style={rang(1)}>
            {etapes.map((etape, i) => (
              <li key={etape.titre} className="squircle flex gap-3 bg-v4-carte p-4">
                <button
                  type="button"
                  aria-pressed={faites[i]}
                  aria-label={`Étape ${i + 1} faite`}
                  // Un achat est arrivé : tout est fait, plus rien à cocher.
                  disabled={marche}
                  onClick={() => setCochees((c) => c.map((x, j) => (j === i ? !faites[i] : x)))}
                  className={`v4-appui flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    faites[i] ? "bg-[#1f8a4c] text-white" : "border-[1.5px] border-v4-encre"
                  }`}
                >
                  {faites[i] ? <Trace d={COCHE} epaisseur={2.4} taille={16} /> : i + 1}
                </button>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className={`text-base font-semibold ${faites[i] ? "text-v4-entree-petit" : ""}`}>{etape.titre}</span>
                  <span className="text-sm leading-snug text-v4-discret">{etape.texte}</span>
                  {i === 0 &&
                    (integre ? (
                      <span className="text-sm text-v4-discret">
                        <ConseilNavigateur systeme="ios" connecte />
                      </span>
                    ) : surIPhone ? (
                      <Cle installe={installe} lien={lien} {...cle} />
                    ) : (
                      <span className="text-sm font-semibold">La clé se crée depuis ton iPhone : ouvre cette page sur ton iPhone.</span>
                    ))}
                </div>
              </li>
            ))}
          </ol>
          {notifAchat && <RappelNotifications style={rang(1)} />}
          <p className="px-1 text-[13px] leading-snug text-v4-discret">{SI_ACHAT_REFUSE}</p>
        </div>

        <div className="flex min-w-0 flex-col gap-2.5 lg:gap-4">
          <section
            aria-live="polite"
            className={`v4-monte squircle flex flex-col gap-2 p-4 lg:p-5 ${
              marche ? "border-[1.5px] border-[#1f8a4c] bg-v4-entree-fond" : "border-[1.5px] border-dashed border-v4-trait"
            }`}
            style={rang(2)}
          >
            <span className={`${ETIQUETTE} flex items-center gap-2 ${marche ? "text-v4-entree-petit" : "text-v4-discret"}`}>
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${marche ? "bg-[#1f8a4c]" : "bg-v4-trait"}`} />
              {marche ? "Ça marche" : "En attente du premier achat"}
            </span>
            <h2 className="text-lg font-semibold">{marche ? "Ton premier achat est arrivé tout seul." : "Fais un petit achat test"}</h2>
            {dernierAchat ? (
              <Link href={dernierAchat.lien} className="v4-appui squircle-sm flex items-center gap-3 bg-v4-carte px-3 py-2.5">
                <span className="squircle-sm flex h-9 w-9 shrink-0 items-center justify-center bg-v4-tuile">
                  <Trace d={ICONES_OPERATION.panier} taille={18} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-semibold">{dernierAchat.libelle}</span>
                  <span className={`${ETIQUETTE} text-v4-discret`}>Apple Pay · {dernierAchat.quand}</span>
                </span>
                <MontantV4 valeur={dernierAchat.montant} taille="petit" className="text-[19px]" />
              </Link>
            ) : (
              <p className="text-[15px] leading-snug text-v4-discret">
                Paie quelque chose avec Apple Pay, même un café. Il apparaît ici tout seul, en quelques secondes.
              </p>
            )}
          </section>

          {installe && <Cartes cartes={cartes} courants={courants} parDefaut={parDefaut} />}
          {installe && <Desactiver onFait={() => setCochees([false, false, false, false])} />}
        </div>
      </div>
    </div>
  );
}

/** Étape 1 : le bouton qui copie la clé et ouvre le raccourci, et ce qu'il répond. */
function Cle({ installe, lien, enCours, erreur, cle, copiee, installer, copierAMain }: { installe: boolean; lien: string } & ReturnType<typeof useCleApplePay>) {
  return (
    <>
      <span className="text-sm leading-snug text-v4-discret">{ETAPE_CLE.remplacer}</span>
      {/* Une clé existe, et ce n'est pas celle qu'on vient de créer. */}
      {installe && !cle && (
        <span className="text-sm font-semibold">L&apos;ancienne clé arrête de marcher : colle la nouvelle dans le raccourci.</span>
      )}
      <button
        type="button"
        onClick={installer}
        disabled={enCours}
        className="v4-appui squircle-sm mt-1 flex min-h-12 w-full items-center justify-center gap-2 bg-v4-accent px-4 py-2 text-center text-[15px] font-semibold text-v4-sur-accent disabled:opacity-60 sm:w-auto sm:self-start sm:px-5"
      >
        {enCours && <Tourne />}
        {enCours ? "Un instant…" : installe ? "Nouvelle clé et réinstaller" : ETAPE_CLE.bouton}
      </button>
      {erreur && (
        <span role="alert" className="text-sm font-semibold text-v4-depense-petit">
          La clé n&apos;a pas pu être créée. Retente dans un instant.
        </span>
      )}
      {cle && copiee && (
        <span role="status" className="text-sm font-semibold text-v4-entree-petit">
          Clé copiée ✓{!lien && " Le raccourci « Ajouter à TCIF » n'est pas encore disponible."}
        </span>
      )}
      {cle && !copiee && (
        <span role="status" className="flex flex-col gap-2">
          <span className="text-sm">Ta clé n&apos;a pas pu être copiée toute seule. La voici, elle ne sera plus affichée :</span>
          <code className="squircle-sm bg-v4-tuile px-3 font-[family-name:var(--font-geist-mono)] py-2 text-xs break-all select-all">{cle}</code>
          <button type="button" onClick={copierAMain} className="v4-appui squircle-sm h-11 self-start bg-v4-tuile px-4 text-sm font-semibold">
            Copier
          </button>
        </span>
      )}
    </>
  );
}

/** Les cartes vues par le raccourci, et le compte où vont leurs achats (enregistré au choix). */
function Cartes({ cartes, courants, parDefaut }: { cartes: { id: string; nom: string; compte: string }[]; courants: { id: string; nom: string }[]; parDefaut: string | null }) {
  const { etat, lancer } = useEnregistrement();
  const [choix, setChoix] = useState(() => Object.fromEntries(cartes.map((c) => [c.id, c.compte])));
  const nomDe = (id: string) => (id ? courants.find((c) => c.id === id)?.nom : `Par défaut (${parDefaut ?? "aucun compte"})`);

  async function changer(carte: string, compte: string) {
    const avant = choix[carte] ?? "";
    setChoix((c) => ({ ...c, [carte]: compte }));
    if (!(await lancer(() => changerCompteCarteV4(carte, compte)))) setChoix((c) => ({ ...c, [carte]: avant }));
  }

  return (
    <section className="flex flex-col">
      <div className={ENTETE_SECTION}>
        <h2 className={`${ETIQUETTE} text-v4-discret`}>Mes cartes</h2>
        <Statut etat={etat} />
      </div>
      {cartes.length === 0 ? (
        <p className="squircle bg-v4-carte px-4 py-4 text-[15px] text-v4-discret">Tes cartes apparaissent ici après leur premier achat.</p>
      ) : (
        <div className={CARTE_SECTION}>
          {cartes.map((carte) => (
            <div key={carte.id} className="flex min-h-14 flex-col gap-2 py-3">
              <span className="text-[15px] font-semibold">{carte.nom}</span>
              <Choix etiquette="Compte" valeur={`${nomDe(choix[carte.id] ?? "") ?? "?"} ⌄`}>
                <select value={choix[carte.id] ?? ""} onChange={(e) => changer(carte.id, e.target.value)} aria-label={`Compte des achats de ${carte.nom}`}>
                  <option value="">Par défaut ({parDefaut ?? "aucun compte"})</option>
                  {courants.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom}
                    </option>
                  ))}
                </select>
              </Choix>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** Désactivé : l'écran revient à l'installation, étapes décochées. */
function Desactiver({ onFait }: { onFait: () => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  if (!ouvert) {
    return (
      <button type="button" onClick={() => setOuvert(true)} className="v4-appui flex min-h-12 items-center self-center px-2 text-[15px] font-semibold text-v4-depense-petit lg:self-start">
        Désactiver Apple Pay automatique
      </button>
    );
  }
  return (
    <div className="squircle flex flex-col gap-3 bg-v4-carte p-4">
      <p className="text-[15px] leading-snug">Tes prochains achats ne seront plus ajoutés tout seuls. Ceux déjà ajoutés restent.</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setOuvert(false)} className="v4-appui squircle-sm h-12 bg-v4-tuile text-[15px] font-semibold">
          Annuler
        </button>
        <button
          type="button"
          disabled={enCours}
          onClick={() =>
            demarrer(async () => {
              const { erreur } = await desactiverApplePayV4().catch(() => ({ erreur: "Pas désactivé. Retente dans un instant." }));
              setErreur(erreur ?? null);
              if (!erreur) {
                setOuvert(false);
                onFait();
              }
            })
          }
          className="v4-appui squircle-sm h-12 bg-v4-depense text-[15px] font-semibold text-[#141414] disabled:opacity-40"
        >
          {enCours ? "Désactivation…" : "Désactiver"}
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
