-- =========================================================
-- 0034_cache_accueil.sql
-- L'œil du menu de la V4 (chantier 3, étape C) : cacher un compte de
-- l'accueil sans le masquer ailleurs.
--
-- À ne pas confondre avec `is_archived` (« Masquer un compte » des
-- Réglages), qui cache le compte partout. `cache_accueil` ne retire le
-- compte que de l'accueil V4 : il reste dans le menu, les listes, les
-- formulaires et les totaux des autres pages.
--
-- Additive : une colonne, fausse par défaut, aucun compte modifié. La
-- policy « accounts_update_own » (0007) couvre déjà la colonne. L'interface
-- actuelle ne la lit pas. Rejouable.
-- =========================================================

alter table public.accounts
  add column if not exists cache_accueil boolean not null default false;
