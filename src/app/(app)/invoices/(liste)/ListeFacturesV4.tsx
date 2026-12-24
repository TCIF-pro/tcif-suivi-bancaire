"use client";

import { useEffect, useRef, useState } from "react";
import { Feuille } from "@/components/v4/Feuille";
import {
  dateFacture,
  filtresFactures,
  montantSigne,
  motsFacture,
  resteAPayer,
  type FactureV4,
  type FiltreFactures,
} from "@/lib/factures-v4";
import { montantV4 } from "@/lib/montant-v4";
import { Trace } from "@/components/v4/Icone";
import { PastilleCompte } from "@/components/v4/PastilleCompte";
import {
  CARTE,
  CARTES,
  DOCUMENT,
  ENTETE,
  LIGNE,
  LIGNE_DEVIS,
  LIGNE_PLEINE,
  PAGE,
  PUCES,
  SENS,
  TABLEAU,
  VIGNETTE,
} from "./formes-v4";
import { BoutonActionFacture, Pastille } from "./PiecesFactureV4";
import { DetailFactureV4 } from "./DetailFactureV4";
import { FormulaireFactureV4 } from "./FeuilleFactureV4";
import { FormulaireImportV4 } from "./ImportFactureV4";

// Partie vivante de la page Factures V4 (FacturesV4.tsx) : le compte, la carte
// « À payer », l'import, Reçues / Envoyées, les filtres et la liste. Tout est
// déjà chargé : changer de compte, de sens ou de filtre trie sur place. Le
// compte choisi reste dans l'adresse (?compte=…), comme Abonnements.
// - téléphone (maquette « Factures ») : compte, carte noire et import côte à
//   côte, Reçues / Envoyées, filtres qui glissent, liste ;
// - 1 024 px (« PC Factures ») : titre et compte, carte noire avec le total,
//   grande zone d'import, sens et filtres sur une ligne, tableau.
// Détail (étape B) : feuille du bas sur téléphone, panneau qui glisse depuis
// la droite sur PC ; « Modifier » s'ouvre par-dessus. Sur PC, le tableau a
// aussi le bouton d'action de chaque ligne (« Je l'ai payée », « Devis
// accepté »…).
// Import (étape C) : la carte « Importer un PDF » ouvre le choix du fichier ;
// sur PC, on peut aussi y glisser le PDF. La feuille d'import demande
// Facture ou Devis, Reçue ou Envoyée ; une fois importée, la facture s'ouvre
// avec sa feuille Modifier par-dessus, préremplie.
// Anciennes adresses : /invoices/upload arrive ici avec
// ?importer=1 (la feuille d'import s'ouvre), /invoices/… avec ?facture=…
// (le détail).

const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

const ETIQUETTE = "v4-etiquette text-[10px] tracking-[0.12em]";
const TOUS = { id: "", nom: "Tous les comptes" };
const IMPORT = "M10 14V3.5M5.5 8L10 3.5 14.5 8M3.5 16.5h13";
const EVENEMENT_DETAIL = "v4:detail-facture";
const EVENEMENT_MODIFIER = "v4:modifier-facture";
const EVENEMENT_IMPORT = "v4:importer-facture";

/** « −64,20 € » rouge (reçue), « +650,00 € » vert (envoyée), gris pour un devis ; « — » tant qu'il manque. */
function Montant({ f, className = "" }: { f: FactureV4; className?: string }) {
  const valeur = montantSigne(f);
  const forme = `v4-chiffres v4-montant shrink-0 whitespace-nowrap font-extrabold tabular-nums [font-stretch:75%] ${className}`;
  if (valeur === null) {
    return (
      <span className={`${forme} text-v4-discret`}>
        —<span className="sr-only">montant à compléter</span>
      </span>
    );
  }
  const { signe, chiffres } = montantV4(valeur);
  const couleur = f.etat === "devis" ? "text-v4-discret" : f.envoyee ? "text-v4-entree-petit" : "text-v4-depense-petit";
  return (
    <span className={`${forme} ${couleur}`}>
      {signe}
      {chiffres}&nbsp;€
    </span>
  );
}

