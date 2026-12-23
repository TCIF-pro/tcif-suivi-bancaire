import { notFound } from "next/navigation";
import { bandeauEssai, bandeauImpaye, type CasAbonnementV4, type DatesAbonnement, type EtatBlocAbonnement } from "@/lib/abonnement-v4";
import { EcranAbonnementV4 } from "../../(auth)/abonnement/EcranAbonnementV4";
import { BandeauV4 } from "../../(app)/components/BandeauV4";
import { BlocAbonnementV4 } from "../../(app)/settings/components/AbonnementV4";

// Aperçu de l'abonnement TCIF de la V4 (chantier 9) avec des dates d'exemple :
// les 7 cas de l'écran, les bandeaux et le bloc des Réglages. Sur l'ordinateur
// seulement (npm run dev), jamais en ligne. Rien n'y réagit (`inert`) : aucun
// bouton n'agit sur le compte connecté. Habillé en V4 par le middleware.
export const metadata = { title: "Aperçu de l'abonnement V4 - TCIF" };

const ECRANS: { titre: string; cas: CasAbonnementV4; dates?: DatesAbonnement }[] = [
  { titre: "1. Essai en cours", cas: "essai", dates: { jours: 12, premier: "2027-02-01" } },
  { titre: "1 bis. Essai, moins de 7 jours", cas: "essai", dates: { jours: 1, premier: null } },
  { titre: "2. Essai fini", cas: "fini" },
  { titre: "3. Abonnement terminé", cas: "termine" },
  { titre: "4. C'est fait", cas: "signe" },
  { titre: "5. Prélèvement raté", cas: "paiement", dates: { accesJusquAu: "2026-12-30" } },
  { titre: "6. La banque refuse", cas: "mandat", dates: { accesJusquAu: "2026-12-30" } },
  { titre: "7. En pause (prélèvement raté)", cas: "pause-paiement" },
  { titre: "7 bis. En pause (banque qui refuse)", cas: "pause-mandat" },
];

const BLOCS: { titre: string; etat: EtatBlocAbonnement; dates?: DatesAbonnement }[] = [
  { titre: "Essai sans RIB", etat: "essai", dates: { jours: 12, premier: "2027-02-01" } },
  { titre: "Actif pendant l'essai", etat: "actif", dates: { premier: "2027-02-01" } },
  { titre: "Actif", etat: "actif" },
  { titre: "Prélèvement raté", etat: "paiement" },
  { titre: "La banque refuse", etat: "mandat" },
  { titre: "Résilié, mois payé pas fini", etat: "resilie", dates: { accesJusquAu: "2027-01-14" } },
  { titre: "Juste après la signature", etat: "signe" },
];

const TITRE = "v4-etiquette mb-2 text-[11px] text-v4-discret";

export default function ApercuAbonnementV4() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <main className="v4-fond-points v4-texte flex min-h-full flex-col gap-10 p-6 text-v4-encre">
      <h1 className="text-[32px] font-semibold">Aperçu : abonnement TCIF (V4)</h1>

      <section className="flex flex-wrap gap-6">
        {ECRANS.map((e) => (
          <div key={e.titre}>
            <h2 className={TITRE}>{e.titre}</h2>
            <div className="squircle flex h-[760px] w-[390px] justify-center overflow-hidden border border-v4-trait bg-v4-fond px-5 py-6">
              <EcranAbonnementV4 cas={e.cas} dates={e.dates} depuis="/abonnement" apercu className="h-full! max-h-none!" />
            </div>
          </div>
        ))}
      </section>

      <section className="flex max-w-3xl flex-col gap-2" inert>
        <h2 className={TITRE}>Bandeaux en haut de l&apos;app</h2>
        <BandeauV4 texte={bandeauEssai(12)} lien="/abonnement" action="Ajouter mon RIB" />
        <BandeauV4 texte={bandeauEssai(1)} lien="/abonnement" action="Ajouter mon RIB" />
        <BandeauV4 alerte texte={bandeauImpaye("paiement", "2026-12-24")} lien="/abonnement-impaye" action="Régler ça" />
        <BandeauV4 alerte texte={bandeauImpaye("mandat", "2026-12-24")} lien="/abonnement-impaye" action="Régler ça" />
      </section>

      <section className="flex flex-wrap gap-6" inert>
        {BLOCS.map((b) => (
          <div key={b.titre} className="w-[360px]">
            <h2 className={TITRE}>Réglages : {b.titre}</h2>
            <BlocAbonnementV4 etat={b.etat} dates={b.dates ?? {}} />
          </div>
        ))}
      </section>
    </main>
  );
}
