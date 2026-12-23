-- =========================================================
-- 0036_reglages_v4.sql
-- Réglages de la V4 (chantier 8), à part de ceux de l'interface actuelle.
--
-- - theme_v4 : 'clair', 'sombre' ou 'auto' (suit l'appareil). Vide = Clair,
--   le thème V4 d'aujourd'hui. La colonne `theme` (0004, sombre par défaut
--   depuis 0019) reste celle de l'interface actuelle : la réutiliser ferait
--   passer tous les comptes V4 en Sombre, et elle n'accepte pas « auto ».
-- - couleur_v4 : une des 5 couleurs de la V4. Vide = la traduction de la
--   couleur actuelle (src/lib/accent-v4.ts), comme aujourd'hui. `accent_color`
--   n'a pas d'équivalent pour le Bleu et le Noir de la V4.
-- - rythme_depense : « Compter mon rythme de dépense », éteint par défaut.
--   Rien ne le lit avant l'étape E du chantier 8.
--
-- Additive : trois colonnes, vides ou fausses par défaut, aucune ligne
-- modifiée. Les policies de user_settings (0004) couvrent déjà les colonnes.
-- L'interface actuelle n'en lit aucune. Rejouable.
-- =========================================================

alter table public.user_settings
  add column if not exists theme_v4 text,
  add column if not exists couleur_v4 text,
  add column if not exists rythme_depense boolean not null default false;

alter table public.user_settings drop constraint if exists user_settings_theme_v4_check;
alter table public.user_settings add constraint user_settings_theme_v4_check
  check (theme_v4 in ('clair', 'sombre', 'auto'));

alter table public.user_settings drop constraint if exists user_settings_couleur_v4_check;
alter table public.user_settings add constraint user_settings_couleur_v4_check
  check (couleur_v4 in ('rouge-orange', 'bleu', 'vert', 'violet', 'noir'));
