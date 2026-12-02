# Préparation au lancement — candidat technique
Date : 2 décembre 2026. Référence code : `48a00cf38ef7d96249a2216050ea5ab27c07fa2d` ; [workflow validé](https://github.com/nolosponsor-a11y/Alizeon/actions/runs/46860902056). Il ne s'agit pas d'une V1.0 commerciale. Le site conserve V0.9.2 et les protections test.

## Déploiement et autorisation
- Vérifier le commit réellement servi par Cloudflare, les domaines, HTTPS, CSP, cache et noindex. Voir [construction publique](deploiement-public.md). Le dépôt GitHub est public : aucune donnée privée, clé ou information légale personnelle ne doit y être déposée.
- La commande prévue est `node scripts/build-public.cjs`, sortie `dist`. Le réglage Cloudflare n'a pas été effectué : accès non disponible. La réussite de GitHub Pages ne démontre pas celle de Cloudflare.
- Exécuter [la validation finale](validation-v0.9.2.md) avec comptes et données fictifs sur PC et Safari iPhone. Vérifier Auth, invitation, récupération, mot de passe compromis (avertissement actuel), MFA/SMTP selon forfait.
- Vérifier identité commerciale, statut, TVA, facturation, CGV, confidentialité, contrats, traitement des données et domaine. Les [brouillons commerciaux](dossier-commercial-preparatoire.md) ne sont pas des documents émis.

## Stripe : plan de passage au réel (non exécuté)
1. Valider le statut et les conditions commerciales, identité Stripe, compte bancaire, tarification, taxes et politique de résiliation.
2. Finir le parcours test de bout en bout avec moyens de paiement de test, webhook réellement livré, portail, accès et impayé. Contrôler absence de doublons et conservation des données.
3. Concevoir les fonctions live, la configuration, les identifiants de prix, les secrets et la destination webhook distincts des éléments test. Séparer les écritures et droits live/test ; vérifier les signatures, l'identité du compte, mode, montant, devise, abonnement et événement. Ne jamais convertir le code actuel en remplaçant seulement une clé : il est intentionnellement limité au test.
4. Mettre les secrets côté serveur dans le gestionnaire approprié ; ne jamais les copier dans GitHub, le navigateur, une capture ou cette documentation. Tester les garde-fous du code live hors réseau.
5. Autorisation explicite du propriétaire avant toute configuration active et toute transaction réelle. Déploiement contrôlé, observation des événements et procédure d'incident. Pas de prélèvement ni de mise en service automatique.
Source : https://docs.stripe.com/get-started/checklist/go-live ; https://docs.stripe.com/keys

## Reprise intégrale Supabase (non exécutée)
- Sauvegarde applicative : 23 tables, export chiffré, validation de références. Les 23 tables ont été restaurées et comparées dans PostgreSQL jetable, y compris ancien format sans révision. Ce test n'inclut ni Auth réel, ni fonctions, ni secrets.
- Inventorier sauvegardes Supabase disponibles selon le forfait, utilisateurs Auth, paramètres/providers et SMTP, domaines et redirections, migrations, fonctions, secrets serveur, objets Storage s'ils existent, configuration Stripe. Sauvegardes de base et objets Storage sont distincts.
- Prévoir un projet de restauration isolé autorisé ; désactiver intégrations externes et envois réels ; utiliser une sauvegarde autorisée et protégée, ou un export adapté selon le forfait. Ne jamais écraser le projet utilisé. Vérifier les utilisateurs, références, droits, rôles, RLS, accès aux objets, sessions et redirections ; organiser la réinitialisation/reconnexion si nécessaire.
- Redéployer les fonctions vérifiées et reconfigurer les secrets par canal sécurisé. N'autoriser aucune facturation depuis le projet de récupération. Comparer les tables et vérifier les accès avant toute décision de bascule.
- Restaurer le frontend depuis un commit validé si nécessaire ; préférer une correction additive ou une migration de compensation examinée. Ne pas supprimer de colonne ni revenir sur les migrations par automatisme.
- Sources : https://supabase.com/docs/guides/platform/backups ; https://supabase.com/docs/guides/platform/clone-project ; https://supabase.com/docs/guides/platform/migrating-within-supabase

## Limites
La restauration intégrale réelle, les réglages Auth, Cloudflare et le lancement commercial sont des étapes externes non validées. La charge fictive n'est pas une garantie de capacité. Aucun paiement live, client réel, changement de forfait ni publication commerciale autorisé par ce dossier.
