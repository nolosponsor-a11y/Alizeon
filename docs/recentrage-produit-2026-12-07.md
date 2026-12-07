# Alizéon — recentrage des trois offres

Décision de Loan le 7 décembre 2026 : revenir à la vente de sites pour entreprises, avec une progression simple. Conserver les tarifs prévus et les données existantes ; ne pas modifier la production, les abonnements en cours ni les droits SQL pour une promesse commerciale non validée. Branche V2 uniquement, sans dépense.

| Formule | Promesse cible | État vérifié dans la V2 |
| --- | --- | --- |
| Essentiel — 50 € puis 29,90 €/mois | Site vitrine simple et prise de rendez-vous | Site et formulaire de demande ; le client peut saisir une date souhaitée facultative et des disponibilités dans son message, transmis à l'entreprise. La réponse est manuelle. L'agenda et la confirmation de réservation structurés ne sont pas inclus dans les droits Essentiel. |
| Pro — 80 € puis 49,90 €/mois | Vitrine plus personnalisée, rendez-vous et fidélité | Site personnalisable, demandes et planning disponibles. Aucun programme de fidélité opérationnel : une définition de module fictive dans les tests ne vaut pas fonctionnalité client. |
| Premium — 130 € puis 79,90 €/mois | Pro et gestion Business plus avancée | Modules métier, ressources, tâches, clients et encaissements manuels existent sous contrôle des rôles et de la formule. À alléger visuellement selon le besoin réel du client. |

## Priorités de produit

1. Stabiliser le parcours Essentiel : formulaire « rendez-vous ou information », date souhaitée facultative et message libre, suivi et réponse manuelle. Ne pas appeler cela une réservation automatique. Vérifier la réception et les droits en base isolée avant lancement.
2. Définir la fidélité avec Loan : règle de gain, avantage, validation de visite/achat, annulation et fraude, visibilité et consentement des clients, export et suppression. Premier objectif proposé : carte à tampons validés manuellement par l'entreprise, sans connexion client ni paiement. Cette hypothèse ne devient une promesse qu'après décision et tests.
3. Ajouter une fidélité réelle à Pro et Premium, avec séparation entre entreprises, permissions, sauvegarde et retour de formule conservant les données. Ne pas la remplacer par une simple fiche « points » configurable Premium.
4. Présenter Premium comme une gestion adaptée à chaque métier, avec uniquement les rubriques utiles visibles. Conserver les données historiques derrière les droits actuels ; ne pas supprimer les fonctions ou migrer les clients à l'aveugle.
5. Réécrire les textes commerciaux après recette des fonctions. Les trois prix restent inchangés. Conditions de support et volumes de modifications à confirmer avant vente.

Le site de prévisualisation annonce les offres comme **en préparation** et nomme la fidélité **en développement**. Les trois plans techniques Essentiel/Pro/Premium et la facturation test ne sont pas réassignés tant que le parcours et la fidélité n'ont pas été conçus et testés dans un environnement isolé. `main` et la base Supabase existante restent inchangés.

## Simplification visible en cours

La page d'accueil Business privilégie désormais les demandes de rendez-vous et l'état du site. Essentiel garde l'accès aux prestations nécessaires à la vitrine. Pro garde les clients et les anciens outils de planning/tâches sous « Autres outils » pour ne pas effacer l'historique ; Premium garde les outils avancés en navigation principale. Cette réduction de navigation n'est pas une modification des permissions SQL et ne transforme pas les anciens outils Pro en système de fidélité. Le programme de fidélité reste à construire et à tester avant une refonte complète ou une vente.

## Premier parcours fidélité interne (branche de travail)

Pro et Premium affichent désormais un compteur dans chaque fiche client : l'entreprise ajoute un tampon après une visite, puis peut utiliser dix tampons pour marquer une récompense. Les autres informations de la fiche sont conservées. Les actions vérifient le rôle, l'entreprise, la formule active et la version de la fiche avant écriture ; Essentiel ne voit pas ces fiches et le retour à Pro retrouve le solde. Les tests emploient des clients fictifs. L'état est stocké dans les détails existants de `business_contacts` : aucune migration ni suppression de données.

Ce premier parcours est **interne à l'entreprise**. Il n'envoie pas de carte au client, n'établit pas l'avantage commercial accordé et n'a pas d'historique immuable des visites. Les titulaires autorisés peuvent techniquement modifier les détails via l'API existante. Il ne faut pas encore le présenter comme un programme de fidélité complet ni activer une vente : déterminer la règle de récompense avec Loan, vérifier le serveur dans une base isolée et prévoir un historique avant lancement.
