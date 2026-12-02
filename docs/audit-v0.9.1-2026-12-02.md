# Audit de fiabilisation — 2 décembre 2026
Périmètre : V0.9.1 bêta privée et correctifs préparatoires. Aucun lancement V1.0, aucun paiement réel, aucune modification durable des données clients. Projet Supabase Alizéon uniquement.

## Changements appliqués
- Migration Supabase `20261202044907_audit_validate_bounds_and_index_foreign_keys.sql` appliquée puis versionnée : deux index de clés étrangères créés, contraintes JSON du catalogue et des demandes validées. Contrôles de conformité préalables : 0 ligne invalide. Après migration : 0 avertissement de clé étrangère non indexée ; 9 index encore inutilisés (ne pas les supprimer sur une bêta peu active).
- CSP Studio : ajout strict de `manifest-src 'self'` (les autres restrictions inchangées). Sans cette directive, `default-src 'none'` empêche le chargement du manifeste. Code et test statique vérifiés ; installation réelle encore à tester.
- Tests de régression versionnés : `tests/studio-worker.cjs` (6 groupes de comportement simulé + manifeste), `tests/backup-crypto.cjs` (10 groupes de contrôles, WebCrypto réel testé en Node 22 sur la section source extraite de GitHub). Workflow `.github/workflows/alizeon-checks.yml` : syntaxe, smoke, sauvegarde et service worker. Exécution du workflow distant non confirmée.
- Aucun changement des formules, des données de facturation, des droits SQL ou des fonctions Stripe en production.

## Résultats techniques
- 50 contrôles fonctionnels historiques et nouveaux modèles exécutés depuis les fichiers du dépôt lors de la reprise précédente, sans échec.
- 28/28 tables publiques sous RLS. Quatre tables sans politique client sont réservées au serveur ; pas de SELECT direct pour anon/authenticated. Pas de vue publique.
- Test SQL avec deux entreprises fictives et un compte membre non-administrateur : rôles owner, manager et staff ; lecture propre, écritures réservées aux rôles autorisés, lecture/écriture/insertion étrangères et auto-attribution de rôle bloquées. Restrictions catalogue Essentiel et contacts Pro vérifiées. Sous-transaction annulée et retour au nombre initial d'entreprises/journal vérifié.
- Simulation des droits Stripe en SQL lors de la reprise précédente : manuel, actif payé, statuts non éligibles, impayé, échéance expirée, formule incorrecte, suspension. Les données temporaires ont été annulées.
- Export de sauvegarde : RPC refusée pour un membre ordinaire ; administrateur autorisé, format v2 et 23 tables vérifiés, nombre d'entreprises exact. Aucun export personnel écrit sur disque par les tests SQL.
- Chiffrement : tests de round-trip Unicode, aléa, mot de passe erroné, altération de l'en-tête/sel/IV/ciphertext, fichier tronqué, mot de passe trop court, référence inter-entreprise, doublon et table manquante. Les dix groupes passent sur le code extrait de GitHub, avec Node WebCrypto.
- Service worker : six groupes de simulation passent ; un seul fichier neutre mis en cache, purge des anciennes versions Studio uniquement, activation explicite, autres pages/API non interceptées, Studio réseau no-store, repli neutre hors ligne.
- Stripe : six prix de test vérifiés (29,90/49,90/79,90 EUR mensuels et 50/80/130 EUR de création), portail et huit types d'événements webhook configurés. Un abonnement de test historique non rattaché à une entreprise ; pas de paiement réel.

## Reste à valider avant V1.0
1. Parcours authentifié de Checkout test, depuis une entreprise fictive ; vérifier création, paiement, webhook, lien entreprise, accès, portail, résiliation/réactivation et renouvellement/impayé. Ne jamais utiliser de carte réelle.
2. Cloudflare : vérifier le dernier déploiement, ouvrir Studio/Business, inspecter console et réseau, essayer installation et mise à jour iPhone Safari/PC. Les URL déployées n'étaient pas accessibles via l'outil web et Chromium local a refusé la navigation (politique d'environnement).
3. GitHub Actions : contrôler les journaux du workflow, confirmer la réussite. Le connecteur ne renvoyait aucun statut exploitable pour les push.
4. Supabase Auth : protection des mots de passe compromis désactivée (vérifier disponibilité selon forfait), récupération de mot de passe, invitation SMTP et MFA. Pas de modification d'Auth non testée.
5. Restauration complète en environnement isolé, sans écrasement de la base actuelle. Les sauvegardes applicatives excluent Auth/Stripe/secrets ; aucun test de restauration totale encore exécuté.
6. Charge : pagination d'affichage déjà présente ; lectures par lots mais chargement global des listes, limites et tests de charge à finaliser.
7. Avant activation live : statut entreprise, TVA, documents commerciaux légaux, confidentialité, domaine, configuration live distincte et Stripe Connect selon modèle. Pas d'activation live sans validation explicite.

## Complément — reprise de l'audit
- Validation des sauvegardes alignée sur les colonnes obligatoires du schéma : les identifiants absents, vides ou de type incorrect sont signalés ; les lignes métier doivent avoir une entreprise. Les prospects et autres tables dont la société est facultative restent compatibles. Aucun changement de format ni de données stockées.
- 56 contrôles synchrones de logique exécutés à partir des fichiers GitHub, dont 6 nouveaux cas de sauvegarde. Aucun échec. Les tests WebCrypto antérieurs sont distincts ; leur exécution distante sur la nouvelle révision reste à confirmer.
- Six tests de pagination avec client simulé : 601 lignes, filtre entreprise, multiple exact, liste vide, tri composite des membres, erreur réseau et réponse invalide (le filtre et le multiple exact sont testés ensemble). Réussis. Message explicite en cas de réponse non tabulaire. Le workflow inclut maintenant `tests/pagination.cjs`. Aucun test de charge réel ni pagination UI côté serveur ajoutée.
- Correctifs sur main : `2170513f`, `9e89fc4b`, `62cc0b06`, `de0c780d`, `e948d894`. Aucun changement Stripe ou Supabase durant cette reprise.
- Vérification de l'exécution distante GitHub Actions et déploiement Cloudflare encore non confirmée. L'environnement local ne peut pas cloner GitHub (résolution DNS indisponible). Les tests synchrones et simulés ont été exécutés à partir des fichiers récupérés via le connecteur.
- Correctif de compatibilité des sauvegardes : `studio_settings.id` est un entier égal à 1 (contrainte vérifiée en SQL), contrairement aux autres identifiants. Le validateur précédent le refusait. Défaut reproduit, corrigé et couvert par trois tests supplémentaires ; 59 contrôles de logique réussis. Aucun changement de données. Commits `34233031`, `8136a55a`.
