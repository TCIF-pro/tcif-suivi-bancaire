"use client";

import { useState } from "react";
import { creerCleApplePay, desactiverApplePay } from "../apple-pay-actions";

// Noms vus sur iOS 27.2.1 : l'automatisation fait partie du raccourci, et
// elle arrive éteinte quand on l'installe par le lien.
const ETAPES = [
  {
    titre: "Ouvre le raccourci",
    texte: "Ouvre « Ajouter à TCIF » dans l'app Raccourcis. Son automatisation arrive éteinte.",
  },
  {
    titre: "Allume l'automatisation",
    texte:
      "Sur la ligne « Lorsque N'importe quelle carte est présentée », touche la flèche ronde à droite. Allume « Automatisation », laisse « Notifier » éteint.",
  },
  {
    titre: "Autorise TCIF",
    texte:
      "Touche ⓘ, puis « Confidentialité » : « Autoriser l'exécution en mode verrouillé » doit être activé. Puis lance le raccourci une fois à la main : iOS demande de se connecter à app.tcif-pro.fr, puis d'envoyer des notifications. Touche « Autoriser » les deux fois. TCIF répond « Montant manquant » : c'est normal, c'était un essai. C'est tout.",
  },
];

// Les étapes d'installation et le bouton qui crée la clé. Rendu à la même
// place avant et après l'installation : quand la page se met à jour (section
// « Actif »), la clé ou le message « copiée » restent affichés.
export function InstallationApplePay({ installe, lien }: { installe: boolean; lien: string }) {
  const [ouvert, setOuvert] = useState(!installe);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState(false);
  const [cle, setCle] = useState<string | null>(null);
  const [copiee, setCopiee] = useState(false);

  // « Désactiver » sur cette même page : la clé affichée ne marche plus, on
  // l'oublie.
  const [etaitInstalle, setEtaitInstalle] = useState(installe);
  if (etaitInstalle !== installe) {
    setEtaitInstalle(installe);
    if (!installe) {
      setCle(null);
      setCopiee(false);
    }
  }

  async function installer() {
    setEnCours(true);
    setErreur(false);
    const demande = creerCleApplePay();

    // Safari n'autorise la copie que pendant l'appui : on lui confie tout de
    // suite une copie « à venir », remplie quand le serveur répond.
    let copie = false;
    try {
      if (typeof ClipboardItem !== "undefined") {
        const texte = demande.then((r) => {
          if ("erreur" in r) throw new Error("clé non créée");
          return new Blob([r.cle], { type: "text/plain" });
        });
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": texte })]);
        copie = true;
      }
    } catch {
      // Copie refusée : on retente ci-dessous, sinon la clé s'affiche.
    }

    const resultat = await demande;
    setEnCours(false);
    if ("erreur" in resultat) {
      setErreur(true);
      return;
    }
    if (!copie) {
      try {
        await navigator.clipboard.writeText(resultat.cle);
        copie = true;
      } catch {
        // La clé reste affichée, avec son bouton « Copier ».
      }
    }
    setCle(resultat.cle);
    setCopiee(copie);
    if (copie && lien) window.location.href = lien;
  }

  async function copierAMain() {
    if (!cle) return;
    try {
      await navigator.clipboard.writeText(cle);
      setCopiee(true);
    } catch {
      // Rien de plus à faire : la clé est sous ses yeux, sélectionnable.
    }
  }

  if (!ouvert) {
    return (
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="mt-4 self-start inline-flex h-11 items-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground transition-colors hover:border-accent"
      >
        {installe ? "Revoir l'installation" : "Installer"}
      </button>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-4">
      <ol className="flex flex-col gap-4">
        <li className="flex gap-3">
          <Numero n={1} />
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-foreground">
              Copie ta clé et installe le raccourci
            </p>
            <p className="text-sm text-muted">
              Un appui : ta clé est copiée, et l&apos;iPhone ouvre le raccourci « Ajouter à
              TCIF ». Ajoute-le, et colle ta clé quand il te la demande.
            </p>
            <p className="text-sm text-muted">
              Si l&apos;iPhone propose de remplacer « Ajouter à TCIF », choisis « Remplacer » :
              l&apos;ancien avait l&apos;ancienne clé.
            </p>
            {/* Une clé existe, et ce n'est pas celle qu'on vient de créer. */}
            {installe && !cle && (
              <p className="text-sm font-medium text-warning">
                L&apos;ancienne clé arrête de marcher : colle la nouvelle dans le raccourci.
              </p>
            )}
            <button
              type="button"
              onClick={installer}
              disabled={enCours}
              className="self-start inline-flex h-12 items-center justify-center rounded-xl bg-accent px-5 font-bold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {enCours ? "Un instant…" : "Copier ma clé et installer le raccourci"}
            </button>

            {erreur && (
              <p role="alert" className="text-sm font-medium text-danger">
                La clé n&apos;a pas pu être créée. Retente dans un instant.
              </p>
            )}
            {cle && copiee && (
              <p role="status" className="text-sm font-medium text-foreground">
                Clé copiée.
                {!lien && " Le raccourci « Ajouter à TCIF » n'est pas encore disponible."}
              </p>
            )}
            {cle && !copiee && (
              <div role="status" className="flex flex-col gap-2">
                <p className="text-sm text-foreground">
                  Ta clé n&apos;a pas pu être copiée toute seule. La voici, elle ne sera plus
                  affichée :
                </p>
                <code className="break-all rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground select-all">
                  {cle}
                </code>
                <button
                  type="button"
                  onClick={copierAMain}
                  className="self-start inline-flex h-11 items-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground transition-colors hover:border-accent"
                >
                  Copier
                </button>
              </div>
            )}
          </div>
        </li>

        {ETAPES.map((etape, i) => (
          <li key={etape.titre} className="flex gap-3">
            <Numero n={i + 2} />
            <div>
              <p className="text-sm font-semibold text-foreground">{etape.titre}</p>
              <p className="mt-1 text-sm text-muted">{etape.texte}</p>
            </div>
          </li>
        ))}
      </ol>

      <p className="rounded-xl bg-background px-4 py-3 text-sm text-muted">
        Si un achat ne peut pas être ajouté (montant illisible, autre devise, pas de
        réseau…), ton iPhone t&apos;affiche pourquoi : ajoute-le alors à la main.
      </p>
    </div>
  );
}

function Numero({ n }: { n: number }) {
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-on-accent">
      {n}
    </span>
  );
}

export function DesactiverApplePay() {
  return (
    <form
      action={desactiverApplePay}
      onSubmit={(event) => {
        if (
          !confirm(
            "Désactiver Apple Pay automatique ? Tes prochains achats ne seront plus ajoutés tout seuls. Ceux déjà ajoutés restent.",
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <button
        type="submit"
        className="inline-flex h-11 items-center rounded-xl border border-danger px-4 text-sm font-semibold text-danger transition-colors hover:bg-danger-bg"
      >
        Désactiver
      </button>
    </form>
  );
}
