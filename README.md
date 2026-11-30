# Alizéon V0.2.0 — prototype statique

## Tester sur PC (Windows)
1. Extraire le ZIP.
2. Ouvrir `index.html` dans Edge ou Chrome. Aucun npm ni installation nécessaire. Le formulaire ne transmet rien. La copie du récapitulatif dépend des autorisations du navigateur (sélection manuelle prévue en secours).

## Mettre en ligne pour tester sur iPhone
- Utiliser Cloudflare Pages en téléversement direct d'un projet statique : créer un projet Pages, téléverser le **contenu du dossier** `Alizeon-v0.2.0` ou son ZIP (index.html doit être à la racine du site), puis déployer. Ouvrir l'URL de prévisualisation fournie sur Safari. Le site ne requiert aucune clé/API ni compilation. L'offre et les limites de l'hébergeur sont à confirmer avant mise en production.
- GitHub peut servir à versionner le code, pas à héberger l'activité commerciale sur GitHub Pages.
- Le prototype est public si déployé sans contrôle d'accès. `noindex` n'est pas une protection d'accès. Ne pas saisir de données personnelles. Pour un test privé, garder le site en local ou protéger le déploiement.

## Contenu
- `index.html` : site commercial prototype, offres validées (29,90 / 49,90 / 79,90 €/mois + création 50 / 80 / 130 €), portfolio, parcours de contact local.
- `demo-auto.html` / `demo.js` : première démo interactive, choix de prestation, date, créneau, détection de chevauchement, simulation de confirmation et annulation. Données volatiles, aucune réservation réelle.
- `style.css` : design adaptatif, palette #1D2420 / #A28553 / #DFD5C6 / #F4F1EB.
- `assets/logo.svg` : recréation vectorielle du concept Alizés (approximation de la proposition validée, à affiner).
- `prototype.html` : informations de test, pas des mentions légales définitives.

## Périmètre et limites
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
