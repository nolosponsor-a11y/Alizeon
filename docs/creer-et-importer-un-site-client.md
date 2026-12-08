# Un site sur mesure pour chaque client Alizéon

## Ce que Loan fournit à l'assistant

- Nom et secteur de l'entreprise, public visé, style souhaité et exemples appréciés.
- Logo, photos et textes dont l'entreprise autorise l'utilisation.
- Services, prix publics éventuels, horaires, coordonnées et mentions utiles.
- Identifiant public (`slug`) créé dans Alizéon Studio. Il doit correspondre exactement au champ `company` du fichier importé.
- Formule Alizéon et comportement attendu des demandes de rendez-vous.

L'assistant crée le site en dehors d'Alizéon, vérifie le rendu mobile et desktop, puis livre un fichier `alizeon-site` ciblé sur cette entreprise. Il faut prendre comme point de départ `docs/exemples-v2/salon-site.alizeon.json` ou `garage-site.alizeon.json`, remplacer les données fictives et vérifier la cible. Le fichier contient du HTML et du CSS autonomes, sans JavaScript ni chargements externes. Le formulaire de demandes sécurisé est fourni par Alizéon en dessous de la vitrine. Le paquet est limité à 600 Ko de données et peut être livré en JSON ou en ZIP compatible.

## Dans Alizéon Studio

1. Créer l'entreprise et choisir sa formule.
2. Ouvrir **Gérer → Site public → Importer le site du client**.
3. Sélectionner le fichier livré. L'import vérifie la cible et garde le site en brouillon.
4. Ouvrir l'aperçu privé, contrôler l'affichage sur téléphone et ordinateur, ainsi que les textes et le formulaire Alizéon.
5. Publier explicitement. Les changements importés ne remplacent jamais le site en ligne avant cette action.

Pour une correction ultérieure, générer un nouveau fichier ciblé sur la même entreprise et répéter l'import, l'aperçu et la publication. Les versions précédemment publiées restent conservées dans l'historique.

## Installation sur téléphone

La page publiée peut être ajoutée à l'écran d'accueil sur iPhone via Safari → Partager → Sur l'écran d'accueil → Ouvrir comme app web. Cela ne la publie pas sur l'App Store. L'URL et l'habillage d'installation actuels sont partagés avec Alizéon ; une application distincte avec icône et manifeste propres à chaque entreprise demande une évolution supplémentaire. Ne pas annoncer cette personnalisation comme disponible aujourd'hui.
