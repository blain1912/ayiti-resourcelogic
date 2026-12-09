# Phase 1 Paie ENARTS — Corrections en recette et tests restants

## 1. Décisions enregistrées (09/12/2026)

- Choix A : les règles de paie restent actives en production. Aucun réglage de production n'est touché.
- Les quatre anomalies sont corrigées exclusivement dans le brouillon « Recette GRHPro Plus ».
- Création et régularisation des dossiers employés : réservées à la DRH. La Comptabilité signale les lignes non reconnues, sans créer de dossier.
- Consigné pour la Phase 2, non démarrée : l'état d'émargement MEF est réservé aux titulaires nommés, pour le salaire ordinaire. Contractuels, boni (13e mois), gratification / subvention rentrée (14e mois), primes, arriérés et autres rémunérations auront des documents distincts.

## 2. Contrainte de méthode

Cette conversation agit sur l'application réelle : elle ne peut pas modifier la recette. Les corrections sont donc confiées à la conversation du brouillon, à partir d'une consigne que je lui transmets une fois ce plan approuvé. Je ne touche à aucun fichier ni à aucune donnée de l'application réelle.

## 3. Corrections à faire dans la recette

1. Bouton « PDF MEF » et lien vers l'état : ouverture par un lien temporaire créé au moment du clic, pour les seules personnes autorisées à consulter la paie. L'adresse enregistrée n'est pas réécrite.
2. « Créer les employés manquants » : visible et utilisable par la DRH seulement. Le contrôle serveur de cette action est aligné sur la même règle. Pour la Comptabilité et le Directeur administratif : les lignes non reconnues sont affichées comme « à signaler à la DRH », sans bouton de création.
3. Entrée « Paie » du menu RH : affichée seulement aux personnes autorisées à consulter la paie (plus aux secrétaires).
4. Comptes de direction sans fiche d'agent : l'affichage des droits se calcule à partir du rattachement du compte, comme le serveur.

Un test automatique par règle modifiée. Rien n'est publié ni accepté.

Point à confirmer : au point 2, « DRH » désigne le rôle Directeur des ressources humaines seul. L'administrateur de l'institution, le DG et le Directeur administratif ne créent plus de dossier depuis cet écran.

## 4. Tests restants

En recette, avec les comptes fictifs :

1. Nouveaux liens d'activation, puis protocole Phase 1 : désignation, quatre combinaisons de droits, révocation, exercice, ouverture, clôture, réouverture motivée, refus pour DG et DRH.
2. Les quatre corrections : PDF ouvert par un compte autorisé, refusé à un employé ordinaire et sans connexion ; création de dossier permise à la DRH, refusée aux autres côté écran et côté serveur ; menu des secrétaires ; compte de direction sans fiche.
3. Concurrence : deux sessions lancent en même temps la même ouverture de période, la même désignation, la même création d'exercice. Attendu : une seule réussit, une seule entrée au journal.
4. Mobile : menu et trois écrans à largeur téléphone.
5. Super administrateur fictif : aucun accès à la paie.

En production, sans intervention de ma part :

6. Lecture seule par le titulaire du compte (Steve Paillant, puis un DRH) : ouvrir le menu Comptabilité et les trois écrans, sans rien créer, et rapporter ce qu'il voit.
7. Même vérification visuelle par vous sur egrhenarts.site.

Ensuite : bilan écrit, puis votre décision d'acceptation définitive.

## 5. Ce qui ne sera pas fait

Aucune modification ni publication de la production, aucune acceptation du brouillon, aucune connexion à un compte réel, aucun démarrage de la Phase 2.

## Détails techniques

- Fichiers concernés dans le brouillon : `Payroll.tsx`, `PayrollDetail.tsx` (lien signé de courte durée dérivé du chemin ; bouton de création conditionné au rôle `directeur_rh`), `create-employees-from-emargement` (contrôle `directeur_rh` de l'institution), `Navbar.tsx` (entrée Paie conditionnée à `canView`), `useAccountingAccess` et `accountingAccess.ts` (institution lue depuis `user_roles` quand la fiche manque).
- Les fonctions serveur du brouillon se déploient dans son propre environnement ; à vérifier par le brouillon avant de modifier `create-employees-from-emargement`, et s'arrêter si l'isolation n'est pas confirmée.
