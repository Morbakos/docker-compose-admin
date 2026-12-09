# AGENTS.md — guide pour les agents IA

Compose Admin : application desktop **Tauri 2 (Rust) + Angular 22 (TypeScript)** qui lance et supervise des projets Docker Compose pour des profils non techniques. Vision produit et fonctionnalités : voir `README.md`.

## Commandes

Gestionnaire de paquets : **bun** (`bun.lock` est la référence, ne pas utiliser npm/yarn).

| Tâche | Commande |
| --- | --- |
| Installer | `bun install --frozen-lockfile` |
| Dev (Tauri complet) | `bun tauri dev` (sert Angular sur le port 1420) |
| Build front | `bun run build` |
| Lint (ESLint + templates) | `bun run lint` |
| Format | `bun run format:fix` (Prettier, uniquement `src/`) |
| Tests front | `bun test tests` (tests purs, bun) puis `bunx ng test --watch=false` (Vitest/Angular) ; `bun run test` fait les deux |
| Tests Rust | `cargo test --manifest-path src-tauri/Cargo.toml --lib` |
| Test visuel | `bun run visual:test` (voir `docs/visual-preview.md`) |
| Snapshot des styles | `bun run visual:snapshot --out f.json` puis `--compare a.json b.json` : prouve qu'un refactor CSS ne change aucun rendu (voir `docs/visual-preview.md`) |

Avant de conclure un changement : `bun run lint`, `bun run test`, `bun run build` et, si le Rust a changé, `cargo test`. La CI (`.github/workflows/ci.yml`) exécute exactement ces étapes.

Environnement du mainteneur : repo dans WSL (`~/projects/docker-compose-admin`), `python` et non `python3` côté Windows.

## Architecture

```
src/app/
  app.component.*       Shell de l'application (topbar, notices, zone principale, orchestration de haut niveau)
  bindings.ts           GÉNÉRÉ par tauri-specta — ne jamais éditer à la main
  core/services/        Infrastructure transverse : DockerService (unique passerelle vers Rust),
                        SseService (événements Tauri), mises à jour, moniteur Docker, catalogue d'erreurs.
                        Barrel : alias `@services`
  features/
    projects/           État et logique des projets : registry (signaux), environment (actions/notices),
                        facade ; barrel `@features/projects`
    workspace/          Écran de travail d'un projet : project-workspace (composition + chargement des conteneurs),
                        project-header, action-bar, environment-status-banner, compose-files-panel,
                        service-selection, workspace-console (onglets) + logs-panel / container-list /
                        resources-tab / details-tab, action-console, compose-progress
    docker-engine/      Écran « Docker indisponible » (docker-disconnected)
  layout/               Cadre de l'application : sidebar (project-menu, engine-status, build-info), welcome-state
  shared/               Composants/utilitaires réutilisables sans logique métier (lucide-icon : façade <app-lucide-icon name="…">
                        alimentée par le paquet `lucide` ; ajouter une icône = l'importer et l'ajouter à la table ICONS)
src-tauri/src/
  lib.rs                Enregistrement des commandes (collect_commands!), export des bindings en debug
  compose.rs            Commandes Tauri Compose + registre des processus (watch/logs/opérations)
  compose/discovery.rs  Détection des fichiers Compose, ComposeProject
  compose/runner.rs     Appels `docker` (bloquants et streaming), arguments, arrêt des process
  compose/status.rs     Parsing config Compose / statut projet
  compose/containers.rs Liste des conteneurs, ports, stats
  project_manager.rs    Persistance SQLite des projets enregistrés + commandes associées
  docker.rs, app_info.rs, app_error.rs, process_output.rs
tests/                  Tests bun de logique pure (importent depuis src/app/...)
```

Alias TypeScript (`tsconfig.app.json` et `tsconfig.spec.json`, à garder synchronisés) : `@bindings`, `@services`, `@features/*`, `@shared/*`.

## Règles Angular

