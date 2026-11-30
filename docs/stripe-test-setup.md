# Stripe - V0.7.0 (fondation, test uniquement)

Endpoint: https://cwahvlahpfnpdkxwptju.supabase.co/functions/v1/stripe-test-webhook
Stripe test endpoint ID: we_1UhXuZAQIXYFYxdMYEIcuRVM
Compte Stripe test, événements du compte Alizéon uniquement (pas Connect).
Secret à ajouter manuellement dans Supabase Edge Function Secrets: ALIZEON_STRIPE_TEST_WEBHOOK_SECRET (valeur whsec_... du webhook de test). Ne jamais committer cette valeur.
Déployer stripe-test-webhook avec verify_jwt=false: la fonction valide la signature Stripe sur les octets bruts, la fenêtre temporelle et livemode=false. Sans secret elle échoue fermée.
Le journal public.alizeon_stripe_test_events n'est accessible qu'au service_role (lecture et insertion), RLS activée, aucun accès navigateur. Pas de payload complet; conservation des identifiants d'événements et d'objets, type et horodatages. Les événements dupliqués sont ignorés par clé primaire. La récupération ultérieure des détails dépend de la disponibilité de l'événement dans Stripe.
Aucune mutation des abonnements, du registre financier, des comptes ou des droits Business à cette étape. Aucun paiement créé et aucune collecte de TVA configurée ici.
Prochaines étapes: test de réception réel après ajout du secret; connexion API via secret de test côté serveur; checkout et portail; rapprochement serveur idempotent et règles d'accès explicites. Garder les paiements de test isolés des données commerciales réelles.
