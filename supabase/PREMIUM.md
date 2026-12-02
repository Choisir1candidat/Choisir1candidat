# Accès premium (Stripe, 5 €) : mise en place

Le premium repose sur 4 éléments de ce dossier :

| Fichier | Rôle |
|---|---|
| `premium.sql` | Crée 3 tables protégées : comptes premium, contenus réservés, fiches ouvertes par les non-premium (quota de 5 par semaine). |
| `functions/create-checkout` | Crée la page de paiement Stripe pour le compte connecté. |
| `functions/stripe-webhook` | Reçoit la confirmation signée de Stripe et active le premium. |
| `functions/content` | Donne le contenu réservé seulement à ceux qui y ont droit. |

Le contenu réservé n'est plus dans les fichiers publics du site : il est dans Supabase, illisible sans passer par la fonction `content`.

## 1. Ce que tu fais toi-même (comptes et clés secrètes)

1. **Statut et mentions** : vendre en ligne demande un statut (micro-entreprise : numéro SIRET), des mentions légales à jour et des conditions générales de vente. Stripe demandera ces informations pour activer les paiements.
2. **Compte Stripe** sur stripe.com, puis activer les paiements (identité, SIRET, IBAN).
3. **Clé secrète Stripe** : Stripe › Développeurs › Clés API › « Clé secrète » (commence par `sk_live_`, ou `sk_test_` pour tester).
4. **Webhook Stripe** : Stripe › Développeurs › Webhooks › Ajouter un endpoint
   - URL : `https://vlemqipgcpdqvjkdtrpl.supabase.co/functions/v1/stripe-webhook`
   - Événements : `checkout.session.completed` et `checkout.session.async_payment_succeeded`
   - Copier le « secret de signature » (commence par `whsec_`).
5. **Secrets dans Supabase** : Supabase › Edge Functions › Secrets, ajouter :
   - `STRIPE_SECRET_KEY` = la clé secrète Stripe
   - `STRIPE_WEBHOOK_SECRET` = le secret `whsec_…`
   - `IP_SALT` = une longue phrase au hasard (sert à chiffrer les adresses IP des visiteurs sans compte)
   - `SITE_URL` = `https://choisir1candidat.fr`

Ne colle jamais ces clés dans une conversation : elles ne doivent aller que dans Stripe et Supabase.

## 2. Ce que Claude peut faire pour toi (avec un jeton Supabase)

Créer les tables (`premium.sql`), déployer les 3 fonctions, téléverser les contenus réservés, puis brancher le site.
Il lui faut un **jeton d'accès Supabase** (Supabase › Account › Access Tokens), saisi dans le formulaire sécurisé que Claude te présentera (jamais dans la conversation).

## 3. Tester avant d'ouvrir

Stripe a un mode test : carte `4242 4242 4242 4242`, date future, n'importe quel code. On teste d'abord avec les clés `sk_test_…`, puis on passe aux clés `sk_live_…`.
