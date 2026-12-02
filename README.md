# Alizéon V0.9.2 — bêta privée

## Tester le prototype public sur PC (Windows)
1. Extraire le ZIP.
2. Ouvrir `index.html` dans Edge ou Chrome. Aucun npm ni installation nécessaire. Le formulaire ne transmet rien. La copie du récapitulatif dépend des autorisations du navigateur (sélection manuelle prévue en secours).

## Mettre en ligne pour tester sur iPhone
- Le dépôt Alizeon est relié à Cloudflare Pages (branche main). Chaque commit déclenche le déploiement du prototype. Adresse de test : https://alizeon.pages.dev. Aucun npm ni compilation.
- GitHub peut servir à versionner le code, pas à héberger l'activité commerciale sur GitHub Pages.
- Le prototype est public si déployé sans contrôle d'accès. `noindex` n'est pas une protection d'accès. Ne pas saisir de données personnelles. Pour un test privé, garder le site en local ou protéger le déploiement.

## Contenu
- `index.html` : site commercial prototype, offres validées (29,90 / 49,90 / 79,90 €/mois + création 50 / 80 / 130 €), portfolio, parcours de contact local.
- `demo-auto.html` / `demo.js` : première démo interactive, choix de prestation, date, créneau, détection de chevauchement, simulation de confirmation et annulation. Données volatiles, aucune réservation réelle.
- `style.css` : design adaptatif, palette #1D2420 / #A28553 / #DFD5C6 / #F4F1EB.
- `assets/logo.svg` : recréation vectorielle du concept Alizés (approximation de la proposition validée, à affiner).
- `prototype.html` : informations de test, pas des mentions légales définitives.

## Périmètre et limites historiques V0.2.0
- Les quatre démonstrations sont interactives : automobile et beauté (créneaux sans chevauchement), artisanat (estimation fictive et suivi des demandes), restauration (carte filtrable, réservation et capacité simultanée fictive de 12 places). Aucune donnée n’est conservée après rechargement.
- Administration centralisée, comptes utilisateurs, réservation réelle, paiements et e-mails non implémentés. Aucun backend, PWA installable ni service worker dans cette première version.
- Polices système et Georgia utilisées pour éviter les dépendances externes ; les typographies définitives restent à intégrer.
- Aucun nom de domaine acheté, aucune adresse e-mail inventée, aucune entreprise immatriculée. Site non destiné à une commercialisation immédiate. Vérifier nom/marque, conditions, RGPD, obligations liées à l'alternance et fiscalité.
- Prochaine version : prototype d’administration centrale, puis architecture multi-clients sécurisée.

## Vérifications historiques V0.1.0
- Syntaxe JavaScript vérifiée avec Node. Liens et chemins internes vérifiés.
- Tests Chromium à 1440, 390 et 320 px : pas de débordement horizontal, sélection des offres, formulaire simulé, dialogue espace client, réservation et annulation avec contrôle des chevauchements. Menu mobile vérifié à 390 px.
- Les pages ont été chargées avec ressources intégrées pour les tests, car le navigateur de cet environnement bloque les URL locales ; navigation réelle et Safari iPhone restent à tester après déploiement.

## V0.2.0
- `demo-beaute.html`, `demo-artisan.html`, `demo-restaurant.html`, `demo-v2.css` ajoutés. `demo.js` partagé entre les démos, les données restent en mémoire uniquement.
- Logo SVG restauré dans `assets/logo.svg` (recréation du concept, non fichier vectoriel officiel).
- Cloudflare Pages : intégration GitHub, branche main, framework None, commande `exit 0`, dossier de sortie `.`.
- Les tests navigateur V0.2.0 et le déploiement doivent être confirmés après publication.

## V0.3.0 — deux expériences connectées (prototype)
- Cinq démos métier, dont Horizon Mobilité (location de véhicules). Paramètre `?vue=entreprise` pour ouvrir l’espace de gestion directement ; bascule sans rechargement.
- `demo-model.js` : état en mémoire, réservations, capacité, locations, devis, statuts et paiements fictifs. `demo.js` : interface des deux vues. `experience.css` : présentation et responsive.
- Les demandes, le catalogue, les stocks et les véhicules sont fictifs. Aucun formulaire n’envoie de données, aucune carte bancaire n’est demandée, aucun paiement réel, authentification ou backend. Toutes les modifications disparaissent au rechargement.
- Les comptes professionnels sécurisés, la gestion multi-entreprises et le tableau de bord central du propriétaire Alizéon ne sont pas encore implémentés. Les modules métier sont des prototypes et ne constituent pas une comptabilité ou un système de gestion certifié.

