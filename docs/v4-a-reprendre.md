# V4 : à reprendre plus tard

Ce qui a été laissé de côté pendant les chantiers V4, volontairement, avec ce
qui déclenchera la reprise. À relire avant la bascule (chantier 10).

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
  lien des emails de rappel) renvoie les comptes V4 sur
  `/dashboard?ajouter=1` avec les mêmes paramètres (noms des comptes et de la
  catégorie). L'ancienne interface garde l'ancien formulaire.

## Abonnements (chantier 6)

- **La pause n'existe plus en V4** (décision de Tom). La colonne `is_active`
  reste : la V4 ne montre que les abonnements actifs, crée avec `true` et n'y
  touche jamais en modifiant ; la tâche du matin et l'ancienne interface la
  lisent toujours. Un abonnement en pause est donc invisible en V4 (aucun au
  19/12/2026 sur la PROD).
- **Notes** : la V4 ne les montre pas et n'y touche pas (celles de l'ancienne
  interface restent en base).

## Factures (chantier 7)

- **Pas de recherche** dans la page Factures V4 (décision de Tom). À ajouter
  si la liste devient longue.
- **Date du paiement** : en V4, « Je l'ai payée / encaissée » crée
  l'opération à la date du jour ; l'ancienne interface la crée à la date de
  la facture. Modifier une facture payée ne déplace jamais la date de son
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
  compte masqué depuis l'ancienne interface se réaffiche dans Mes comptes.
- Fait à l'étape C : catégories, libellés rapides et export CSV dans des
  feuilles V4.
- Fait à l'étape D : l'écran « Apple Pay automatique »
  (`/settings/apple-pay`, marqueur `apple_pay` seulement) avec les vraies
  étapes, le bloc « Ça marche », les cartes et Désactiver ; et le choix
  « Épargne » de la feuille « Nouvel abonnement » (virement vers un livret
  choisi ; sans livret, renvoi vers Mes comptes). Le livret d'arrivée d'un
  abonnement épargne existant ne change toujours pas en modifiant.
- Fait à l'étape E : « Compter mon rythme de dépense » (Réglages, section
  Calcul, éteint par défaut, comptes V4 seulement). Règle validée par Tom le
  23/12/2026, dans `src/lib/runway/rythme.ts` ; textes dans
  `src/lib/rythme-v4.ts`. Elle touche les jours restants de l'accueil, la
  notification Apple Pay et l'alerte « peu de jours » ; l'ancien tableau de
  bord ne la lit jamais. Éteint : empreinte de 3 000 situations identique.
  Limite connue : une seule lecture des dépenses (1 000 au plus en 90 jours).
- Les 4 étapes Apple Pay se cochent à la main (elles se passent sur
  l'iPhone) : rien n'est gardé, elles repartent décochées à la visite
  suivante tant qu'aucun achat n'est arrivé.
- **Notifications** (décision de Tom) : pas de « Par email aussi » (l'email
  part déjà quand aucune notification n'est possible), et pas encore de
  notification « Bientôt : Box internet » avant un prélèvement (aperçu de la
  maquette 12) : ce serait une nouvelle tâche du matin.
- **Mon compte** : le bloc « Abonnement » (GoCardless) y est repris tel quel,
  avec son ancien habillage. À refaire au chantier 9.

## Bascule (chantier 10)

- Retirer l'ancien squelette et la variante `v4:` des `loading.tsx`
  (accueil, opérations, réglages, Mes comptes, Épargne, `/transactions/new`).
- **Réglages** : retirer l'ancienne page (la partie « sans marqueur » de
  `settings/page.tsx`, l'ancienne section Apple Pay comprise) et les
  composants qu'elle seule utilise (`InstallationApplePay` ne garde alors que
  ses textes et `useCleApplePay`). La colonne `theme`
  et l'ancien choix de couleur ne servent plus : ne pas les supprimer en base
  sans demander.
- Retirer le bloc « ÉCRANS ACTUELS » de `src/app/globals.css` et la page
  `/v4-essai`.
- Retirer l'ancienne liste des transactions (la partie « sans marqueur » de
  `transactions/(liste)/page.tsx`, `TransactionList`, `TransactionFilters`)
  et l'ancien formulaire de modification (`transactions/[id]/edit`), une fois
  que plus aucun compte n'est sans marqueur. Garder l'adresse
  `/transactions/{id}/edit` (celle des notifications Apple Pay) : pour les
  comptes V4, elle renvoie déjà vers le détail dans Opérations.
  `TransactionForm` sert encore à `/transactions/new` pour l'ancienne
  interface (les comptes V4 sont renvoyés sur la feuille de l'accueil).
- **Abonnements** : avant de retirer la pause de l'ancienne interface,
  vérifier qu'aucun abonnement n'est en pause (SQL Editor, lecture seule) :

  ```sql
  select count(*) from public.subscriptions where not is_active;
  ```

  S'il y en a, demander à Tom : les réactiver ou les supprimer. Puis retirer
  l'ancienne liste (la partie « sans marqueur » de
  `subscriptions/(liste)/page.tsx`, `SubscriptionList`,
  `ToggleSubscriptionButton`, `DeleteSubscriptionButton`), l'ancien
  squelette de `subscriptions/(liste)/loading.tsx`, et les anciens
  formulaires (`subscriptions/new`, `subscriptions/[id]/edit`,
  `SubscriptionForm`, les actions `createSubscription`,
  `updateSubscription`, `deleteSubscription`, `toggleSubscriptionActive`).
  Garder les deux adresses : pour les comptes V4, elles renvoient déjà vers
  la feuille (`?nouveau=1`) et le détail (`?abo=…`).
- **Factures** : retirer l'ancienne liste (la partie « sans marqueur » de
  `invoices/(liste)/page.tsx` et son squelette dans `loading.tsx`), l'ancien
  import (`invoices/upload`, sauf `MESSAGES_ERREUR` et
  `codeErreurStockage` que la V4 réutilise : les déplacer), l'ancien détail
  (`invoices/[id]/page.tsx` et la variante `v4:hidden` de son
  `loading.tsx`) et les anciennes actions de `invoices/actions.ts`. Garder
  les adresses `/invoices/upload` et `/invoices/{id}` : pour les comptes V4,
  elles renvoient déjà vers la feuille d'import (`?importer=1`) et le détail
  (`?facture=…`). Garder `/invoices/{id}/pdf`.
- **Connexion et abonnement TCIF** (chantier 9) : la connexion V4 ne
  s'ouvre aujourd'hui qu'avec `?v4=1` (en-tête `x-tcif-interface-v4` posé
  par `lib/supabase/middleware.ts`, lu par `app/layout.tsx`). À la bascule :
  en faire la page normale de `/login` et `/mot-de-passe-oublie`, retirer
  `?v4=1`, l'en-tête (garder celui de `/dev/abonnement`, ou retirer cette
  page), `ConnexionActuelle.tsx`, l'ancien bouton de `BoutonDemo` et les
  parties « sans marqueur » des pages `/abonnement`, `/abonnement-impaye`,
  `/changer-mot-de-passe`, des bandeaux de `(app)/layout.tsx` et
  d'`AbonnementSection`.
- Passer la migration 0034 (`cache_accueil`) sur la PROD avant la mise en
  ligne ; `apple-pay` sur `main` avant `v4-socle`.
