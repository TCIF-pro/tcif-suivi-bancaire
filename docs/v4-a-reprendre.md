# V4 : à reprendre plus tard

Ce qui a été laissé de côté pendant les chantiers V4, volontairement, avec ce
qui déclenchera la reprise. La bascule (chantier 10) est faite : la V4 est
l'interface de tous les comptes. La liste « Après la mise en ligne » est en bas.

## Lecture des opérations par paquets

- **Constat (18/12/2026)** : l'API Supabase de la PROD renvoie au plus 1 000
  lignes par lecture (réglage « Max rows »), et coupe le reste sans erreur.
  Le plus gros compte n'a que 62 opérations : pas d'urgence.
- **Concerné** : le calcul du solde (`soldeDuCompte`, `src/lib/runway/compte.ts`)
  et la courbe de la page Opérations V4 (`src/lib/operations-v4.ts`), qui
  lisent toutes les opérations d'un compte en une fois. Les deux lisent de la
  même façon pour rester d'accord.
- **À faire** : lire par paquets de 1 000 (les deux ensemble) quand un compte
  approchera 500 opérations depuis sa date de départ.
- **Vérifier** (SQL Editor, lecture seule) :

  ```sql
  select a.id, a.kind, count(t.id) as operations
  from public.accounts a
  join public.transactions t
    on (t.account_id = a.id or t.transfer_account_id = a.id)
   and t.occurred_on > a.starting_balance_date
   and t.occurred_on <= current_date
  group by a.id, a.kind
  order by operations desc
  limit 5;
  ```

## Ajouter une opération

- Fait au chantier 8 (étape B) : Déposer et Retirer de la page Épargne
  ouvrent la feuille V4 déjà remplie, et `/transactions/new` (raccourci iOS,
  lien des emails de rappel) renvoie sur `/dashboard?ajouter=1` avec les
  mêmes paramètres (noms des comptes et de la catégorie). L'ancien formulaire
  est retiré (chantier 10).

## Abonnements (chantier 6)

- **La pause n'existe plus en V4** (décision de Tom). La colonne `is_active`
  reste : la V4 ne montre que les abonnements actifs, crée avec `true` et n'y
  touche jamais en modifiant ; la tâche du matin la lit toujours. Un
  abonnement en pause est donc invisible en V4 (aucun sur la PROD : 16
  abonnements, tous actifs, vérifié par Tom le 24/12/2026 ; refaire la
  vérification dans la photo « avant » de la mise en ligne).
- **Notes** : la V4 ne les montre pas et n'y touche pas (celles saisies avant
  la V4 restent en base).

## Factures (chantier 7)

- **Pas de recherche** dans la page Factures V4 (décision de Tom). À ajouter
  si la liste devient longue.
- **Date du paiement** : en V4, « Je l'ai payée / encaissée » crée
  l'opération à la date du jour (l'interface d'avant la créait à la date de
  la facture). Modifier une facture payée ne déplace jamais la date de son
  opération.
- **Pas d'« Archiver » en V4.** Une facture archivée avec son opération est
  montrée « Payée » ; archivée sans opération, elle est cachée. Un devis
  accepté (`converted`) est caché : sa facture prend la suite.

## Chantier 8 (réglages)

- Fait à l'étape A : le thème Clair / Sombre / Auto (migration 0036,
  colonne `theme_v4`), les anciens écrans en Sombre, et la carte « Prochain »
  en Sombre (montant foncé sur la carte devenue claire, 4,5:1 au moins).
- Fait à l'étape B : Mes comptes (`/settings/comptes` : total, œil sur
  téléphone aussi, solde de départ, nouveau livret, comptes masqués à
  réafficher) et Épargne (`/dashboard/epargne`, ouverte par la carte du
  livret sur l'accueil). Pas de « Masquer » en V4 (décision de Tom) : un
  compte masqué avant la V4 se réaffiche dans Mes comptes.
- Fait à l'étape C : catégories, libellés rapides et export CSV dans des
  feuilles V4.
- Fait à l'étape D : l'écran « Apple Pay automatique »
  (`/settings/apple-pay`, marqueur `apple_pay` seulement, ouvert à tous le
  27/12/2026) avec les vraies
  étapes, le bloc « Ça marche », les cartes et Désactiver ; et le choix
  « Épargne » de la feuille « Nouvel abonnement » (virement vers un livret
  choisi ; sans livret, renvoi vers Mes comptes). Le livret d'arrivée d'un
  abonnement épargne existant ne change toujours pas en modifiant.
- Fait à l'étape E : « Compter mon rythme de dépense » (Réglages, section
  Calcul, éteint par défaut ; tous les comptes depuis la bascule, plus
  seulement ceux au marqueur). Règle validée par Tom le
  23/12/2026, dans `src/lib/runway/rythme.ts` ; textes dans
  `src/lib/rythme-v4.ts`. Elle touche les jours restants de l'accueil, la
  notification Apple Pay et l'alerte « peu de jours ». Éteint : empreinte de
  3 000 situations identique.
  Limite connue : une seule lecture des dépenses (1 000 au plus en 90 jours).
