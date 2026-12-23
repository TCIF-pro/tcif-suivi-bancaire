import Link from "next/link";
import { redirect } from "next/navigation";
import { EnTeteRetour } from "@/components/v4/Enregistrement";
import { ICONES_OPERATION, Trace } from "@/components/v4/Icone";
import { MontantV4 } from "@/components/v4/MontantV4";
import { comptePrincipal } from "@/lib/accueil-v4";
import { voitInterfaceV4 } from "@/lib/auth/roles";
import { ceMoisDesLivrets, lignesDuLivret, mouvementLivret } from "@/lib/comptes-v4";
import { todayDateString } from "@/lib/dates";
import { montantV4 } from "@/lib/montant-v4";
import { comptesV4, createClient, utilisateurConnecte } from "@/lib/supabase/server";
import { ActionsEpargne } from "./ActionsEpargne";
import { CARTE_EPARGNE, CARTE_MOUVEMENTS, COLONNES, PAGE_EPARGNE } from "./formes";

// Épargne de la V4 (chantier 8, maquette « Épargne ») : un livret, ce qu'il y
// a de côté, ce qui a bougé ce mois, Déposer et Retirer (la feuille d'ajout,
// déjà remplie), et ses derniers mouvements. Ouvert depuis la carte du livret
// sur l'accueil et depuis Mes comptes. Pas de maquette PC : deux colonnes.

const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;

// Pastille « CE MOIS » sur la carte noire (claire en thème sombre).
const PASTILLE = {
  plus: "bg-[light-dark(#1f3a2a,#d9f0e2)] text-[light-dark(#7fd9a6,#1f6e40)]",
  moins: "bg-[light-dark(#3a1f1a,#f6dcd5)] text-[light-dark(#ff8a70,#b13419)]",
  zero: "bg-[light-dark(#2a2a28,#e4e1d8)] text-v4-discret-inverse",
};

