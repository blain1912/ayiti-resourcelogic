# GRHPro Plus — Module de paie — Rapport d'audit Phase 0

Aucun code, aucune donnée, aucune configuration et aucune migration n'ont été modifiés. Ce document est le seul livrable. La Phase 1 ne démarre qu'après votre validation explicite.

## 1. Faits observés

### Écrans et code
- `src/pages/Payroll.tsx` (route `/payroll`) : téléversement d'un état d'émargement, PDF uniquement, 20 Mo max, choix mois + exercice fiscal (octobre–septembre déjà géré par `fiscalYearStart`).
- `src/pages/PayrollDetail.tsx` (`/payroll/:id`) : liste des lignes extraites, bascule « Payé / Non payé », édition en ligne, « tout marquer payé », export.
- `src/components/employees/EmployeePayrollPositions.tsx` et onglet « payroll » de `src/pages/EmployeeProfile.tsx` : lecture par l'agent de ses lignes.
- `src/pages/SocialBenefits.tsx`, `src/components/reports/PayrollReport.tsx`, `PayrollDetailReport.tsx`, `src/lib/payrollAggregation.ts` : avantages sociaux et masse salariale théorique (salaire de poste), sans lien avec les paiements réels.
- Fonctions serveur : `extract-emargement` (lecture du PDF par le modèle `google/gemini-2.5-pro` via la passerelle IA Lovable), `create-employees-from-emargement`.
- Bibliothèques déjà présentes : `jspdf`, `jspdf-autotable`, `html2canvas`, `xlsx`, `qrcode`, `html5-qrcode`. Aucune bibliothèque de signature tactile ni d'OCR local.

### Base de données
- `emargement_documents` (9 colonnes) : fichier, `period_label`, `upload_date`. Pas de statut, pas de type (titulaire/contractuel), pas d'empreinte.
- `payroll_payments` (27 colonnes, montants `numeric(14,2)`) : `period` texte, `no_cheque`, `code_employe`, `nif`, `nom_complet`, `poste`, brut, `isr`, `cas_fdu`, `pension`, `cfgdct`, `aval`, `remboursement`, `autres_retenues`, net, `status`, `payment_method`, `payment_reference`, `confirmed_by`. Seul déclencheur : `updated_at`. Aucune contrainte d'unicité, aucune contrainte brut − retenues = net.
- `social_benefits_payments`, `social_benefits_settings`, `notifications` (lu/non lu, lien), `hr_audit_log`, `account_audit_log`, `employee_documents`, `profiles` (`nif`, `cin`, `code_budgetaire`, `professor_code_budgetaire`, `employment_type`), `organizations.time_zone`.
- `manual_payments` concerne l'abonnement des organisations à la plateforme, pas la paie.
- Données réelles : 2 documents téléversés, 74 lignes d'une seule période (2026-01), toutes « non_paye », 1 ligne non rattachée à une fiche, aucun numéro de chèque en double. Agents : 93 permanents, 27 professeurs, 3 contractuels.

### Rôles et accès
- Rôles existants (`app_role`) : admin, directeur_general, directeur_administratif, directeur_rh, approbateur_conges, secretaire, secretaire_academique, employe, user. Attribués : 6 admin, 5 DRH, 3 DA, 1 DG, 30 employés.
- Aucun rôle Comptabilité. « Responsable de la comptabilité » n'existe que comme libellé de fonction dans `src/lib/responsibilities.ts`, sans droit associé.
- `payroll_payments`, `emargement_documents`, `social_benefits_payments` : gestion complète pour `has_admin_role` (admin, DG, DA, DRH) ; l'agent lit ses propres lignes.
- Stockage : `emargement-documents` et `employee-documents` privés ; règles de lecture/écriture limitées à l'organisation et à `has_admin_role`.

## 2. Problèmes constatés dans l'existant

1. Le DRH peut modifier les paiements (règle `has_admin_role`), contraire au cahier des charges ; le DG aussi.
2. Ré-extraction : `extract-emargement` supprime toutes les lignes du document puis réinsère ; les statuts « payé » et références saisies sont perdus, et un échec d'insertion laisse le document vide.
3. La période d'une ligne vient du mois choisi au téléversement, pas du document lu.
4. Les montants illisibles sont enregistrés à 0 (`Number(x) || 0`) : contraire à « ne pas inventer ».
5. `Payroll.tsx` enregistre une adresse « publique » pour un espace de stockage privé ; les liens « voir le PDF » de `Payroll.tsx` et `PayrollDetail.tsx` pointent dessus. Hypothèse à tester : ces liens ne s'ouvrent pas.
6. Suppression définitive possible d'un état et, en cascade, de toutes ses lignes (`ON DELETE CASCADE`).
7. Aucune trace d'audit sur les changements de statut de paiement ; date de paiement prise sur le navigateur.
8. « Payé » confond réception, remise et encaissement.
9. Rapprochement par NIF seul ; un seul code MEF par ligne, aucun historique de codes multiples par agent.
10. `social_benefits_payments` : montants `numeric` sans précision fixée.

## 3. Manques par rapport au cahier des charges

Rôle Comptabilité ; exercices et périodes avec ouverture/clôture ; import Excel et scans ; tableaux contractuels ; identifiants MEF multiples ; nature de paiement ; affectation d'un chèque à plusieurs mois/exercices ; arriérés ; registre des chèques et numérisation chèque + talon ; retenues extensibles à libellés originaux (FDU, 1/30, Assurance, Augm., E/F, DGI/TCA, AV/BNC, Logement social absentes) ; distribution avec signature ; reçus immuables avec empreinte ; mandats et autorisations ; virements ; notifications de paie ; « Ma rémunération » ; tableau de bord et menu Comptabilité ; registre d'émargement interne ; rapports ; archives.

