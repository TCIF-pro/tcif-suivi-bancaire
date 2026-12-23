"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Feuille, useFermerFeuille } from "@/components/v4/Feuille";
import { Tourne, Trace } from "@/components/v4/Icone";
import { COULEURS_V4, styleAccentV4, type CouleurV4Id } from "@/lib/accent-v4";
import { classeThemeV4, COOKIE_CACHE_MONTANTS, PRENOM_MAX, THEMES_V4, type ThemeV4 } from "@/lib/reglages-v4";
import { EtapesInstallation } from "../components/installation/EtapesInstallation";
import { useEnvironnement } from "../components/installation/environnement";
import { useNotificationsAppareil } from "./components/NotificationsAppareil";
import { changerAlerteV4, changerCouleurV4, changerPrenomV4, changerThemeV4, type AlerteV4 } from "./actions-v4";
import { supprimerMonCompte, type EtatSuppression } from "./compte-actions";
import { CARTE_SECTION, ENTETE_SECTION, ETIQUETTE, GRILLE, PAGE } from "./formes-v4";

// Réglages de la V4 (chantier 8, maquettes 10 et « PC 5 »), affichés par
// page.tsx aux seuls comptes V4. Chaque réglage s'enregistre dès qu'on le
// touche : « Enregistrement… » puis « Enregistré ✓ » à côté du titre de sa
// section. Le thème et la couleur changent tout de suite à l'écran, avant la
// réponse du serveur, et reviennent si l'enregistrement échoue.

const ICONES = {
  carte: "M3 5.5h14a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM2 8.5h16",
  soleil:
    "M10 6.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4",
  oeil: "M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10zM10 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  cloche: "M5.5 13.5V9a4.5 4.5 0 0 1 9 0v4.5l1.5 1.5H4zM8.5 17h3",
  horloge: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM10 6.5V10l2.5 1.5",
  crayon: "M12.5 3.5l4 4L8 16H4v-4z",
  telephone: "M6.5 2.5h7a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM9 15h2",
  etiquette: "M3 3h6.5L17 10.5 10.5 17 3 9.5zM6.5 6.5h.01",
  liste: "M7 5.5h10M7 10h10M7 14.5h10M3.5 5.5h.01M3.5 10h.01M3.5 14.5h.01",
  aide: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM7.8 7.8a2.3 2.3 0 0 1 4.4.9c0 1.5-2.2 2-2.2 3.3M10 14.2h.01",
  etoile: "M10 2.8l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5L2.8 8l5-.6z",
  cle: "M12.5 3.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM9.7 10.3L3.5 16.5M5.5 14.5l2 2",
};

const EVENEMENT_COMPTE = "v4:mon-compte";
const EVENEMENT_INSTALLER = "v4:installer-app";
const EVENEMENT_SUPPRIMER = "v4:supprimer-compte";
const ouvrir = (evenement: string) => () => window.dispatchEvent(new Event(evenement));

// ---------------------------------------------------------------------------
// Petites pièces

type Etat = "repos" | "encours" | "fait" | { erreur: string };

/** « Enregistrement… » puis « Enregistré ✓ » (1,5 s), ou le message d'erreur. */
function useEnregistrement() {
  const [etat, setEtat] = useState<Etat>("repos");
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuterie.current), []);

  async function lancer(action: () => Promise<{ erreur?: string }>): Promise<boolean> {
    clearTimeout(minuterie.current);
    setEtat("encours");
    const { erreur } = await action().catch(() => ({ erreur: "Pas enregistré. Retente dans un instant." }));
    setEtat(erreur ? { erreur } : "fait");
    if (!erreur) minuterie.current = setTimeout(() => setEtat("repos"), 1500);
    return !erreur;
  }
  return { etat, lancer };
}

function Statut({ etat }: { etat: Etat }) {
  return (
    <span aria-live="polite" className="flex min-h-4 items-center gap-1.5 text-right text-xs font-semibold">
      {etat === "encours" ? (
        <span className="flex items-center gap-1.5 text-v4-discret">
          <Tourne taille={12} />
          Enregistrement…
        </span>
      ) : etat === "fait" ? (
        <span className="text-v4-entree-petit">Enregistré ✓</span>
      ) : etat === "repos" ? null : (
        <span className="text-v4-depense-petit">{etat.erreur}</span>
      )}
    </span>
  );
}

