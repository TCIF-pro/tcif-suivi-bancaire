import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { voitInterfaceV4 } from "@/lib/auth/roles";
import { COULEURS_V4, styleAccentV4, type CouleurV4Id } from "@/lib/accent-v4";
import { MontantV4 } from "@/components/v4/MontantV4";
import { Feuille } from "@/components/v4/Feuille";

// Page d'essai du socle V4 (chantier 2), réservée aux comptes V4 : couleurs,
// polices et formes dans les deux thèmes. Complétée aux étapes 3 et 5, à
// retirer à la bascule.
export default async function EssaiV4Page() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // « Page introuvable » pour les autres : ils n'ont pas à savoir qu'elle existe.
  if (!voitInterfaceV4(user)) notFound();

  return (
    <div className="v4-fond-points v4-texte squircle space-y-4 p-4 text-v4-encre">
      <div>
        <p className="v4-etiquette text-v4-discret">Socle V4 · page d&apos;essai</p>
        <p className="mt-1 text-sm text-v4-discret">
          Ce fond est en Clair, le thème par défaut de la V4, même si ton appareil est en sombre.
          Dessous, les deux thèmes gardés pour les Réglages V4 : Auto (suit l&apos;appareil) et Sombre.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Echantillon theme="auto" />
        <Echantillon theme="sombre" />
      </div>
      <Briques />
    </div>
  );
}

// Les briques de l'étape 3. Recharger la page rejoue les animations.
function Briques() {
  return (
    <section className="space-y-3">
      <p className="v4-etiquette text-v4-discret">Briques · recharge la page pour revoir les animations</p>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="v4-carte v4-monte" style={{ "--rang": 0 } as React.CSSProperties}>
          <p className="v4-etiquette text-v4-discret">Gros montants</p>
          <div className="mt-3 flex flex-col gap-3">
            <MontantV4 valeur={-42.9} className="text-[56px]" />
            <MontantV4 valeur={1200} className="text-[56px]" />
            <MontantV4 valeur={0} className="text-[56px]" />
          </div>
        </div>

        <div className="v4-carte-noire v4-monte" style={{ "--rang": 1 } as React.CSSProperties}>
          <p className="v4-etiquette text-v4-discret-inverse">Carte noire</p>
          <MontantV4 valeur={1284.5} className="mt-3 text-[64px]" />
          <p className="mt-3 text-[15px]">Les cartes montent l&apos;une après l&apos;autre.</p>
        </div>

        <div className="v4-carte v4-monte" style={{ "--rang": 2 } as React.CSSProperties}>
          <p className="v4-etiquette text-v4-discret">Petits montants</p>
          <div className="mt-3 flex items-baseline justify-between">
            <MontantV4 valeur={-23.4} taille="petit" className="text-[19px]" />
            <MontantV4 valeur={35} taille="petit" className="text-[19px]" />
            <MontantV4 valeur={0} taille="petit" className="text-[19px]" />
          </div>
        </div>

        <div className="v4-carte v4-monte flex flex-wrap items-center gap-3" style={{ "--rang": 3 } as React.CSSProperties}>
          <button type="button" className="v4-bouton">
            Bouton principal
          </button>
          <Feuille titre="Feuille d'exemple" bouton="Ouvrir une feuille">
            <div className="v4-carte">
              <p className="v4-etiquette text-v4-discret">Dans la feuille</p>
              <MontantV4 valeur={-7.9} className="mt-3 text-[48px]" />
            </div>
            <p className="text-[15px] text-v4-discret">
              Pour fermer : touche la zone assombrie, le bouton « Fermer » ou Échap.
            </p>
          </Feuille>
        </div>
      </div>
    </section>
  );
}

function Echantillon({ theme }: { theme: "auto" | "sombre" }) {
  return (
    <section
      className={`v4-${theme} v4-fond-points squircle space-y-3 p-4 text-v4-encre`}
    >
      <p className="v4-etiquette text-v4-discret">Thème {theme}</p>

      {/* Carte claire */}
      <div className="squircle bg-v4-carte p-5">
        <p className="v4-etiquette text-v4-discret">Perso · disponible</p>
        <p className="v4-chiffres mt-3 text-[56px]">
          1 284,50<span className="text-[26px] text-v4-discret">&nbsp;€</span>
        </p>
      </div>

      {/* Carte noire */}
      <div className="squircle bg-v4-inverse p-5 text-v4-sur-inverse">
        <p className="v4-etiquette text-v4-discret-inverse">Jours restants</p>
        <p className="v4-chiffres mt-3 text-[64px]">23</p>
      </div>

      {/* Petits montants : dépense, entrée, zéro */}
      <div className="squircle-sm flex items-baseline justify-between bg-v4-carte px-4 py-3">
        <MontantV4 valeur={-42.9} taille="petit" className="text-[19px]" />
        <MontantV4 valeur={1200} taille="petit" className="text-[19px]" />
        <MontantV4 valeur={0} taille="petit" className="text-[19px]" />
      </div>

      {/* Les 5 couleurs d'accentuation */}
      <div className="flex flex-wrap gap-2">
        {(Object.keys(COULEURS_V4) as CouleurV4Id[]).map((id) => (
          <span
            key={id}
            style={styleAccentV4(id) as React.CSSProperties}
            className="squircle-sm bg-v4-accent px-4 py-3 text-[15px] font-semibold text-v4-sur-accent"
          >
            {COULEURS_V4[id].label}
          </span>
        ))}
      </div>

      {/* Sans style posé : la couleur de la personne, lue sur <html>. */}
      <p className="text-[15px]">
        Ta couleur : <span className="font-semibold text-v4-accent">ce texte</span>, et le bouton{" "}
        <span className="squircle-sm inline-block bg-v4-accent px-3 py-1 font-semibold text-v4-sur-accent">
          Ajouter
        </span>
      </p>

      <p className="text-[15px] leading-relaxed">
        Texte courant en Geist : tes comptes, tes abonnements et tes factures au même endroit.
      </p>
      <p className="v4-etiquette text-v4-discret">Étiquette en Geist Mono · le 05.01</p>
    </section>
  );
}
