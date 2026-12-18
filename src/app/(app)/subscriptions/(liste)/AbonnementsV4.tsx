import { comptesV4, createClient } from "@/lib/supabase/server";
import { todayDateString } from "@/lib/dates";
import { chargerAbonnementsV4 } from "@/lib/abonnements-v4";
import { Bloc, EcranDeChargement } from "@/components/Squelette";
import { ListeIndisponible } from "../../components/ListeIndisponible";
import { ListeAbonnementsV4 } from "./ListeAbonnementsV4";
import { CARTE, CARTES, ENTETE, FILTRES, LIGNE, PAGE, TABLEAU } from "./formes-v4";

// Page Abonnements de la V4 (chantier 6, maquettes 04 et « PC 3 »), affichée
// par page.tsx aux seuls comptes V4. Les abonnements actifs de tous les
// comptes visibles, lus une fois ; le choix du compte et les filtres trient
// sur place (ListeAbonnementsV4.tsx).

export async function AbonnementsV4({ compte }: { compte?: string }) {
  const supabase = await createClient();
  const today = todayDateString();
  const donnees = await chargerAbonnementsV4(supabase, await comptesV4(today));

  if (donnees.indisponible) {
    return (
      <div className={PAGE}>
        <h1 className="text-[32px] font-semibold">Abonnements</h1>
        <ListeIndisponible quoi="des abonnements" />
      </div>
    );
  }

  return <ListeAbonnementsV4 abonnements={donnees.abonnements} comptes={donnees.comptes} today={today} compteInitial={compte} />;
}

/** Squelette de la page, pendant le chargement ((liste)/loading.tsx) : les mêmes formes. */
export function SqueletteAbonnementsV4({ className = "" }: { className?: string }) {
  return (
    <EcranDeChargement quoi="des abonnements" className={`${PAGE} ${className}`}>
      <div className={ENTETE}>
        <div className="flex flex-col gap-2">
          <Bloc className="squircle-sm h-11 w-40 lg:h-3 lg:w-44" />
          <span className="hidden text-[32px] font-semibold tracking-[-0.01em] lg:block">Abonnements</span>
        </div>
        <Bloc className="squircle-sm h-11 w-11 lg:mb-1 lg:w-44" />
      </div>
      <div className={CARTES}>
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${CARTE} bg-v4-carte ${i === 2 ? "hidden lg:flex" : ""}`}>
            <Bloc className="h-2.5 w-16" />
            <Bloc className="h-9 w-24 lg:h-12 lg:w-32" />
            <Bloc className="h-3 w-28" />
          </div>
        ))}
      </div>
      <Bloc className={`${FILTRES} h-[46px] w-full`} />
      <div className="flex flex-col gap-1.5 lg:hidden">
        {["w-28", "w-24", "w-32", "w-20", "w-28"].map((largeur, i) => (
          // Clé = rang : deux lignes ont la même largeur.
          <div key={i} className={LIGNE}>
            <Bloc className="h-[42px] w-[42px] shrink-0" />
            <span className="flex flex-1 flex-col gap-1.5">
              <Bloc className={`h-4 ${largeur}`} />
              <Bloc className="h-2.5 w-32" />
            </span>
            <Bloc className="h-5 w-16" />
          </div>
        ))}
      </div>
      <div className={`hidden lg:flex lg:flex-col ${TABLEAU}`}>
        {["w-40", "w-32", "w-44", "w-36", "w-32"].map((largeur, i) => (
          <div key={i} className="flex h-[62px] items-center gap-4 border-t border-dashed border-v4-trait px-1.5 first:border-t-0">
            <Bloc className="h-10 w-10 shrink-0" />
            <Bloc className={`h-4 ${largeur}`} />
            <Bloc className="ml-auto h-5 w-16" />
          </div>
        ))}
      </div>
    </EcranDeChargement>
  );
}
