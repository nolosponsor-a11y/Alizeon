# Alizéon — recentrage des trois offres

Décision de Loan le 7 décembre 2026 : revenir à la vente de sites pour entreprises, avec une progression simple. Conserver les tarifs prévus et les données existantes ; ne pas modifier la production, les abonnements en cours ni les droits SQL pour une promesse commerciale non validée. Branche V2 uniquement, sans dépense.

| Formule | Promesse cible | État vérifié dans la V2 |
| --- | --- | --- |
| Essentiel — 50 € puis 29,90 €/mois | Site vitrine simple et prise de rendez-vous | Site et formulaire de demande ; le client peut saisir une date souhaitée facultative et des disponibilités dans son message, transmis à l'entreprise. La réponse est manuelle. L'agenda et la confirmation de réservation structurés ne sont pas inclus dans les droits Essentiel. |
| Pro — 80 € puis 49,90 €/mois | Vitrine plus personnalisée, rendez-vous et fidélité | Site personnalisable, demandes et planning disponibles. Carte de fidélité interne à tampons en cours de recette sur la branche V2. L'avantage accordé et l'expérience du client final restent à définir. |
| Premium — 130 € puis 79,90 €/mois | Pro et gestion Business plus avancée | Modules métier, ressources, tâches, clients et encaissements manuels existent sous contrôle des rôles et de la formule. À alléger visuellement selon le besoin réel du client. |

## Priorités de produit

1. Stabiliser le parcours Essentiel : formulaire « rendez-vous ou information », date souhaitée facultative et message libre, suivi et réponse manuelle. Ne pas appeler cela une réservation automatique. Vérifier la réception et les droits en base isolée avant lancement.
2. Valider la règle de fidélité : un tampon saisi par l'entreprise après une visite, dix tampons consommés par récompense. Définir avec Loan l'avantage réel, les annulations, la visibilité et le consentement des clients avant de vendre cette fonction. Aucune connexion client ou paiement n'est requis pour le prototype interne.
3. Vérifier la fidélité Pro et Premium en base de test : séparation entre entreprises, permissions, historique, sauvegarde et retour de formule conservant les données. Ne pas la remplacer par une simple fiche « points » configurable Premium.
4. Présenter Premium comme une gestion adaptée à chaque métier, avec uniquement les rubriques utiles visibles. Conserver les données historiques derrière les droits actuels ; ne pas supprimer les fonctions ou migrer les clients à l'aveugle.
5. Réécrire les textes commerciaux après recette des fonctions. Les trois prix restent inchangés. Conditions de support et volumes de modifications à confirmer avant vente.

Le site de prévisualisation annonce les offres comme **en préparation** et nomme la fidélité **en développement**. Les trois plans techniques Essentiel/Pro/Premium et la facturation test ne sont pas réassignés. `main` et la base Supabase existante restent inchangés.

## Simplification visible en cours

La page d'accueil Business privilégie désormais les demandes de rendez-vous et l'état du site. Essentiel garde l'accès aux prestations nécessaires à la vitrine. Pro garde les clients et les anciens outils de planning/tâches sous « Autres outils » pour ne pas effacer l'historique ; Premium garde les outils avancés en navigation principale. Cette réduction de navigation ne modifie pas les permissions SQL existantes.

## Premier parcours fidélité interne (branche de travail)

Pro et Premium affichent un compteur dans chaque fiche client : l'entreprise ajoute un tampon après une visite, puis peut utiliser dix tampons pour marquer une récompense. Les autres informations de la fiche sont conservées. Une fonction SQL transactionnelle vérifie l'identité, le rôle, l'entreprise, la formule active et le solde avant chaque écriture. Elle verrouille la fiche puis inscrit l'action dans `business_loyalty_events`. Les modifications directes des compteurs via le rôle authentifié sont refusées. Essentiel ne voit pas ces fiches et le retour à Pro conserve le solde et l'historique. La migration additive et la sauvegarde v4 sont testées uniquement dans une base de CI jetable, avec des clients fictifs. Leur déploiement en production demande une sauvegarde et une recette distinctes.

Ce premier parcours est **interne à l'entreprise**. Il n'envoie pas de carte au client et n'établit pas l'avantage commercial accordé. L'historique est conservé dans la base et dans les exports administrateur, mais son affichage dans l'interface et une procédure de correction d'erreur restent à concevoir. Ne pas encore le présenter comme un programme de fidélité complet ni activer une vente.
