# Vérification visuelle de Compose Admin

La référence est la capture complète de 1586 × 992 px fournie directement dans la conversation. Elle représente la fenêtre de l'application et ne comporte aucune zone masquée. Les tests reproduisent son espace de travail à 1008 × 630 pixels CSS avec un facteur d'échelle Playwright de 1,574, pour obtenir une capture de dimensions physiques proches de la référence.

Le scénario Playwright lance Angular avec un faux backend Tauri déterministe configuré comme la maquette : projet « Mon projet » arrêté, quatre services (web, api, worker, db), trois fichiers Compose et les mêmes services sélectionnés. Il capture les vues de référence, desktop, laptop et mobile.

Commandes : `bun run visual:preview` et `bun run visual:test`.

Les assertions vérifient les positions principales, les couleurs, l'état de l'environnement, l'absence d'erreurs JavaScript et de débordements horizontaux. Elles sont complétées par une inspection visuelle des captures ; elles ne constituent pas une comparaison pixel à pixel automatique, car l'image source de référence est jointe à la conversation et n'est pas stockée dans le dépôt. Les captures `visual-preview/` sont des artefacts locaux et ne remplacent pas un test fonctionnel dans l'application Tauri native.
