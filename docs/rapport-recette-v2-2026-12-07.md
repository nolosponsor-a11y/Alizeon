# Alizéon V2 — rapport de préparation à la recette

7 décembre 2026. Branche `v2-sites-sur-mesure`, base de départ `5868474c`, production `main` à `809be627`. Cette branche de développement est le seul emplacement distant modifié. Les essais intégrés utilisent des données fictives et une base locale jetable. **Verdict : prêt pour recette sur un environnement isolé.** La mise en production attend la recette de Loan et les contrôles distants indiqués ci-dessous.

## Livraisons

| Commit distant | Changement | Vérification |
| --- | --- | --- |
| `55b0eb3` | Nouvelle migration additive. Validation serveur des évolutions de modules, préservation de la provenance des types, vérification des fiches anciennes et verrouillage concurrent des modifications. | Refus de changements de types, options retirées, champs devenus obligatoires, réactivation de clés et courses entre deux connexions. |
| `2e66d94` | Recherche globale des fiches métier par fonction SQL limitée à 41 résultats, sur les champs actifs et les lignes permises par RLS. Index des pages corrigé. | Accents, nombres, anciennes données masquées, pages de 40, rôles, suspension et séparation entre entreprises. |
| `8abec84` | Confirmation d’import adaptée aux effets du fichier complet, du patch et de l’extension. Annulation neutre, restauration de la configuration précédente, erreur de fichier illisible. | Parcours navigateur et tests de formats. |
| `43f0c63` | Présentation bêta alignée sur les demandes et les encaissements manuels, sans promesse de paiement réel automatique. | Revue fonctionnelle des tarifs et des parcours publics. |

