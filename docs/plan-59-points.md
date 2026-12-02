# Suivi des 59 points — Alizéon
2 décembre 2026. Révision technique testée : `52230a367bb82aa9ca1e2b5cf34cb4e179289a1e`. [Cinq jobs réussis](https://github.com/nolosponsor-a11y/Alizeon/actions/runs/46876209958).

V = validé dans le périmètre automatisé ou vérifié indiqué ; D = document/procédure préparé(e) ; P = couverture partielle ; E = vérification externe bloquée. Aucun statut n'autorise à lui seul un lancement commercial.

## Sécurité
- 1. **V — Concurrence paramètres Studio** : Révision conditionnelle, essai deux connexions et historique.
- 2. **V — Concurrence fiches clients** : RPC vérifie entreprise et fiche client sous verrou.
- 3. **V — Accès administratifs et collaborateurs** : Révisions conditionnelles et matrice SQL owner/manager/staff.
- 4. **V — Brouillons et publications** : RPC conditionnels et quatre layouts testés.
- 5. **V — Permissions Supabase** : 28 tables RLS ; droits et isolation testés. Auth réelle séparée.
- 6. **V — Limitation des requêtes abusives** : Limites des formulaires et déduplication des prospects ; pas de garantie anti-DDoS.
- 7. **V — Secrets frontend** : 49 fichiers contrôlés pour les motifs connus ; historique non audité exhaustivement.

## Performances
- 8. **V — Pagination grandes listes** : Demandes Business 40/page côté serveur ; curseurs dans les autres chargements.
- 9. **V — Recherche et filtres** : Recherche des demandes serveur sur toutes les lignes accessibles ; tests SQL et navigateur.
- 10. **V — Chargements redondants** : Chargement par rubrique, références projetées ; tests de navigation.
- 11. **V — Concurrence en base fictive** : Deux connexions distinctes : une écriture périmée refusée.
- 12. **V — Contrôle des requêtes** : 12 000 demandes fictives, 6 001 accessibles, pagination et index. Pas de SLA réel.
- 13. **V — Images** : Compression Canvas JPEG et bornes de taille/dimensions en Chromium.

## Studio
- 14. **V — Création et modification de chaque rubrique** : huit rubriques créées, modifiées et relues, paramètres sauvegardés dans Chromium desktop/mobile sur backend fictif ; Auth réelle à valider.
- 15. **V — Statistiques et calculs financiers** : Totaux mensuels, MRR et dates Réunion.
- 16. **V — Échéances et abonnements manuels** : Transaction SQL, contrôle date et refus doublon.
- 17. **V — Conversion des prospects** : Transaction SQL et refus doublon.
- 18. **V — PDF et calculs** : Trois types extraits avec Poppler, montants et mentions brouillon.
- 19. **V — Notifications et lectures** : Isolation SQL et lecture/rechargement/déconnexion simulés navigateur.

## Business
- 20. **V — Fonctionnalités selon métier** : Matrice des champs contacts/demandes/ressources pour sept secteurs.
- 21. **V — Trois formules** : Matrice frontend et contrôles RLS des modules.
- 22. **V — Dirigeant/responsable/employé** : Matrice frontend et droits lecture/écriture SQL du catalogue.
- 23. **V — Réservations et chevauchements** : Contrainte SQL, créneau adjacent, validation des heures.
- 24. **V — Encaissements et remboursements** : Calculs recette/remboursement/dépense et validation des montants.
- 25. **V — Tous formulaires et modifications** : six rubriques modifiables créées, modifiées et relues, demande de modification de site, sur backend fictif desktop/mobile ; Auth réelle à valider.

## Sites et démos
- 26. **V — Six démonstrations** : Parcours Chromium et modèles métiers.
- 27. **V — Formulaires publics** : Endpoints simulés, règles SQL, limites et navigateur.
- 28. **V — Brouillons, aperçus et historique** : SQL et navigateur ; aperçu privé sans soumission.
- 29. **V — Quatre mises en page** : SQL publication et Chromium desktop/mobile.
- 30. **V — SEO et métadonnées de bêta** : Titres, langue, viewport, noindex ; indexation réelle volontairement désactivée.
- 31. **P — Accessibilité et liens** : audit autonome approfondi terminé ; axe-core 4.14.1, 45 vues desktop/mobile, aucune violation détectée après corrections, 17 vues avec contrôles manuels nécessaires (contraste sur fonds complexes, ARIA, correspondance nom/libellé). Navigation clavier, 209 références locales, noms des champs et dialogues contrôlés. Pas de certification WCAG ni de test Safari/lecteur d'écran réel.

## Stripe
- 32. **V — Checkout simulé** : 14 groupes exact handler Deno avec transport fictif.
- 33. **V — Renouvellement/résiliation/impayé** : Événements et états simulés ; pas de prélèvement réel.
- 34. **V — Doublons** : Idempotence, lien existant réutilisé et abonnement actif refusé dans les scénarios.
- 35. **V — Synchronisation des droits** : Règles SQL et webhook HMAC avec transport fictif.
- 36. **V — Six tarifs** : Lecture Stripe test : six actifs, euros, montants et intervalles conformes.
- 37. **D — Procédure passage au réel** : Préparation-lancement ; fonctions live à implémenter après validation des conditions, jamais remplacer simplement les clés.

## Sauvegardes
- 38. **V — Compatibilité historique** : Ancien export sans row_version restauré sur base jetable.
- 39. **V — Restauration et fichiers incomplets** : 23 tables comparées, références et chiffrement contrôlés.
- 40. **D — Récupération Auth et configuration** : Procédure préparée ; projet isolé réel et forfait à confirmer.
- 41. **D — Retour arrière** : Procédure documentée sans annuler aveuglément les migrations.

## Ergonomie
- 42. **V — Plusieurs tailles d'écran** : 320, 393, 768, 1024 et 1440 px, Chromium.
- 43. **V — Textes longs et formulaires** : notes longues et formulaires vérifiés sur Chromium desktop/mobile, débordements horizontaux contrôlés, limite de demande de site corrigée. Clavier Safari réel à confirmer.
- 44. **V — Menus, modales et boutons** : Parcours ciblés Chromium public et espaces fictifs.
- 45. **V — Messages erreur et confirmation** : Écritures incertaines, conflits, facturation et sessions contrôlés.
- 46. **V — Chargement, vide et réseau** : Suites ciblées de chargement, session, transport et PWA.

## Commercial
- 47. **D — Mentions légales et confidentialité** : Brouillons sans données personnelles ; validation juridique requise.
- 48. **D — CGV et contrat** : Brouillon B2B à compléter et valider.
- 49. **D — Devis et facture** : Modèles non émis, données fiscales à compléter.
- 50. **D — Onboarding** : Processus documenté.
- 51. **D — Support et maintenance** : Processus documenté sans SLA inventé.

## Double audit final
- 52. **P — Revue de l'ensemble du code** : phase autonome terminée dans le périmètre défini ; contrôle SQL des droits et RLS, SDK versionné et SRI, audit npm sans vulnérabilité connue, CSP sur les 20 pages, rendu de chaînes non fiables testé, 50 fichiers contrôlés pour les motifs de secrets. Audit de sécurité indépendant exhaustif non réalisé.
- 53. **V — Parcours utilisateur** : 42 groupes Chromium fonctionnels et 43 avec audit axe-core, backends fictifs, cinq largeurs d'écran pour les scénarios fonctionnels.
- 54. **V — Correction des anomalies reproduites** : Anomalies CI traitées, suite finale verte ; inconnues possibles.
- 55. **V — Relancer les tests GitHub** : cinq jobs réussis (logique, restauration, navigateur, accessibilité, dépendances).
- 56. **V — Cohérence GitHub et Supabase** : 30 migrations correspondantes, six Edge Functions identiques.
- 57. **E — Déploiement Cloudflare** : mesure transitoire effective, cinq fichiers de travail testés renvoient 404, quatre scripts et quatre politiques cache/indexation conformes. Manifeste absent ; sortie dist à appliquer dans Cloudflare. Voir deploiement-public.md.
- 58. **D — Préparation version candidate V1.0** : Révision technique identifiée, V0.9.2 reste affichée jusqu'à validation.
- 59. **D — Checklist finale** : Document regroupant les vérifications réelles.

## Bilan
59 points : 46 validations délimitées, 10 préparations documentaires, 2 couvertures partielles, 1 blocage externe. Les vérifications réelles restent regroupées dans [la checklist finale](validation-v0.9.2.md).

## Dernière revue — limites
Forfait Supabase vérifié : Free. La protection des mots de passe divulgués exige Pro ou supérieur selon la documentation officielle : https://supabase.com/docs/guides/auth/password-security . Aucun changement de forfait ni dépense. Les tests de navigateur utilisent Chromium et des données fictives, pas Safari iPhone ni les services Auth et Stripe réels. Aucun lancement commercial.

## Clôture de la phase autonome
Les deux points P conservent leur statut : les contrôles autonomes définis sont terminés, mais la conformité intégrale WCAG et un audit indépendant de sécurité ne peuvent pas être déclarés sur la base de seuls tests automatisés. Les tests sur appareils réels, la décision sur le forfait Supabase, Cloudflare (sortie dist, manifeste) et la validation commerciale restent nécessaires. Le rapport [audit final](audit-final-v0.9.2.md) documente les preuves et limites. Aucun paiement réel activé.
