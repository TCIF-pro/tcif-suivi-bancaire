"use client";

import { useState } from "react";
import { Tourne, Trace } from "@/components/v4/Icone";
import { EtapesInstallation } from "../../components/installation/EtapesInstallation";
import { useNotificationsAppareil } from "./NotificationsAppareil";

// Rappel de la page Apple Pay, juste après l'étape 4 (demande de Tom du
// 26/12/2026) : sur un appareil pas encore inscrit aux notifications,
// « Reçois une notif après chaque achat ». Mêmes gestes que la ligne « Sur cet
// appareil » des Réglages (useNotificationsAppareil). Juste activé : « Tester »
// reste là ; à la visite suivante, le rappel n'apparaît plus. Rien quand le
// navigateur ne les gère pas ou qu'elles ne sont pas disponibles.

const CLOCHE = "M5.5 13.5V9a4.5 4.5 0 0 1 9 0v4.5l1.5 1.5H4zM8.5 17h3";
const BOUTON = "v4-appui squircle-sm inline-flex h-11 items-center justify-center gap-1.5 self-start px-5 text-sm font-semibold disabled:opacity-50";

export function RappelNotifications({ style }: { style?: React.CSSProperties }) {
  const { etat, enCours, message, activer, tester } = useNotificationsAppareil();
  const [activeIci, setActiveIci] = useState(false);
  if (!(etat === "a-activer" || etat === "a-installer" || etat === "refuse" || (etat === "active" && activeIci))) return null;

  return (
    <section aria-labelledby="rappel-notif" aria-live="polite" className="v4-monte squircle flex flex-col gap-3 bg-v4-carte p-4" style={style}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="squircle-sm flex h-8 w-8 shrink-0 items-center justify-center bg-v4-tuile">
          <Trace d={CLOCHE} taille={18} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h2 id="rappel-notif" className="text-base font-semibold">
            Reçois une notif après chaque achat
          </h2>
          <p className="text-sm leading-snug text-v4-discret">
            {etat === "a-installer"
              ? "Sur iPhone, les notifications passent par l'app : installe-la d'abord sur ton écran d'accueil."
              : etat === "refuse"
                ? "Refusées pour TCIF : autorise-les dans les réglages de l'appareil ou du navigateur."
                : etat === "active"
                  ? "Activées ✓"
                  : "« −23,40 € · Supermarché » et ce qu'il te reste, sur cet appareil."}
          </p>
        </div>
      </div>

      {etat === "a-installer" && (
        <div className="flex flex-col gap-2 pl-11">
          <EtapesInstallation systeme="ios" />
          <p className="text-sm leading-snug text-v4-discret">Puis ouvre TCIF depuis l&apos;écran d&apos;accueil et reviens ici.</p>
        </div>
      )}
      {etat === "a-activer" && (
        <button
          type="button"
          // Noté avant : sinon, entre « activée » et la fin du geste, le rappel disparaîtrait un instant.
          onClick={() => {
            setActiveIci(true);
            activer();
          }}
          disabled={enCours}
          className={`${BOUTON} ml-11 bg-v4-inverse text-v4-sur-inverse`}
        >
          {enCours && <Tourne taille={14} />}
          Activer
        </button>
      )}
      {etat === "active" && (
        <button type="button" onClick={tester} disabled={enCours} className={`${BOUTON} ml-11 bg-v4-tuile`}>
          {enCours && <Tourne taille={14} />}
          Tester
        </button>
      )}
      {message && <p className="pl-11 text-[13px] text-v4-discret">{message}</p>}
    </section>
  );
}
