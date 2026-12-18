import Link from "next/link";
import { createClient, utilisateurConnecte } from "@/lib/supabase/server";
import { voitInterfaceV4 } from "@/lib/auth/roles";
import { todayDateString } from "@/lib/dates";
import {
  idsDesComptesVisibles,
  filtreComptesVisibles,
} from "@/lib/accounts/visible";
import { relationName } from "@/lib/supabase/relations";
import { ListeIndisponible } from "../../components/ListeIndisponible";
import { TransactionFilters } from "../components/TransactionFilters";
import { TransactionList, type TransactionRow } from "../components/TransactionList";
import { OperationsV4 } from "./OperationsV4";

interface TransactionsPageProps {
  searchParams: Promise<{
    type?: string;
    category_id?: string;
    account_id?: string;
    from?: string;
    to?: string;
    sort?: string;
    // V4 seulement (OperationsV4.tsx).
    compte?: string;
    mois?: string;
    op?: string;
    q?: string;
  }>;
}

const SORTS = {
  date_desc: { column: "occurred_on", ascending: false },
  date_asc: { column: "occurred_on", ascending: true },
  amount_desc: { column: "amount", ascending: false },
  amount_asc: { column: "amount", ascending: true },
} as const;

// Cap de sécurité : pas de vraie pagination pour l'instant (usage perso, bas
// volume), mais on évite qu'une requête sans filtre ne remonte tout l'historique.
const MAX_ROWS = 500;

export default async function TransactionsPage({
  searchParams,
}: TransactionsPageProps) {
  const params = await searchParams;

  // Comptes V4 : la nouvelle page. Sans le marqueur, rien ne change.
  if (voitInterfaceV4(await utilisateurConnecte())) {
    return <OperationsV4 demande={{ compte: params.compte, mois: params.mois, op: params.op, q: params.q }} />;
  }

  const supabase = await createClient();

  const [{ data: categories }, { data: accounts }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name")
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    supabase
      .from("accounts")
      .select("id, name")
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
  ]);

  const sort = SORTS[params.sort as keyof typeof SORTS] ?? SORTS.date_desc;

  // Masquer un compte masque aussi ses transactions : elles sortent des
  // listes et des totaux, sans jamais être supprimées.
  const comptesVisibles = await idsDesComptesVisibles(supabase);

  // `accounts!transactions_account_id_fkey` et non `accounts` tout court :
  // depuis la migration 0010, une transaction est liée DEUX fois à la table
  // des comptes (son compte, et le compte d'arrivée d'un virement d'épargne).
  // La base refuse alors de deviner lequel on veut (erreur PGRST201). On
  // nomme donc le lien : le compte de la transaction.
  let query = supabase
    .from("transactions")
    .select(
      "id, type, amount, occurred_on, label, source, created_at, categories(name), accounts!transactions_account_id_fkey(name)",
    )
    .or(filtreComptesVisibles(comptesVisibles))
    .order(sort.column, { ascending: sort.ascending })
    .limit(MAX_ROWS);

  if (params.type) query = query.eq("type", params.type);
  if (params.category_id) query = query.eq("category_id", params.category_id);
  if (params.account_id) query = query.eq("account_id", params.account_id);
  if (params.from) query = query.gte("occurred_on", params.from);
  if (params.to) query = query.lte("occurred_on", params.to);

  const { data: transactions, error } = await query;
  if (error) console.error("[transactions] liste non chargée", error);

  const rows: TransactionRow[] = (transactions ?? []).map((t) => ({
    id: t.id,
    type: t.type,
    amount: Number(t.amount),
    occurred_on: t.occurred_on,
    label: t.label,
    categoryName: relationName(t.categories),
    accountName: relationName(t.accounts),
    applePayLe: t.source === "apple_pay" ? t.created_at : null,
  }));

  // Une transaction datée dans le futur n'est pas encore comptée dans le
  // solde : on la sort de la liste principale pour qu'on ne la confonde pas
  // avec de l'argent déjà parti. Elle rejoindra la liste toute seule le jour
  // de sa date, sans intervention.
  const today = todayDateString();
  const aVenir = rows.filter((r) => r.occurred_on > today);
  const passees = rows.filter((r) => r.occurred_on <= today);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Transactions
        </h1>
        <Link
          href="/transactions/new"
          className="inline-flex h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
        >
          Ajouter
        </Link>
      </div>

      <TransactionFilters
        categories={categories ?? []}
        accounts={accounts ?? []}
        values={params}
      />

      {error && <ListeIndisponible quoi="des transactions" />}

      {aVenir.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-base font-bold text-foreground">
              À venir
            </h2>
            <span className="text-sm font-medium text-muted">
              {aVenir.length} transaction{aVenir.length > 1 ? "s" : ""} pas encore
              comptée{aVenir.length > 1 ? "s" : ""} dans le solde
            </span>
          </div>
          <TransactionList rows={aVenir} aVenir />
        </section>
      )}

      {/* En cas d'erreur, pas de liste : elle serait vide, et afficherait
          « aucune transaction » alors qu'il y en a. */}
      {!error && <TransactionList rows={passees} />}
    </div>
  );
}
