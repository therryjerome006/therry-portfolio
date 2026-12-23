# Stockage des médias

Les photos et vidéos des publications, les couvertures et les images des articles peuvent
être rangées dans trois stockages à la fois : **Supabase** (actif aujourd'hui), **Cloudflare
R2** et **Backblaze B2**. Le site lit dans les trois. À chaque envoi, il choisit où ranger
le fichier (voir *Aiguillage*). Les photos de profil restent toujours dans Supabase.

R2 et B2 restent éteints tant que leurs variables ne sont pas renseignées : on peut en
brancher un seul, les deux, ou aucun. Les fichiers déjà envoyés restent où ils sont.

## Limites

| Fichier | Limite |
|---|---|
| Photo, couverture, image d'article | 10 Mo (réduite dans le navigateur avant l'envoi) |
| Vidéo | 5 minutes et 60 Mo (compressée en MP4 720p dans le navigateur si besoin) |
| Images dans un article | 20 au plus |
| Photo de profil (Supabase) | 2 Mo |

La base applique les mêmes limites : `supabase/media-limits.sql` (appliqué en production).

## Aiguillage

| Fichier | Ordre d'essai | Pourquoi |
|---|---|---|
| Vidéo | R2, puis B2, puis Supabase | une vidéo est lue souvent et en entier : R2 ne fait jamais payer les lectures |
| Photo, couverture, image d'article | B2, puis R2, puis Supabase | B2 est le stockage le moins cher et les lectures y sont gratuites jusqu'à 3 fois l'espace stocké |
| Photo de profil | Supabase | |

Un stockage est sauté s'il n'est pas configuré, si le fichier dépasse sa taille maximale
(50 Mo pour Supabase gratuit) ou s'il serait rempli à plus de 90 % de son quota (10 Go
pour R2 et B2, 1 Go pour Supabase, réglables). Ainsi chaque stockage reste dans son offre
gratuite. Si aucun ne convient, l'envoi est refusé avec un message clair.

L'espace occupé vient du registre `public.media_files` pour R2 et B2
(`supabase/media-files.sql`), et de `storage.objects` pour Supabase. Si le registre est
indisponible, R2 et B2 ne reçoivent plus rien jusqu'à son retour.

## Comparatif des offres gratuites

| | Backblaze B2 | Cloudflare R2 | Supabase |
|---|---|---|---|
| Espace gratuit | 10 Go | 10 Go | 1 Go (tout compris) |
| Lectures gratuites | 3 fois l'espace stocké par mois | illimitées | 5 Go par mois |
| Carte bancaire | non pour le compte ; un bucket public demande un historique de paiement ou un petit paiement crédité sur le compte | oui, pour activer R2 | non |
| Adresse publique | adresse S3 du bucket | `r2.dev`, limitée en débit | adresse Supabase |

## Variables Vercel

À ajouter dans *Settings* → *Environment Variables* (Production et Preview), puis
redéployer. Mettez les mêmes lignes dans `.env.local` pour le développement. Ne collez
jamais une clé secrète dans un message ou un ticket. Appliquez `supabase/media-files.sql`
avant de brancher R2 ou B2.

| Cloudflare R2 | Backblaze B2 | Rôle |
|---|---|---|
| `STORAGE_R2_ENDPOINT` | `STORAGE_B2_ENDPOINT` | adresse de l'API S3 |
| `STORAGE_R2_REGION` | `STORAGE_B2_REGION` | région de signature |
| `STORAGE_R2_BUCKET` | `STORAGE_B2_BUCKET` | nom du bucket |
| `STORAGE_R2_ACCESS_KEY_ID` | `STORAGE_B2_ACCESS_KEY_ID` | identifiant de la clé |
| `STORAGE_R2_SECRET_ACCESS_KEY` | `STORAGE_B2_SECRET_ACCESS_KEY` | clé secrète |
| `NEXT_PUBLIC_MEDIA_URL_R2` | `NEXT_PUBLIC_MEDIA_URL_B2` | adresse publique : `<adresse>/post-images/…` affiche le fichier |
| `STORAGE_R2_QUOTA_GB` | `STORAGE_B2_QUOTA_GB` | facultatif, 10 par défaut |

`STORAGE_SUPABASE_QUOTA_GB` (facultatif, 1 par défaut) règle la part de Supabase.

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
   | `STORAGE_B2_ENDPOINT` | `https://s3.eu-central-003.backblazeb2.com` (votre endpoint) |
   | `STORAGE_B2_REGION` | `eu-central-003` |
   | `STORAGE_B2_BUCKET` | nom du bucket |
   | `STORAGE_B2_ACCESS_KEY_ID` | keyID |
   | `STORAGE_B2_SECRET_ACCESS_KEY` | applicationKey |
   | `NEXT_PUBLIC_MEDIA_URL_B2` | `https://<bucket>.s3.eu-central-003.backblazeb2.com` |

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
6. Variables : `STORAGE_R2_ENDPOINT` = `https://<identifiant du compte>.r2.cloudflarestorage.com`,
   `STORAGE_R2_REGION` = `auto`, `STORAGE_R2_BUCKET`, `STORAGE_R2_ACCESS_KEY_ID`,
   `STORAGE_R2_SECRET_ACCESS_KEY`, `NEXT_PUBLIC_MEDIA_URL_R2` = `https://pub-….r2.dev`.

L'adresse `r2.dev` est prévue pour le démarrage (débit limité, pas de cache). Un nom de
domaine géré par Cloudflare peut ensuite être relié au bucket.

## Autre fournisseur S3 (Tigris…)

Le code parle le langage S3 standard. Un autre fournisseur peut prendre la place de R2
ou de B2 en réutilisant ses variables (adresse, région, clés, adresse publique), à
condition d'autoriser les envois `PUT` en CORS avec les en-têtes `content-type` et
`cache-control`.

## Fonctionnement

- Le navigateur demande au serveur une adresse d'envoi signée, valable 10 minutes. Le type
  et la taille exacte du fichier font partie de la signature : le stockage refuse tout
  autre fichier.
- Le serveur inscrit d'abord le fichier au registre (stockage choisi, taille annoncée),
  puis le fichier part directement du navigateur vers le stockage, sans passer par Vercel.
- Avant qu'une publication pointe vers le fichier, le serveur le relit et le vérifie
  (vraie photo JPEG/PNG/WebP ou vraie vidéo MP4, durée, taille, compte propriétaire,
  suppression des données GPS). Un fichier refusé est supprimé.
- Les fichiers sont rangés par type : `post-images/`, `post-videos/`, `article-images/`,
  puis l'identifiant du membre.

## Déplacer un bucket

Les nouveaux fichiers suivent les variables. Si l'adresse publique d'un bucket change,
mettez l'ancienne dans `NEXT_PUBLIC_MEDIA_URL_PREVIOUS` (plusieurs adresses séparées par
des virgules) : les images déjà placées dans les articles restent affichées. Pour fermer
un ancien bucket, il faut d'abord copier les fichiers puis remplacer l'ancienne adresse
dans la base (médias des publications, couvertures et texte des articles, contenus
éditoriaux).

## Limites connues

- Un fichier envoyé puis abandonné (formulaire fermé) reste dans le bucket. Pour R2 et
  B2, le registre le marque (`claimed = false`) : un nettoyage automatique pourra s'en
  servir.
- La médiathèque de l'admin et les fichiers privés des talents restent dans Supabase.
