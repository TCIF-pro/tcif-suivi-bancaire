-- =========================================================
-- 0033_apple_pay.sql
-- Apple Pay automatique (V4, chantier 1).
--
-- L'automatisation « Transaction » de l'app Raccourcis de l'iPhone envoie
-- chaque achat Apple Pay (montant, commerçant, nom de la carte) à
-- /api/apple-pay, avec la clé personnelle de l'utilisateur. L'app en fait
-- une dépense, toute seule.
--
-- 1. transactions.source accepte 'apple_pay'.
-- 2. apple_pay_cles : la clé de chaque utilisateur, gardée en EMPREINTE.
-- 3. apple_pay_cartes : les cartes déjà vues et le compte de leurs achats.
-- 4. user_settings.notif_apres_achat : la notification après chaque achat.
--
-- Additive et rejouable : `if not exists`, `create or replace` et
-- `drop ... if exists` partout. Aucune donnée existante n'est modifiée.
-- =========================================================

-- ---------------------------------------------------------
-- 1. Nouvelle origine d'une opération : 'apple_pay'.
--
-- La contrainte a été écrite en ligne dans 0001 : on la retrouve par la
-- COLONNE qu'elle porte (même méthode que 0009 pour `type`), puis on la
-- recrée sous un nom fixe avec la nouvelle valeur.
-- ---------------------------------------------------------
do $$
declare
  contrainte record;
begin
  for contrainte in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace ns on ns.oid = rel.relnamespace
    where ns.nspname = 'public'
      and rel.relname = 'transactions'
      and con.contype = 'c'
      and con.conkey = array[
        (select att.attnum from pg_attribute att
          where att.attrelid = rel.oid and att.attname = 'source')
      ]
  loop
    execute format(
      'alter table public.transactions drop constraint %I',
      contrainte.conname
    );
  end loop;
end $$;

alter table public.transactions
  add constraint transactions_source_check
  check (source in ('manual', 'subscription', 'invoice', 'bank_sync', 'apple_pay'));

-- ---------------------------------------------------------
-- 2. La clé personnelle : une ligne par utilisateur.
--
-- La clé elle-même n'est JAMAIS gardée, seulement son empreinte SHA-256 (64
-- caractères hexadécimaux). La clé est longue et tirée au hasard : son
-- empreinte ne permet pas de la retrouver, mais permet de reconnaître à qui
-- appartient un achat qui arrive. Une fuite de la base ne donne donc pas le
-- moyen d'ajouter des dépenses chez quelqu'un.
--
-- Nouvelle clé (« Revoir l'installation ») = nouvelle empreinte : l'ancien
-- raccourci cesse de marcher.
--
-- `dernier_achat_le` : pour afficher « Dernier achat reçu » dans Réglages.
-- ---------------------------------------------------------
create table if not exists public.apple_pay_cles (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  cle_empreinte     text not null unique check (cle_empreinte ~ '^[0-9a-f]{64}$'),
  cree_le           timestamptz not null default now(),
  dernier_achat_le  timestamptz
);

-- RLS : chacun ne voit et ne gère que sa clé. Le compte démo ne peut pas en
-- créer. L'adresse /api/apple-pay, appelée sans session, cherche l'empreinte
-- avec la clé service_role.
alter table public.apple_pay_cles enable row level security;

drop policy if exists "apple_pay_cles_select_own" on public.apple_pay_cles;
create policy "apple_pay_cles_select_own" on public.apple_pay_cles
  for select using (auth.uid() = user_id);

drop policy if exists "apple_pay_cles_insert_own" on public.apple_pay_cles;
create policy "apple_pay_cles_insert_own" on public.apple_pay_cles
  for insert with check (auth.uid() = user_id and not public.est_compte_demo());

drop policy if exists "apple_pay_cles_update_own" on public.apple_pay_cles;
create policy "apple_pay_cles_update_own" on public.apple_pay_cles
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id and not public.est_compte_demo());

drop policy if exists "apple_pay_cles_delete_own" on public.apple_pay_cles;
create policy "apple_pay_cles_delete_own" on public.apple_pay_cles
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------
-- 3. Les cartes déjà vues : une ligne par carte et par utilisateur.
--
-- `nom` : le nom de la carte tel que l'iPhone l'envoie. Une carte nouvelle
-- est ajoutée par le serveur à son premier achat (clé service_role) : pas de
-- règle d'ajout pour les utilisateurs.
--
-- `account_id` : le compte où vont ses achats, modifiable dans Réglages.
-- Vide (jamais choisi, ou compte supprimé) : l'achat va sur « Perso », sinon
-- sur le premier compte courant visible. Ce choix se fait au moment de
-- l'achat, dans /api/apple-pay.
-- ---------------------------------------------------------
create table if not exists public.apple_pay_cartes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  nom         text not null check (char_length(nom) between 1 and 100),
  account_id  uuid references public.accounts(id) on delete set null,
  cree_le     timestamptz not null default now(),
  unique (user_id, nom)
);

-- Dernier achat reçu sur la carte, pour reconnaître un doublon : même
-- montant, même commerçant, même carte en moins de 2 minutes.
-- `derniere_signature` : empreinte de « montant|commerçant », calculée par
-- /api/apple-pay. Écrites par le serveur seulement (voir les droits plus bas).
alter table public.apple_pay_cartes
  add column if not exists dernier_achat_le timestamptz,
  add column if not exists derniere_signature text;

alter table public.apple_pay_cartes enable row level security;

drop policy if exists "apple_pay_cartes_select_own" on public.apple_pay_cartes;
create policy "apple_pay_cartes_select_own" on public.apple_pay_cartes
  for select using (auth.uid() = user_id);

drop policy if exists "apple_pay_cartes_update_own" on public.apple_pay_cartes;
create policy "apple_pay_cartes_update_own" on public.apple_pay_cartes
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "apple_pay_cartes_delete_own" on public.apple_pay_cartes;
create policy "apple_pay_cartes_delete_own" on public.apple_pay_cartes
  for delete using (auth.uid() = user_id);

-- Un utilisateur ne peut changer QUE le compte d'une carte, pas son nom.
revoke update on public.apple_pay_cartes from anon, authenticated;
grant update (account_id) on public.apple_pay_cartes to authenticated;

-- Une carte ne va que sur un compte COURANT de son propriétaire : jamais sur
-- un compte épargne, jamais sur le compte d'un autre. Déclencheur plutôt que
-- règle RLS, pour s'appliquer aussi au serveur (clé service_role), comme les
-- contrôles de 0015. Erreur 42501 : PostgREST répond 403.
create or replace function public.verifier_compte_carte_apple_pay()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.account_id is not null and not exists (
    select 1 from public.accounts a
    where a.id = new.account_id
      and a.user_id = new.user_id
      and a.kind = 'checking'
  ) then
    raise exception 'Une carte ne peut aller que sur un compte courant de son propriétaire'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists verifier_compte_carte on public.apple_pay_cartes;
create trigger verifier_compte_carte
  before insert or update on public.apple_pay_cartes
  for each row execute function public.verifier_compte_carte_apple_pay();

-- ---------------------------------------------------------
-- 4. Réglages → Alertes : notification après chaque achat Apple Pay.
-- Activée par défaut.
-- ---------------------------------------------------------
alter table public.user_settings
  add column if not exists notif_apres_achat boolean not null default true;