export default async function PageEpargne({ searchParams }: { searchParams: Promise<{ compte?: string }> }) {
  if (!voitInterfaceV4(await utilisateurConnecte())) redirect("/dashboard");

  const { compte } = await searchParams;
  const supabase = await createClient();
  const today = todayDateString();
  const comptes = await comptesV4(today);
  const livrets = comptes.filter((c) => c.kind === "savings");
  const livret = livrets.find((l) => l.id === compte) ?? livrets[0];

  if (!livret) {
    return (
      <div className={PAGE_EPARGNE}>
        <EnTeteRetour retour="/dashboard" nomRetour="Accueil" titre="Épargne" />
        <p className="v4-carte text-[15px] text-v4-discret">
          Pas encore de livret.{" "}
          <Link href="/settings/comptes" className="font-semibold text-v4-encre underline underline-offset-2">
            Crée-le dans Mes comptes
          </Link>
          .
        </p>
      </div>
    );
  }

  // Les noms de tous les comptes, masqués compris : « Depuis Perso », « Vers Pro ».
  const [{ data: tous }, ceMois, lignes] = await Promise.all([
    supabase.from("accounts").select("id, name"),
    ceMoisDesLivrets(supabase, [livret], today),
    lignesDuLivret(supabase, livret.id, today),
  ]);
  const noms = new Map((tous ?? []).map((a) => [a.id as string, a.name as string]));
  const mouvements = lignes.map((t) => mouvementLivret(t, livret.id, noms, today));
  const mois = ceMois.get(livret.id) ?? 0;
  const solde = montantV4(livret.solde, { solde: true });
  const versMois = montantV4(mois);

  return (
    <div className={PAGE_EPARGNE}>
      <EnTeteRetour retour="/dashboard" nomRetour="Accueil" titre={`Épargne · ${livret.name}`} />

      {livrets.length > 1 && (
        <nav aria-label="Livrets" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-1 [&::-webkit-scrollbar]:hidden">
          {livrets.map((l) => (
            <Link
              key={l.id}
              href={`/dashboard/epargne?compte=${l.id}`}
              replace
              aria-current={l.id === livret.id ? "page" : undefined}
              className={`v4-appui squircle-sm flex h-10 shrink-0 items-center px-4 text-sm font-semibold whitespace-nowrap ${
                l.id === livret.id ? "bg-v4-inverse text-v4-sur-inverse" : "bg-v4-carte"
              }`}
            >
              {l.name}
            </Link>
          ))}
        </nav>
      )}

      <div className={COLONNES}>
        <div className="flex min-w-0 flex-col gap-2.5 lg:gap-4">
          <section aria-label={`De côté sur ${livret.name}`} className={`v4-monte ${CARTE_EPARGNE}`} style={rang(0)}>
            <h2 className="v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret-inverse">De côté</h2>
            <span className={`v4-chiffres v4-montant text-[60px] leading-none whitespace-nowrap ${solde.sens === "depense" ? "text-v4-depense" : ""}`}>
              {solde.signe}
              {solde.chiffres}
              <span className="text-[26px] text-v4-discret-inverse">&nbsp;€</span>
            </span>
            <span
              className={`v4-etiquette self-start rounded-[7px] px-2 py-1 text-[11px] tracking-[0.1em] ${
                versMois.sens === "entree" ? PASTILLE.plus : versMois.sens === "depense" ? PASTILLE.moins : PASTILLE.zero
              }`}
            >
              <span className="v4-montant">
                {versMois.signe}
                {versMois.chiffres}&nbsp;€
              </span>{" "}
              ce mois
            </span>
          </section>

          <ActionsEpargne
            livret={livret.id}
            depuis={comptePrincipal(comptes)?.id}
            courants={comptes.filter((c) => c.kind === "checking").map((c) => ({ id: c.id, nom: c.name }))}
            style={rang(1)}
          />
        </div>

        <section aria-labelledby="mouvements" className={`v4-monte ${CARTE_MOUVEMENTS}`} style={rang(2)}>
          <h2 id="mouvements" className="v4-etiquette pb-1 text-[10px] tracking-[0.12em] text-v4-discret">
            Mouvements
          </h2>
          {mouvements.length === 0 ? (
            <p className="border-t border-dashed border-v4-trait py-4 text-[15px] text-v4-discret">
              Aucun mouvement pour l&apos;instant : touche Déposer pour commencer.
            </p>
          ) : (
            <ul className="flex flex-col">
              {mouvements.map((m) => (
                <li key={m.id} className="border-t border-dashed border-v4-trait">
                  {/* Le détail de l'opération, dans Opérations (pour la modifier ou la supprimer). */}
                  <Link
                    href={`/transactions?compte=${livret.id}&mois=${m.date.slice(0, 7)}&op=${m.id}`}
                    className="v4-appui flex min-h-14 items-center gap-3 py-2"
                  >
                    <span
                      className={`squircle-sm flex h-9 w-9 shrink-0 items-center justify-center bg-v4-tuile ${
                        m.montant > 0 ? "text-v4-entree-petit" : "text-v4-depense-petit"
                      }`}
                    >
                      <Trace d={ICONES_OPERATION[m.icone]} taille={18} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-[15px] font-semibold">{m.libelle}</span>
                      <span className="v4-etiquette text-[10px] tracking-[0.12em] text-v4-discret">{m.jour}</span>
                    </span>
                    <MontantV4 valeur={m.montant} taille="petit" className="text-[19px]" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            href={`/transactions?compte=${livret.id}`}
            className="v4-etiquette flex min-h-12 items-center justify-end border-t border-dashed border-v4-trait text-[11px] tracking-[0.12em]"
          >
            Tout voir dans Opérations →
          </Link>
        </section>
      </div>

      <p className="v4-monte px-4 text-center text-[13px] leading-snug text-v4-discret lg:px-1 lg:text-left" style={rang(3)}>
        Ce qui va vers l&apos;épargne n&apos;est pas une dépense, mais ça sort bien de ton compte.
      </p>
    </div>
  );
}
