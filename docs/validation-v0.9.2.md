# Checklist finale de validation Alizéon V0.9.2
Ne pas utiliser de données clients réelles, de carte réelle ni activer Stripe live. Les tests manuels sont différés jusqu'à la fin du développement, conformément à la décision du propriétaire. Noter OK / Échec / Non testé, date, appareil et capture si nécessaire. Une case vide ne vaut pas validation.

## Contrôles automatisés déjà réalisés
Référence : [workflow complet réussi](https://github.com/nolosponsor-a11y/Alizeon/actions/runs/46821903122). Six démos et accueil en Chromium PC/mobile émulé, restauration applicative des 23 tables sur PostgreSQL jetable, scénarios métier et charge fictive de 12 000 demandes. Les cases ci-dessous concernent la validation finale sur l'environnement réellement déployé ; ne pas assimiler ces tests à des vérifications Auth ou Stripe de bout en bout.

## A. Déploiement et tests automatiques
- [ ] Vérifier que Cloudflare Pages a déployé le dernier commit main ; ouvrir le site officiel, Studio et Business, vérifier V0.9.2.
- [ ] GitHub Actions : ouvrir le dernier workflow Alizeon - tests de regression ; vérifier tous les jobs.
- [ ] Inspecter la console et les requêtes réseau sur Chrome ou Edge, puis Safari iPhone.
- [ ] Confirmer que les six démonstrations restent accessibles et indépendantes des données réelles.

## B. Connexion et permissions
- [ ] Connexion et déconnexion Studio sur PC et iPhone.
- [ ] Connexion Business d'une entreprise fictive ; refus d'accès au Studio.
- [ ] Invitation d'un collaborateur fictif, activation et choix du mot de passe ; lien invalide/expiré.
- [ ] Réinitialisation de mot de passe ; réception effective du courriel et connexion avec le nouveau mot de passe.
- [ ] Vérifier les réglages de protection de mot de passe et MFA selon le forfait Supabase.
- [ ] Vérifier rôles dirigeant/responsable/employé sur données fictives ; changement de formule et suspension.
- [ ] Vérifier qu'une entreprise ne voit aucune donnée privée d'une autre, même après changement de compte.

## C. Studio et Business
- [ ] Créer un prospect fictif, le convertir en client ; vérifier absence de doublon après actualisation.
- [ ] Gérer entreprise, site, collaborateurs, paramètres, planning, assistance, documents et abonnement manuel.
- [ ] Vérifier formules Essentiel, Pro, Premium ; modules autorisés et refusés.
- [ ] Ajouter et modifier catalogue, demandes, contacts, tâches, ressources et encaissements fictifs selon formule.
- [ ] Tester créneaux, dates invalides, conflits de réservations, changements de statut et fuseau Réunion.
- [ ] Vérifier brouillons de devis/facture/contrat, téléchargement PDF et mention NON ÉMIS.
- [ ] Tester notifications, filtres, lecture et séparation des utilisateurs.
- [ ] Tester logo/photo, aperçu privé, publication, restauration de révision et demande de modification.
- [ ] Vérifier formulaire public et réception de demande fictive ; ne pas diffuser un vrai site client.

## D. Stripe — uniquement test
- [ ] Depuis une entreprise fictive active, créer un Checkout associé et vérifier la formule et les frais.
- [ ] Payer exclusivement avec un moyen de paiement Stripe de test ; vérifier événement, facturation et droits.
- [ ] Vérifier l'absence de doublon en relançant la création.
- [ ] Vérifier accès du dirigeant aux factures et modification du moyen de paiement test dans le portail.
- [ ] Tester résiliation à échéance et réactivation ; renouvellement et impayé dans un scénario isolé si disponible.
- [ ] Vérifier blocage des modules en impayé/expiration, conservation des données et accès à la facturation.
- [ ] Vérifier absence de nouveaux événements ou prélèvements live.

## E. Sauvegardes et récupération
- [ ] Créer une sauvegarde chiffrée depuis Studio avec un mot de passe unique conservé en lieu sûr.
- [ ] Vérifier téléchargement, ouverture locale, rapport des 23 tables et cohérence des références.
- [ ] Tester un mot de passe incorrect et un fichier de test altéré ; vérifier refus.
- [ ] Tester export JSON uniquement sur données fictives ; stocker les exports privés de façon sécurisée.
- [ ] Compléter la restauration Supabase réelle (Auth et configuration inclus) dans un environnement isolé autorisé ; la restauration applicative PostgreSQL fictive est déjà testée. Jamais d'écrasement de la base utilisée.
- [ ] Documenter les éléments exclus de la sauvegarde applicative (Auth, Stripe, secrets, tables techniques) et leur stratégie de récupération.

## F. Interface PC / iPhone
- [ ] Vérifier navigation, formulaires, clavier, modales, boutons, défilement, petits écrans et textes longs.
- [ ] Installer Studio via Safari > Partager > Sur l'écran d'accueil.
- [ ] Vérifier que Studio demande une connexion en mode hors ligne, sans afficher de données privées mises en cache.
- [ ] Tester recherche de mise à jour, disponibilité d'une nouvelle version, annulation et chargement volontaire.
- [ ] Vérifier conservation des données Supabase après actualisation et mise à jour.

## G. Validation avant V1.0
- [ ] Finaliser la protection Auth, les limites de données et les tests de charge concurrente si nécessaires avant lancement.
- [ ] Définir les procédures de support, incident et restauration.
- [ ] Vérifier entreprise, facturation, fiscalité/TVA, mentions légales, CGV, confidentialité, domaine et configuration Stripe live séparée.
- [ ] Autoriser explicitement le lancement commercial après correction des échecs et nouvelle validation.

## H. Régressions complémentaires à contrôler sur les appareils
- [ ] Après déconnexion et reconnexion avec un autre compte fictif, aucune ancienne fiche, notification ou donnée de facturation ne reste visible.
- [ ] Vérifier qu'une perte de connexion pendant une actualisation ne déclenche pas d'écriture.
- [ ] Après un enregistrement dont l'actualisation échoue, vérifier la fiche existante avant toute recréation.
- [ ] En cas de réponse Stripe non confirmée, actualiser la facturation test avant de refaire une action ; vérifier le résultat côté Stripe test.
- [ ] Vérifier que les listes et recherches Studio/Business restent complètes et que les droits sont inchangés.

## I. Chargement par rubrique
- [ ] Vérifier que les compteurs d'accueil et les totaux financiers correspondent aux rubriques détaillées.
- [ ] Passer de l'accueil à chaque rubrique Business et Studio ; vérifier les données et formulaires, y compris les listes de références et les échéances d'abonnement.
- [ ] Dans l'administration Business, rechercher une entreprise, ouvrir sa fiche, revenir à la liste et vérifier la conservation de la recherche. Tester « Voir plus » si plus de 40 entreprises fictives sont disponibles dans un environnement isolé.
- [ ] Basculer entre deux entreprises fictives de formules différentes ; vérifier que les demandes et les références ne se mélangent pas.
- [ ] Vérifier qu'une navigation interrompue par une erreur réseau ne conserve pas l'affichage d'une rubrique précédente et ne provoque aucune écriture.

## J. Confirmation des écritures
- [ ] Créer et modifier des fiches fictives Studio/Business, puis confirmer leur présence après actualisation.
- [ ] Vérifier qu'une fiche ouverte avant un changement de formule ou métier est refusée et qu'une nouvelle ouverture présente les champs adaptés.
- [ ] En cas d'écriture non confirmée, reconnecter le bon compte, vérifier la fiche ou la demande avant toute nouvelle saisie. Ne pas provoquer volontairement une coupure pendant une opération réelle ou un paiement.
- [ ] Tester les réponses aux demandes de modification, les mises à jour d'accès et les invitations avec des comptes fictifs ; vérifier l'état avant un éventuel renvoi.

## K. Modifications concurrentes
- [ ] Ouvrir une même fiche fictive de tâche ou de prospect sur deux sessions autorisées et modifier les deux. Vérifier que la seconde sauvegarde de la version ancienne est refusée et qu'une actualisation montre la version enregistrée.
- [ ] Vérifier que les créations restent possibles et que les sauvegardes historiques restent lisibles. Ne pas effectuer ce test sur de vraies fiches client.
- [ ] Confirmer que le frontend Cloudflare correspond à la révision GitHub validée : les anciennes versions du frontend n'utilisent pas encore la condition de révision.

## L. Compléments du candidat technique
- [ ] Confirmer que la révision `48a00cf38ef7d96249a2216050ea5ab27c07fa2d` ou une révision ultérieure validée est réellement servie par Cloudflare ; configurer la sortie dist selon [la procédure](deploiement-public.md).
- [ ] Demandes Business : plus de 40 données fictives en environnement isolé, recherche au-delà de la page actuelle, navigation et changement d'entreprise.
- [ ] Conflits de modification des paramètres, fiches clients, rôles, brouillons et publication : contrôler la seconde session fictive et l'actualisation.
- [ ] Vérifier chaque formulaire réel, clavier iPhone, textes longs, accessibilité et récupération de session. Voir [suivi 59 points](plan-59-points.md).
- [ ] Confirmer les conditions commerciales et la procédure de récupération complète, selon [la préparation au lancement](preparation-lancement.md).

## M. Derniers contrôles sur appareils réels
- [ ] Confirmer que Cloudflare sert la révision `6f007893bc0605f2aa274d741c9e54df9b7bc6e0` ou une révision ultérieure vérifiée. Le dépôt et les tests GitHub ne prouvent pas le déploiement Cloudflare.
- [ ] Vérifier avec Safari et un lecteur d'écran les noms de fenêtres, le focus, clavier, zoom, textes longs, formulaires et contrastes ; les tests Chromium ciblés ne certifient pas WCAG.
- [ ] Vérifier qu'après changement de compte, aperçu privé et coffre de sauvegarde ne conservent aucune donnée de l'ancienne session.
- [ ] Décider du forfait Auth/Supabase et de la protection des mots de passe divulgués avant lancement. Le forfait actuel Free n'inclut pas cette protection ; aucun achat n'a été réalisé.

## N. Compléments accessibilité et facturation
- [ ] Confirmer sur le déploiement réel les contrastes, la lisibilité et la navigation au clavier/lecteur d'écran. Les 90 couples de couleurs unies ciblés et les 15 arbres d'accessibilité de Chromium ne remplacent pas un audit complet.
- [ ] Avec des comptes de test, vérifier la déconnexion des deux écrans de facturation et l'effacement des éléments affichés. Ne pas déclencher de paiement réel. Révision vérifiée : `008227715fdda760599154759719ae74d45ab100`.

## O. Blocage de publication confirmé
- [ ] Appliquer les réglages de build Cloudflare décrits dans [la procédure de déploiement](deploiement-public.md), après vérification de l'existant et d'un aperçu.
- [ ] Relancer le workflow public sur le commit publié : manifeste, quatre empreintes, cache/noindex et absence des trois fichiers de travail. Le contrôle précédent a confirmé que ces fichiers étaient encore servis.

- [ ] Après application de dist, confirmer le manifeste et les empreintes. Les redirections transitoires ont déjà produit cinq réponses 404, mais ne constituent pas une preuve d'exclusion physique des fichiers.

## P. Clôture audit autonome : vérifications humaines
- [ ] Confirmer que le SDK réel se charge avec SRI sur le déploiement Cloudflare, puis connexion Auth fictive et navigation dans les huit pages concernées. Confirmer les en-têtes et le manifeste après configuration dist.
- [ ] Reprendre les résultats axe incomplets (17 vues) : contrastes sur fonds complexes, particulièrement accueil, illustrations des démonstrations et menus mobiles ; attributs ARIA et correspondance des noms/libellés sur l'accueil. Les détails de règles sont dans les journaux du job accessibility-audit. Tester zoom, clavier, lecteur d'écran (VoiceOver), reflow et cibles tactiles sur les appareils réels.
- [ ] Contrôle indépendant de sécurité si nécessaire avant mise en production commerciale ; valider protection des mots de passe et les réglages réels d'Auth. Pas de test intrusif sur données client réelles.
- [ ] Valider les 59 points et les conditions du lancement à partir du [rapport final](audit-final-v0.9.2.md). Ne pas confondre résultats automatisés et certification.