- Les 4 étapes Apple Pay se cochent à la main (elles se passent sur
  l'iPhone) : rien n'est gardé, elles repartent décochées à la visite
  suivante tant qu'aucun achat n'est arrivé.
- **Notifications** (décision de Tom) : pas de « Par email aussi » (l'email
  part déjà quand aucune notification n'est possible), et pas encore de
  notification « Bientôt : Box internet » avant un prélèvement (aperçu de la
  maquette 12) : ce serait une nouvelle tâche du matin.
- **Mon compte** : le bloc « Abonnement » (GoCardless) a été refait au
  chantier 9 (`settings/components/AbonnementV4.tsx`).

## Bascule (chantier 10) : ce qui a été fait

Branche locale `bascule` (partie de `v4-socle`). `v4-socle` reste telle
quelle : c'est le palier 1 de la mise en ligne (supabase/MISE-EN-PROD.md).

- **Tous les comptes en V4** : `voitInterfaceV4` et le marqueur
  `interface_v4` ne sont plus lus nulle part. Le compte démo passe en V4 lui
  aussi (Apple Pay reste fermé pour lui ; l'import d'un PDF y affiche tout de
  suite « L'envoi de fichiers est indisponible dans le compte de
  démonstration. »). Le rythme de dépense ne dépend plus que de son
  interrupteur.
- **Thème** : sans choix fait en V4 (`theme_v4` vide), l'ancien thème est
  repris : sombre devient Sombre, le reste Clair (`themeDuCompte`,
  `src/lib/reglages-v4.ts`). La couleur choisie était déjà reprise.
- **Comptes neufs en Clair** (choix de Tom) : migration 0038, `theme_v4`
  vaut « clair » par défaut. Sans elle, un compte neuf reprendrait le
  « dark » par défaut de 0019 et s'ouvrirait en Sombre. Un compte créé entre
  le palier 1 et le palier 2 voit l'ancienne interface en sombre, puis la V4
  en Clair.
- **Démo en Clair** (choix de Tom) : sa remise à zéro de la nuit pose
  `theme_v4: "clair"`, vide `couleur_v4` et éteint le rythme de dépense,
  donc un visiteur qui les change ne les laisse pas aux suivants
  (`src/lib/demo/reinitialiser.ts`).
- **Mes comptes** : sous les comptes masqués, « Masqués partout. Leurs
  opérations restent gardées. » (choix de Tom).
- **Retirés** : `/v4-essai`, `/dev/abonnement`, l'ancien cadre (menu latéral,
  barre du bas, bouton de thème, ancien tutoriel, anciens bandeaux), les
  anciennes listes, anciens formulaires et anciennes actions (Accueil,
  Opérations, Abonnements, Factures, Réglages), l'ancienne connexion, les
  anciennes parties de `/abonnement`, `/abonnement-impaye`,
  `/changer-mot-de-passe` et `/mot-de-passe-oublie`, les anciens squelettes
  des `loading.tsx` et la variante CSS `v4:`. `?v4=1` ne sert plus (un vieux
  lien qui le porte marche toujours).
- **Adresses gardées**, qui renvoient vers la V4 : `/transactions/new`
  (raccourci iOS, emails), `/transactions/{id}/edit` (notifications Apple
  Pay), `/subscriptions/new`, `/subscriptions/{id}/edit`, `/invoices/upload`,
  `/invoices/{id}`, `/invoices/{id}/pdf`.
- **Réglages** : les deux erreurs des actions d'abonnement (`?erreur=abonnement`,
  `?erreur=resiliation`) s'affichent en haut des Réglages V4.
