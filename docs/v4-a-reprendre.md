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

- **Retirer / Déposer** (cartes épargne de l'ancien accueil) ouvrent encore
  l'ancien formulaire, même en V4 : les faire ouvrir la feuille V4 déjà
  remplie (bon type, bon compte).
- **`/transactions/new`** garde l'ancien formulaire tant que le raccourci iOS
  l'utilise pour pré-remplir. Quand la feuille V4 saura se pré-remplir depuis
  un lien, y renvoyer les comptes V4.

## Chantier 8 (réglages)

- Choix du thème Clair / Auto / Sombre (demande une migration) ; Sombre forcé
  pour les anciens écrans.
- L'œil « cacher de l'accueil » sur téléphone.

## Bascule (chantier 10)

- Retirer l'ancien squelette et la variante `v4:` des `loading.tsx`
  (accueil, opérations).
- Retirer le bloc « ÉCRANS ACTUELS » de `src/app/globals.css` et la page
  `/v4-essai`.
- Retirer l'ancienne liste des transactions (la partie « sans marqueur » de
  `transactions/(liste)/page.tsx`, `TransactionList`, `TransactionFilters`)
  et l'ancien formulaire de modification (`transactions/[id]/edit`), une fois
  que plus aucun compte n'est sans marqueur. Garder l'adresse
  `/transactions/{id}/edit` (celle des notifications Apple Pay) : pour les
  comptes V4, elle renvoie déjà vers le détail dans Opérations.
  `TransactionForm` sert encore à `/transactions/new` (voir plus haut).
- Passer la migration 0034 (`cache_accueil`) sur la PROD avant la mise en
  ligne ; `apple-pay` sur `main` avant `v4-socle`.
