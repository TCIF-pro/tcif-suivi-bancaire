# Le raccourci « Ajouter à TCIF »

Fiche pour construire le raccourci sur un iPhone en **iOS 27**. Noms vérifiés
sur iOS 27.2.1, en décembre 2026.

Garde-la : chaque fois qu'on modifie le raccourci, il faut le repartager. Son
lien change, et le nouveau lien va dans `LIEN_RACCOURCI`
(`src/lib/apple-pay/regles.ts`).

## À savoir avant de commencer

- Le raccourci envoie chaque achat Apple Pay à TCIF. Si TCIF refuse
  l'achat, l'iPhone affiche pourquoi.
- **Ne mets jamais ta vraie clé dans le raccourci que tu partages.** Le lien
  est public.
- Il ne voit que les paiements faits en posant l'iPhone (ou la montre) sur
  le terminal d'un magasin. Il ne voit pas la carte physique, ni Apple Pay
  sur un site ou dans une app : ceux-là s'ajoutent à la main.

## 1. Créer le raccourci

1. Ouvre l'app Raccourcis.
2. Touche « + ». L'éditeur s'ouvre tout de suite.
3. Touche son nom, en haut, et appelle-le : `Ajouter à TCIF`

## 2. Le déclencheur « Cartes »

Sur iOS 27, l'automatisation fait partie du raccourci.

1. Ajoute le déclencheur « Cartes ». La ligne dit : « Lorsque N'importe
   quelle carte est présentée ».
2. Laisse « N'importe quelle carte ».
3. Touche la flèche ronde à droite de cette ligne. Les options s'ouvrent :
   Catégories, Commerçants, Automatisation, Notifier.
4. Laisse « Notifier » éteint.
5. Laisse « Automatisation » éteinte. Ce raccourci-ci sert de modèle à
   partager. Celui que tu utiliseras viendra du bouton des Réglages de TCIF.

## 3. Action 1 : la clé

1. Ajoute l'action « Texte ».
2. Laisse-la vide. L'iPhone demandera la clé à l'installation (point 8).

## 4. Action 2 : envoyer l'achat à TCIF

1. Ajoute l'action « Obtenir le contenu de l'URL ».
2. À la place de « URL », écris : `https://app.tcif-pro.fr/api/apple-pay`
3. Ouvre les options de l'action (la petite flèche).
4. Méthode : choisis `POST`.
5. En-têtes : ajoutes-en un.
   - Clé : `Authorization`
   - Texte : écris `Bearer`, puis **un espace**, puis choisis la variable
     « Texte » (celle de l'action 1).
6. Corps de la requête : choisis `JSON`. Ajoute 3 champs, de type Texte :

   | Clé (écrite exactement) | Valeur                         |
   | ----------------------- | ------------------------------ |
   | `montant`               | Transaction, puis Montant      |
   | `commercant`            | Transaction, puis Commerçant   |
   | `carte`                 | Transaction, puis Carte ou billet |

   - Les clés : en minuscules, sans accent, sans cédille.
   - Les valeurs viennent de la variable « Transaction », celle du
     déclencheur. Pas de « Entrée de raccourci » : elle ne contient pas ces
     informations.

## 5. Action 3 : lire la réponse de TCIF

1. Ajoute « Obtenir la valeur du dictionnaire ».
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

1. Touche ⓘ, puis « Confidentialité ».
2. Active « Autoriser l'exécution en mode verrouillé ». Il peut être déjà
   activé.

## 8. La question à l'installation

C'est elle qui demande sa clé à chaque personne qui installe le raccourci.

1. Touche ⓘ, puis « Questions à l'importation ».
2. Ajoute une question sur l'action « Texte ».
3. Question : `Colle ta clé TCIF`
4. Laisse la réponse par défaut vide.

## 9. Vérifier, puis partager

Vérifie :

- l'action « Texte » est vide : pas de vraie clé ;
- l'adresse est `https://app.tcif-pro.fr/api/apple-pay`, méthode `POST` ;
- l'en-tête est `Bearer`, un espace, puis la variable Texte ;
- les clés sont `montant`, `commercant` et `carte`.

Puis partage le raccourci et copie son lien iCloud. Il va dans
`LIEN_RACCOURCI`.

## 10. Ce que voit la personne qui installe

1. Le bouton des Réglages copie sa clé et ouvre le lien.
2. L'iPhone lui demande « Colle ta clé TCIF ».
3. Le raccourci arrive avec son automatisation éteinte. Les étapes 2 à 4 de
   la section Apple Pay des Réglages lui disent comment l'allumer.

## 11. La copie de test (étape 6)

1. Appui long sur « Ajouter à TCIF », puis « Dupliquer ».
2. Appelle la copie : `Ajouter à TCIF (test)`
3. À l'étape 6, je te donne l'adresse de test et une ligne d'en-tête en
   plus.
4. Ne partage jamais cette copie.
5. N'allume jamais l'automatisation de deux raccourcis TCIF en même temps.

## 12. À vérifier à l'étape 6 (premier vrai achat)

**Le format du montant.** Ajoute pour un temps, à la fin de la copie de
test, une action « Afficher la notification » avec Transaction, puis
Montant. Tu verras exactement ce que l'iPhone envoie. Note-le.

- TCIF comprend : `12,50 €`, `12,50`, `12.50`, `12 €`, `€12,50`,
  `12,50 EUR`, `1 234,56 €` (avec n'importe quel espace).
- TCIF refuse, avec un message, plutôt que de mal lire : `1,234.56`,
  `1.234,56 €`, `12,505 €`, et toute autre devise écrite (`$`, `USD`, `£`).
- **Signe moins** : si le montant arrive en `-12,50 €`, TCIF refusera tous
  les achats (« Montant inhabituel »). Il faudra le corriger.
- **Sans symbole** : si le montant arrive sans `€`, un achat payé dans une
  autre devise serait compté en euros.

**Ouvrir le raccourci installé.** Note comment on l'ouvre pour le modifier
sans le lancer. Lancé à la main, il affiche « Montant manquant » : c'est
sans danger.

**Titre de transport.** Si tu as un titre de transport dans Cartes, note si
un passage au portique lance le raccourci.