- **Gardé exprès** : `/dev/emails` (aperçu des emails, invisible en ligne),
  encore à l'ancien habillage.
- Corrigé au passage : les espaces manquants des pages Conditions (« banque
  et ») et Confidentialité (« Notifications : », « Abonnement : »).

## Support, Administration et bloc « ÉCRANS ACTUELS » (avant la mise en ligne)

Plan validé par Tom le 24/12/2026, en trois étapes sur `bascule`.

- **A, fait** : Support en V4 (« ‹ Réglages », carte d'explication et
  adresse, Sujet, Message, « Envoyer » ; mêmes textes et même action
  serveur), carte V4 pour la démo, écran de chargement par défaut V4
  (`(app)/loading.tsx`, servi à Support et Administration). Six pièces
  partagées passées aux couleurs V4 : bouton Déconnexion, bandeau « Installe
  TCIF » (carte comme les autres bandeaux), étapes d'installation (pastilles
  dans la couleur V4), œil du mot de passe (`classeOeil` : V4 sur la
  connexion et le changement de mot de passe, inchangé sur l'inscription
  publique), message « liste indisponible ». L'ancien bloc « Notifications
  sur cet appareil », plus affiché nulle part, est retiré (son mécanisme
  sert toujours à la ligne « Sur cet appareil » des Réglages V4).
- **B, fait** : Administration en V4 (« ‹ Réglages », messages du support
  avec « Répondre » et « Marquer comme traité / Rouvrir », création de compte,
  liste des comptes avec une feuille par compte, confirmations au second
  appui avec la conséquence écrite, bouton « Copier » sur le mot de passe
  provisoire). Actions serveur inchangées (`admin/actions.ts`).
- **C, fait** : bloc retiré de `globals.css`. Le texte, le fond et la police
  de base de la V4 sont posés sur `body` sous `data-interface="v4"`, les
  blocs gris des chargements (`.squelette`) lisent le texte discret V4, la
  clé de l'écran Apple Pay garde Geist Mono. Règle `.teinte` (barre de l'ancienne page Réglages, plus utilisée) retirée.
- **Inscription et pages légales en V4** (25/12/2026, oui de Tom) :
  `/inscription`, `/conditions`, `/confidentialite` et `/mentions-legales`
  passent dans `(auth)/(publiques)` (mêmes adresses), habillées comme la
  connexion, sans compte aussi. Textes et actions inchangés, case « 18 ans »
  et contrôle Cloudflare gardés (en clair), compteur de visites Cloudflare
  gardé (`components/CompteurVisites.tsx`), ‹ retour sur les pages légales.
- **Carte « Mon compte » des Réglages sur téléphone** (25/12/2026, oui de
  Tom) : la carte noire, dont seul le mot « Mon compte » se touchait, devient
  une carte blanche toute entière touchable, avec la flèche › des autres
  lignes : initiale, prénom en gras et email dessous (sans prénom, l'email
  seul en gras), « Gratuit à vie » gardé. Bouton PC et « Supprimer mon
  compte » inchangés.
- **Accueil public en V4** (25/12/2026, oui de Tom, branche locale `accueil`) :
  même contenu et mêmes textes, habillé comme la connexion. Deux textes
  changés avec son accord : la phrase de l'aperçu (« Le solde de chaque
  compte, et le nombre de jours avant zéro. En dessous, les prochains
  prélèvements et tes dernières opérations. ») et le bouton démo, celui de la
  connexion (« Essayer la démo, sans compte »). La vidéo (ancienne interface)
  est retirée de la page, ses fichiers gardés dans `public/video/` pour une
  future vidéo V4. L'aperçu est l'accueil de l'app lui-même (`VueAccueilV4`,
  dashboard/AccueilV4.tsx) avec des données fictives fixes (27/09/2026). Au
  passage : page introuvable en V4 (`app/not-found.tsx`), image de partage
  aux couleurs V4 (polices Archivo condensé et Geist dans `src/assets/polices`),
  barre du navigateur et écran de lancement Android aux fonds V4.
  Puis nettoyage (second commit, rien de visible) : la V4 partout
  (`data-interface="v4"` sur toutes les pages, en-tête `x-tcif-interface-v4`
  et `PAGES_V4_SANS_COMPTE` retirés), les 3 anciennes polices (Bricolage,
  Figtree, IBM Plex Mono) retirées du layout et de `src/assets/polices`,
  l'ancien tableau de bord (`dashboard/components/`, avec le test de
  `dureeLisible`), l'ancien `Montant`, `VideoAccueil`, l'ancienne variante de
  `BoutonDemo`, les composants `ui/` (bouton, accordéon), `lib/utils.ts`,
  `components.json` et 5 paquets (radix-ui, class-variance-authority,
  lucide-react, clsx, tailwind-merge). Les anciennes couleurs de
  `globals.css` (et les variables `--accent-*` posées par le layout) restent
  jusqu'après la mise en ligne.
