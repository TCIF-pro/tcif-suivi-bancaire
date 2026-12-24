"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useFermerFeuille } from "@/components/v4/Feuille";
import { Tourne, Trace } from "@/components/v4/Icone";
import { createClient } from "@/lib/supabase/client";
import { TAILLE_MAX_PDF, TAILLE_MAX_PDF_MO } from "@/lib/pdf/limites";
import { GARDE_LE_FOCUS } from "../../components/ChampsV4";
import { enregistrerFactureImportee } from "../actions";
import { DOCUMENT, VIGNETTE } from "./formes-v4";

// Feuille « Importer un PDF » de la V4 (chantier 7, étape C) : le fichier
// choisi (ou glissé sur PC), Facture ou Devis, Reçue ou Envoyée (l'onglet
// affiché est proposé), puis « Importer ». Ensuite la page ouvre la facture
// et sa feuille Modifier, préremplie avec ce que le PDF a donné
// (ListeFacturesV4.tsx). L'envoi se fait en deux temps, pour contourner la
// limite de Vercel (tout envoi de plus de 4,5 Mo vers le serveur est refusé) :
// le navigateur dépose le PDF dans le stockage (avec la session : les règles
// d'accès du stockage s'appliquent), puis le serveur le lit et crée la
// facture « à payer » ; un devis ne touche jamais le solde.

// Messages associés aux codes d'erreur. Ils disent ce qui s'est passé ET quoi
// faire, jamais juste « une erreur est survenue ».
const MESSAGES_ERREUR: Record<string, string> = {
  session:
    "Ta session a expiré pendant l'envoi. Reconnecte-toi, puis retente l'import.",
  "fichier-vide": "Aucun fichier reçu. Choisis un PDF avant de valider.",
  "trop-lourd": `Ce PDF dépasse ${TAILLE_MAX_PDF_MO} Mo. Compresse-le ou choisis une version plus légère.`,
  "pas-un-pdf": "Ce fichier n'est pas un PDF. Choisis un fichier .pdf.",
  demo: "L'envoi de fichiers est indisponible dans le compte de démonstration.",
  storage: "Le PDF n'a pas pu être envoyé. Vérifie ta connexion, puis retente.",
  enregistrement: "La facture n'a pas pu être créée. Retente dans un instant.",
};

const MESSAGE_PAR_DEFAUT =
  "L'import a échoué. Retente, et préviens-moi si ça se reproduit.";

// Traduit un refus du stockage en code d'erreur. Les codes viennent de l'API
// Storage de Supabase : EntityTooLarge et InvalidMimeType correspondent aux
// règles posées par la migration 0020.
function codeErreurStockage(erreur: { code?: string; statusCode?: string }): string {
  if (erreur.code === "EntityTooLarge" || erreur.statusCode === "413") return "trop-lourd";
  if (erreur.code === "InvalidMimeType" || erreur.statusCode === "415") return "pas-un-pdf";
  return "storage";
}

const ENREGISTRE_MS = 600;
const GROUPE = "squircle-sm grid grid-cols-2 gap-1 bg-v4-carte p-1";

/** Le problème du fichier, vu avant l'envoi : inutile d'envoyer 20 Mo pour s'entendre dire que c'est trop lourd. */
function probleme(fichier: File): string | null {
  if (fichier.size === 0) return "fichier-vide";
  if (fichier.type !== "application/pdf" && !fichier.name.toLowerCase().endsWith(".pdf")) return "pas-un-pdf";
  return fichier.size > TAILLE_MAX_PDF ? "trop-lourd" : null;
}