export function ListeFacturesV4({
  factures: toutes,
  comptes,
  categories,
  compteParDefaut,
  today,
  compteInitial,
  userId,
  demo = false,
  factureOuverte,
  importer = false,
}: {
  factures: FactureV4[];
  comptes: { id: string; nom: string }[];
  categories: { id: string; name: string }[];
  /** Le compte pris pour payer une facture qui n'en a pas (Pro). */
  compteParDefaut: { id: string; nom: string } | null;
  today: string;
  compteInitial?: string;
  /** Le dossier de la personne dans le stockage des PDF. */
  userId: string;
  /** Compte démo : le stockage refuse ses PDF, l'import le dit tout de suite. */
  demo?: boolean;
  /** ?facture=… : le détail à ouvrir à l'arrivée. */
  factureOuverte?: string;
  /** ?importer=1 : la feuille d'import s'ouvre à l'arrivée. */
  importer?: boolean;
}) {
  const arrivee = toutes.find((x) => x.id === factureOuverte) ?? null;
  const [compte, setCompte] = useState(comptes.some((c) => c.id === compteInitial) ? compteInitial! : "");
  const [envoyee, setEnvoyee] = useState(arrivee?.envoyee ?? false);
  const [filtre, setFiltre] = useState<FiltreFactures>("tout");
  const [choisi, setChoisi] = useState<FactureV4 | null>(arrivee);
  // La feuille Modifier : recréée à chaque ouverture.
  const [edite, setEdite] = useState<FactureV4 | null>(null);
  const [tour, setTour] = useState(0);
  // Le devis qui vient d'être accepté (la facture qui le remplace) ; la facture supprimée depuis Modifier.
  const [acceptee, setAcceptee] = useState<string | null>(null);
  const [supprimee, setSupprimee] = useState<string | null>(null);
  // Toujours la version à jour (après une action) ; après Supprimer, celle
  // gardée, le temps que la feuille se ferme.
  const detail = choisi && (toutes.find((x) => x.id === choisi.id) ?? choisi);
  // Import : le fichier choisi ; la feuille, recréée à chaque choix.
  const [fichier, setFichier] = useState<File | null>(null);
  const [tourImport, setTourImport] = useState(importer ? 1 : 0);
  const [survol, setSurvol] = useState(false);
  const choixFichier = useRef<HTMLInputElement>(null);
  // La facture importée : ouverte (détail et Modifier) dès qu'elle est dans la liste relue.
  const [importee, setImportee] = useState<string | null>(null);
  if (importee) {
    const f = toutes.find((x) => x.id === importee);
    if (f) {
      setImportee(null);
      setAcceptee(null);
      setSupprimee(null);
      setChoisi(f);
      setEdite(f);
      setTour((t) => t + 1);
    }
  }

  const tousLesComptes = compte === "";
  const duSens = toutes.filter((f) => f.envoyee === envoyee && (tousLesComptes || f.compteId === compte));
  const visibles = duSens.filter((f) => filtre === "tout" || f.etat === filtre);
  const reste = resteAPayer(duSens);
  const total = montantV4(reste.total);
  const mots = motsFacture(envoyee);

  // Les feuilles s'ouvrent une fois leur contenu en place.
  useEffect(() => {
    if (choisi) window.dispatchEvent(new Event(EVENEMENT_DETAIL));
  }, [choisi]);
  useEffect(() => {
    if (tour) window.dispatchEvent(new Event(EVENEMENT_MODIFIER));
  }, [tour]);
  useEffect(() => {
    if (tourImport) window.dispatchEvent(new Event(EVENEMENT_IMPORT));
  }, [tourImport]);

  // ?facture= et ?importer=1 ont servi : un retour sur la page ne rouvre rien.
  useEffect(() => {
    const adresse = new URL(window.location.href);
    if (!adresse.searchParams.has("facture") && !adresse.searchParams.has("importer")) return;
    adresse.searchParams.delete("facture");
    adresse.searchParams.delete("importer");
    window.history.replaceState(window.history.state, "", adresse);
  }, []);

  function ouvrirImport(f: File | null) {
    setFichier(f);
    setTourImport((t) => t + 1);
  }

  /** Importée : son onglet et tous ses états, pour la retrouver dans la liste sous la feuille. */
  function importeeLe(id: string, versLeClient: boolean) {
    setEnvoyee(versLeClient);
    setFiltre("tout");
    setImportee(id);
  }

  function ouvrirDetail(f: FactureV4) {
    setAcceptee(null);
    setSupprimee(null);
    setChoisi(f);
  }

  function ouvrirModifier(f: FactureV4) {
    setEdite(f);
    setTour((t) => t + 1);
  }

  /** Devis accepté depuis le détail : le détail montre la facture à payer qui le remplace. */
  function accepte(devis: FactureV4, id: string) {
    setAcceptee(id);
    if (choisi?.id === devis.id) setChoisi({ ...devis, id, etat: "a_payer" });
  }

  function choisirCompte(id: string) {
    setCompte(id);
    // Gardé pour le rechargement et le retour arrière, sans recharger la page.
    const adresse = new URL(window.location.href);
    if (id) adresse.searchParams.set("compte", id);
    else adresse.searchParams.delete("compte");
    window.history.replaceState(window.history.state, "", adresse);
  }

  /** Date, et compte quand tous les comptes sont affichés : « 05.12 · PERSO », « 05.12 · SANS COMPTE ». */
  const meta = (f: FactureV4) =>
    [f.date && dateFacture(f.date, today), tousLesComptes && (f.compte ?? "Sans compte")].filter(Boolean).join(" · ");

  const vide =
    duSens.length === 0
      ? `Aucune facture ${envoyee ? "envoyée" : "reçue"}${tousLesComptes ? " pour l'instant" : " sur ce compte"}.`
      : filtre === "a_payer"
        ? envoyee
          ? "Rien à encaisser."
          : "Rien à payer."
        : filtre === "payee"
          ? `Aucune facture ${envoyee ? "encaissée" : "payée"}.`
          : "Aucun devis en attente.";

  return (
    <div className={PAGE}>
      {/* Le compte ; sur PC, à côté du titre. */}
      <div className={ENTETE}>
        <div className="flex min-w-0 items-center gap-5">
          <div className="sr-only lg:not-sr-only lg:flex lg:flex-col lg:gap-1">
            <span className={`${ETIQUETTE} hidden text-v4-discret lg:block`}>Reçues et envoyées</span>
            <h1 className="lg:text-[32px] lg:leading-none lg:font-semibold lg:tracking-[-0.01em]">Factures</h1>
          </div>
          <PastilleCompte options={[TOUS, ...comptes]} valeur={compte} onChange={choisirCompte} />
        </div>
      </div>

      <div className={CARTES}>
        {/* Ce qui reste à payer (à encaisser pour les envoyées) : un appui montre ces factures. */}
        <button
          type="button"
          onClick={() => setFiltre("a_payer")}
          className={`v4-monte v4-appui ${CARTE} bg-v4-inverse text-v4-sur-inverse`}
          style={rang(0)}
        >
          <span className={`${ETIQUETTE} text-[11px] tracking-[0.14em] text-v4-discret-inverse`}>{mots.aPayer}</span>
          <span className="v4-chiffres text-[48px] leading-[0.9] lg:text-[64px]">{reste.nombre}</span>
          <span className={`${ETIQUETTE} text-v4-accent-inverse lg:hidden`}>
            {reste.nombre ? "Voir →" : envoyee ? "Tout est encaissé" : "Tout est payé"}
          </span>
          <span className="hidden text-[15px] text-v4-sur-inverse/75 lg:block">
            {reste.nombre ? (
              <>
                Total :{" "}
                <span className="v4-montant font-semibold text-v4-accent-inverse tabular-nums">
                  {total.signe}
                  {total.chiffres}&nbsp;€
                </span>
              </>
            ) : envoyee ? (
              "Tout est encaissé."
            ) : (
              "Tout est payé."
            )}
          </span>
        </button>

        {/* Importer : un appui choisit le fichier ; sur PC, on peut aussi l'y glisser. */}
        <button
          type="button"
          onClick={() => choixFichier.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setSurvol(true);
          }}
          onDragLeave={() => setSurvol(false)}
          onDrop={(e) => {
            e.preventDefault();
            setSurvol(false);
            const f = e.dataTransfer.files[0];
            if (f) ouvrirImport(f);
          }}
          className={`v4-monte v4-appui ${CARTE} items-start border-[1.5px] border-dashed lg:flex-row lg:items-center lg:justify-center lg:gap-4 lg:border-2 ${
            survol ? "border-v4-encre bg-v4-carte" : "border-v4-discret/60"
          }`}
          style={rang(1)}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-v4-inverse text-v4-sur-inverse lg:h-12 lg:w-12">
            <Trace d={IMPORT} epaisseur={2} taille={18} />
          </span>
          <span className="flex flex-col items-start gap-1 text-[15px] font-semibold lg:text-[18px]">
            <span className="lg:hidden">Importer un PDF</span>
            <span className="hidden lg:inline">{survol ? "Lâche le PDF ici" : "Glisse un PDF ici"}</span>
            <span className="hidden text-sm font-medium text-v4-discret lg:block">ou clique pour choisir un fichier</span>
          </span>
        </button>
        <input
          ref={choixFichier}
          type="file"
          accept="application/pdf,.pdf"
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            // Vidé : le même fichier, choisi une seconde fois, se rechoisit.
            e.target.value = "";
            if (f) ouvrirImport(f);
          }}
        />
      </div>

      <div className="v4-monte flex flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-4" style={rang(2)}>
        <div role="group" aria-label="Reçues ou envoyées" className={SENS}>
          {[false, true].map((e) => (
            <button
              key={String(e)}
              type="button"
              aria-pressed={e === envoyee}
              onClick={() => setEnvoyee(e)}
              className={`v4-appui squircle-sm h-[38px] text-sm font-semibold ${
                e === envoyee ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"
              }`}
            >
              {e ? "Envoyées" : "Reçues"}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Filtrer les factures" className={PUCES}>
          {filtresFactures(envoyee).map((f) => {
            const actif = f.id === filtre;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={actif}
                onClick={() => setFiltre(f.id)}
                className={`v4-appui squircle-sm h-[38px] shrink-0 border-[1.5px] px-3.5 text-[13px] font-semibold lg:px-4 lg:text-sm ${
                  actif
                    ? "border-transparent bg-v4-inverse text-v4-sur-inverse"
                    : f.id === "devis"
                      ? "border-dashed border-v4-discret/60"
                      : "border-transparent bg-v4-carte"
                }`}
              >
                {f.nom}
              </button>
            );
          })}
        </div>
      </div>

      {visibles.length === 0 ? (
        <p className="v4-monte v4-carte text-[15px] text-v4-discret" style={rang(3)}>
          {vide}
        </p>
      ) : (
        <>
          {/* Téléphone et fenêtre moyenne : la liste. */}
          <ul className="v4-monte flex flex-col gap-1.5 lg:hidden" style={rang(3)}>
            {visibles.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => ouvrirDetail(f)} className={`v4-appui ${LIGNE} ${f.etat === "devis" ? LIGNE_DEVIS : LIGNE_PLEINE}`}>
                  <span className={VIGNETTE}>
                    <Trace d={DOCUMENT} taille={16} />
                    <span className="v4-etiquette text-[8px] tracking-[0.1em] text-v4-discret">PDF</span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-[15px] font-semibold">{f.nom}</span>
                    {/* La date passe dessous si la place manque (petit téléphone, gros montant). */}
                    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                      <Pastille f={f} />
                      {meta(f) && <span className="v4-etiquette text-[10px] tracking-[0.08em] text-v4-discret">{meta(f)}</span>}
                    </span>
                  </span>
                  <Montant f={f} className="text-[19px]" />
                </button>
              </li>
            ))}
          </ul>

          {/* PC : le tableau. */}
          <div className={`v4-monte hidden lg:block ${TABLEAU}`} style={rang(3)}>
            <table className="w-full table-fixed border-collapse text-left">
              <thead className={`${ETIQUETTE} text-v4-discret`}>
                <tr className="[&>th]:px-1.5 [&>th]:pt-2.5 [&>th]:pb-3 [&>th]:font-normal">
                  <th scope="col" className="w-[52px]">
                    <span className="sr-only">Fichier</span>
                  </th>
                  <th scope="col">Nom</th>
                  {/* Sous 1 280 px, date, compte et état passent sous le nom : le nom garde sa place. */}
                  <th scope="col" className="hidden w-[84px] xl:table-cell">
                    Date
                  </th>
                  <th scope="col" className="hidden w-[13%] xl:table-cell">
                    Compte
                  </th>
                  <th scope="col" className="hidden w-[150px] xl:table-cell">
                    État
                  </th>
                  <th scope="col" className="w-[130px] text-right">
                    Montant
                  </th>
                  <th scope="col" className="w-[164px]">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((f) => (
                  <tr
                    key={f.id}
                    onClick={() => ouvrirDetail(f)}
                    className={`cursor-pointer [&>td]:h-[62px] [&>td]:border-t [&>td]:border-dashed [&>td]:border-v4-trait [&>td]:px-1.5 ${
                      detail?.id === f.id ? "[&>td]:bg-v4-tuile" : "hover:[&>td]:bg-v4-tuile/50"
                    }`}
                  >
                    <td>
                      <span className="squircle-sm flex h-10 w-9 items-center justify-center bg-v4-tuile">
                        <Trace d={DOCUMENT} taille={16} />
                      </span>
                    </td>
                    <td>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        {/* Le nom est le bouton (clavier, lecteur d'écran) ; un clic n'importe où sur la ligne suffit. */}
                        <button
                          type="button"
                          className="max-w-full truncate text-left text-[15px] font-semibold outline-offset-4 focus-visible:outline-2 focus-visible:outline-v4-accent"
                        >
                          {f.nom}
                        </button>
                        <span className="flex min-w-0 items-center gap-1.5 xl:hidden">
                          <Pastille f={f} />
                          {meta(f) && <span className={`${ETIQUETTE} truncate tracking-[0.08em] text-v4-discret`}>{meta(f)}</span>}
                        </span>
                      </span>
                    </td>
                    <td className="v4-etiquette hidden text-[12px] tracking-[0.04em] xl:table-cell">{f.date ? dateFacture(f.date, today) : "—"}</td>
                    <td className="hidden truncate text-sm text-v4-discret xl:table-cell">{f.compte ?? "Sans compte"}</td>
                    <td className="hidden xl:table-cell">
                      <Pastille f={f} className="px-2 py-1 text-[10px]" />
                    </td>
                    <td className="text-right">
                      <Montant f={f} className="text-[20px]" />
                    </td>
                    <td>
                      <span className="flex flex-col items-end">
                        <BoutonActionFacture f={f} onCompleter={() => ouvrirModifier(f)} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Le détail : feuille du bas sur téléphone, panneau à droite sur PC. */}
      <Feuille titre={detail?.etat === "devis" ? "Devis" : "Facture"} evenement={EVENEMENT_DETAIL} onFerme={() => setChoisi(null)} droite>
        {detail && (
          <DetailFactureV4
            key={detail.id}
            f={detail}
            today={today}
            compteParDefaut={compteParDefaut?.nom ?? null}
            vientDAccepter={acceptee === detail.id}
            supprimee={supprimee === detail.id}
            onModifier={() => ouvrirModifier(detail)}
            onAccepte={(id) => accepte(detail, id)}
          />
        )}
      </Feuille>

      <Feuille titre="Importer un PDF" evenement={EVENEMENT_IMPORT}>
        <FormulaireImportV4
          key={tourImport}
          fichier={fichier}
          userId={userId}
          demo={demo}
          envoyeeParDefaut={envoyee}
          onChoisirFichier={() => choixFichier.current?.click()}
          onImportee={importeeLe}
        />
      </Feuille>

      <Feuille titre={edite?.etat === "devis" ? "Modifier le devis" : "Modifier la facture"} evenement={EVENEMENT_MODIFIER}>
        {edite && (
          <FormulaireFactureV4
            key={tour}
            f={edite}
            categories={categories}
            comptes={comptes}
            compteParDefaut={compteParDefaut?.id ?? comptes[0]?.id ?? ""}
            onSupprimee={() => setSupprimee(edite.id)}
          />
        )}
      </Feuille>
    </div>
  );
}