- Onglets métier : demandes, planning, ressources, catalogue, tâches/chantiers, clients, encaissements et réglages du site. Les encaissements sur place, les paiements en ligne et remboursements sont exclusivement simulés.

### Contrôles V0.3.0
- Syntaxe JS, références et liens, logique métier et parcours des cinq interfaces vérifiés dans un environnement JavaScript simulé. Tests navigateur réels (Chrome / Safari), validation mobile et statut Cloudflare à confirmer séparément. Aucun test de paiement réel.

## V0.3.1 — Données fictives préremplies
- 8 demandes exemples par métier, états variés, dates relatives au jour du test à La Réunion, historique, encaissements et remboursements cohérents. Les stocks, ressources et tâches sont également illustrés.
- Planning organisé par date, historique distinct des prestations terminées. Les exemples bloquent les créneaux concernés, mais restent invisibles dans la liste personnelle du site client. Les nouvelles demandes sont partagées entre les deux vues.
- Boutons de réinitialisation des exemples et test sans demandes (ressources et catalogue conservés dans leur état initial). Aucun stockage ou paiement réel.

## V0.4.0 — Alizéon Studio
- `studio.html`, `studio.css`, `studio-model.js`, `studio.js` : prototype d’administration centralisée, accessible depuis le pied de page du site public.
- 10 rubriques : tableau de bord, prospects, clients, sites, abonnements, finances, planning, assistance, documents et paramètres. Exemples fictifs liés, ajout/modification, filtres, conversion prospect, suivi d’échéances, encaissement simulé, prévisualisation et téléchargement texte de documents fictifs.
- Les 5 démonstrations métier V0.3.1 et leurs scripts restent inchangés. Les liens depuis Mes sites ouvrent les démos, ne créent pas de véritables sites.
- Aucun compte, contrôle d’accès, paiement réel, backend, stockage persistant ni facture officielle. Le prototype est public : utiliser uniquement des informations fictives. Les données se réinitialisent au rechargement.

- Les exemples incluent deux échéances à encaisser immédiatement. Un paiement d’abonnement simulé crée une opération liée, avance l’échéance et empêche un doublon sur la même période.

## V0.4.1 — Sixième démonstration
- Altitude Coaching : séances individuelles, réservations, planning, équipements, tâches, clients, tarifs, encaissements fictifs et options du site. Les données fictives initiales sont préremplies comme dans les autres démos.
- Ajout à la grille du site public et au catalogue des secteurs d’Alizéon Studio. Les dix clients et les tarifs de Studio restent inchangés en nombre et en montant ; Studio Lagon est remplacé par Altitude Coaching dans les exemples.

## V0.5.0 — Bêta Studio privée
- `studio-prive.html` : connexion par e-mail/mot de passe, contrôle serveur de l’utilisateur et vérification de son rôle dans `studio_admins`. SDK Supabase JS CDN épinglé à 2.119.2, clé publiable uniquement. Session dans sessionStorage ; les fiches sont conservées uniquement dans Supabase. Actualisation manuelle pour consulter les changements d’un autre appareil.
- Les dix onglets lisent les tables réelles et enregistrent les fiches. Conversion de prospect, création/modification de client et enregistrement de paiement d’abonnement reçu hors plateforme par RPC transactionnels, contrôlés par RLS. Aucun prélèvement réel. Pas de suppression de données depuis cette interface.
- Les six démos métier et `studio.html` restent fictifs, sans import vers la base réelle. Ne pas saisir de données réelles dans les démos.
- Les fichiers privés, la récupération de mot de passe, MFA, la gestion des comptes professionnels, le paiement en ligne et les documents officiels restent à développer. Tests de connexion avec le vrai mot de passe et rendu PC/iPhone à réaliser par le propriétaire.


