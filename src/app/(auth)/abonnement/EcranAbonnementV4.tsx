import Link from "next/link";
import { Feuille } from "@/components/v4/Feuille";
import { AVANTAGES, ecranAbonnementV4, ERREUR_PAIEMENT, FORMULE, type CasAbonnementV4, type DatesAbonnement } from "@/lib/abonnement-v4";
import { signOut } from "../../(app)/actions";
import { BoutonRelanceV4, BoutonRibV4 } from "../../(app)/settings/components/AbonnementV4";
import { SupprimerLeCompte } from "../../(app)/settings/components/SupprimerLeCompteV4";
import { BOUTON_ACCENT, BOUTON_NOIR, ECRAN_PLEIN, ERREUR, LIEN_BAS, MILIEU_ECRAN, rang } from "../formes-v4";

// L'écran d'abonnement TCIF de la V4 (chantier 9, étape C, maquette 18) : un
// seul écran pour les 7 cas (lib/abonnement-v4.ts, textes validés par Tom).
// Affiché par /abonnement et /abonnement-impaye aux comptes V4, et par
// l'aperçu /dev/abonnement (`apercu` : rien n'y réagit).
// Le bouton reste en bas de l'écran ; le reste défile au-dessus.

const LIEN = "v4-appui flex min-h-10 items-center text-sm text-v4-discret";

export function EcranAbonnementV4({
  cas,
  dates = {},
  depuis,
  erreur = false,
  apercu = false,
  className = "",
}: {
  cas: CasAbonnementV4;
  dates?: DatesAbonnement;
  /** La page affichée : GoCardless y revient. */
  depuis: "/abonnement" | "/abonnement-impaye";
  /** La page de paiement n'a pas pu s'ouvrir (`?erreur=abonnement`). */
  erreur?: boolean;
  apercu?: boolean;
  className?: string;
}) {
  const t = ecranAbonnementV4(cas, dates);

  return (
    <div className={`${ECRAN_PLEIN} ${className}`} inert={apercu}>
      <div className={MILIEU_ECRAN}>
        <span className="v4-monte v4-chiffres pt-4 text-[40px] ecran-bas:pt-1 sm:pt-0">TCIF</span>

        {t.encadre && (
          <p className="v4-monte squircle mt-3.5 bg-v4-depense-fond px-4 py-3.5 text-[15px] leading-snug text-v4-depense-petit" style={rang(1)}>
            <strong className="font-semibold">{t.encadre.gras}</strong> {t.encadre.suite}
          </p>
        )}

        <div className="v4-monte mt-3.5 flex flex-col gap-2" style={rang(1)}>
          <h1 className="text-[28px] font-semibold leading-tight ecran-bas:text-[24px]">{t.titre}</h1>
          {(t.phrase || t.date) && (
            <div className="flex flex-col gap-1 text-[15px] leading-snug text-v4-discret">
              {t.phrase && <p>{t.phrase}</p>}
              {t.date && <p>{t.date}</p>}
            </div>
          )}
        </div>

        {t.formule && (
          <>
            <div className="v4-monte v4-carte-noire mt-3.5 flex flex-col gap-2" style={rang(2)}>
              <span className="v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret-inverse">{FORMULE.etiquette}</span>
              <span className="v4-chiffres text-[64px] ecran-bas:text-[52px]">
                {FORMULE.prix}
                <span className="text-[28px] text-v4-discret-inverse">{FORMULE.unite}</span>
              </span>
              <span className="text-sm text-v4-discret-inverse">{FORMULE.phrase}</span>
            </div>
            <ul className="v4-monte v4-carte mt-3.5 flex flex-col gap-3 py-4" style={rang(3)}>
              {AVANTAGES.map((avantage) => (
                <li key={avantage} className="flex items-center gap-2.5 text-[15px] leading-snug">
                  <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-v4-entree text-white">
                    <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
                    </svg>
                  </span>
                  {avantage}
                </li>
              ))}
            </ul>
          </>
        )}

        {/* Toujours accessibles, même quand l'app ne l'est plus. */}
        {cas !== "signe" && (
          <div className="mt-6 flex flex-col items-center">
            <p className="flex flex-wrap justify-center gap-x-4">
              <Link href="/conditions" className={LIEN}>
                Conditions
              </Link>
              <Link href="/confidentialite" className={LIEN}>
                Confidentialité
              </Link>
              <a href="mailto:contact@tcif-pro.fr" className={LIEN}>
                Écrire au support
              </a>
            </p>
            <form action={signOut}>
              <button type="submit" className={LIEN}>
                Se déconnecter
              </button>
            </form>
            <Feuille titre="Supprimer mon compte" bouton="Supprimer mon compte" classeBouton={LIEN}>
              <SupprimerLeCompte />
            </Feuille>
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-2 pt-3">
        {erreur && (
          <p role="alert" className={`${ERREUR} text-center`}>
            {ERREUR_PAIEMENT}
          </p>
        )}
        {t.action === "rib" ? (
          <BoutonRibV4 depuis={depuis} className={BOUTON_ACCENT}>
            {t.bouton}
          </BoutonRibV4>
        ) : t.action === "relance" ? (
          <BoutonRelanceV4 className={BOUTON_ACCENT}>{t.bouton}</BoutonRelanceV4>
        ) : (
          <Link href="/dashboard" className={BOUTON_NOIR}>
            {t.bouton}
          </Link>
        )}
        {t.aide && <p className="text-center text-[13px] leading-snug text-v4-discret">{t.aide}</p>}
        {t.retour && (
          <Link href="/dashboard" className={LIEN_BAS}>
            {t.retour}
          </Link>
        )}
      </div>
    </div>
  );
}
