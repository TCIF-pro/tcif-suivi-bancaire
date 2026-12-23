"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Tourne } from "@/components/v4/Icone";
import { blocAbonnementV4, RESILIER, type DatesAbonnement, type EtatBlocAbonnement } from "@/lib/abonnement-v4";
import { relancerPrelevement, resilier, sAbonner, type EtatRelance } from "../abonnement-actions";

// Abonnement TCIF dans la V4 (chantier 9, étape C) : les boutons de l'écran
// d'abonnement et le bloc des Réglages (Mon compte). Mêmes actions que
// l'ancienne interface (abonnement-actions.ts), mêmes réponses.

/** Bouton d'envoi : il s'enfonce, puis tourne jusqu'à la réponse (avec `pendant` à la place du texte, s'il est donné). */
function Envoi({ className, pendant, children }: { className: string; pendant?: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-live="polite" className={className}>
      {pending && <Tourne />}
      {pending && pendant ? pendant : children}
    </button>
  );
}

/** Vers la page sécurisée de GoCardless (donner son RIB) ; retour sur `depuis`. */
export function BoutonRibV4({
  depuis,
  className,
  children,
}: {
  depuis: "/abonnement" | "/abonnement-impaye" | "/settings";
  className: string;
  children: React.ReactNode;
}) {
  return (
    <form action={sAbonner.bind(null, depuis)} className="flex flex-col">
      <Envoi className={className}>{children}</Envoi>
    </form>
  );
}

/** « Relancer le paiement » : la réponse de GoCardless s'affiche dessous. */
export function BoutonRelanceV4({ className, children }: { className: string; children: React.ReactNode }) {
  const [etat, relancer, enCours] = useActionState<EtatRelance>(relancerPrelevement, {});
  return (
    <form action={relancer} className="flex flex-col gap-2">
      <button type="submit" disabled={enCours} aria-live="polite" className={className}>
        {enCours && <Tourne />}
        {children}
      </button>
      {etat.message && (
        <p role="status" className={`text-center text-sm leading-snug ${etat.ok ? "text-v4-encre" : "font-semibold text-v4-depense-petit"}`}>
          {etat.message}
        </p>
      )}
    </form>
  );
}

const BOUTON =
  "v4-appui squircle-sm flex h-12 w-full items-center justify-center gap-2 bg-v4-inverse px-4 text-[15px] font-semibold text-v4-sur-inverse disabled:opacity-40";

/** Le bloc « Abonnement TCIF » de Mon compte. */
export function BlocAbonnementV4({ etat, dates }: { etat: EtatBlocAbonnement; dates: DatesAbonnement }) {
  const t = blocAbonnementV4(etat, dates);
  const [confirmer, setConfirmer] = useState(false);

  return (
    <section className="squircle-sm flex flex-col gap-3 bg-v4-carte p-4">
      <h3 className="v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret">Abonnement TCIF</h3>
      <div className="flex flex-col gap-1 text-[15px] leading-snug">
        <p>{t.texte}</p>
        {t.date && <p className="text-v4-discret">{t.date}</p>}
      </div>
      {t.action === "rib" && (
        <BoutonRibV4 depuis="/settings" className={BOUTON}>
          {t.bouton}
        </BoutonRibV4>
      )}
      {t.action === "relance" && <BoutonRelanceV4 className={BOUTON}>{t.bouton}</BoutonRelanceV4>}
      {t.aide && <p className="text-[13px] leading-snug text-v4-discret">{t.aide}</p>}

      {/* Résilier : un premier appui montre ce qui se passe, le second résilie. */}
      {t.resiliable &&
        (confirmer ? (
          <form action={resilier} className="flex flex-col gap-2 border-t border-dashed border-v4-trait pt-3">
            <p className="text-[13px] leading-snug">{RESILIER.phrase}</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setConfirmer(false)} className="v4-appui squircle-sm h-11 bg-v4-tuile text-sm font-semibold">
                Annuler
              </button>
              <Envoi
                pendant="Résiliation…"
                className="v4-appui squircle-sm flex h-11 items-center justify-center gap-2 bg-v4-depense text-sm font-semibold text-[#141414] disabled:opacity-40"
              >
                {RESILIER.bouton}
              </Envoi>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmer(true)}
            className="v4-appui flex min-h-10 items-center self-start text-sm font-semibold text-v4-depense-petit"
          >
            {RESILIER.ligne}
          </button>
        ))}
    </section>
  );
}
