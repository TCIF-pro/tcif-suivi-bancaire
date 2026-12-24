-- =========================================================
-- 0038_theme_v4_clair_par_defaut.sql
-- Un compte neuf démarre en Clair dans la V4 (bascule, chantier 10).
--
-- Depuis 0019, la colonne `theme` vaut « dark » par défaut, et la V4 reprend
-- ce thème quand `theme_v4` est vide (themeDuCompte, src/lib/reglages-v4.ts) :
-- sans cette migration, un compte neuf s'ouvrirait en Sombre.
--
-- Seule la valeur PAR DÉFAUT change : elle ne s'applique qu'aux lignes créées
-- après cette migration (trigger handle_new_user_seed_settings, 0004). Aucune
-- ligne existante n'est modifiée. L'ancienne interface ne lit pas `theme_v4`
-- (elle lit `theme`, inchangé). Rejouable sans risque.
-- =========================================================

alter table public.user_settings alter column theme_v4 set default 'clair';
