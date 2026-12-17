import { jourAParis } from "@/lib/dates";
import { formatHeure, formatJourMois } from "@/lib/format";
import { choisirCompte, LIEN_RACCOURCI, type CompteCandidat } from "@/lib/apple-pay/regles";
import { changerCompteCarte } from "../apple-pay-actions";
import { DesactiverApplePay, InstallationApplePay } from "./InstallationApplePay";

// Réglages → « Apple Pay automatique » (V4, chantier 1). Affichée seulement
// aux comptes qui portent le marqueur `apple_pay` (voir lib/auth/roles.ts).
export function ApplePaySection({
  installe,
  dernierAchat,
  cartes,
  comptes,
}: {
  installe: boolean;
  dernierAchat: string | null;
  cartes: { id: string; nom: string; account_id: string | null }[];
  /** Tous les comptes, masqués compris, dans l'ordre de création. */
  comptes: CompteCandidat[];
}) {
  const courants = comptes.filter((c) => c.kind === "checking");
  const parDefaut = comptes.find((c) => c.id === choisirCompte(null, comptes))?.name;

  return (
    <section
      id="apple-pay"
      className="flex max-w-md flex-col rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="flex items-center gap-2">
        <h2 className="font-display text-base font-bold text-foreground">
          Apple Pay automatique
        </h2>
        {installe && (
          <span className="rounded-full bg-positive-bg px-2 py-0.5 text-xs font-semibold text-positive">
            Actif
          </span>
        )}
      </div>

      {installe ? (
        <p className="mt-1 text-sm text-muted">
          {dernierAchat
            ? `Dernier achat reçu : ${
                jourAParis(dernierAchat) === jourAParis()
                  ? "aujourd'hui"
                  : `le ${formatJourMois(dernierAchat)}`
              } à ${formatHeure(dernierAchat)}`
            : "En attente du premier achat : paie quelque chose avec Apple Pay, même un café."}
        </p>
      ) : (
        <p className="mt-1 text-sm text-muted">
          Tes achats Apple Pay arrivent tout seuls dans TCIF. 2 minutes, une seule fois, sur
          ton iPhone.
        </p>
      )}

      <InstallationApplePay installe={installe} lien={LIEN_RACCOURCI} />

      {installe && (
        <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5">
          <p className="text-sm font-medium text-foreground">Mes cartes</p>
          {cartes.length === 0 ? (
            <p className="text-sm text-muted">
              Tes cartes apparaissent ici après leur premier achat.
            </p>
          ) : (
            cartes.map((carte) => (
              <form
                key={carte.id}
                action={changerCompteCarte.bind(null, carte.id)}
                className="flex flex-wrap items-end gap-2"
              >
                <label className="flex min-w-40 flex-1 flex-col gap-1">
                  <span className="text-xs font-medium text-muted">{carte.nom}</span>
                  <select
                    name="account_id"
                    defaultValue={carte.account_id ?? ""}
                    className="rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                  >
                    <option value="">Par défaut ({parDefaut ?? "aucun compte"})</option>
                    {courants.map((compte) => (
                      <option key={compte.id} value={compte.id}>
                        {compte.name}
                        {compte.is_archived ? " (masqué)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="inline-flex h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
                >
                  Enregistrer
                </button>
              </form>
            ))
          )}
        </div>
      )}

      {installe && (
        <div className="mt-6 border-t border-border pt-5">
          <DesactiverApplePay />
        </div>
      )}
    </section>
  );
}
