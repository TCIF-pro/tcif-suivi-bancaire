"use client";

import { useState } from "react";
import { montantV4, type SensMontant } from "@/lib/montant-v4";
import { courbeDe, DUREES, type Courbe, type Duree, type SerieSoldes } from "@/lib/operations-v4";

// La courbe de l'argent sur le compte (chantier 5, étape B, maquettes
// « Opérations » et « PC 2 »). Les soldes jour par jour viennent du serveur
// (lib/operations-v4.ts) ; ici, on choisit la durée et le jour regardé.
// Trait plein = passé, pointillés = prévu (1M du mois en cours seulement).
// On glisse le doigt ou la souris pour lire un jour ; au clavier, ← →.
// Remontée à chaque mois (key) : les flèches ‹ › la remettent sur 1M.

const LARGEUR = 1000;
const HAUTEUR = 100;

const NOMS_DUREE: Record<Duree, string> = {
  "1S": "sur 1 semaine",
  "1M": "",
  "3M": "sur 3 mois",
  "1A": "sur 1 an",
  TOUT: "depuis le début",
};

// Textes de 10 px : les nuances foncées des petits montants.
const COULEURS: Record<SensMontant, string> = {
  depense: "text-v4-depense-petit",
  entree: "text-v4-entree-petit",
  solde: "text-v4-encre",
  zero: "text-v4-discret",
};

const dateUTC = (date: string) => new Date(`${date}T00:00:00Z`);
const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...options });
const JOUR = format({ weekday: "short", day: "numeric", month: "short" });
const JOUR_ANNEE = format({ weekday: "short", day: "numeric", month: "short", year: "numeric" });
const COURT = format({ day: "numeric", month: "short" });
const COURT_ANNEE = format({ day: "numeric", month: "short", year: "2-digit" });
const MOIS = format({ month: "long" });

function euros(valeur: number, { plus = true } = {}) {
  const { signe, chiffres } = montantV4(valeur);
  return `${plus || signe !== "+" ? signe : ""}${chiffres} €`;
}

/** Le tracé : départ au bord gauche, un point au milieu de chaque colonne, fin au bord droit. */
function traces(c: Courbe) {
  const n = c.points.length;
  const valeurs = [c.avant, ...c.points.map((p) => p.solde)];
  let haut = Math.max(...valeurs);
  let bas = Math.min(...valeurs);
  // La hauteur vaut au moins 10 % du plus grand solde, et jamais moins de
  // 50 € ; la courbe y est centrée : une petite variation reste petite
  // (retour de Tom). Une grande variation garde toute la hauteur.
  const manque = Math.max(50, Math.max(Math.abs(haut), Math.abs(bas)) * 0.1) - (haut - bas);
  if (manque > 0) {
    haut += manque / 2;
    bas -= manque / 2;
  }
  const marge = haut - bas;
  const min = bas - marge * 0.12;
  const max = haut + marge * 0.1;
  const y = (v: number) => (HAUTEUR - ((v - min) / (max - min)) * HAUTEUR).toFixed(1);
  const x = (k: number) => (((k + 0.5) / n) * LARGEUR).toFixed(1);
  const dp = c.dernierPasse;
  const fin = c.points[n - 1].solde;

  let passe = `M0 ${y(c.avant)}`;
  for (let k = 0; k <= dp; k++) passe += ` L${x(k)} ${y(c.points[k].solde)}`;
  let futur = "";
  if (dp < n - 1) {
    futur = `M${x(dp)} ${y(c.points[dp].solde)}`;
    for (let k = dp + 1; k < n; k++) futur += ` L${x(k)} ${y(c.points[k].solde)}`;
    futur += ` L${LARGEUR} ${y(fin)}`;
  } else {
    passe += ` L${LARGEUR} ${y(fin)}`;
  }
  const finAire = dp < n - 1 ? x(dp) : String(LARGEUR);
  return {
    passe,
    futur,
    aire: `${passe} L${finAire} ${HAUTEUR} L0 ${HAUTEUR} Z`,
    /** Position d'un point, en % de la zone. */
    position: (k: number) => ({
      left: `${((k + 0.5) / n) * 100}%`,
      bottom: `${100 - (Number(y(c.points[k].solde)) / HAUTEUR) * 100}%`,
    }),
  };
}

