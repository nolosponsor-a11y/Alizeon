# Alizéon — préparation du basculement du 9 décembre 2026

Loan a explicitement autorisé la mise en production avant sa vérification personnelle. Aucun service payant ni paiement réel ne doit être activé. Contact public confirmé : alizeon.re@gmail.com. Loan n'a pas encore de statut d'entreprise ni de SIRET : présentation et échanges possibles, souscription fermée.

## Périmètre livré

- Trois offres, demandes de rendez-vous confirmées manuellement, sites créés hors Alizéon puis importés et publiés par Studio.
- Pro/Premium : récompense choisie par l'entreprise, tampons, historique paginé, annulation de la dernière opération avec motif et événement de correction conservé.
- Carte client en lecture seule : lien privé demandé par le client, valable un an, renouvelable et révocable. Aucun nom, e-mail ou téléphone n'est exposé. Le lien est un secret : toute personne qui le possède peut lire le solde. Les empreintes des liens sont dans un schéma privé et ne sont pas incluses dans l'export applicatif ; les liens doivent être réémis après une restauration applicative.
- Application web par entreprise à `/sites/<slug>/`, manifeste, identité et périmètre distincts, icône PNG avec les initiales de l'entreprise, bouton d'installation et aide iOS/Android. Le logo personnalisé comme icône peut être ajouté ultérieurement. Connexion Internet nécessaire ; aucun cache de données privées ou de cartes.
- Le formulaire d'Alizéon prépare un e-mail vers alizeon.re@gmail.com, à confirmer dans la messagerie du visiteur. Il ne prétend pas avoir envoyé un message et n'utilise plus l'ancien endpoint de prospects fictifs.

## Protection et vérifications

Référence frontend de retour : `809be627f68bb45f5ee17e96fcb180ac604dae28`.

Un instantané transactionnel des 65 tables accessibles des schémas public, auth et storage, accompagné des migrations, colonnes, fonctions et politiques, a été exporté puis chiffré en AES-256-GCM. La sauvegarde et sa clé séparée sont conservées dans les fichiers privés de Loan, jamais dans Git. Ce n'est pas un `pg_dump` complet du service Supabase : paramètres de plateforme, secrets et fonctions Edge ne sont pas restaurés par ce fichier. Aucun de ces éléments n'est modifié par ce basculement.

Les données publiques ont été restaurées dans un PostgreSQL 17 indépendant. Les identifiants Auth nécessaires ont été reconstitués sans utiliser les mots de passe réels. Avant et après application des sept migrations V2, les lignes existantes et leurs anciennes colonnes sont identiques, et les clés étrangères sont vérifiées. Les secrets Auth exportés ne sont pas utilisés dans les essais. Les comptes et le stockage de production ne sont pas modifiés.

Les essais SQL utilisent des identités fictives : isolation des entreprises, droits, annulation répétée refusée, liens invalides, renouvellement, révocation, déclassement et dépublication. Les tests navigateur utilisent un backend fictif ; le contrôle sur iPhone physique restera à faire par Loan.

## Basculement

1. Tests locaux et CI du commit candidat.
2. Vérifier la stabilité des données depuis l'instantané, appliquer les migrations additives dans une transaction et contrôler les privilèges.
3. Mettre à jour `main` depuis le candidat validé. Cloudflare construit le frontend et les routes Pages Functions `/sites/*` ; les autres routes restent statiques.
4. Vérifier `release.json`, les pages publiques, les manifestes, les icônes et les refus des liens de carte invalides.
5. Si nécessaire, revenir au frontend de référence. Ne pas supprimer les nouvelles tables ou les données créées après basculement.

## Avant encaissement

Immatriculation, mentions professionnelles et conditions commerciales définitives restent à établir avec Loan. Stripe demeure en test. Les prix existants sont conservés sans activer de souscription. La validation d'une installation sur un vrai iPhone et la réception d'un e-mail envoyé volontairement par Loan restent des contrôles humains.