Le dépôt local porte les mêmes arbres Git que les commits distants. La campagne [GitHub Actions 155](https://github.com/nolosponsor-a11y/Alizeon/actions/runs/47774836532) s'est terminée avec cinq jobs réussis. Les journaux ont été consultés, y compris les résultats de la restauration et de l'audit d'accessibilité. `main` reste à `809be627`.

## Vérifications réellement exécutées

- La campagne 155 valide la syntaxe, les tests fonctionnels, les imports JSON et ZIP, le transport simulé du webhook Stripe, les restrictions de facturation, 20 pages HTML, 237 identifiants, 212 références locales, 44 groupes de parcours navigateur et les cinq jobs complets.
- PostgreSQL 17 a reconstruit deux bases jetables depuis les 34 migrations du dépôt. Le scénario de restauration a comparé 24 tables et un export ancien. Les contrôles couvrent les rôles, RLS, les droits sur les colonnes, l’isolation des entreprises, la suspension, les formules et les écritures concurrentes. Les deux ordres d’arrivée de la modification de schéma et de la fiche ont été exécutés.
- Le navigateur réel sous Chromium, en 1440 et 393 px simulés, a exécuté 45 groupes de parcours avec axe-core 4.14.1. Sur 45 vues, aucune violation automatique. Des résultats `incomplete` de contraste sur 17 vues demandent inspection humaine des illustrations et des éléments superposés. Un attribut ARIA de l'illustration d’accueil a été corrigé dans la vérification suivante.
- Une pile locale indépendante avec Auth, PostgREST et PostgreSQL a créé deux comptes fictifs. L’interface Studio a importé et publié deux sites différents pour deux entreprises, refusé un slug incorrect et dépublié un site indépendamment. Business a créé une fiche, retrouvé « Été à Cilaos » via une recherche sans accents, renouvelé la session puis effectué la déconnexion. L’ancienne interface `main` a également ouvert Business et conservé la session sur la base portant les migrations V2.
- Une sauvegarde complète de la pile locale réalisée par `pg_dump` puis restaurée par `pg_restore` a comparé le contenu des 57 tables, dont Auth et les fiches métier, à la source. Les comptes d’essai, fichiers et mots de passe temporaires ne figurent pas dans le dépôt.
- Mesure locale indicative sur 2 401 fiches, trois répétitions médianes après échauffement. Recherche sans résultat, ancien parcours 13 requêtes, 625 579 octets, 459,5 ms, nouveau parcours une requête, 2 octets, 78,6 ms. Recherche fréquente, ancien parcours une requête, 52 096 octets, 6 ms, nouveau parcours une requête, 10 676 octets, 2,8 ms. Le débit réel Supabase et les grands volumes restent à mesurer après déploiement isolé.
- Compte Stripe Alizéon en **mode test** consulté en lecture seule. Les six prix actifs correspondent aux tarifs convenus. Le webhook test est activé pour les événements Checkout, facture et abonnement. Un abonnement de test Essentiel lié à un essai du webhook présente une métadonnée de finalité et aucun identifiant d’entreprise. Une facture test payée existe. Le rapprochement complet avec les fiches Supabase et les renouvellements distants n’est donc pas acquis.

## Audit fonctionnel et commercial

Les quatre espaces sont distincts et les six démonstrations restent accessibles. Le parcours de vitrine sur mesure enregistre un brouillon avant publication, conserve la possibilité de dépublier et explicite le remplacement des modules lors d’un import complet. Les tarifs 29,90 € / 49,90 € / 79,90 € et les frais 50 € / 80 € / 130 € sont inchangés. La page d’accueil explique désormais la demande de rendez-vous et les encaissements manuels. Les conditions commerciales, volumes de modifications incluses, domaine et assistance doivent être arrêtés avant toute vente. Les promesses de confirmation automatique par e-mail sont présentées comme à valider.

## Audit technique, sécurité, données et déploiement

Les contrôles SQL refusent une évolution incompatible d’un module actif et d’une clé réactivée lorsque des fiches conservées la rendent dangereuse. Les fiches archivées comptent dans le contrôle. Une colonne additive conserve la provenance des types connus, y compris après retrait d’un module. La migration vérifie les valeurs des champs actifs avant de s’appliquer et peut s’arrêter si les données anciennes sont déjà incompatibles. Les valeurs d’un champ supprimé dont l’historique de type n’apparaît ni dans la configuration actuelle ni dans la précédente sont conservées sans déduction de type. Leur réactivation avec une autre définition demande un contrôle des données et, si nécessaire, une migration explicite. Le verrouillage sérialise les écritures concurrentes dans les deux sens.

Le moteur de recherche conserve l’ordre par date puis identifiant, les champs actifs et l’accès RLS. La recherche est limitée à 200 caractères et à 41 fiches renvoyées. Une recherche sans résultat doit encore lire les fiches du module côté serveur. Les performances distantes restent à confirmer. Les restaurations applicatives anciennes restent lisibles. Un retour à un frontend ancien ne supprime aucune nouvelle colonne SQL. Les fonctions V2 sont additives hormis le remplacement de l'index de pagination des fiches.

La comparaison des migrations sur le projet Supabase existant a trouvé la dernière migration appliquée à `20261202101716`. Les deux migrations V2 d'origine et les deux nouvelles ne sont pas appliquées sur ce projet. Aucun branchement Supabase isolé n’y est disponible. Les fonctions Edge de facturation test présentes ont été relevées, sans appel déclenchant un paiement. Un iPhone physique, le webhook signé via Stripe distant, le renouvellement et la capacité effective de restauration de la production demeurent non testés.

## Prévisualisation gratuite disponible

La prévisualisation de branche `https://v2-sites-sur-mesure.alizeon.pages.dev/` a été ouverte et la page d’accueil V2 vérifiée le 7 décembre. Elle permet une première recette du site officiel et des six démonstrations fictives depuis un iPhone ou un PC, sans créer de projet Supabase. Le projet Supabase actuel refuse la création d’un autre projet gratuit en raison de la limite de projets actifs. La branche de base de données proposée par Supabase est facturée à l’heure et écartée conformément à la décision de Loan de ne rien payer.

La configuration JavaScript de cette prévisualisation référence encore le projet Supabase actuel. Réserver cette prévisualisation aux pages publiques et aux six démos fictives. Les connexions Studio/Business, les formulaires reliés à Supabase, les imports et les paiements attendent une cible de données isolée. Aucun test de cette nature ne doit utiliser la base actuelle. La présence d’une prévisualisation de frontend ne constitue pas la recette intégrée V2.

## Recette regroupée pour Loan

1. Dans un environnement V2 isolé et gratuit, avec deux entreprises fictives, ouvrir le site officiel et les six démos sur PC et iPhone 15. Vérifier la connexion, la persistance de session, les menus, le clavier, les modales, les contrastes restants et l’absence de débordement à 393 px.
2. Importer les deux vitrines d’exemple, contrôler le mauvais slug, JSON et ZIP invalides, taille excessive, confidentialité du brouillon, publication, dépublication et restauration d’une version en brouillon. Vérifier les demandes publiques et l’absence de visibilité entre entreprises.
3. Importer configuration complète, patch et extension. Tester la confirmation, l’annulation, les fiches créées, modifiées et archivées, la recherche avec accents, les pages, les rôles owner, manager et staff, Essentiel/Pro/Premium, suspension et retour après downgrade.
4. Dans Stripe **test** uniquement, rapprocher chaque identifiant entreprise, abonnement et facture. Tester un paiement initial fictif, webhook signé et rejoué, changement de formule, renouvellement simulé, résiliation programmée, annulation de la résiliation et rétablissement des droits. Isoler l’abonnement test Essentiel sans entreprise avant d’en tirer un état commercial.
5. Vérifier sur cet environnement une sauvegarde et une restauration complètes, incluant Auth et les éléments hors export Studio, puis signaler les anomalies avec appareil, capture, étapes et résultat attendu. La recette de Loan précède toute décision de lancement.

## Ordre préparé pour une publication autorisée ultérieurement

1. Identifier le commit de référence, l’instantané Cloudflare restaurable, les fonctions Edge et la version des migrations de la production. Établir une sauvegarde complète vérifiée de PostgreSQL, Auth et des paramètres nécessaires, sans exporter les secrets dans le dépôt. Répéter la restauration sur une cible séparée et contrôler les comptes et les données.
2. Sur un environnement isolé, appliquer les migrations dans l’ordre `20261203091000`, `20261203092000`, `20261207090000`, `20261207091000`. Vérifier leurs préconditions, droits, RLS, index, performances et retour d’erreur avant toute opération réelle. La nouvelle validation protège aussi les écritures de l’ancien frontend.
3. Après la recette et l’autorisation explicite de Loan, appliquer les migrations sur le projet Alizéon, puis publier le frontend depuis la branche V2 approuvée. Contrôler immédiatement connexion, séparation des entreprises, vitrine, demandes, facturation test et journaux sans données sensibles.
4. En cas d’anomalie, revenir au commit frontend stable `809be627` et à la version Cloudflare validée. Les migrations SQL et les données créées après leur application restent présentes. Préparer séparément tout retour SQL, avec une sauvegarde et un accord explicite. Éviter la suppression de données nouvelles.

## Intervention de Loan

L’étape suivante est la recette regroupée ci-dessus sur iPhone et PC. Pour valider les services distants V2, il faudra un environnement Supabase isolé et gratuit ou une autre cible d’essai expressément choisie. Loan doit ensuite décider du lancement, des conditions commerciales et de toute migration ou publication en production. La sécurité et les sauvegardes réelles de production doivent être contrôlées avant cette décision.
