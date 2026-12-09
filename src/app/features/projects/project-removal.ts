import type { PersistedComposeProject } from "@services";

/** Asks the user to confirm unregistering a project (its files and running containers are left untouched). */
export function confirmProjectRemoval(project: PersistedComposeProject): boolean {
	return window.confirm(
		"Retirer « " +
			project.name +
			" » de Compose Admin ? Ses fichiers ne seront pas modifiés et un environnement Docker déjà lancé ne sera pas arrêté.",
	);
}
