# Coti — suivi des cotisations

Application Vue 3 pour enregistrer les versements d'un groupe. L'interface est publiée sur Netlify ; les données sont conservées dans Supabase et manipulées uniquement par des Netlify Functions.

## 1. Initialiser la base Supabase

1. Ouvrir le projet Supabase : <https://kxpvghjgiipfunpuhhch.supabase.co> (ou le tableau de bord Supabase du compte propriétaire).
2. Dans **SQL Editor**, créer une requête et coller le contenu de `supabase/migrations/001_create_payments.sql`, puis l'exécuter.
3. Vérifier que la table `public.payments` est créée. La politique RLS est activée et aucune règle d'accès public n'est ajoutée.

La base comprend le nom du membre, le montant (XOF/FCFA), la date du paiement et les dates techniques de création. Chaque versement est une ligne distincte, y compris si un membre paie en plusieurs fois.

## 2. Variables d'environnement Netlify

Dans **Site configuration → Environment variables**, définir les valeurs suivantes pour le site :

- `SUPABASE_URL` : `https://kxpvghjgiipfunpuhhch.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY` : clé secrète `service_role` du projet Supabase. La saisir uniquement dans Netlify, jamais dans le code ni dans le navigateur.
- `ADMIN_PASSWORD` : mot de passe administrateur, défini uniquement dans les variables Netlify. Utiliser un mot de passe long et unique avant d'ouvrir le site au public.
- `SESSION_SECRET` : valeur aléatoire longue pour signer les sessions (au moins 32 octets). Génération possible : `openssl rand -hex 32`.

Après modification des variables, relancer un déploiement Netlify. Ne pas publier `.env` ou la clé `service_role`.

## 3. Déployer sur Netlify

Connecter le dépôt Git à Netlify. Les paramètres de build sont définis dans `netlify.toml` :

- commande : `npm run build`
- dossier publié : `dist`
- fonctions : `netlify/functions`

Les chemins `/api/*` sont routés vers la fonction serveur. La fonction ne communique avec Supabase qu'avec les secrets disponibles dans l'environnement Netlify.

## Développement local

```bash
npm install
cp .env.example .env
# Compléter SUPABASE_SERVICE_ROLE_KEY et SESSION_SECRET dans .env pour tester les fonctions
npm run dev
```

Netlify Dev sert Vue et les fonctions ensemble. Ne jamais committer le fichier `.env`.

## Sécurité

L'interface ne contient aucun secret Supabase. L'accès administrateur passe par une session signée à durée limitée (7 jours). Les fonctions vérifient la session avant de lire, ajouter ou supprimer un paiement. Le serveur refuse la connexion si les variables de sécurité ne sont pas configurées ; les valeurs réelles ne doivent jamais être commitées.