## 4. Réutilisable

`emargement_documents` et `payroll_payments` (conservées, étendues, les 74 lignes reprises comme lignes d'état MEF), espace `emargement-documents`, `notifications`, `hr_audit_log`, `organizations.time_zone`, logique d'exercice fiscal de `Payroll.tsx`, génération PDF/Excel/QR existante, extraction IA existante comme base du contrôle humain, fonctions d'accès `has_role` / `user_in_organization`.

## 5. Migrations proposées (non exécutées)

Toutes additives, sans suppression ni renommage.
- Phase 1 : valeur `comptable` dans `app_role` ; fonctions `has_accounting_access` et `can_authorize_mandates` ; `fiscal_years`, `payroll_periods` ; resserrement des règles d'écriture sur `payroll_payments`/`emargement_documents` (Comptabilité + DA ; DRH et DG en lecture).
- Phase 2 : colonnes sur `emargement_documents` (type, statut, empreinte, période lue) ; `employee_mef_codes` ; `contractor_payment_tables` et lignes ; remplacement de la cascade par une archive.
- Phase 3 : `pay_cheques`, `pay_cheque_deductions` (libellé original + montant), `pay_cheque_scans`, espace privé `cheque-scans`, unicité (organisation, numéro de chèque).
- Phase 4 : `salary_entitlements`, `payment_allocations` (plusieurs-à-plusieurs chèque ↔ période), `salary_arrears`.
- Phase 5 : `cheque_handovers`, `cheque_handover_items` (un chèque ne peut être remis qu'une fois, verrou en base), `handover_signatures`, `handover_receipts` (empreinte, non modifiables).
- Phase 6 : `cheque_mandates`, `cheque_mandate_items`, `mandate_decisions`.
- Phase 7 : `bank_transfers`.
- Transversal : `payroll_audit_log`, opérations de remise et de décision exécutées côté serveur en une seule transaction, horodatage serveur.

## 6. Risques de régression

- Resserrer les droits retire au DRH et au DG la modification actuelle : à annoncer aux 5 DRH.
- `PayrollDetail`, onglet paie de la fiche agent, `create-employees-from-emargement` et les rapports lisent `payroll_payments` : colonnes existantes conservées telles quelles.
- Changer la sémantique de « payé » : les 74 lignes actuelles sont toutes « non_paye », reprise sans ambiguïté.
- Masse salariale théorique (`payrollAggregation.ts`) inchangée et tenue séparée de la paie réelle.
- Ajouter une valeur à `app_role` touche `RoleManagement.tsx` et les listes de rôles codées dans les fonctions serveur.

## 7. Sécurité

- Signatures, CIN, scans de chèques et données bancaires dans des espaces privés, liens temporaires uniquement.
- Lecture du contenu des chèques : aujourd'hui l'extraction envoie le PDF à un modèle IA externe via la passerelle Lovable. À valider par vous avant toute lecture de chèques (voir questions).
- 3 alertes de sécurité antérieures restent ouvertes sur le projet, hors périmètre paie.
- Super administrateur : accès technique, sans droit de remise ni d'autorisation.

## 8. Plan par phase (chaque phase validée séparément)

1. Gouvernance et périodes : rôle Comptabilité, droits, exercices, périodes, menu Comptabilité (entrées réelles seulement).
2. Documents de paie : états MEF PDF/Excel/scan, contrôle humain, anomalies, tableaux contractuels, ré-extraction sans perte.
3. Chèques : registre, numérisation, lecture assistée contrôlée, notifications.
4. Arriérés et rapprochements : droits, affectations multi-périodes, soldes.
5. Distribution : sélection, signature, reçu PDF, registre interne.
6. Mandats : demande, PDF, vérification, autorisation DA, exécution.
7. Virements.
8. Ma rémunération : cumuls, deux modes d'exercice.
9. Rapports et archives.
10. Tests finaux.

## 9. Tests prévus

Tests automatiques des règles (brut − retenues = net, cumuls par exercice de rémunération et de paiement sans double comptage, arriéré de septembre 2026 remis en décembre 2026, un chèque sur plusieurs mois, plusieurs chèques par mois, paiement partiel) ; tests d'accès par rôle et d'isolation entre institutions ; double remise et double exécution de mandat simultanées ; mandat autorisé, refusé, révoqué ; virement confirmé/rejeté ; lecture incertaine ; doublons ; notifications sans doublon ; non-régression des écrans Paie, Avantages sociaux, Rapports et fiche agent.

## 10. Questions ouvertes

1. Durée de validité d'un mandat.
2. Durée de conservation des originaux numérisés.
3. Valeur juridique de la signature tactile, ou papier signé obligatoire.
4. Moteur de lecture des chèques : le modèle IA déjà utilisé pour les états est-il autorisé pour les chèques et talons ?
5. Le rôle Comptabilité : nouveau rôle distinct, un ou plusieurs comptables par institution ?
6. Le DG garde-t-il un droit de modification ou seulement la supervision ?
7. Les lignes de janvier 2026 sont-elles un état titulaires uniquement ?
8. Le périmètre concerne-t-il toutes les institutions de la plateforme ou d'abord l'ENARTS ?
9. Codes MEF multiples : `code_budgetaire` et `professor_code_budgetaire` sont-ils les codes employé MEF, ou des codes distincts ?
10. Fuseau horaire : `organizations.time_zone` fait-il foi pour les reçus ?
