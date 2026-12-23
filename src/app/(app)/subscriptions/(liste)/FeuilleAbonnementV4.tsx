"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useFermerFeuille } from "@/components/v4/Feuille";
import { Tourne } from "@/components/v4/Icone";
import { moisDe, nouvelleEcheance, premiereEcheance, type AbonnementV4 } from "@/lib/abonnements-v4";
import { dateCourte } from "@/lib/accueil-v4";
import { montantSaisi } from "@/lib/ajout-v4";
import { daysBetween } from "@/lib/dates";
import { montantV4 } from "@/lib/montant-v4";
import { A_L_ARRIVEE } from "@/lib/entrees-v4";
import type { SubscriptionFrequency } from "@/lib/subscriptions/compute";
import { CHAMP, Choix, ChoixCategorie, GARDE_LE_FOCUS, SAISIE_TEXTE } from "../../components/ChampsV4";
import { creerAbonnementV4, modifierAbonnementV4 } from "../actions";

// Feuille « Nouvel abonnement » de la V4 (chantier 6, étape B, maquette 05),
// qui sert aussi à modifier (préremplie). Posée dans la Feuille de la page
// (ListeAbonnementsV4.tsx).
// - Le jour du prélèvement : une rangée qui glisse sur téléphone, deux
//   rangées de 16 sur PC ; le mois en plus pour un abonnement annuel.
// - La prochaine échéance est recalculée par le serveur (actions.ts) ; la
//   feuille montre la même, calculée par la même règle (src/lib).
// - Abonnement épargne (chantier 8) : 3e choix à la création, un virement
//   vers un livret choisi (« Vers ») ; sans livret, la feuille renvoie vers
//   Mes comptes. Pas de catégorie ; en modifiant, le livret est affiché sans
//   pouvoir changer.
// - Dépense ou Entrée (migration 0035, pas pour l'épargne) : une entrée est
//   verte, sans catégorie proposée d'avance, et son jour est celui où
//   l'argent arrive sur le compte, pas celui où le client est prélevé
//   (décision de Tom). « À l'arrivée » (étape F) : « Me demander » (choisi
//   d'office pour une nouvelle entrée) ou « Ajouter tout seul ».
// - Écran bas (820 px de haut ou moins, téléphone comme PC) : la feuille se
//   resserre (montant, champs, bouton), sauf les jours du téléphone, pour
//   que le bouton reste visible sur un petit iPhone.
// - Entrée enregistre sur PC : depuis un champ, ou quand le focus est resté
//   sur la feuille (les boutons ne le prennent pas au clic).
// - Le bouton répond tout de suite : « Enregistrement… », puis « Enregistré ✓ »
//   un court instant avant de fermer ; en cas d'échec, la feuille reste
//   ouverte avec le message.

const ENREGISTRE_MS = 600;
const MOIS = ["Janv", "Févr", "Mars", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];
const JOURS = Array.from({ length: 31 }, (_, i) => i + 1);
const ETIQUETTE = "v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret";
// Téléphone : la rangée glisse. PC : une grille, sans les marges de la rangée.
const RANGEE =
  "-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:grid lg:gap-1 lg:overflow-visible lg:px-0";

const enTexte = (montant: number) => montant.toFixed(2).replace(".", ",");

type Sens = "expense" | "income" | "savings";
const SENS = ["expense", "income", "savings"] as const;
const NOM_SENS: Record<Sens, string> = { expense: "Dépense", income: "Entrée", savings: "Épargne" };

/** Ramène le bouton choisi au milieu de sa rangée (téléphone ; sur PC, rien ne glisse). */
function centrer(rangee: HTMLElement | null) {
  const choisi = rangee?.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (rangee && choisi) rangee.scrollLeft = choisi.offsetLeft - (rangee.clientWidth - choisi.offsetWidth) / 2;
}

