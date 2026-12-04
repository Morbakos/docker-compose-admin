# Vérification visuelle de Compose Admin

La référence est la capture complète de 1586 × 992 px fournie directement dans la conversation. Elle représente la fenêtre de l'application et ne comporte aucune zone masquée. Les tests reproduisent son espace de travail à 1008 × 630 pixels CSS avec un facteur d'échelle Playwright de 1,574, pour obtenir une capture de dimensions physiques proches de la référence.

Le scénario Playwright lance Angular avec un faux backend Tauri déterministe configuré comme la maquette : projet « Mon projet » arrêté, quatre services (web, api, worker, db), trois fichiers Compose et les mêmes services sélectionnés. Il capture dix formats : référence (1008 × 630), desktop (1440 × 1000), grande fenêtre native (1915 × 1127, dimension de la capture remontée), laptop (1024 × 768), juste au-dessus du seuil desktop (901 × 900), tablette (820 × 900), juste au-dessus du seuil tablette (761 × 900), juste sous le seuil mobile (760 × 900), mobile (390 × 844) et petit mobile (320 × 720).

Commandes : `bun run visual:preview` et `bun run visual:test`. Les captures sont produites dans le répertoire temporaire système par défaut ; `VISUAL_PREVIEW_OUTPUT=visual-preview` permet de choisir un répertoire local.

Les assertions vérifient les positions et couleurs de référence, la comparaison pixel à pixel (erreur absolue moyenne maximale 24,5/255), l'état de l'environnement, l'absence d'erreurs JavaScript et de débordements horizontaux. Pour la grande fenêtre, elles vérifient en plus que l'espace de travail occupe la hauteur disponible, que les deux panneaux ont une hauteur minimale utile, que la console s'étend et que le bouton de gestion Compose utilise toute la largeur de sa carte. À chaque résolution, Playwright exerce aussi les interactions Angular : ouverture/fermeture du menu Projets, sélection individuelle et globale des services, réordonnancement des fichiers Compose et affichage/repli de la liste des fichiers.

Sur mobile, le test capture aussi la fenêtre visible (`mobile-viewport.jpg` et `mobile-small-viewport.jpg`), vérifie le style de la navigation, son ajustement sans défilement horizontal à 320 px et l'accès aux commandes de console par défilement vertical. Le défilement vertical est attendu sur téléphone : contrairement au desktop, le workspace n'est pas contraint à la hauteur de la fenêtre.

Le backend Tauri est simulé : ces tests valident le rendu web responsive et les interactions Angular, mais ne remplacent pas une validation manuelle dans une fenêtre native Windows/macOS avec Docker réel.
