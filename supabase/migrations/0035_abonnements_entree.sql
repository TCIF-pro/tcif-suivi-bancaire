-- =========================================================
-- 0035_abonnements_entree.sql
-- Abonnements « Entrée » : de l'argent qui arrive tout seul chaque mois ou
-- chaque année (ex. un client qui paie par prélèvement GoCardless).
--
-- `sens` : 'expense' (l'argent part, comme tous les abonnements jusqu'ici)
-- ou 'income' (il arrive). Mêmes mots que `transactions.type` : la tâche du
-- matin crée une opération de ce type. Pour une entrée, le jour choisi est
-- celui où l'argent arrive sur le compte, pas celui où le client est prélevé.
--
-- Additive : une colonne, 'expense' par défaut, aucun abonnement modifié.
-- Les policies de subscriptions couvrent déjà la colonne. L'interface
-- actuelle ne crée que des dépenses et n'affiche pas les entrées. Rejouable.
-- =========================================================

alter table public.subscriptions
  add column if not exists sens text not null default 'expense';

alter table public.subscriptions drop constraint if exists subscriptions_sens_check;
alter table public.subscriptions add constraint subscriptions_sens_check
  check (sens in ('expense', 'income'));

-- Une entrée n'est jamais un virement d'épargne.
alter table public.subscriptions drop constraint if exists subscriptions_entree_pas_epargne;
alter table public.subscriptions add constraint subscriptions_entree_pas_epargne
  check (sens = 'expense' or not is_savings);