## V0.6.0 — Alizéon Business (bêta)
- business-admin.html : gestion des entreprises, des accès, des formules et des membres depuis Studio (même session, même onglet). Les comptes Auth existants sont rattachés par UID ; la fonction business-invite envoie une invitation après vérification serveur du rôle Studio. Ne transmettez jamais de mot de passe.
- business.html : espace privé par entreprise, authentification, rôles dirigeant/responsable/employé (employé lecture seule), sauvegarde Supabase, actualisation manuelle. Formules : Essentiel vitrine/catalogue et messages de contact ; Pro demandes, contacts, planning, tâches ; Premium ressources métier, encaissements manuels et collaborateurs. Les formules actives d'abonnement sont synchronisées ; une formule d'accès peut être réglée sans abonnement actif. La suspension bloque les données des membres et le site public.
- entreprise.html?site=<slug> : vitrine publiée volontairement à partir d'un brouillon et d'un instantané de prestations. Seules les données explicitement publiques sont lues par anon ; les messages Essentiel et demandes Pro/Premium arrivent en attente via business-inquiry (limite 20/h par entreprise, 3/h par e-mail, honeypot, validation). Essentiel propose aussi les coordonnées publiques et un formulaire d’information simple. Pas de réservation automatique, de paiement réel, de galerie photo, de domaine personnalisé ni de confirmation e-mail des demandes. Un filtrage anti-abus renforcé et une politique de confidentialité seront nécessaires avant ouverture commerciale.
- Auth : ajouter https://alizeon.pages.dev/business.html?activation=1 dans Authentication > URL Configuration > Redirect URLs, et définir le Site URL sur https://alizeon.pages.dev. Vérifier l'envoi d'invitations et SMTP ; le service d'e-mail par défaut peut être limité. Le lien d'invitation permet de choisir un mot de passe. Si l'invitation échoue, créer/confirmer le compte via Authentication puis rattacher son UID. Les vrais comptes ne sont jamais générés par les tests.
- Les migrations ont été appliquées au projet Alizéon uniquement. Les Edge Functions sont versionnées sous supabase/functions ; business-invite verify_jwt=true, business-inquiry verify_jwt=false (validation serveur et RPC réservée à service_role). Aucun secret dans le dépôt. Les six démos métier et Studio fictif sont inchangés.
- Stockage privé de fichiers, sauvegardes exportables, MFA, récupération de mot de passe, automatisation des réservations et paiements restent à finaliser. Déploiement Cloudflare et parcours réels PC/iPhone à vérifier.

- Deux réservations confirmées sur la même ressource avec des dates de début et fin ne peuvent pas se chevaucher (contrainte PostgreSQL). Ce contrôle ne constitue pas un moteur complet de disponibilités.


## V0.8.0 — Bêta de fiabilisation et personnalisation
Voir [docs/v0.8-release.md](docs/v0.8-release.md). Aucun lancement commercial ni paiement réel. Tests de non-régression : `node tests/smoke.cjs`.

## Simulation Stripe des droits (V0.9 bêta)
Mode facultatif par entreprise, désactivé par défaut. Les événements signés et la consultation Stripe rapprochent l’état de l’abonnement de test avec les accès métier. Voir docs/stripe-entitlements-test.md. Aucun paiement réel.


## V0.9.1 bêta privée
Voir [les nouveautés et limites](docs/v0.9.1-release.md). Tests : `node tests/smoke.cjs`.

## V0.9.2 — Bêta privée de fiabilisation
Voir [les corrections et limites](docs/v0.9.2-release.md), [le rapport d’audit](docs/audit-v0.9.1-2026-12-02.md) et [la checklist finale](docs/validation-v0.9.2.md). Aucun lancement commercial ni paiement réel. Tests : `node tests/smoke.cjs`, `node tests/studio-worker.cjs`, `node tests/backup-crypto.cjs`, `node tests/pagination.cjs`, `node tests/studio-pwa-ui.cjs`.

Les sections historiques ci-dessus décrivent les anciennes versions, pas les limites actuelles de Studio/Business. La V0.9.2 bénéficie également des tests d'intégration PostgreSQL, de restauration et de navigation Chromium dans GitHub Actions. Voir le [rapport actuel](docs/v0.9.2-release.md).

## Préparer le déploiement public
Le dépôt est public. Ne jamais y déposer d'export, secret ni donnée client. `node scripts/build-public.cjs` produit `dist/` sans les dossiers de travail. Voir [configuration à confirmer](docs/deploiement-public.md). Les documents commerciaux du dépôt sont des brouillons non contractuels et sans données privées.
