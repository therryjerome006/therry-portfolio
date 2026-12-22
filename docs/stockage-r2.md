# Stockage des médias : Cloudflare R2

Les photos et vidéos des publications, les couvertures et les images des articles vont dans
un bucket Cloudflare R2 : 10 Go gratuits, sans frais quand les visiteurs regardent les
vidéos. Les photos de profil restent dans Supabase Storage.

Tant que les variables R2 ne sont pas renseignées, tout continue d'aller dans Supabase
(50 Mo par fichier au maximum). Les fichiers déjà envoyés dans Supabase restent en place
et s'affichent normalement.

## Limites

| Fichier | Limite |
|---|---|
| Photo, couverture, image d'article | 10 Mo (réduite dans le navigateur avant l'envoi) |
| Vidéo | 5 minutes et 60 Mo (compressée en MP4 720p dans le navigateur si besoin) |
| Images dans un article | 20 au plus |
| Photo de profil (Supabase) | 2 Mo |

La base applique les mêmes limites : `supabase/media-limits.sql`.

## Mise en place (une seule fois)

1. **Compte Cloudflare** : créez un compte sur dash.cloudflare.com, puis ouvrez *R2 Object
   Storage* et activez R2. Cloudflare demande un moyen de paiement ; rien n'est prélevé
   tant que l'usage reste dans le niveau gratuit (10 Go stockés, 1 million d'envois et
   10 millions de lectures par mois).
2. **Bucket** : *Create bucket*, nom `ty-space-media`, emplacement automatique, classe
   *Standard* (le niveau gratuit ne couvre pas *Infrequent Access*).
3. **Accès public** : dans le bucket, *Settings* → *Public Development URL* → *Enable*.
   Notez l'adresse `https://pub-….r2.dev`.
4. **CORS** : *Settings* → *CORS Policy* → *Add CORS policy*, collez :

   ```json
   [
     {
       "AllowedOrigins": ["https://ty-space-tj.vercel.app", "https://*-tygee.vercel.app", "http://localhost:3000"],
       "AllowedMethods": ["PUT"],
       "AllowedHeaders": ["content-type", "cache-control"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

   Ajoutez votre futur nom de domaine dans `AllowedOrigins` le jour venu.
5. **Clé d'accès** : page R2 → *Manage API tokens* → *Create Account API token*.
   Permission *Object Read & Write*, limitée au bucket `ty-space-media`. Cloudflare affiche
   une seule fois l'*Access Key ID* et la *Secret Access Key*.
6. **Variables Vercel** (*Settings* → *Environment Variables*, Production et Preview) :

   | Nom | Valeur |
   |---|---|
   | `R2_ACCOUNT_ID` | identifiant du compte (32 caractères, page R2, à droite) |
   | `R2_ACCESS_KEY_ID` | Access Key ID de l'étape 5 |
   | `R2_SECRET_ACCESS_KEY` | Secret Access Key de l'étape 5 |
   | `R2_BUCKET` | `ty-space-media` |
   | `NEXT_PUBLIC_R2_PUBLIC_URL` | `https://pub-….r2.dev` de l'étape 3 |

   Puis redéployez. Mettez les mêmes lignes dans `.env.local` pour le développement.
   Ne collez jamais la clé secrète dans un message ou un ticket.

## Fonctionnement

- Le navigateur demande au serveur une adresse d'envoi signée, valable 10 minutes. Le type
  et la taille exacte du fichier font partie de la signature : R2 refuse tout autre fichier.
- Le fichier part directement du navigateur vers R2, sans passer par Vercel.
- Avant qu'une publication pointe vers le fichier, le serveur le relit et le vérifie
  (vraie photo JPEG/PNG/WebP ou vraie vidéo MP4, durée, taille, compte propriétaire,
  suppression des données GPS). Un fichier refusé est supprimé.
- Les fichiers sont rangés par type : `post-images/`, `post-videos/`, `article-images/`,
  puis l'identifiant du membre.

## Limites connues

- L'adresse `r2.dev` est prévue par Cloudflare pour le démarrage : débit limité (quelques
  centaines de requêtes par seconde) et pas de cache. Avec un nom de domaine géré par
  Cloudflare, connectez-le au bucket (*Settings* → *Custom Domains*), changez
  `NEXT_PUBLIC_R2_PUBLIC_URL`, puis remplacez par une requête SQL l'ancienne adresse
  partout où la base l'a enregistrée (médias des publications, couvertures et texte des
  articles, contenus éditoriaux).
- Un fichier envoyé puis abandonné (formulaire fermé) reste dans le bucket.
- La médiathèque de l'admin et les fichiers privés des talents restent dans Supabase.
