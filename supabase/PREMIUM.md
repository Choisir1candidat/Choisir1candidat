# Accès premium (soutien Tipeee de 5 € + code d'activation) : mise en place

| Fichier | Rôle |
|---|---|
| `premium.sql` | Tables protégées : comptes premium, codes d'activation, contenus réservés, fiches ouvertes par les non-premium (5 par semaine). Fonction `new_codes(n)` pour créer des codes. |
| `functions/redeem-code` | Un compte connecté saisit son code : vérifié par le serveur, utilisable une seule fois, 10 essais par heure au plus. |
| `functions/content` | Donne le contenu réservé seulement à ceux qui y ont droit (premium = tout ; sinon 5 fiches nouvelles par semaine). |

Le contenu réservé n'est plus dans les fichiers publics du site : il est dans Supabase, illisible sans passer par la fonction `content`.

## Mise en place (une fois)
1. Supabase › SQL Editor › coller `premium.sql` › Run.
2. Déployer les 2 fonctions (Claude peut le faire avec un jeton Supabase : Supabase › Account › Access Tokens, saisi dans le formulaire sécurisé que Claude présente, jamais dans la conversation).
3. Supabase › Edge Functions › Secrets : `IP_SALT` = une longue phrase au hasard ; `SITE_URL` = `https://choisir1candidat.fr`.
4. Tipeee : créer la contrepartie « Accès premium au site » à 5 €.

## À chaque nouveau contributeur
1. Supabase › SQL Editor : `select * from public.new_codes(10);` (crée 10 codes d'avance, à garder de côté).
2. Envoyer un code au contributeur par la messagerie Tipeee, avec ce message par exemple :
   « Merci pour ton soutien ! Ton code premium : XXXX-XXXX-XXXX. Crée ton compte sur choisir1candidat.fr (Mon compte), puis saisis le code. »
3. Facultatif : Table Editor › premium_codes › colonne `note` = son pseudo Tipeee, pour t'y retrouver.

## Impôts
D'après l'aide Tipeee, les sommes reçues se déclarent en BNC sur la déclaration de revenus (2042) quand les contreparties ne sont pas une activité commerciale habituelle. À confirmer auprès de ton service des impôts (messagerie de ton espace particulier sur impots.gouv.fr).
