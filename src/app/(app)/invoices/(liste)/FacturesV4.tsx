import { comptesV4, createClient, donneesAjoutV4, utilisateurConnecte } from "@/lib/supabase/server";
import { estDemo } from "@/lib/auth/roles";
import { todayDateString } from "@/lib/dates";
import { chargerFacturesV4, compteParDefautFacture } from "@/lib/factures-v4";
import { Bloc, EcranDeChargement } from "@/components/Squelette";
import { ListeIndisponible } from "../../components/ListeIndisponible";
import { ListeFacturesV4 } from "./ListeFacturesV4";
import { CARTE, CARTES, ENTETE, LIGNE, LIGNE_PLEINE, PAGE, PUCES, SENS, TABLEAU } from "./formes-v4";

// Page Factures de la V4 (chantier 7, maquettes « Factures » et « PC
// Factures »), affichée par page.tsx. Les factures et
// devis de tous les comptes visibles, lus une fois ; le compte, le sens et
// les filtres trient sur place (ListeFacturesV4.tsx).

export async function FacturesV4({ compte, facture, importer }: { compte?: string; facture?: string; importer?: boolean }) {
  const supabase = await createClient();
  const user = await utilisateurConnecte();
  const [comptes, { categories }] = await Promise.all([comptesV4(todayDateString()), donneesAjoutV4()]);
  const donnees = await chargerFacturesV4(supabase, comptes);
  const parDefaut = compteParDefautFacture(comptes);

  if (donnees.indisponible) {
    return (
      <div className={PAGE}>
        <h1 className="text-[32px] font-semibold">Factures</h1>
        <ListeIndisponible quoi="des factures" />
      </div>
    );
  }

  return (
    <ListeFacturesV4
      factures={donnees.factures}
      // Une facture se paie depuis un compte courant (comme l'ancien formulaire).
      comptes={comptes.filter((c) => c.kind === "checking").map((c) => ({ id: c.id, nom: c.name }))}
      categories={categories}
      compteParDefaut={parDefaut ? { id: parDefaut.id, nom: parDefaut.name } : null}
      today={todayDateString()}
      compteInitial={compte}
      userId={user?.id ?? ""}
      demo={estDemo(user)}
      factureOuverte={facture}
      importer={importer}
    />
  );
}

/** Squelette de la page, pendant le chargement ((liste)/loading.tsx) : les mêmes formes. */
export function SqueletteFacturesV4({ className = "" }: { className?: string }) {
  return (
    <EcranDeChargement quoi="des factures" className={`${PAGE} ${className}`}>
      <div className={ENTETE}>
        <div className="flex items-center gap-5">
          <span className="hidden text-[32px] leading-none font-semibold tracking-[-0.01em] lg:block">Factures</span>
          <Bloc className="squircle-sm h-11 w-48 lg:h-10" />
        </div>
      </div>
      <div className={CARTES}>
        <div className={`${CARTE} bg-v4-carte`}>
          <Bloc className="h-2.5 w-16" />
          <Bloc className="h-10 w-10 lg:h-14 lg:w-14" />
          <Bloc className="h-3 w-24" />
        </div>
        <div className={`${CARTE} border-[1.5px] border-dashed border-v4-trait lg:border-2`} />
      </div>
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-4">
        <Bloc className={`${SENS} h-[46px]`} />
        <div className={PUCES}>
          {["w-14", "w-20", "w-20", "w-16"].map((largeur, i) => (
            <Bloc key={i} className={`squircle-sm h-[38px] shrink-0 ${largeur}`} />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1.5 lg:hidden">
        {["w-28", "w-24", "w-32", "w-20", "w-28"].map((largeur, i) => (
          // Clé = rang : deux lignes ont la même largeur.
          <div key={i} className={`${LIGNE} ${LIGNE_PLEINE}`}>
            <Bloc className="squircle-sm h-12 w-[42px] shrink-0" />
            <span className="flex flex-1 flex-col gap-1.5">
              <Bloc className={`h-4 ${largeur}`} />
              <Bloc className="h-3 w-32" />
            </span>
            <Bloc className="h-5 w-16" />
          </div>
        ))}
      </div>
      <div className={`hidden lg:flex lg:flex-col ${TABLEAU}`}>
        {["w-40", "w-32", "w-44", "w-36", "w-32"].map((largeur, i) => (
          <div key={i} className="flex h-[62px] items-center gap-4 border-t border-dashed border-v4-trait px-1.5 first:border-t-0">
            <Bloc className="h-10 w-9 shrink-0" />
            <Bloc className={`h-4 ${largeur}`} />
            <Bloc className="ml-auto h-5 w-16" />
          </div>
        ))}
      </div>
    </EcranDeChargement>
  );
}
