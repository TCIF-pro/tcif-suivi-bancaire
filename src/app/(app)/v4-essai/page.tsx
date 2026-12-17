import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { voitInterfaceV4 } from "@/lib/auth/roles";
import { COULEURS_V4, styleAccentV4, type CouleurV4Id } from "@/lib/accent-v4";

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
          Ce fond suit le thème de ton appareil (Auto). Dessous, les deux thèmes forcés.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Echantillon theme="clair" />
        <Echantillon theme="sombre" />
      </div>
    </div>
  );
}

function Echantillon({ theme }: { theme: "clair" | "sombre" }) {
  return (
    <section
      className={`${theme === "clair" ? "v4-clair" : "v4-sombre"} v4-fond-points squircle space-y-3 p-4 text-v4-encre`}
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

      {/* Montants : dépense, entrée, zéro */}
      <div className="squircle-sm flex items-baseline justify-between bg-v4-carte px-4 py-3">
        <span className="v4-chiffres text-[22px] text-v4-depense">−42,90 €</span>
        <span className="v4-chiffres text-[22px] text-v4-entree">+1 200,00 €</span>
        <span className="v4-chiffres text-[22px] text-v4-discret">0,00 €</span>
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
