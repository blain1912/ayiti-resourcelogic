# Phase 1 Paie ENARTS — Bilan des contrôles complémentaires et protocole restant

## 1. Décisions enregistrées (08/12/2026)

- Administrateur de l'institution : consultation seule de la paie.
- Directeur administratif : gère les états, les périodes et les habilitations nominatives, sans droit automatique de remise physique des chèques.
- Statut : validation technique provisoire. L'acceptation définitive attend les contrôles ci-dessous.

Ces deux règles correspondent déjà à ce qui est en place côté serveur (relu aujourd'hui). Aucune modification n'est nécessaire pour les appliquer.

## 2. Fait nouveau à connaître

Les sites en ligne ont été mis à jour le 08/12/2026 à 04:31 UTC, avec une version qui contient les écrans de la Phase 1. Il ne reste aucun changement non publié. Je n'ai trouvé aucune publication de ma part dans l'historique consulté de cette conversation. Conséquence : le menu Comptabilité est désormais visible sur egrhenarts.site et grhenarts.site pour les comptes de direction de l'ENARTS. Le rapport Phase 1 (« rien n'est publié ») n'est plus exact sur ce point.

## 3. Bilan des contrôles

| Contrôle | Réellement exécuté | Résultat | Reste à faire |
|---|---|---|---|
| Sites publiés | Lecture de l'état de publication aujourd'hui ; page d'accueil d'egrhenarts.site joignable | Version en ligne = version Phase 1 | Vérifier le menu et les écrans en ligne avec un compte connecté |
| Vrais comptes ENARTS | 07/12 : 53 vérifications en base sous l'identité des comptes, dans une transaction annulée. Aujourd'hui : liste des comptes de direction relue | 2 Directeurs administratifs (Steve Paillant, Loubert Victor Léopold), 4 comptes DRH/administrateur, aucun DG, aucun agent désigné | Aucun écran n'a été ouvert avec un vrai compte. À faire par le titulaire du compte |
| Super administrateur | 07/12 : refus serveur vérifiés (désignation, modification). Aujourd'hui : code relu | Aucun droit de paie côté serveur ; menus de paie masqués dans le code | Essai à l'écran non fait |
| Concurrence de deux opérations | Aujourd'hui : relecture des protections | Verrou sur la période et sur la fiche d'habilitation ; doublons d'exercice, de période et de désignation interdits par contrainte | Essai réel de deux opérations simultanées non fait |
| Accès aux fichiers d'émargement | Aujourd'hui : dossier privé confirmé ; lecture limitée aux personnes autorisées à consulter la paie ; essai sans connexion des 2 adresses enregistrées | Accès anonyme refusé (bon). Mais le bouton « PDF MEF » utilise une adresse publique sur un dossier privé : il échoue pour tout le monde | Corriger le bouton (voir 5), puis essayer avec un compte autorisé et un compte non autorisé |
| Mobile | Code relu : le menu mobile contient les trois entrées Comptabilité | Aucun essai sur écran de téléphone | Essai en recette à largeur téléphone |
| Concordance boutons / droits serveur | Aujourd'hui : écrans relus un par un face aux règles serveur ; 16 tests automatiques du 07/12 | Concordant pour téléversement, suppression, extraction, « marquer payé », périodes, habilitations. 4 écarts (voir 5) | Corriger les écarts, puis essai à l'écran |
| Recette (brouillon) | Comptes de test créés le 07/12 | Liens d'activation refusés (« Lien invalide ») ; nouveaux liens à générer dans la conversation du brouillon | Protocole de recette non déroulé |

État réel inchangé depuis le 07/12 : 74 lignes de paie, 2 états, 0 agent désigné, 0 exercice, 0 période, 0 entrée de journal.

## 4. Pourquoi les règles sont déjà actives en production

- L'aperçu et les sites en ligne partagent une seule base. Les règles d'accès vivent dans cette base : elles s'appliquent dès leur installation, sans publication.
- Elles ont été installées le 07/12 au démarrage de la Phase 1, avant la création du brouillon de recette. La publication ne concerne que les écrans.
- Portée : ENARTS seulement. Les autres institutions gardent exactement leur ancienne règle.
- Effet actuel à l'ENARTS : seuls les 2 Directeurs administratifs peuvent modifier la paie ; DRH et administrateur consultent. Aucun exercice n'existant, aucune ligne n'est verrouillée.

Deux choix possibles, à votre décision :

- A (recommandé) : laisser actif. Les règles en place sont celles que vous venez de valider, et un retour en arrière redonnerait la modification de la paie au DRH et à l'administrateur.
- B : suspendre le module pour l'ENARTS jusqu'à l'acceptation définitive. Un seul réglage, réversible, sans perte de donnée ; l'ancienne règle revient aussitôt et le menu Comptabilité disparaît. C'est une modification d'un réglage de production : elle exige votre autorisation explicite.