function Section({ titre, etat, children, className = "" }: { titre: string; etat?: Etat; children: React.ReactNode; className?: string }) {
  return (
    <section className={`flex min-w-0 flex-col ${className}`}>
      <div className={ENTETE_SECTION}>
        <h2 className={`${ETIQUETTE} text-v4-discret`}>{titre}</h2>
        {etat && <Statut etat={etat} />}
      </div>
      <div className={CARTE_SECTION}>{children}</div>
    </section>
  );
}

function Tuile({ d, children }: { d?: string; children?: React.ReactNode }) {
  return (
    <span className="squircle-sm flex h-9 w-9 shrink-0 items-center justify-center bg-v4-tuile">
      {d ? <Trace d={d} taille={18} /> : children}
    </span>
  );
}

const CHEVRON = (
  <svg width="8" height="13" viewBox="0 0 8 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-v4-trait">
    <path d="M1.5 1.5l5 5-5 5" />
  </svg>
);

const LIGNE = "v4-appui flex min-h-14 w-full items-center gap-3 py-2 text-left";

/** Une ligne qui mène ailleurs : un lien, ou un bouton qui ouvre une feuille. */
function Ligne({ icone, nom, detail, href, onClick }: { icone: string; nom: string; detail?: string; href?: string; onClick?: () => void }) {
  const contenu = (
    <>
      <Tuile d={icone} />
      <span className="min-w-0 flex-1 text-[15px] font-medium">{nom}</span>
      {detail && <span className="max-w-[45%] truncate text-sm text-v4-discret">{detail}</span>}
      {CHEVRON}
    </>
  );
  return href ? (
    <Link href={href} className={LIGNE}>
      {contenu}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={LIGNE}>
      {contenu}
    </button>
  );
}