export function FormulaireAbonnementV4({
  abonnement: a,
  categories,
  comptes,
  compteParDefaut,
  today,
  sensDeDepart = "expense",
  nomDeDepart = "",
}: {
  /** null : nouvel abonnement. */
  abonnement: AbonnementV4 | null;
  categories: { id: string; name: string }[];
  comptes: { id: string; nom: string; livret: boolean }[];
  compteParDefaut: string;
  today: string;
  /** Nouvel abonnement : Dépense ou Entrée au départ, et un nom déjà rempli (premier lancement : « Paie »). */
  sensDeDepart?: "expense" | "income";
  nomDeDepart?: string;
}) {
  const fermer = useFermerFeuille();
  const [texteMontant, setTexteMontant] = useState(a ? enTexte(a.montant) : "");
  const [nom, setNom] = useState(a?.nom ?? nomDeDepart);
  const [rythme, setRythme] = useState<SubscriptionFrequency>(a?.rythme ?? "monthly");
  const [sens, setSens] = useState<Sens>(a ? (a.entree ? "income" : "expense") : sensDeDepart);
  const [confirmer, setConfirmer] = useState(a ? a.confirmer || !a.entree : true);
  // Nouveau : aujourd'hui par défaut (le « Prochain » le dit).
  const [jour, setJour] = useState(a?.jour ?? Number(today.slice(8)));
  const [mois, setMois] = useState(moisDe(a?.prochain ?? today));
  // Nouveau : « Abonnements » pour une dépense.
  const parDefaut = categories.find((c) => c.name.toLocaleLowerCase("fr") === "abonnements") ?? null;
  const [categorie, setCategorie] = useState(
    a ? (a.categorieId ? { id: a.categorieId, name: a.categorie ?? "" } : null) : sensDeDepart === "income" ? null : parDefaut,
  );
  const [compteId, setCompteId] = useState(a?.compteId ?? compteParDefaut);
  const livrets = comptes.filter((c) => c.livret);
  const [versId, setVersId] = useState(livrets[0]?.id ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const [fait, setFait] = useState(false);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  const jours = useRef<HTMLDivElement>(null);
  const lesMois = useRef<HTMLDivElement>(null);

  const annuel = rythme === "annual";
  const epargne = a ? a.epargne : sens === "savings";
  const entree = sens === "income" && !epargne;
  const montant = montantSaisi(texteMontant);
  // Nouvel abonnement épargne : le livret choisi (aucun si l'utilisateur n'en a pas).
  const livret = a ? null : (livrets.find((c) => c.id === versId) ?? livrets[0] ?? null);
  const idVers = a ? a.versId : livret?.id;
  const comptesPossibles = epargne ? comptes.filter((c) => c.id !== idVers) : comptes;
  const compte = comptesPossibles.find((c) => c.id === compteId) ?? comptesPossibles[0];
  const pret = montant > 0 && nom.trim() !== "" && Boolean(compte) && (!epargne || Boolean(idVers));
  const occupe = enCours || fait;
  const prochain =
    (a ? nouvelleEcheance(a, { rythme, jour, mois }, today) : premiereEcheance(rythme, jour, mois, today)) ??
    a!.prochain;
  const ecart = daysBetween(today, prochain);

  // Feuille fermée pendant « Enregistré ✓ » : la minuterie part avec elle.
  useEffect(() => {
    const m = minuterie;
    return () => clearTimeout(m.current);
  }, []);

  // Le jour et le mois choisis sont visibles dans leur rangée (téléphone), une
  // image plus tard : la feuille est alors ouverte.
  useEffect(() => {
    const image = requestAnimationFrame(() => {
      centrer(jours.current);
      centrer(lesMois.current);
    });
    return () => cancelAnimationFrame(image);
  }, [annuel]);

  function changer<T>(maj: (valeur: T) => void) {
    return (valeur: T) => {
      setErreur(null);
      maj(valeur);
    };
  }

  function choisirSens(choix: Sens) {
    changer(setSens)(choix);
    // Nouveau : « Abonnements » va avec une dépense, pas avec une entrée.
    if (!a && choix !== "savings") {
      setCategorie((c) => (choix === "income" ? (c?.id === parDefaut?.id ? null : c) : (c ?? parDefaut)));
    }
  }

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pret || occupe) return;
    const donnees = new FormData(e.currentTarget);
    setErreur(null);
    demarrer(async () => {
      let r: { erreur?: string };
      try {
        r = a ? await modifierAbonnementV4(a.id, donnees) : await creerAbonnementV4(donnees);
      } catch {
        r = { erreur: "Pas de connexion : l'abonnement n'a pas été enregistré." };
      }
      if (r.erreur) return setErreur(r.erreur);
      setFait(true);
      minuterie.current = setTimeout(fermer, ENREGISTRE_MS);
    });
  }

  // Entrée sur la feuille elle-même (modifier) ou sur la liste des comptes :
  // enregistre. Dans un champ, le navigateur le fait déjà.
  function auClavier(e: React.KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Enter" || e.defaultPrevented) return;
    if (e.target !== e.currentTarget && (e.target as HTMLElement).tagName !== "SELECT") return;
    e.preventDefault();
    e.currentTarget.requestSubmit();
  }

  // Le compte, et pour une entrée la catégorie en liste à côté (sans
  // « + Nouvelle » : une catégorie se crée dans Réglages → Catégories). Une
  // entrée la place sous le nom, pour tout voir sans défiler ; les autres
  // l'ont en bas, sous les vignettes des catégories.
  const categoriesPossibles = categorie && !categories.some((c) => c.id === categorie.id) ? [...categories, categorie] : categories;
  const grilleCompte = (
    <div className="grid grid-cols-2 gap-2 ecran-bas:[&>*]:h-10">
      <Choix etiquette={epargne ? "De" : "Compte"} valeur={`${compte?.nom ?? "Aucun"} ⌄`} large={!epargne && !entree}>
        <select value={compte?.id ?? ""} onChange={(e) => changer(setCompteId)(e.target.value)}>
          {comptesPossibles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>
      </Choix>
      {entree && (
        <Choix etiquette="Catégorie" valeur={`${categorie?.name ?? "Aucune"} ⌄`}>
          <select
            value={categorie?.id ?? ""}
            onChange={(e) => changer(setCategorie)(categoriesPossibles.find((c) => c.id === e.target.value) ?? null)}
          >
            <option value="">Aucune</option>
            {categoriesPossibles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Choix>
      )}
      {epargne && a && (
        <div className="squircle-sm flex h-12 min-w-0 items-center justify-between gap-2 bg-v4-carte/60 px-3.5">
          <span className="v4-etiquette shrink-0 text-[10px] tracking-[0.12em] text-v4-discret">Vers</span>
          <span className="truncate text-sm font-semibold">{a.vers ?? "Livret"}</span>
        </div>
      )}
      {epargne && livret && (
        <Choix etiquette="Vers" valeur={`${livret.nom} ⌄`}>
          <select value={livret.id} onChange={(e) => changer(setVersId)(e.target.value)}>
            {livrets.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
        </Choix>
      )}
      {epargne && !a && !livret && (
        <p className="col-span-2 px-1 text-sm leading-snug text-v4-discret">
          Crée d&apos;abord un livret dans{" "}
          <Link href="/settings/comptes" className="font-semibold text-v4-encre underline underline-offset-2">
            Mes comptes
          </Link>
          .
        </p>
      )}
    </div>
  );

  return (
    <form
      onSubmit={envoyer}
      onKeyDown={auClavier}
      // Modifier : le focus sur la feuille, pas sur le montant (le clavier
      // du téléphone ne s'ouvre pas tout seul). Nouveau : sur le montant.
      tabIndex={-1}
      data-focus-initial={a ? "" : undefined}
      className="flex min-h-0 flex-col gap-2 outline-none ecran-bas:gap-1.5"
    >
      <input type="hidden" name="amount" value={texteMontant.replace(/,$/, "")} />
      <input type="hidden" name="frequency" value={rythme} />
      <input type="hidden" name="jour" value={jour} />
      <input type="hidden" name="mois" value={mois} />
      <input type="hidden" name="category_id" value={epargne ? "" : (categorie?.id ?? "")} />
      <input type="hidden" name="account_id" value={compte?.id ?? ""} />
      <input type="hidden" name="sens" value={entree ? "income" : "expense"} />
      <input type="hidden" name="confirmer" value={entree && confirmer ? "1" : ""} />
      {epargne && !a && <input type="hidden" name="vers" value={livret?.id ?? ""} />}

      {/* Le gros montant : rouge, vert pour une entrée, noir pour un virement d'épargne, gris à 0. */}
      <label className="flex h-[84px] shrink-0 flex-col items-center justify-center gap-0.5 ecran-bas:h-[68px]">
        <span className={ETIQUETTE}>Montant</span>
        <span
          className={`v4-chiffres flex items-end text-[60px] tabular-nums ecran-bas:text-[48px] ${
            montant > 0 ? (epargne ? "text-v4-encre" : entree ? "text-v4-entree" : "text-v4-depense") : "text-v4-discret"
          }`}
        >
          {montant > 0 && <span aria-hidden="true">{entree ? "+" : "−"}</span>}
          <input
            data-focus-initial={a ? undefined : ""}
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="0,00"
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
            style={{ "--largeur": `${Math.max(texteMontant.length, 4)}ch` } as React.CSSProperties}
            className="w-[var(--largeur)] bg-transparent text-center tabular-nums outline-none placeholder:text-v4-discret/60 [field-sizing:content] supports-[field-sizing:content]:w-auto supports-[field-sizing:content]:min-w-[1ch] focus-visible:underline focus-visible:decoration-2 focus-visible:underline-offset-8"
          />
          <span aria-hidden="true" className="text-[0.46em] leading-[1.6] text-v4-discret">
            &nbsp;€
          </span>
        </span>
      </label>

      {/* Le milieu : il défile seul si la feuille manque de place, le bouton
          reste visible en bas (marges négatives : la rangée des catégories garde ses bords). */}
      <div className="-mx-4 -my-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-4 py-1 ecran-bas:gap-1.5 [&>*]:shrink-0">
        {/* L'argent part, arrive, ou va sur un livret (à la création) ; un
            virement d'épargne enregistré reste un virement. */}
        {!a?.epargne && (
          <div role="group" aria-label="Sens" className={`squircle-sm grid gap-1 bg-v4-carte p-1 ${a ? "grid-cols-2" : "grid-cols-3"}`}>
            {(a ? (["expense", "income"] as const) : SENS).map((choix) => (
              <button
                key={choix}
                type="button"
                aria-pressed={sens === choix}
                onMouseDown={GARDE_LE_FOCUS}
                onClick={() => choisirSens(choix)}
                className={`v4-appui squircle-sm h-[38px] text-sm font-semibold ecran-bas:h-9 ${
                  sens === choix ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"
                }`}
              >
                {NOM_SENS[choix]}
              </button>
            ))}
          </div>
        )}

        {/* Une entrée : me demander le jour prévu, ou l'ajouter toute seule.
            Deux cartes, chacune avec son explication (retouches de l'étape F) ;
            juste sous le sens. Compactes : toute la feuille d'une entrée tient
            sans défiler à 1 280 × 720 et sur iPhone avec la barre Safari. */}
        {entree && (
          <div className="flex flex-col gap-1.5">
            <span className={`${ETIQUETTE} px-1`}>{A_L_ARRIVEE.etiquette}</span>
            <div role="group" aria-label={A_L_ARRIVEE.etiquette} className="grid grid-cols-2 gap-2">
              {([true, false] as const).map((choix) => (
                <button
                  key={String(choix)}
                  type="button"
                  aria-pressed={confirmer === choix}
                  onMouseDown={GARDE_LE_FOCUS}
                  onClick={() => changer(setConfirmer)(choix)}
                  className={`v4-appui squircle-sm flex flex-col items-start gap-1 p-2.5 text-left ${
                    confirmer === choix ? "bg-v4-inverse text-v4-sur-inverse" : "bg-v4-carte"
                  }`}
                >
                  <span className="flex w-full items-start justify-between gap-1.5 text-[15px] leading-tight font-semibold">
                    {choix ? A_L_ARRIVEE.demander : A_L_ARRIVEE.toutSeul}
                    {confirmer === choix && <span aria-hidden="true">✓</span>}
                  </span>
                  {choix && (
                    <span className="squircle-sm bg-v4-entree px-1.5 py-px text-[10.5px] leading-tight font-semibold text-[#141414]">
                      {A_L_ARRIVEE.conseille}
                    </span>
                  )}
                  <span className={`text-[12.5px] leading-[1.3] ${confirmer === choix ? "text-v4-discret-inverse" : "text-v4-discret"}`}>
                    {choix ? A_L_ARRIVEE.aideDemander : A_L_ARRIVEE.aideToutSeul}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <label className={`${CHAMP} ecran-bas:h-10`}>
          <span className={`${ETIQUETTE} w-11 shrink-0`}>Nom</span>
          <input
            name="name"
            value={nom}
            maxLength={80}
            placeholder={entree ? "Ex. Client Dupont" : epargne ? "Ex. Épargne du mois" : "Ex. Box internet"}
            autoCapitalize="sentences"
            enterKeyHint="done"
            onChange={(e) => changer(setNom)(e.target.value)}
            className={SAISIE_TEXTE}
          />
        </label>

        {entree && grilleCompte}

        {/* Entrée « Tous les ans » sur téléphone : le mois en liste à côté du
            rythme, au lieu de la rangée des 12 mois, pour tout voir sans défiler. */}
        <div className="flex gap-2">
          <div role="group" aria-label="Rythme" className="squircle-sm grid flex-1 grid-cols-2 gap-1 bg-v4-carte p-1">
            {(["monthly", "annual"] as const).map((choix) => (
              <button
                key={choix}
                type="button"
                aria-pressed={rythme === choix}
                onMouseDown={GARDE_LE_FOCUS}
                onClick={() => changer(setRythme)(choix)}
                className={`v4-appui squircle-sm h-[38px] text-sm font-semibold ecran-bas:h-9 ${
                  rythme === choix ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"
                }`}
              >
                {choix === "monthly" ? "Tous les mois" : "Tous les ans"}
              </button>
            ))}
          </div>
          {entree && annuel && (
            <span className="flex w-[118px] shrink-0 lg:hidden [&>label]:h-auto [&>label]:flex-1">
              <Choix etiquette="Mois" valeur={`${MOIS[mois - 1]} ⌄`}>
                <select value={mois} onChange={(e) => changer(setMois)(Number(e.target.value))}>
                  {MOIS.map((_, i) => (
                    <option key={i} value={i + 1}>
                      {new Date(2026, i, 1).toLocaleDateString("fr-FR", { month: "long" }).replace(/^./, (c) => c.toUpperCase())}
                    </option>
                  ))}
                </select>
              </Choix>
            </span>
          )}
        </div>

        {/* Le jour (et le mois) du prélèvement, ou de l'arrivée de l'argent, et ce que ça donne. */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2 px-1 pt-1">
            <span className={ETIQUETTE}>
              {entree
                ? annuel
                  ? "Quand l'argent arrive"
                  : "Jour où l'argent arrive"
                : annuel
                  ? "Prélevé le (mois puis jour)"
                  : "Prélevé le"}
            </span>
            <span aria-live="polite" className={`${ETIQUETTE} text-v4-encre`}>
              Prochain : {ecart === 0 ? "aujourd'hui" : ecart === 1 ? "demain" : dateCourte(prochain, true)}
            </span>
          </div>
          {annuel && (
            <div ref={lesMois} role="group" aria-label={entree ? "Mois où l'argent arrive" : "Mois du prélèvement"} className={`${RANGEE} lg:grid-cols-12 ${entree ? "max-lg:hidden" : ""}`}>
              {MOIS.map((nomMois, i) => (
                <button
                  key={nomMois}
                  type="button"
                  aria-pressed={mois === i + 1}
                  aria-label={new Date(2026, i, 1).toLocaleDateString("fr-FR", { month: "long" })}
                  onMouseDown={GARDE_LE_FOCUS}
                  onClick={() => changer(setMois)(i + 1)}
                  className={`v4-appui squircle-sm v4-etiquette h-[38px] shrink-0 px-3 text-xs tracking-[0.08em] lg:px-0 ecran-bas:h-9 ${
                    mois === i + 1 ? "bg-v4-inverse text-v4-sur-inverse" : "bg-v4-carte"
                  }`}
                >
                  {nomMois}
                </button>
              ))}
            </div>
          )}
          <div ref={jours} role="group" aria-label={entree ? "Jour où l'argent arrive" : "Jour du prélèvement"} className={`${RANGEE} lg:grid-cols-16`}>
            {JOURS.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={jour === n}
                aria-label={`Le ${n}`}
                onMouseDown={GARDE_LE_FOCUS}
                onClick={() => changer(setJour)(n)}
                className={`v4-appui squircle-sm v4-chiffres h-[52px] w-[46px] shrink-0 text-xl font-extrabold [font-stretch:75%] lg:h-10 lg:w-auto lg:text-lg lg:ecran-bas:h-9 ${
                  jour === n ? "bg-v4-inverse text-v4-sur-inverse" : "bg-v4-carte"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Catégorie : pas pour un virement d'épargne ; en liste pour une entrée (avec le compte). */}
        {!epargne && !entree && (
          <div className="flex flex-col gap-1.5">
            <span className={`${ETIQUETTE} px-1 pt-1`}>Catégorie</span>
            <ChoixCategorie categories={categories} choisie={categorie} onChoisir={changer(setCategorie)} />
          </div>
        )}

        {!entree && grilleCompte}
      </div>

      {erreur && (
        <p role="alert" className="shrink-0 text-center text-sm font-semibold text-v4-depense-petit">
          {erreur}
        </p>
      )}

      <button
        type="submit"
        disabled={!pret}
        aria-busy={enCours && !fait}
        aria-live="polite"
        className={`v4-appui squircle flex h-[62px] shrink-0 items-center justify-between gap-3 px-6 disabled:opacity-40 ecran-bas:h-[52px] ${
          entree ? "bg-v4-entree text-[#141414]" : "bg-v4-inverse text-v4-sur-inverse"
        }`}
      >
        <span className="inline-flex items-center gap-2 text-[17px] font-semibold">
          {fait ? (
            "Enregistré ✓"
          ) : enCours ? (
            <>
              <Tourne />
              Enregistrement…
            </>
          ) : a ? (
            "Enregistrer"
          ) : (
            "Créer l'abonnement"
          )}
        </span>
        {montant > 0 && (
          <span
            className={`v4-chiffres text-[20px] font-extrabold whitespace-nowrap [font-stretch:75%] ${
              epargne || entree ? "" : "text-v4-depense"
            }`}
          >
            {entree ? "+" : "−"}
            {montantV4(montant).chiffres}&nbsp;€/{annuel ? "an" : "mois"}
          </span>
        )}
      </button>
    </form>
  );
}
