# Authentification

Les comptes membres passent par Supabase Auth : e-mail et mot de passe, ou Google.

## Inscription

Le formulaire `/inscription` appelle `supabase.auth.signUp` depuis le navigateur. Le nom affiché et la tranche d'âge partent dans les métadonnées. Le trigger `handle_new_user` crée le profil et refuse toute tranche inconnue.

Quand la confirmation d'e-mail est active dans Supabase, aucun compte ne s'ouvre avant le clic sur le lien. Le formulaire affiche le même message, que l'adresse ait déjà un compte ou non, pour ne pas révéler qui est inscrit.

La tranche d'âge se choisit une seule fois. Ensuite, seule l'administration peut la changer (`supabase/age-band-lock.sql`).

## Routes de retour

- `/auth/confirm` : liens des e-mails (`token_hash`). Ils fonctionnent même ouverts sur un autre appareil. Un lien invalide renvoie vers `/connexion?lien=invalide`.
- `/auth/callback` : retour de Google et ancien format de lien (`code`, même navigateur seulement).

## Captcha

Cloudflare Turnstile protège l'inscription, la connexion et le mot de passe oublié. Supabase vérifie le jeton : la clé secrète reste dans Supabase.

Sans `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, le widget ne s'affiche pas et aucun jeton n'est envoyé.

## Mise en service, dans cet ordre

Respecter l'ordre : un captcha activé dans Supabase avant le déploiement du code bloque toutes les connexions par mot de passe.

1. **Resend** : créer un compte, vérifier le domaine d'envoi, créer une clé API.
2. **Supabase > Authentication > Emails > SMTP Settings** : activer le SMTP personnalisé. Hôte `smtp.resend.com`, port `465`, utilisateur `resend`, mot de passe : la clé API Resend. L'envoi intégré de Supabase est limité à quelques e-mails par heure.
3. **Supabase > Authentication > Emails > Templates** :
   - *Confirm signup* : lien `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next={{ .RedirectTo }}`
   - *Reset password* : lien `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`
4. **Supabase > Authentication > URL Configuration** : *Site URL* = l'adresse publique du site. Ajouter `https://<domaine>/**` aux *Redirect URLs*.
5. **Cloudflare Turnstile** : créer un widget pour le domaine du site. Garder la clé publique (site key) et la clé secrète.
6. **Vercel** (et Netlify si utilisé) : ajouter `NEXT_PUBLIC_TURNSTILE_SITE_KEY` en Production et Preview, puis déployer.
7. Vérifier sur le site déployé que le widget apparaît et que la connexion fonctionne.
8. **Supabase > Authentication > Attack Protection** : activer le captcha, fournisseur Turnstile, coller la clé secrète.
9. **Supabase > Authentication > Sign In / Providers > Email** : activer *Confirm email*.
10. Tester une inscription avec une vraie adresse, puis la connexion.

Les comptes déjà créés restent confirmés et ne sont pas touchés.

## Retour arrière

Désactiver le captcha dans Supabase en premier, puis *Confirm email* si besoin. Le code fonctionne dans les deux états.