const poids = (octets: number) =>
  octets < 1024 * 1024 ? `${Math.max(1, Math.round(octets / 1024))} Ko` : `${(octets / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;

function Bascule<T extends string>({
  nom,
  choix,
  valeur,
  onChange,
}: {
  nom: string;
  choix: [T, string][];
  valeur: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={nom} className={GROUPE}>
      {choix.map(([id, texte]) => (
        <button
          key={id}
          type="button"
          aria-pressed={valeur === id}
          onMouseDown={GARDE_LE_FOCUS}
          onClick={() => onChange(id)}
          className={`v4-appui squircle-sm h-[42px] text-[15px] font-semibold ecran-bas:h-9 ${
            valeur === id ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"
          }`}
        >
          {texte}
        </button>
      ))}
    </div>
  );
}

export function FormulaireImportV4({
  fichier,
  userId,
  demo = false,
  envoyeeParDefaut,
  onChoisirFichier,
  onImportee,
}: {
  fichier: File | null;
  userId: string;
  demo?: boolean;
  envoyeeParDefaut: boolean;
  onChoisirFichier: () => void;
  onImportee: (id: string, envoyee: boolean) => void;
}) {
  const fermer = useFermerFeuille();
  const [type, setType] = useState<"facture" | "devis">("facture");
  const [sens, setSens] = useState<"received" | "sent">(envoyeeParDefaut ? "sent" : "received");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const [fait, setFait] = useState(false);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);

  const refus = fichier && probleme(fichier);
  const message = refus ?? erreur;
  const occupe = enCours || fait;

  useEffect(() => {
    const m = minuterie;
    return () => clearTimeout(m.current);
  }, []);

  function envoyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!fichier || refus || occupe) return;
    // Compte démo, ouvert à tous : le stockage refuse ses fichiers (0017).
    if (demo) return setErreur("demo");
    setErreur(null);
    demarrer(async () => {
      try {
        // Le dossier = l'id de la personne (règles d'accès du stockage) ; l'uuid deviendra l'id de la facture.
        const chemin = `${userId}/${crypto.randomUUID()}.pdf`;
        const { error } = await createClient()
          .storage.from("invoices")
          // Type forcé : certains téléphones n'en annoncent aucun, et le stockage refuserait un vrai PDF.
          .upload(chemin, fichier, { contentType: "application/pdf" });
        if (error) {
          console.error("[factures-v4] envoi vers le stockage refusé", error);
          return setErreur(codeErreurStockage(error));
        }
        const r = await enregistrerFactureImportee({ chemin, nomFichier: fichier.name, docType: type, direction: sens });
        if ("erreur" in r) return setErreur(r.erreur);
        setFait(true);
        minuterie.current = setTimeout(() => {
          fermer();
          onImportee(r.id, sens === "sent");
        }, ENREGISTRE_MS);
      } catch (cause) {
        // Réseau coupé en plein envoi, par exemple.
        console.error("[factures-v4] import interrompu", cause);
        setErreur("storage");
      }
    });
  }

  // Entrée sur la feuille (le focus y est à l'ouverture) : importe.
  function auClavier(e: React.KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Enter" || e.defaultPrevented || e.target !== e.currentTarget) return;
    e.preventDefault();
    e.currentTarget.requestSubmit();
  }

  return (
    <form
      onSubmit={envoyer}
      onKeyDown={auClavier}
      tabIndex={-1}
      data-focus-initial
      className="flex min-h-0 flex-col gap-2.5 outline-none ecran-bas:gap-2"
    >
      <div className="-mx-4 -my-1 flex min-h-0 flex-col gap-2.5 overflow-y-auto px-4 py-1 ecran-bas:gap-2 [&>*]:shrink-0">
        {fichier ? (
          <div className="squircle-sm flex items-center gap-3 bg-v4-carte py-2 pr-3 pl-2.5">
            <span className={VIGNETTE}>
              <Trace d={DOCUMENT} taille={16} />
              <span className="v4-etiquette text-[8px] tracking-[0.1em] text-v4-discret">PDF</span>
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate text-[15px] font-semibold">{fichier.name}</span>
              <span className="v4-etiquette text-[10px] tracking-[0.08em] text-v4-discret">{poids(fichier.size)}</span>
            </span>
            <button
              type="button"
              onClick={onChoisirFichier}
              disabled={occupe}
              className="v4-appui squircle-sm h-10 shrink-0 bg-v4-tuile px-3.5 text-sm font-semibold disabled:opacity-40"
            >
              Changer
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onChoisirFichier}
            className="v4-appui squircle flex h-28 flex-col items-center justify-center gap-2 border-[1.5px] border-dashed border-v4-discret/60 text-[15px] font-semibold"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-v4-inverse text-v4-sur-inverse">
              <Trace d="M10 14V3.5M5.5 8L10 3.5 14.5 8M3.5 16.5h13" epaisseur={2} taille={18} />
            </span>
            Choisir un PDF
          </button>
        )}

        <Bascule
          nom="Facture ou devis"
          choix={[
            ["facture", "Facture"],
            ["devis", "Devis"],
          ]}
          valeur={type}
          onChange={setType}
        />
        <Bascule
          nom="Reçue ou envoyée"
          choix={[
            ["received", "Reçue"],
            ["sent", "Envoyée"],
          ]}
          valeur={sens}
          onChange={setSens}
        />
        <p className="px-1 text-sm text-v4-discret">
          {type === "devis"
            ? "Un devis ne touche pas ton compte."
            : sens === "sent"
              ? "Elle arrive « À encaisser » ; ton compte ne bouge qu'une fois encaissée."
              : "Elle arrive « À payer » ; ton compte ne bouge qu'une fois payée."}
        </p>
      </div>

      {message && (
        <p role="alert" className="shrink-0 text-center text-sm font-semibold text-v4-depense-petit">
          {MESSAGES_ERREUR[message] ?? MESSAGE_PAR_DEFAUT}
        </p>
      )}

      <button
        type="submit"
        disabled={!fichier || Boolean(refus)}
        aria-busy={enCours && !fait}
        aria-live="polite"
        className="v4-appui squircle inline-flex h-[62px] shrink-0 items-center justify-center gap-2 bg-v4-inverse px-5 text-[17px] font-semibold text-v4-sur-inverse disabled:opacity-40 ecran-bas:h-[52px]"
      >
        {fait ? (
          "Importé ✓"
        ) : enCours ? (
          <>
            <Tourne />
            Importation…
          </>
        ) : (
          "Importer"
        )}
      </button>
    </form>
  );
}
