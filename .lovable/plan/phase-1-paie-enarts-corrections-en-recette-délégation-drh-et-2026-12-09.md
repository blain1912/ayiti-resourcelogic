# Phase 1 Paie ENARTS — Corrections en recette, délégation DRH et tests restants

## 1. Décisions enregistrées

- Règles de paie maintenues actives en production (choix A).
- Corrections et tests uniquement dans le brouillon « Recette GRHPro Plus ».
- Dossiers employés : création et régularisation réservées à la DRH. Le Directeur RH peut déléguer ce droit, nommément, à des agents de la DRH : habilitation individuelle, facultative, révocable, journalisée, contrôlée côté serveur, sans droit sur la paie.
- La Comptabilité signale les employés non reconnus, sans créer de dossier.
- Consigné pour la Phase 2, non démarrée : état MEF réservé aux titulaires nommés pour le salaire ordinaire ; documents distincts pour contractuels, 13e mois, 14e mois, primes, arriérés et autres.

## 2. Constats vérifiés aujourd'hui

- Aucune habilitation RH individuelle n'existe : la création de dossiers repose uniquement sur les rôles.
- Depuis un état d'émargement, la création est aujourd'hui permise à l'administrateur, au DG, au Directeur administratif et au DRH.
- Le mécanisme « désignation nominative + journal » de la Comptabilité existe et sert de modèle ; il n'est pas réutilisable tel quel, car il donne des droits sur la paie.

## 3. Corrections à faire dans la recette

1. Bouton « PDF MEF » : lien temporaire créé au clic, pour les seules personnes autorisées à consulter la paie.
2. Dossiers depuis un état d'émargement :
   - Comptabilité et Directeur administratif : bouton « Signaler à la DRH » sur les lignes non reconnues ; plus de bouton de création.
   - DRH et agents délégués : liste « Employés signalés » dans l'espace RH, limitée à l'identité (nom, NIF, code, période), sans montant ; création du dossier depuis cette liste.
   - Directeur RH : écran pour déléguer et retirer ce droit, avec journal non modifiable (auteur, bénéficiaire, opération, date et heure).
3. Entrée « Paie » du menu RH : affichée seulement aux personnes autorisées à consulter la paie.
4. Comptes de direction sans fiche d'agent : droits d'affichage calculés comme le serveur.

Périmètre : ENARTS (institutions où le module est activé). L'ajout d'un employé depuis la liste des employés n'est pas modifié.

## 4. Tests restants

En recette, comptes fictifs :
1. Nouveaux liens d'activation, puis protocole Phase 1 complet.
2. Les quatre corrections, écran et serveur.
3. Délégation : accordée, retirée, journalisée ; refusée à tout autre que le Directeur RH ; l'agent délégué ne voit aucune ligne ni aucun montant de paie ; la Comptabilité ne peut pas créer de dossier.
4. Concurrence, mobile, super administrateur fictif.

En production, sans moi : lecture seule par Steve Paillant et un DRH, puis par vous sur egrhenarts.site. Ensuite bilan écrit et votre décision.

## 5. Consigne exacte à coller dans la conversation du brouillon « Recette GRHPro Plus »

> Travailler uniquement dans cette recette. Avant toute modification, confirmer que la base, les comptes, les fichiers et les fonctions serveur de ce brouillon sont séparés de l'application réelle ; si un seul de ces points n'est pas confirmé, s'arrêter et me le dire. Ne rien publier, ne pas accepter le brouillon, ne pas commencer la Phase 2, ne se connecter à aucun compte réel, n'utiliser que des comptes et données fictifs.
>
> A. Générer de nouveaux liens d'activation pour papoucheblain1911@gmail.com et metblain@gmail.com, après avoir vérifié avec un compte fictif la redirection et la durée de validité ; me les donner ici, sans les ouvrir.
>
> B. Corriger :
> 1. Le bouton « PDF MEF » et le lien vers l'état : lien temporaire créé au clic, réservé aux personnes autorisées à consulter la paie ; ne pas réécrire l'adresse enregistrée.
> 2. Retirer « Créer les employés manquants » pour la Comptabilité, le Directeur administratif, le DG et l'administrateur. Le remplacer par « Signaler à la DRH » sur les lignes non reconnues.
> 3. Créer une habilitation « création des dossiers employés » : accordée et retirée nommément par le Directeur RH seul, individuelle, facultative, révocable, journal non modifiable (auteur, bénéficiaire, opération, date et heure du serveur), contrôlée côté serveur, sans aucun droit sur la paie. Ajouts uniquement, sur le modèle des habilitations de la Comptabilité ; ne modifier aucun rôle et n'élargir aucun accès existant.
> 4. Donner au DRH et aux agents délégués une liste « Employés signalés » limitée à l'identité (nom, NIF, code, période), sans montant, d'où ils créent le dossier. Contrôle serveur : DRH ou agent délégué de l'institution uniquement.
> 5. N'afficher l'entrée « Paie » du menu RH qu'aux personnes autorisées à consulter la paie.
> 6. Calculer l'affichage des droits des comptes de direction sans fiche d'agent à partir du rattachement du compte.
> Ne pas modifier l'ajout d'un employé depuis la liste des employés. Un test automatique par règle.
>
> C. Tester et rapporter, en distinguant ce qui a réellement été exécuté : protocole Phase 1 ; chaque correction côté écran et côté serveur ; délégation accordée, retirée, journalisée et refusée aux autres ; agent délégué sans accès aux lignes ni aux montants ; deux opérations simultanées (ouverture de période, désignation, création d'exercice) ; écrans à largeur téléphone ; super administrateur fictif sans accès à la paie.

## 6. Ce qui ne sera pas fait

Aucune modification ni publication de la production, aucune acceptation du brouillon, aucune connexion à un compte réel, aucune Phase 2.

## Détails techniques

- Nouvelles tables dans la base de la recette : habilitations RH, journal, signalements ; écritures par fonctions `security definer` uniquement ; lecture des signalements sans jointure sur `payroll_payments`.
- `create-employees-from-emargement` : contrôle remplacé par DRH ou délégué ; `has_hr_access` et la règle d'insertion de `profiles` inchangées.
- Fichiers : `Payroll.tsx`, `PayrollDetail.tsx`, `Navbar.tsx`, `useAccountingAccess`, `accountingAccess.ts`.
