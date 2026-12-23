# Stockage des médias

Les photos et vidéos des publications, les couvertures et les images des articles vont dans
un stockage compatible S3 : Backblaze B2, Cloudflare R2 ou Tigris. Le code est le même pour
les trois, seules les variables changent. Les photos de profil restent dans Supabase Storage.

Tant que les variables ne sont pas renseignées, tout continue d'aller dans Supabase (1 Go au
total, 50 Mo par fichier). Les fichiers déjà envoyés restent où ils sont et s'affichent
normalement, même après un changement de stockage.

## Limites

| Fichier | Limite |
|---|---|
| Photo, couverture, image d'article | 10 Mo (réduite dans le navigateur avant l'envoi) |
| Vidéo | 5 minutes et 60 Mo (compressée en MP4 720p dans le navigateur si besoin) |
| Images dans un article | 20 au plus |
| Photo de profil (Supabase) | 2 Mo |

La base applique les mêmes limites : `supabase/media-limits.sql` (appliqué en production).

## Comparatif des offres gratuites

| | Backblaze B2 | Cloudflare R2 | Tigris |
|---|---|---|---|
| Espace gratuit | 10 Go | 10 Go | 5 Go |
| Lectures gratuites | 3 fois l'espace stocké par mois | illimitées | 100 000 par mois |
| Carte bancaire | non pour le compte ; un bucket public demande un historique de paiement ou un petit paiement crédité sur le compte | oui, pour activer R2 | non annoncée |
| Adresse publique | adresse S3 du bucket | `r2.dev`, limitée en débit | `tigrisfiles.io` |

## Variables Vercel

À ajouter dans *Settings* → *Environment Variables* (Production et Preview), puis
redéployer. Mettez les mêmes lignes dans `.env.local` pour le développement. Ne collez
jamais la clé secrète dans un message ou un ticket.

| Nom | Rôle |
|---|---|
| `STORAGE_S3_ENDPOINT` | adresse de l'API S3 du fournisseur |
| `STORAGE_S3_REGION` | région de signature |
| `STORAGE_S3_BUCKET` | nom du bucket |
| `STORAGE_S3_ACCESS_KEY_ID` | identifiant de la clé d'accès |
| `STORAGE_S3_SECRET_ACCESS_KEY` | clé secrète |
| `NEXT_PUBLIC_MEDIA_URL` | adresse publique de lecture : `<adresse>/post-images/…` doit afficher le fichier |

## Backblaze B2

1. **Compte** : inscription sur backblaze.com (offre *B2 Cloud Storage*), puis vérifiez
   l'adresse e-mail.
2. **Bucket** : *Buckets* → *Create a Bucket*. Nom unique, par exemple `ty-space-media-xxxx`,
   fichiers **Public**. Notez l'*Endpoint* affiché, par exemple
   `s3.eu-central-003.backblazeb2.com`. La région est la partie du milieu :
   `eu-central-003`.
3. **Versions** : *Lifecycle Settings* → *Keep only the last version of the file*. Sans ce
   réglage, un fichier supprimé reste stocké et compte dans les 10 Go.
4. **CORS** : *CORS Rules* → *Share everything in this bucket with all HTTPS origins*, API
   **S3 Compatible**. N'importe quel site peut lire les fichiers, ce qui est le cas de tout
   fichier public. Envoyer un fichier exige toujours une adresse signée par le serveur.
5. **Clé** : *Application Keys* → *Add a New Application Key*, accès limité à ce bucket,
   *Read and Write*. Notez le *keyID* et l'*applicationKey*, affichés une seule fois.
6. **Variables** :

   | Nom | Valeur |
   |---|---|
   | `STORAGE_S3_ENDPOINT` | `https://s3.eu-central-003.backblazeb2.com` (votre endpoint) |
   | `STORAGE_S3_REGION` | `eu-central-003` |
   | `STORAGE_S3_BUCKET` | nom du bucket |
   | `STORAGE_S3_ACCESS_KEY_ID` | keyID |
   | `STORAGE_S3_SECRET_ACCESS_KEY` | applicationKey |
   | `NEXT_PUBLIC_MEDIA_URL` | `https://<bucket>.s3.eu-central-003.backblazeb2.com` |

Au-delà des lectures gratuites, Backblaze facture 0,01 $ par Go. Les plafonds se règlent
dans *Caps & Alerts* : un plafond atteint bloque les lectures au lieu de facturer.

## Cloudflare R2

1. Activez *R2 Object Storage* sur dash.cloudflare.com (moyen de paiement demandé).
2. Bucket `ty-space-media`, classe *Standard*.
3. *Settings* → *Public Development URL* → *Enable* ; notez `https://pub-….r2.dev`.
4. *Settings* → *CORS Policy* :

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

5. *Manage API tokens* → *Create Account API token*, *Object Read & Write* sur ce bucket.
6. Variables : `STORAGE_S3_ENDPOINT` = `https://<identifiant du compte>.r2.cloudflarestorage.com`,
   `STORAGE_S3_REGION` = `auto`, `NEXT_PUBLIC_MEDIA_URL` = `https://pub-….r2.dev`.

L'adresse `r2.dev` est prévue pour le démarrage (débit limité, pas de cache). Un nom de
domaine géré par Cloudflare peut ensuite être relié au bucket.

## Tigris

Non testé. Bucket public sur console.tigris.dev, règle CORS autorisant `PUT` avec les
en-têtes `content-type` et `cache-control`, puis `STORAGE_S3_ENDPOINT` =
`https://t3.storage.dev`, `STORAGE_S3_REGION` = `auto`, `NEXT_PUBLIC_MEDIA_URL` =
`https://<bucket>.t3.tigrisfiles.io`.

## Fonctionnement

- Le navigateur demande au serveur une adresse d'envoi signée, valable 10 minutes. Le type
  et la taille exacte du fichier font partie de la signature : le stockage refuse tout
  autre fichier.
- Le fichier part directement du navigateur vers le stockage, sans passer par Vercel.
- Avant qu'une publication pointe vers le fichier, le serveur le relit et le vérifie
  (vraie photo JPEG/PNG/WebP ou vraie vidéo MP4, durée, taille, compte propriétaire,
  suppression des données GPS). Un fichier refusé est supprimé.
- Les fichiers sont rangés par type : `post-images/`, `post-videos/`, `article-images/`,
  puis l'identifiant du membre.

## Changer de stockage

Changez les variables et redéployez. Les nouveaux fichiers vont dans le nouveau stockage.
Mettez l'ancienne adresse publique dans `NEXT_PUBLIC_MEDIA_URL_PREVIOUS` (plusieurs
adresses séparées par des virgules) : les images déjà placées dans les articles restent
affichées. Les anciens fichiers restent lisibles tant que l'ancien bucket existe ; pour le
fermer, il faut d'abord copier les fichiers puis remplacer l'ancienne adresse dans la base
(médias des publications, couvertures et texte des articles, contenus éditoriaux).

## Limites connues

- Un fichier envoyé puis abandonné (formulaire fermé) reste dans le bucket.
- La médiathèque de l'admin et les fichiers privés des talents restent dans Supabase.