Pour les phases suivantes : toute nouvelle règle sera d'abord installée et essayée dans la recette, et la production ne sera touchée qu'après votre acceptation.

## 5. Incohérences d'écran et résolution proposée

1. Bouton « PDF MEF » / lien vers l'état : ne fonctionne pas (adresse publique, dossier privé). Résolution : ouvrir le fichier par un lien temporaire créé au moment du clic, pour les seules personnes autorisées. Aucune donnée modifiée.
2. « Créer les employés manquants » : visible même en consultation seule, et contrôlé côté serveur par une liste de rôles distincte de la règle de paie. Résolution : masquer le bouton en consultation seule et aligner le contrôle serveur sur la règle de paie ENARTS. Question à trancher : cette action reste-t-elle une action RH (DRH) ou devient-elle réservée au Directeur administratif et aux agents désignés ?
3. Entrée « Paie » du menu RH : affichée aux secrétaires, que le serveur n'autorise pas à consulter la paie (page vide probable, à confirmer à l'écran). Résolution : n'afficher l'entrée qu'aux personnes autorisées à consulter.
4. Comptes de direction sans fiche d'agent (1 administrateur, 1 DRH à l'ENARTS) : le serveur les autorise à consulter, mais l'écran calcule leurs droits à partir de la fiche et ne leur montrera probablement rien (à confirmer). Résolution : calculer l'affichage à partir du rattachement du compte, comme le serveur.
5. Doublon sans risque : « Paie » (menu RH) et « États d'émargement » (menu Comptabilité) mènent au même écran. Proposition : garder les deux jusqu'à la Phase 2.

Méthode sûre : corrections d'affichage uniquement, sauf le point 2 côté serveur ; préparées et essayées d'abord dans la recette ; tests automatiques ajoutés pour chaque règle ; rien publié sans votre accord.

## 6. Protocole restant (non destructif)

1. Recette — autorisation : aucune au-delà de la vôtre déjà donnée. Générer de nouveaux liens dans la conversation du brouillon, puis dérouler le protocole Phase 1 avec les comptes fictifs : désignation, quatre combinaisons de droits, révocation, exercice, ouverture, clôture, réouverture motivée, refus pour DG et DRH.
2. Concurrence — en recette uniquement : deux sessions lancent en même temps la même ouverture de période, la même désignation et la même création d'exercice. Attendu : une seule réussit, une seule entrée au journal.
3. Mobile — en recette, largeur téléphone : menu, écrans Habilitations, Périodes, États.
4. Fichiers — en recette après correction du point 5.1 : ouverture par un compte autorisé ; refus pour un employé ordinaire et sans connexion.
5. Super administrateur — en recette avec un compte fictif. En production seulement si vous l'autorisez nommément.
6. Vrais comptes ENARTS — lecture seule, par le titulaire lui-même (Steve Paillant) : il ouvre le menu Comptabilité et les trois écrans, sans rien créer ni désigner, et rapporte ce qu'il voit. Un DRH fait de même pour confirmer la consultation seule. Je ne me connecte à aucun compte réel.
7. Sites publiés — même vérification visuelle, par vous, sur egrhenarts.site.
8. Bilan final écrit, puis votre décision d'acceptation définitive.

Autorisations à me donner : choix A ou B (section 4) ; accord pour corriger les écarts de la section 5 ; réponse à la question du point 5.2 ; accord éventuel pour un contrôle super administrateur en production.

## 7. Ce qui ne sera pas fait

Aucune donnée réelle modifiée, aucune fusion, aucune publication, aucune acceptation du brouillon, aucun démarrage de la Phase 2, aucune connexion à un compte réel.

## Détails techniques

- Version en ligne : commit 1b7b989, qui inclut 9d114a2 (Phase 1).
- Règles : `can_view_payroll`, `can_manage_payroll`, `accounting_assert_da`, `payroll_period_transition` (verrou `FOR UPDATE`), `accounting_set_permission` (verrou `FOR UPDATE`) ; contraintes uniques sur `fiscal_years`, `payroll_periods`, `accounting_staff`.
- Fichiers : dossier `emargement-documents` privé ; `Payroll.tsx` enregistre une adresse `getPublicUrl` dans `file_url` ; correction par lien signé de courte durée dérivé du chemin, sans réécrire `file_url`.
- Écarts : `PayrollDetail.tsx` (bouton de création non conditionné), `create-employees-from-emargement` (liste de rôles propre), `Navbar.tsx` (`isRH` inclut les secrétaires), `useAccountingAccess` (dépend de `profiles`).
- Les essais en base se font par transaction annulée, sous le rôle `authenticated`.