export function CourbeV4({ serie, mois, today }: { serie: SerieSoldes | null; mois: string; today: string }) {
  const [duree, setDuree] = useState<Duree>("1M");
  const [choisi, setChoisi] = useState<number | null>(null);
  const c = serie && courbeDe(serie, duree, mois, today);

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Durée de la courbe" className="squircle-sm flex gap-0.5 bg-v4-tuile p-[3px]">
        {DUREES.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === duree}
            onClick={() => {
              setDuree(d);
              setChoisi(null);
            }}
            className={`squircle-sm h-8 flex-1 font-[family-name:var(--font-geist-mono)] text-xs font-medium tracking-[0.06em] transition-colors ${
              d === duree ? "bg-v4-inverse text-v4-sur-inverse" : "text-v4-discret"
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      {c ? (
        <Trace key={duree} c={c} duree={duree} mois={mois} today={today} choisi={choisi} setChoisi={setChoisi} />
      ) : (
        <p className="py-4 text-sm text-v4-discret">
          {serie
            ? `Pas de courbe avant le ${format({ day: "numeric", month: "long", year: "numeric" }).format(dateUTC(serie.debut))}, date de départ du compte.`
            : "Courbe indisponible pour l'instant."}
        </p>
      )}
    </div>
  );
}

function Trace({
  c,
  duree,
  mois,
  today,
  choisi,
  setChoisi,
}: {
  c: Courbe;
  duree: Duree;
  mois: string;
  today: string;
  choisi: number | null;
  setChoisi: (k: number) => void;
}) {
  const n = c.points.length;
  const k = choisi !== null && choisi < n ? choisi : c.dernierPasse;
  const point = c.points[k];
  const { passe, futur, aire, position } = traces(c);
  const anneeEnCours = today.slice(0, 4);

  const jour =
    (point.date.slice(0, 4) === anneeEnCours ? JOUR : JOUR_ANNEE).format(dateUTC(point.date)) +
    (point.date === today ? " · aujourd'hui" : "");
  const mouvement =
    point.mouvement === 0
      ? "Aucun mouvement"
      : `${euros(point.mouvement)} ${c.semaine ? "cette semaine" : "ce jour"}${point.prevu ? " (prévu)" : ""}`;
  const solde = euros(point.solde, { plus: false });
  const longue = duree === "3M" || duree === "1A" || duree === "TOUT";
  const court = (date: string) => (longue ? COURT_ANNEE : COURT).format(dateUTC(date));
  const premier = c.points[0].date;
  const dernier = c.points[n - 1].date;
  const ou = position(k);

  function choisirAuPointeur(e: React.PointerEvent<HTMLDivElement>) {
    const zone = e.currentTarget.getBoundingClientRect();
    setChoisi(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - zone.left) / zone.width) * n))));
  }

  function choisirAuClavier(e: React.KeyboardEvent<HTMLDivElement>) {
    const suivant = { ArrowLeft: k - 1, ArrowRight: k + 1, Home: 0, End: n - 1 }[e.key];
    if (suivant === undefined) return;
    e.preventDefault();
    setChoisi(Math.min(n - 1, Math.max(0, suivant)));
  }

  return (
    <>
      <div className="flex items-end justify-between gap-2">
        <span className="v4-etiquette flex min-w-0 flex-col gap-[3px] text-[10px] tracking-[0.12em]">
          <span className="truncate">{jour}</span>
          <span className={`v4-montant ${COULEURS[montantV4(point.mouvement).sens]}`}>{mouvement}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret">
            {point.prevu ? "Prévu" : "Sur le compte"}
          </span>
          <span
            className={`v4-chiffres v4-montant text-[22px] tabular-nums ${
              point.prevu ? "text-v4-discret" : point.solde < 0 ? "text-v4-depense" : ""
            }`}
          >
            {solde}
          </span>
        </span>
      </div>

      <div className="relative h-16 border-b border-v4-trait lg:h-[120px]">
        <svg
          viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="v4-trace absolute inset-0 h-full w-full overflow-visible"
        >
          <path d={aire} className="fill-v4-tuile" />
          {futur && (
            <path
              d={futur}
              fill="none"
              strokeWidth="2"
              strokeDasharray="4 4"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-v4-discret/60"
            />
          )}
          <path
            d={passe}
            fill="none"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-v4-encre"
          />
        </svg>
        <span
          aria-hidden="true"
          className="v4-apres pointer-events-none absolute top-0 bottom-0 border-l border-dashed border-v4-discret/60 transition-[left] duration-300 ease-out motion-reduce:transition-none"
          style={{ left: ou.left }}
        />
        <span
          aria-hidden="true"
          className={`v4-apres pointer-events-none absolute -mb-[5px] -ml-[5px] h-2.5 w-2.5 rounded-full ring-2 ring-v4-carte transition-[left,bottom] duration-300 ease-out motion-reduce:transition-none ${
            point.prevu ? "bg-v4-discret" : "bg-v4-encre"
          }`}
          style={ou}
        />
        {/* Une seule zone qui suit le doigt ou la souris : glisser à
            l'horizontale lit la courbe, à la verticale fait défiler la page. */}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Ton argent jour par jour"
          aria-valuemin={0}
          aria-valuemax={n - 1}
          aria-valuenow={k}
          aria-valuetext={`${jour} : ${solde}${point.prevu ? " prévu" : ""}`}
          onPointerDown={choisirAuPointeur}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse" || e.buttons) choisirAuPointeur(e);
          }}
          onKeyDown={choisirAuClavier}
          className="absolute inset-0 cursor-crosshair touch-pan-y rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-v4-accent"
        />
      </div>

      <div className="v4-etiquette flex justify-between gap-2 text-[10px] tracking-[0.12em] text-v4-discret">
        <span>{court(premier)}</span>
        <span className={`v4-montant text-center ${COULEURS[montantV4(c.variation).sens]}`}>
          {euros(c.variation)} {NOMS_DUREE[duree] || `en ${MOIS.format(dateUTC(mois))}`}
        </span>
        <span>{dernier === today ? "Auj." : court(dernier)}</span>
      </div>
    </>
  );
}
