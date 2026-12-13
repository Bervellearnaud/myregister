# Coti — suivi des cotisations

Application Vue 3 statique pour enregistrer les versements d'un groupe. Les données de cotisation sont sauvegardées directement dans le `localStorage` du navigateur, sans Supabase ni API serveur.

## Utilisation

```bash
npm install
npm run dev
```

Pour produire le site statique publié sur Netlify :

```bash
npm run build
```

Netlify publie le dossier `dist` (configuration dans `netlify.toml`). Aucune variable d'environnement ni clé Supabase n'est requise. Le site est installable comme PWA et son interface peut s'ouvrir hors ligne après le premier chargement complet.

## Installer l'application

Le site doit être publié en HTTPS (Netlify le fournit). Sur Android/Chrome, ouvrir le site puis choisir **Installer l'application** ou **Ajouter à l'écran d'accueil**. Sur iPhone/iPad, ouvrir le site dans Safari, toucher **Partager**, puis **Sur l'écran d'accueil**. L'application shell et ses fichiers sont mis en cache pour une ouverture hors ligne après une première visite complète en ligne.

## Important : où sont stockées les données ?

- Les paiements restent dans le navigateur et l'appareil utilisés, même après fermeture ou actualisation de la page.
- Ils ne sont **pas synchronisés** entre plusieurs téléphones ou ordinateurs, ni entre différents domaines/URL Netlify.
- Effacer les données du site ou le stockage du navigateur peut supprimer les paiements. Prévoir une copie séparée si les données doivent être conservées.
- Le mot de passe est une simple barrière d'interface intégrée à l'application statique. Il ne constitue pas une authentification sécurisée : une personne technique peut le contourner ou consulter/modifier les données du navigateur. Ne pas utiliser cette version pour des données qui nécessitent une véritable protection.

Le tableau de bord affiche le cumul des versements, le nombre de membres et l'historique filtrable. Chaque paiement contient un nom, un montant en FCFA et une date.

## Exporter une sauvegarde

Dans l'historique, les boutons **JSON** et **CSV** téléchargent tous les paiements, même si une recherche filtre la liste affichée. Le fichier JSON conserve une sauvegarde complète des données ; le CSV peut être ouvert dans un tableur. Les exports ne remplacent pas le stockage local : garde une copie du fichier dans un endroit sûr.
