-- =========================================================
-- 0037_entrees_a_confirmer.sql
-- « Tu as bien reçu ta paie ? » (V4, étape F) : un abonnement « Entrée »
-- (0035) peut attendre ta confirmation au lieu d'être ajouté tout seul.
--
-- - subscriptions.confirmer : « Me demander ». La tâche du matin n'ajoute
--   plus l'entrée : le jour prévu, l'app te demande si l'argent est arrivé.
--   Tant que tu n'as pas répondu, elle n'est comptée nulle part (solde, jours
--   restants, alerte). Faux = « Ajouter tout seul », comme avant. Seulement
--   pour une entrée (contrainte).
-- - subscriptions.redemander_le : après « Pas encore », la question revient
--   ce jour-là (demain). Vide = la poser dès qu'elle est due.
-- - user_settings.notif_entree : la notification « Argent à confirmer »,
--   allumée par défaut.
--
-- Additive : trois colonnes ; les dépenses ne changent pas. Les entrées déjà
-- créées passent en « Me demander » (aucune sur la PROD, où 0035 arrive avec
-- celle-ci). Les policies de subscriptions et user_settings couvrent déjà
-- les colonnes. L'interface actuelle n'en lit aucune. Rejouable.
-- =========================================================

alter table public.subscriptions add column if not exists confirmer boolean not null default false;
alter table public.subscriptions add column if not exists redemander_le date;
alter table public.subscriptions drop constraint if exists subscriptions_confirmer_entree;
alter table public.subscriptions add constraint subscriptions_confirmer_entree check (sens = 'income' or not confirmer);
alter table public.user_settings add column if not exists notif_entree boolean not null default true;
update public.subscriptions set confirmer = true where sens = 'income' and not confirmer;
