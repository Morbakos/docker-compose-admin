# Prévisualisation visuelle

Le dépôt fournit un scénario Playwright pour examiner l'interface Angular dans un vrai navigateur, sans lancer Docker Compose métier ni la fenêtre Tauri.

## Prérequis

- Les dépendances du projet installées (`bun install`).
- Playwright et Chromium installés dans l'environnement de développement.
- Sous Linux, les bibliothèques système de Chromium. Dans l'environnement `rust-learning-environment`, elles doivent être fournies par l'image Docker plutôt que réinstallées manuellement dans le conteneur.

Pour une machine de développement indépendante :

```sh
bunx playwright install chromium
```

## Capturer l'interface

```sh
bun run visual:preview
```

Le scénario démarre temporairement `ng serve`, injecte des réponses Tauri simulées et capture trois tailles :

- Desktop : 1440 × 1000
- Laptop : 1024 × 768
- Mobile : 390 × 844

Les captures JPEG sont écrites dans `/tmp/compose-admin-visual-preview` par défaut. Le scénario vérifie aussi les erreurs JavaScript, la présence du projet de démonstration et les débordements horizontaux.

Variables facultatives :

- `VISUAL_PREVIEW_PORT` : port du serveur Angular (4173 par défaut).
- `VISUAL_PREVIEW_OUTPUT` : dossier de sortie des captures.

Les données sont fictives. Les commandes Tauri sont simulées : aucune commande Docker n'est exécutée et aucun projet local n'est modifié.

## Boucle de conception

1. Générer les captures de l'état courant.
2. Examiner les captures et convenir des changements visuels.
3. Modifier les composants Angular et leurs styles.
4. Regénérer les captures aux mêmes résolutions pour comparer.
5. Exécuter les tests, le lint et le build habituels.

Ce scénario valide le rendu web Angular, pas le rendu natif exact de la fenêtre Tauri (chrome de fenêtre, menus natifs, comportement OS).