- Défaut déjà là, non corrigé : après une erreur d'envoi au support, le sujet
  et le message tapés sont effacés (le formulaire se vide après l'action).

## Après la mise en ligne

- **Vidéo de l'accueil public** : à refaire avec la V4 (les fichiers de
  l'ancienne sont dans `public/video/`), puis à remettre dans l'accroche.
- **Anciennes couleurs** : les couleurs d'avant la V4 dans `globals.css`
  (thème `.dark`, `--accent`, `--font-display`/`--font-sans`/`--font-mono`…)
  et les variables `--accent-*` du layout, plus lues par aucune page de l'app.
  À retirer après une vérification écran par écran.
- **Fonctions de `src/lib` devenues inutiles** (règles : rien n'est retiré sans
  l'accord de Tom) : `estChoixAccent` et `teinteProcheDe`
  (`accent-colors.ts`), `fluxNet` (`accounts/balance.ts`),
  `idsDesComptesVisibles` (`accounts/visible.ts`). Déjà inutiles avant :
  `addYearsToDateString` (`dates.ts`), `fichierModele`
  (`email/modeles-supabase.ts`).
- **Base** : ne rien supprimer sans demander. `user_settings.theme`,
  `accent_color` et `accent_teinte` servent encore (thème et couleur repris
  quand rien n'est choisi en V4) ; `show_category_chart` et les autres
  réglages de l'ancien tableau de bord ne servent plus ; `is_active` sert à la
  tâche du matin.
- **Marqueur `interface_v4`** : inerte. Le retirer des comptes qui le portent
  (Tom sur la PROD et sur TEST) après la liste de contrôle
  (supabase/MISE-EN-PROD.md).
- **Apple Pay pour tous** : fait le 27/12/2026 (branche `apple-pay-tous`).
  `voitApplePay` ne regarde plus le marqueur `apple_pay`, resté dans les
  comptes sans effet (à retirer un jour, sans urgence) ; toujours fermé pour
  la démo. Hors iPhone, la carte des Réglages n'apparaît qu'une fois Apple Pay
  installé, et la page Apple Pay ne crée pas de clé (elle remplacerait celle
  de l'iPhone). Rappel « Reçois une notif après chaque achat » sur la page
  Apple Pay. Confidentialité à jour (27 décembre 2026).
- **Visiteurs venus de TikTok** (27/12/2026, branche `visiteurs-tiktok`) :
  `navigateurIntegre` (`src/lib/pwa/installation.ts`) reconnaît le navigateur
  de TikTok, Instagram, Facebook/Messenger et Snapchat. Bandeau « ouvre cette
  page dans Safari / Chrome » + « Copier le lien » sur l'accueil public et
  l'inscription ; le même conseil remplace les étapes d'installation
  (EtapesInstallation) et le bouton de clé de la page Apple Pay. Accueil :
  carte « Apple Pay automatique » et question de la FAQ. D'autres apps
  (LinkedIn, Pinterest, X…) : à ajouter à la règle si des visiteurs en
  viennent.
- **Animation de l'accueil** (27/12/2026, branche `accueil-animation`) :
  `public/video/tcif-accueil-animation.mp4` (4:5, 8 s, sans son) et son image
  de départ, à droite du titre sur PC (450 px), sous les boutons sur
  téléphone. « Réduire les animations » : la source a un `media`, rien n'est
  chargé, l'image reste. Les anciennes vidéos sont retirées. Pour changer
  l'animation : remplacer les deux fichiers sous le même nom (et le texte
  alternatif dans `src/app/(public)/page.tsx` si la scène change).
- **Branche `apple-pay` sur GitHub** : à supprimer une fois `main` à jour
  (elle est contenue dans `v4-socle`).
- **PDF des factures** : pas dans la sauvegarde de nuit (docs/sauvegardes.md).
  La bascule n'y touche pas.
