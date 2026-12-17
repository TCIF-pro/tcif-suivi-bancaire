# Le raccourci « Ajouter à TCIF »

Fiche pour construire le raccourci sur un iPhone en **iOS 27**. Garde-la :
chaque fois qu'on modifie le raccourci, il faut le repartager, et son lien
change.

## À savoir avant de commencer

- Le raccourci envoie chaque achat Apple Pay à TCIF. Si TCIF refuse
  l'achat, l'iPhone affiche pourquoi.
- **Ne mets jamais ta vraie clé dans le raccourci que tu partages.** Le lien
  est public.
- Il ne voit que les paiements faits en posant l'iPhone (ou la montre) sur
  le terminal d'un magasin. Il ne voit pas la carte physique, ni Apple Pay
  sur un site ou dans une app : ceux-là s'ajoutent à la main.
- Apple n'a pas encore de guide en français pour iOS 27. Si un nom de cette
  fiche est différent sur ton iPhone, note ce que tu vois et dis-le-moi.

## 1. Créer le raccourci

1. Ouvre l'app Raccourcis.
2. Touche « + » pour créer un raccourci.
3. Touche son nom, en haut, et appelle-le : `Ajouter à TCIF`

## 2. Le déclencheur « Transaction »

Sur iOS 27, l'automatisation se range dans le raccourci lui-même.

1. Touche « Modifier », puis « Automatisation ».
2. Choisis « Transaction ».
3. Choisis la ou les cartes que tu utilises avec Apple Pay.
4. Laisse l'automatisation **éteinte** : TCIF ne recevra les achats qu'après
   la mise en ligne (étape 7).

## 3. Action 1 : la clé

1. Cherche l'action « Texte » et ajoute-la.
2. Écris dedans : `colle ta clé ici`

## 4. Action 2 : envoyer l'achat à TCIF

1. Cherche l'action « Obtenir le contenu de l'URL » et ajoute-la.
2. À la place de « URL », écris : `https://app.tcif-pro.fr/api/apple-pay`
3. Ouvre les options de l'action (la petite flèche).
4. Méthode : choisis `POST`.
5. En-têtes : ajoutes-en un.
   - Clé : `Authorization`
   - Texte : écris `Bearer`, puis **un espace**, puis choisis la variable
     « Texte » (celle de l'action 1).
6. Corps de la requête : choisis `JSON`. Ajoute 3 champs, de type Texte :

   | Clé (écrite exactement) | Valeur                                    |
   | ----------------------- | ----------------------------------------- |
   | `montant`               | Entrée du raccourci, puis le montant      |
   | `commercant`            | Entrée du raccourci, puis le commerçant   |
   | `carte`                 | Entrée du raccourci, puis la carte        |

   - Les clés : en minuscules, sans accent, sans cédille.
   - Pour une valeur : touche la case, choisis « Entrée du raccourci », puis
     touche la bulle bleue. Une liste de détails s'ouvre : choisis le bon.
   - **Si la liste ne montre pas le montant, le commerçant et la carte,
     arrête-toi et dis-moi ce que tu vois.**

## 5. Action 3 : lire la réponse de TCIF

1. Cherche « Obtenir la valeur du dictionnaire » et ajoute-la.
2. Elle doit dire : Obtenir **Valeur** pour `message` dans **Contenu de
   l'URL**.

## 6. Action 4 : afficher un refus

1. Ajoute « Si ». Il doit dire : Si **Valeur du dictionnaire** **a une
   valeur**.
2. Ajoute « Afficher la notification ». Glisse-la juste sous « Si », avant
   « Sinon ».
3. Dans la notification, mets la variable « Valeur du dictionnaire ».
4. Ne mets rien sous « Sinon » : quand l'achat passe, c'est TCIF qui envoie
   sa notification.

## 7. Tourner sans demander

1. Touche « Modifier », puis le bouton ⓘ.
2. Touche « Confidentialité », puis active « Autoriser l'exécution lorsque
   verrouillé ».

Apple précise qu'ensuite l'automatisation ne te prévient pas quand elle se
lance.

## 8. La question à l'installation

C'est elle qui demande sa clé à chaque personne qui installe le raccourci.

1. Dans les infos du raccourci (ⓘ), cherche « Configuration », puis
   « Ajouter une question ».
2. Choisis la case de l'action 1 (`colle ta clé ici`).
3. Question : `Colle ta clé TCIF`
4. Laisse la réponse par défaut vide.

## 9. Vérifier, puis partager

Vérifie :

- l'action 1 contient `colle ta clé ici`, et pas une vraie clé ;
- l'adresse est `https://app.tcif-pro.fr/api/apple-pay` ;
- l'en-tête est `Bearer`, un espace, puis la variable Texte ;
- les clés sont `montant`, `commercant` et `carte`.

Puis :

1. Touche le bouton Partager.
2. Choisis « Copier le lien iCloud ».
3. Envoie-moi le lien. Il va dans `LIEN_RACCOURCI`
   (`src/lib/apple-pay/regles.ts`).

## 10. Essayer le lien

1. Ouvre le lien sur ton iPhone et ajoute le raccourci.
2. L'iPhone doit te demander : « Colle ta clé TCIF ». Il peut aussi te
   demander une carte.
3. D'après des développeurs (pas Apple), un raccourci installé par lien
   arrive avec son automatisation éteinte. Note ce que tu vois.
4. Supprime ce deuxième exemplaire après l'essai.

## 11. La copie de test (étape 6)

1. Appui long sur « Ajouter à TCIF », puis « Dupliquer ».
2. Appelle la copie : `Ajouter à TCIF (test)`
3. À l'étape 6, je te donne l'adresse de test et une ligne d'en-tête en
   plus.
4. Ne partage jamais cette copie.
5. N'allume jamais l'automatisation des deux raccourcis en même temps.