/** Un interrupteur : la bascule change au toucher, puis le réglage s'enregistre. */
function Interrupteur({
  icone,
  nom,
  aide,
  actif,
  onChange,
}: {
  icone: string;
  nom: string;
  aide: string;
  actif: boolean;
  onChange: (actif: boolean) => void;
}) {
  return (
    <button type="button" role="switch" aria-checked={actif} onClick={() => onChange(!actif)} className={`${LIGNE} min-h-[60px]`}>
      <Tuile d={icone} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-medium">{nom}</span>
        <span className="text-[13px] leading-snug text-v4-discret">{aide}</span>
      </span>
      <span
        aria-hidden="true"
        className={`block h-[30px] w-[50px] shrink-0 rounded-full p-[3px] transition-colors duration-200 motion-reduce:transition-none ${actif ? "bg-v4-entree" : "bg-v4-trait"}`}
      >
        <span
          className={`block h-6 w-6 rounded-full bg-white shadow-[0_2px_5px_rgb(0_0_0/0.2)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${actif ? "translate-x-5" : ""}`}
        />
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// La page

export interface ReglagesV4Props {
  profil: { prenom: string | null; email: string; initiale: string; gratuitAVie: boolean; modifiable: boolean };
  /** Absent : pas d'Apple Pay automatique pour ce compte (marqueur apple_pay). */
  applePay: { installe: boolean } | null;
  theme: ThemeV4;
  couleur: CouleurV4Id;
  cacheMontants: boolean;
  /** Absent : compte démo, sans alertes. `apresAchat` absent : Apple Pay pas installé. */
  alertes: { alerteTresorerie: boolean; rappelSaisie: boolean; apresAchat?: boolean; seuilJours: number; joursRappel: number } | null;
  organisation: { comptes: string[]; categories: number; libelles: number };
  admin: boolean;
  supprimable: boolean;
  /** Le bloc abonnement TCIF actuel (rendu par le serveur), ou rien. */
  abonnement: React.ReactNode;
  deconnexion: React.ReactNode;
}

export function PageReglagesV4(props: ReglagesV4Props) {
  const { profil, applePay, organisation, admin, supprimable } = props;
  // Lignes qui mènent encore à l'ancien réglage, en attendant leur étape du
  // chantier 8 (Mes comptes et Épargne : B ; catégories et libellés : C ;
  // Apple Pay : D).
  const ANCIENS = "/settings?ancien=1";

  return (
    <div className={PAGE}>
      {/* Téléphone : la carte noire du profil. PC : le titre, et « Mon compte » à droite. */}
      <div className="hidden items-end justify-between gap-3 px-1 pt-1.5 lg:flex">
        <div className="flex min-w-0 flex-col gap-1">
          {(profil.prenom || profil.gratuitAVie) && (
            <span className={`${ETIQUETTE} truncate text-v4-discret`}>
              {[profil.prenom, profil.gratuitAVie && "Gratuit à vie"].filter(Boolean).join(" · ")}
            </span>
          )}
          <h1 className="text-[32px] font-semibold tracking-[-0.01em]">Réglages</h1>
        </div>
        <button type="button" onClick={ouvrir(EVENEMENT_COMPTE)} className="v4-appui squircle-sm h-11 shrink-0 bg-v4-carte px-4 text-sm font-semibold">
          Mon compte
        </button>
      </div>
      <h1 className="sr-only lg:hidden">Réglages</h1>
      <div className="v4-monte squircle flex items-center gap-3.5 bg-v4-inverse py-4 pr-3 pl-[18px] text-v4-sur-inverse lg:hidden">
        <span
          aria-hidden="true"
          className="squircle-sm v4-chiffres flex h-[52px] w-[52px] shrink-0 items-center justify-center bg-v4-accent text-[26px] text-v4-sur-accent [font-stretch:75%]"
        >
          {profil.initiale}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          {/* Sans prénom, l'email en entier, sur deux lignes s'il le faut. */}
          {profil.prenom ? (
            <span className="truncate text-lg font-semibold">{profil.prenom}</span>
          ) : (
            <span className="text-[15px] leading-tight font-semibold break-all">{profil.email}</span>
          )}
          {profil.gratuitAVie && <span className={`${ETIQUETTE} text-[10px] tracking-[0.12em] text-v4-discret-inverse`}>Gratuit à vie</span>}
        </span>
        <button type="button" onClick={ouvrir(EVENEMENT_COMPTE)} className="v4-appui flex min-h-11 shrink-0 items-center px-2 text-sm font-medium text-v4-accent-inverse">
          Mon compte
        </button>
      </div>

      {applePay && (
        <div className="v4-monte squircle flex flex-col gap-3 bg-v4-carte px-[18px] py-4 lg:flex-row lg:items-center lg:gap-4 lg:px-[22px] lg:py-5" style={{ "--rang": 1 } as React.CSSProperties}>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="squircle-sm flex h-10 w-10 shrink-0 items-center justify-center bg-v4-inverse text-v4-sur-inverse lg:h-12 lg:w-12">
              <Trace d={ICONES.carte} taille={18} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-base font-semibold lg:text-lg">Apple Pay automatique</span>
              <span className="text-[13px] text-v4-discret lg:text-sm">
                {applePay.installe ? (
                  <>
                    <span className="lg:hidden">Tes paiements arrivent tout seuls.</span>
                    <span className="hidden lg:inline">Sur ton iPhone, tes paiements arrivent tout seuls. Ici, tu les retrouves aussi.</span>
                  </>
                ) : (
                  "Tes achats Apple Pay arrivent tout seuls, après 2 minutes d'installation sur ton iPhone."
                )}
              </span>
            </span>
            {applePay.installe && (
              <span className={`${ETIQUETTE} shrink-0 rounded-[7px] bg-v4-entree-fond px-2 py-1 text-[10px] tracking-[0.1em] text-v4-entree-petit`}>Actif</span>
            )}
          </div>
          <Link href={ANCIENS} className="v4-appui squircle-sm flex h-11 shrink-0 items-center justify-center bg-v4-tuile px-5 text-sm font-semibold">
            {applePay.installe ? "Revoir l'installation" : "Installer"}
          </Link>
        </div>
      )}

      <div className={GRILLE}>
        <Apparence theme={props.theme} couleur={props.couleur} cacheMontants={props.cacheMontants} />
        {props.alertes && <Notifications {...props.alertes} />}
        <Section titre="Mon organisation">
          <Ligne icone={ICONES.carte} nom="Mes comptes" detail={organisation.comptes.join(", ")} href={ANCIENS} />
          <Ligne icone={ICONES.etiquette} nom="Catégories" detail={String(organisation.categories)} href={ANCIENS} />
          <Ligne icone={ICONES.liste} nom="Libellés rapides" detail={String(organisation.libelles)} href={ANCIENS} />
        </Section>
        <Section titre="Aide">
          <Ligne icone={ICONES.aide} nom="Aide et support" href="/support" />
          <Ligne icone={ICONES.etoile} nom="Installer l'app sur l'écran d'accueil" onClick={ouvrir(EVENEMENT_INSTALLER)} />
          {/* Un raccourci seulement : /admin revérifie le rôle. */}
          {admin && <Ligne icone={ICONES.cle} nom="Administration" href="/admin" />}
        </Section>
      </div>

      {supprimable && (
        <button
          type="button"
          onClick={ouvrir(EVENEMENT_SUPPRIMER)}
          className="v4-appui flex min-h-12 items-center justify-center self-center px-2 text-[15px] font-semibold text-v4-depense-petit lg:self-start"
        >
          Supprimer mon compte
        </button>
      )}

      <Feuille titre="Mon compte" evenement={EVENEMENT_COMPTE} droite>
        <MonCompte profil={profil} abonnement={props.abonnement} deconnexion={props.deconnexion} />
      </Feuille>
      <Installation />
      {supprimable && (
        <Feuille titre="Supprimer mon compte" evenement={EVENEMENT_SUPPRIMER}>
          <SupprimerLeCompte />
        </Feuille>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Apparence : thème, couleur, cacher les montants

function Apparence({ theme: themeInitial, couleur: couleurInitiale, cacheMontants }: { theme: ThemeV4; couleur: CouleurV4Id; cacheMontants: boolean }) {
  const { etat, lancer } = useEnregistrement();
  const [theme, setTheme] = useState(themeInitial);
  const [couleur, setCouleur] = useState(couleurInitiale);
  const [cache, setCache] = useState(cacheMontants);

  // Le thème se voit tout de suite : la classe de <html> change avant la
  // réponse du serveur (qui la posera de même au prochain affichage).
  function poserTheme(t: ThemeV4) {
    const html = document.documentElement;
    html.classList.remove("v4-sombre", "v4-auto");
    if (classeThemeV4(t)) html.classList.add(classeThemeV4(t));
  }
  function poserCouleur(c: CouleurV4Id) {
    for (const [nom, valeur] of Object.entries(styleAccentV4(c))) document.documentElement.style.setProperty(nom, valeur);
  }

  async function choisirTheme(t: ThemeV4) {
    if (t === theme) return;
    const avant = theme;
    setTheme(t);
    poserTheme(t);
    if (!(await lancer(() => changerThemeV4(t)))) {
      setTheme(avant);
      poserTheme(avant);
    }
  }

  async function choisirCouleur(c: CouleurV4Id) {
    if (c === couleur) return;
    const avant = couleur;
    setCouleur(c);
    poserCouleur(c);
    if (!(await lancer(() => changerCouleurV4(c)))) {
      setCouleur(avant);
      poserCouleur(avant);
    }
  }

  // Réglage de l'appareil : un cookie d'un an, lu par le layout racine.
  function cacher(actif: boolean) {
    setCache(actif);
    document.cookie = `${COOKIE_CACHE_MONTANTS}=${actif ? "1; max-age=31536000" : "; max-age=0"}; path=/; samesite=lax`;
    document.documentElement.classList.toggle("v4-cache-montants", actif);
    lancer(async () => ({}));
  }

  return (
    <Section titre="Apparence" etat={etat}>
      <div className="flex min-h-[60px] items-center gap-3 py-2">
        <Tuile d={ICONES.soleil} />
        <span id="titre-theme" className="min-w-0 flex-1 text-[15px] font-medium">
          Thème
        </span>
        <span role="radiogroup" aria-labelledby="titre-theme" className="squircle-sm flex shrink-0 gap-0.5 bg-v4-tuile p-[3px]">
          {(Object.keys(THEMES_V4) as ThemeV4[]).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={theme === t}
              onClick={() => choisirTheme(t)}
              className={`v4-appui squircle-sm h-8 px-2.5 text-[13px] font-semibold ${theme === t ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"}`}
            >
              {THEMES_V4[t]}
            </button>
          ))}
        </span>
      </div>
      <div className="flex min-h-[60px] flex-wrap items-center gap-3 py-2">
        <Tuile>
          <span className="h-4 w-4 rounded-full bg-v4-accent" />
        </Tuile>
        <span id="titre-couleur" className="min-w-0 flex-1 text-[15px] font-medium">
          Couleur
        </span>
        <span role="radiogroup" aria-labelledby="titre-couleur" className="flex shrink-0 gap-1.5">
          {(Object.keys(COULEURS_V4) as CouleurV4Id[]).map((c) => {
            const { label, light, dark } = COULEURS_V4[c];
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={couleur === c}
                aria-label={label}
                title={label}
                onClick={() => choisirCouleur(c)}
                // 44 px pour le doigt, la pastille de 28 px au milieu.
                className="v4-appui -m-2 flex h-11 w-11 items-center justify-center rounded-full"
              >
                <span
                  className="block h-7 w-7 rounded-full"
                  style={{
                    background: `light-dark(${light}, ${dark})`,
                    // Anneau de la couleur choisie, séparé par la couleur de la carte.
                    boxShadow: couleur === c ? `0 0 0 2px light-dark(#ffffff, #171716), 0 0 0 4px light-dark(${light}, ${dark})` : undefined,
                  }}
                />
              </button>
            );
          })}
        </span>
      </div>
      <Interrupteur icone={ICONES.oeil} nom="Cacher les montants" aide="Pratique quand quelqu'un regarde ton écran. Sur cet appareil seulement." actif={cache} onChange={cacher} />
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Notifications

function Notifications(props: NonNullable<ReglagesV4Props["alertes"]>) {
  const { etat, lancer } = useEnregistrement();
  const [valeurs, setValeurs] = useState<Record<AlerteV4, boolean | undefined>>({
    alerte_tresorerie: props.alerteTresorerie,
    rappel_saisie: props.rappelSaisie,
    notif_apres_achat: props.apresAchat,
  });

  async function basculer(alerte: AlerteV4, actif: boolean) {
    setValeurs((v) => ({ ...v, [alerte]: actif }));
    if (!(await lancer(() => changerAlerteV4(alerte, actif)))) setValeurs((v) => ({ ...v, [alerte]: !actif }));
  }

  return (
    <Section titre="Notifications" etat={etat}>
      {valeurs.notif_apres_achat !== undefined && (
        <Interrupteur
          icone={ICONES.cloche}
          nom="Après chaque achat"
          aide="Quand un achat Apple Pay arrive tout seul."
          actif={valeurs.notif_apres_achat}
          onChange={(actif) => basculer("notif_apres_achat", actif)}
        />
      )}
      <Interrupteur
        icone={ICONES.horloge}
        nom="Quand il reste peu de jours"
        aide={`${props.seuilJours} jours ou moins avant zéro.`}
        actif={Boolean(valeurs.alerte_tresorerie)}
        onChange={(actif) => basculer("alerte_tresorerie", actif)}
      />
      <Interrupteur
        icone={ICONES.crayon}
        nom="Rappel de saisie"
        aide={`Si tu n'as rien ajouté depuis ${props.joursRappel} jours.`}
        actif={Boolean(valeurs.rappel_saisie)}
        onChange={(actif) => basculer("rappel_saisie", actif)}
      />
      <CetAppareil />
    </Section>
  );
}

/** Les notifications de cet appareil : sinon, les alertes partent par email. */
function CetAppareil() {
  const { etat, enCours, message, activer, desactiver, tester } = useNotificationsAppareil();
  const textes: Record<typeof etat, string> = {
    chargement: "Vérification…",
    "non-configure": "Pas encore disponibles : les alertes arrivent par email.",
    "a-installer": "Sur iPhone, il faut d'abord installer l'app.",
    "non-supporte": "Ce navigateur ne les gère pas : les alertes arrivent par email.",
    "a-activer": "Sinon, les alertes arrivent par email.",
    active: "Activées. L'email reste le secours.",
    refuse: "Refusées pour TCIF : autorise-les dans les réglages de l'appareil ou du navigateur.",
  };
  const PETIT = "v4-appui squircle-sm inline-flex h-10 shrink-0 items-center justify-center gap-1.5 px-3.5 text-sm font-semibold disabled:opacity-50";

  return (
    <div className="flex flex-col gap-2 py-2" aria-live="polite">
      <div className="flex min-h-11 items-center gap-3">
        <Tuile d={ICONES.telephone} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[15px] font-medium">Sur cet appareil</span>
          <span className="text-[13px] leading-snug text-v4-discret">{textes[etat]}</span>
        </span>
        {etat === "a-activer" && (
          <button type="button" onClick={activer} disabled={enCours} className={`${PETIT} bg-v4-inverse text-v4-sur-inverse`}>
            {enCours ? <Tourne taille={14} /> : null}
            Activer
          </button>
        )}
        {etat === "a-installer" && (
          <button type="button" onClick={ouvrir(EVENEMENT_INSTALLER)} className={`${PETIT} bg-v4-tuile`}>
            Comment faire
          </button>
        )}
      </div>
      {etat === "active" && (
        <div className="grid grid-cols-2 gap-2 pl-12">
          <button type="button" onClick={tester} disabled={enCours} className={`${PETIT} bg-v4-tuile`}>
            Tester
          </button>
          <button type="button" onClick={desactiver} disabled={enCours} className={`${PETIT} bg-v4-tuile`}>
            Désactiver
          </button>
        </div>
      )}
      {message && <p className="pl-12 text-[13px] text-v4-discret">{message}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Feuilles : Mon compte, installer l'app, supprimer mon compte

const BOUTON_BAS =
  "v4-appui squircle inline-flex h-[62px] w-full shrink-0 items-center justify-center gap-2 px-5 text-[17px] font-semibold disabled:opacity-40 ecran-bas:h-[52px]";
const MILIEU = "-mx-4 -my-1 flex min-h-0 flex-col gap-3 overflow-y-auto px-4 py-1 [&>*]:shrink-0";

function MonCompte({ profil, abonnement, deconnexion }: Pick<ReglagesV4Props, "profil" | "abonnement" | "deconnexion">) {
  const fermer = useFermerFeuille();
  // Le formulaire du prénom ne contient que son champ : l'abonnement et la
  // déconnexion ont leurs propres formulaires, qui ne peuvent pas s'imbriquer.
  // Le bouton du bas s'y rattache par `form`.
  const idFormulaire = useId();
  const [prenom, setPrenom] = useState(profil.prenom ?? "");
  const [etat, setEtat] = useState<Etat>("repos");
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuterie.current), []);

  async function enregistrer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (etat === "encours" || etat === "fait") return;
    setEtat("encours");
    const { erreur } = await changerPrenomV4(new FormData(e.currentTarget)).catch(() => ({ erreur: "Pas enregistré. Retente dans un instant." }));
    if (erreur) return setEtat({ erreur });
    setEtat("fait");
    minuterie.current = setTimeout(() => {
      setEtat("repos");
      fermer();
    }, 600);
  }

  return (
    // flex-1 : sur PC, le panneau prend toute la hauteur et le bouton reste en bas.
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className={`${MILIEU} flex-1`}>
        {profil.modifiable && (
          <form id={idFormulaire} onSubmit={enregistrer}>
            <label className="squircle-sm flex h-12 items-center gap-3 bg-v4-carte px-3.5 outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent">
              <span className={`${ETIQUETTE} w-16 shrink-0 text-v4-discret`}>Prénom</span>
              <input
                name="prenom"
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                maxLength={PRENOM_MAX}
                autoComplete="given-name"
                autoCapitalize="words"
                enterKeyHint="done"
                placeholder="Ton prénom"
                className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-normal placeholder:text-v4-discret"
              />
            </label>
          </form>
        )}
        <div className="squircle-sm flex min-h-12 items-center gap-3 bg-v4-carte px-3.5 py-2">
          <span className={`${ETIQUETTE} w-16 shrink-0 text-v4-discret`}>Email</span>
          <span className="min-w-0 flex-1 text-base leading-tight break-all">{profil.email}</span>
        </div>
        {profil.gratuitAVie && <p className="px-1 text-sm text-v4-discret">Ton compte est gratuit à vie.</p>}
        {abonnement}
        {deconnexion}
      </div>
      {etat !== "repos" && etat !== "encours" && etat !== "fait" && (
        <p role="alert" className="shrink-0 text-center text-sm font-semibold text-v4-depense-petit">
          {etat.erreur}
        </p>
      )}
      {profil.modifiable && (
        <button
          type="submit"
          form={idFormulaire}
          disabled={etat === "encours" || etat === "fait"}
          aria-live="polite"
          className={`${BOUTON_BAS} bg-v4-inverse text-v4-sur-inverse`}
        >
          {etat === "fait" ? (
            "Enregistré ✓"
          ) : etat === "encours" ? (
            <>
              <Tourne />
              Enregistrement…
            </>
          ) : (
            "Enregistrer"
          )}
        </button>
      )}
    </div>
  );
}

/**
 * « Installer l'app sur l'écran d'accueil ». S'ouvre aussi par le lien
 * « Comment faire » du bandeau (/settings#installer) : en arrivant d'une
 * autre page, ou depuis celle-ci, où le lien ne ferait que changer l'adresse.
 */
function Installation() {
  const environnement = useEnvironnement();
  useEffect(() => {
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    if (window.location.hash === "#installer") {
      history.replaceState(history.state, "", window.location.pathname + window.location.search);
      // Après l'abonnement de la feuille à son événement (effet du même rendu).
      minuterie = setTimeout(ouvrir(EVENEMENT_INSTALLER), 0);
    }
    const lien = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('a[href="/settings#installer"]')) return;
      e.preventDefault();
      ouvrir(EVENEMENT_INSTALLER)();
    };
    document.addEventListener("click", lien, true);
    return () => {
      clearTimeout(minuterie);
      document.removeEventListener("click", lien, true);
    };
  }, []);

  return (
    <Feuille titre="Installer l'app" evenement={EVENEMENT_INSTALLER}>
      <div className="flex flex-col gap-4 px-1 pb-2 text-[15px]">
        {environnement?.installee ? (
          <p>C&apos;est fait : tu utilises déjà TCIF depuis ton écran d&apos;accueil.</p>
        ) : (
          <>
            <p className="text-v4-discret">TCIF s&apos;ouvre alors en plein écran, comme une vraie app, depuis son icône.</p>
            {environnement?.systeme ? (
              <EtapesInstallation systeme={environnement.systeme} />
            ) : (
              <>
                <EtapesInstallation systeme="ios" avecNom />
                <EtapesInstallation systeme="android" avecNom />
              </>
            )}
          </>
        )}
      </div>
    </Feuille>
  );
}

function SupprimerLeCompte() {
  const [etat, supprimer, enCours] = useActionState<EtatSuppression, FormData>(supprimerMonCompte, {});
  const [coche, setCoche] = useState(false);

  // Entrée sur PC : comme le bouton, et seulement une fois la case cochée.
  function auClavier(e: React.KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Enter" || e.defaultPrevented || !coche) return;
    e.preventDefault();
    e.currentTarget.requestSubmit();
  }

  return (
    <form action={supprimer} onKeyDown={auClavier} className="flex min-h-0 flex-col gap-3">
      <div className={MILIEU}>
        <p className="px-1 text-[15px] leading-relaxed">
          Toutes tes données (comptes, opérations, abonnements suivis, factures) sont effacées définitivement, et ton abonnement TCIF est
          résilié. <strong>Impossible à annuler.</strong>
        </p>
        <label className="squircle-sm flex items-start gap-3 bg-v4-carte p-3.5 text-[15px]">
          <input
            type="checkbox"
            name="confirmation"
            required
            checked={coche}
            onChange={(e) => setCoche(e.target.checked)}
            data-focus-initial
            className="mt-0.5 h-5 w-5 shrink-0 accent-v4-depense"
          />
          Je veux supprimer définitivement mon compte et toutes mes données.
        </label>
      </div>
      {etat.erreur && (
        <p role="alert" className="shrink-0 text-center text-sm font-semibold text-v4-depense-petit">
          {etat.erreur}
        </p>
      )}
      <button type="submit" disabled={!coche || enCours} aria-live="polite" className={`${BOUTON_BAS} bg-v4-depense text-[#141414]`}>
        {enCours ? (
          <>
            <Tourne />
            Suppression…
          </>
        ) : (
          "Supprimer définitivement"
        )}
      </button>
    </form>
  );
}