- Composants **standalone**, `ChangeDetectionStrategy.OnPush` (imposé par ESLint), sélecteur préfixé `app-`, `inject()` plutôt que l'injection par constructeur, **signals** pour l'état.
- Un composant par dossier : `nom.ts`, `.html`, `.scss`, `.spec.ts` côte à côte. Les composants de `features/*` sont « bêtes » (inputs/outputs) ; la logique d'état vit dans les services de `features/projects`.
- Les dépendances vont dans un seul sens : `features` → `core` / `shared` ; `core` et `shared` n'importent jamais `features`. Pas d'import relatif qui remonte hors de sa feature (`../../..`) : utiliser les alias.
- Le frontend n'appelle **jamais** `invoke("…")` directement : tout passe par `commands` de `@bindings`, encapsulé dans `DockerService`. Ajouter une commande = voir ci-dessous.
- Textes UI en **français**, messages d'erreur utilisateur via `AppErrorCatalogService` (pas d'erreur technique brute à l'écran).
- Style : indentation par tabulations, guillemets doubles (Prettier).

## Règles Tauri / Rust

- Ajouter une commande : fonction `#[tauri::command] #[specta::specta]` → l'ajouter à `collect_commands![]` dans `lib.rs` → lancer `bun tauri dev` (l'export n'a lieu qu'au démarrage en debug, pas dans `cargo test`) pour régénérer `src/app/bindings.ts` → l'exposer via une méthode typée de `DockerService`. Ajouter les permissions dans `src-tauri/capabilities/` si un plugin est concerné.
- Les erreurs renvoyées au front passent par `AppError` (`app_error.rs`), pas des `String` libres pour les nouveaux code paths.
- Docker n'est piloté que par la **CLI `docker compose` v2** (pas d'API Docker Desktop). Ne jamais construire de commande shell par concaténation : arguments séparés via `Command::args`.
- Les commandes `#[tauri::command]` restent dans `compose.rs` (les macros générées ne se ré-exportent pas proprement depuis un sous-module) ; la logique pure/testable va dans `compose/*.rs`.
- Tester la logique pure par des tests unitaires dans le même fichier (`#[cfg(test)]`).

## Pièges connus

- `bindings.ts` est régénéré à chaque lancement debug : ne pas le modifier à la main, et ne pas commiter un diff cosmétique inutile.
- `git` sur le chemin UNC `\wsl$\…` depuis Windows échoue (« dubious ownership ») : lancer git/bun/cargo **dans WSL**.
- Version et release : voir `docs/releasing.md` (tauri-action gère la création de release).
- Le test visuel compare à `tests/visual/approved-reference-full.png` ; tout changement de layout doit le garder vert ou mettre la référence à jour de façon assumée.

## Styles

- **Le style d'un composant vit dans son `.scss`** (encapsulation émulée Angular, jamais `ViewEncapsulation.None`, jamais de `::ng-deep` sans commentaire justificatif). Les composants « conteneurs » (hôtes sans rendu propre) déclarent `:host { display: contents; }`.
- Seuls trois partiels sont globaux, importés par `src/styles.scss` : `_tokens.scss` (variables CSS `:root`), `_base.scss` (`html`/`body`), `_shared.scss` (police des contrôles, `.eyebrow`). Ne rien y ajouter qui ne serve qu'un composant.
- Budget Angular `anyComponentStyle` : 4 kB (avertissement) / **8 kB (erreur)** par composant. Si un composant approche la limite, le découper en sous-composants plutôt que relever le budget.
- Spécificité : l'encapsulation ajoute un attribut par compound de sélecteur. Un sélecteur à plusieurs compounds pèse donc plus qu'avant ; en cas de doute, vérifier avec le snapshot ci-dessous.
- Icônes : dimensionner via `--icon-size` / `--icon-stroke-width` sur `<app-lucide-icon>` (ou `font-size`, l'icône mesure `1em`).
- Après tout changement de style : `bun run visual:test` et `bun run visual:snapshot` (voir `docs/visual-preview.md`). Pour un refactor sans changement visuel, le snapshot doit afficher « 0 scenarios differ » par rapport à une capture faite avant (inclut hover/focus/disabled, ~24 tailles de fenêtre).

## Dette connue (ne pas aggraver)

- Plusieurs composants dépassent encore le seuil d'avertissement de 4 kB de style (aucun ne dépasse 8 kB) : compose-files-panel, service-selection, action-console, app.component, action-bar (~7 kB), puis project-header, workspace-console, sidebar et project-menu (~4-5 kB). La cause n'est plus la structure du CSS mais le nombre de paliers de « calibration » par taille de fenêtre (une quinzaine de `@media` par composant, issus de l'ancienne feuille globale) ; les réduire demande de choisir quels paliers garder, ce qui change le rendu de façon assumée. Le SCSS généré est déjà dédoublonné et imbriqué (`&`).
