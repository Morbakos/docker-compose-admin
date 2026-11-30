import { Injectable, inject, signal } from "@angular/core";
import { DockerService } from "./docker.service";
import type { ComposeAction, ComposeContainer } from "./docker.service";
import { ProjectRegistryService } from "./project-registry.service";
import { AppErrorCatalogService } from "./app-error-catalog.service";

export type NoticeKind = "success" | "error" | "info";
export interface AppNotice {
	kind: NoticeKind;
	text: string;
}

/** Coordinates user-triggered Compose operations and their UI state. */
@Injectable({ providedIn: "root" })
export class ProjectEnvironmentService {
	private readonly docker = inject(DockerService);
	private readonly registry = inject(ProjectRegistryService);
	private readonly errorCatalog = inject(AppErrorCatalogService);

	readonly busyDirectory = signal<string | null>(null);
	readonly cancellableDirectory = signal<string | null>(null);
	readonly notice = signal<AppNotice | null>(null);
	readonly selectedProject = this.registry.selectedProject;
	readonly selectedServices = this.registry.selectedServices;

	setNotice(kind: NoticeKind, value: unknown): void {
		const text = kind === "error"
			? this.errorCatalog.getUserMessage(value)
			: typeof value === "string" ? value : String(value);
		this.notice.set({ kind, text });
	}

	clearNotice(): void {
		this.notice.set(null);
	}

	async runServiceAction(container: ComposeContainer, action: "start" | "stop" | "restart"): Promise<void> {
		const project = this.selectedProject();
		if (!project?.accessible || this.busyDirectory()) return;

		this.busyDirectory.set(project.directory);
		this.setNotice("info", action + " service " + container.service + "…");
		try {
			const result = await this.docker.runServiceAction(
				project.rootDirectory, project.directory, container.service, action,
			);
			this.setNotice("success", result || "Service " + container.service + " : " + action + " effectué.");
			await this.refreshAfterAction();
		} catch (error) {
			this.handleActionError(error);
		} finally {
			this.busyDirectory.set(null);
		}
	}

	async runAction(action: ComposeAction): Promise<void> {
		const project = this.selectedProject();
		if (!project?.accessible || this.busyDirectory()) return;

		const services = this.selectedServices();
		if ((action === "start" || action === "restart" || action === "build") && services.length === 0) {
			this.setNotice("error", "Sélectionnez au moins un service à démarrer.");
			return;
		}

		this.busyDirectory.set(project.directory);
		if (action !== "start" && action !== "restart" && action !== "purge") this.cancellableDirectory.set(project.directory);
		this.setNotice("info", this.actionProgress(action, project.name));
		try {
			const result = await this.docker.runAction(project.rootDirectory, project.directory, action, services);
			this.setNotice("success", result || this.actionSuccess(action, project.name));
			await this.refreshAfterAction();
		} catch (error) {
			this.handleActionError(error);
		} finally {
			this.busyDirectory.set(null);
			this.cancellableDirectory.set(null);
		}
	}

	async cancelAction(): Promise<void> {
		const directory = this.cancellableDirectory();
		if (!directory) return;
		try {
			await this.docker.cancelComposeOperation(directory);
			this.setNotice("info", "Annulation demandée. Attente de l’arrêt du processus…");
		} catch (error) {
			this.setNotice("error", error);
		}
	}

	async openApplication(url: string): Promise<void> {
		try {
			await this.docker.openExternalUrl(url);
		} catch (error) {
			this.setNotice("error", error);
		}
	}

	private handleActionError(error: unknown): void {
		if (typeof error === "object" && error !== null && "code" in error && error.code === "OPERATION_CANCELLED") {
			this.setNotice("info", "Opération annulée.");
			return;
		}
		this.setNotice("error", error);
	}

	private async refreshAfterAction(): Promise<void> {
		try {
			await this.registry.refresh();
		} catch (error) {
			this.setNotice("error", "Action effectuée, mais impossible d’actualiser l’état du projet : " + this.errorCatalog.getUserMessage(error));
		}
	}

	private actionProgress(action: ComposeAction, name: string): string {
		const labels: Record<ComposeAction, string> = {
			start: "Démarrage", stop: "Arrêt", restart: "Redémarrage",
			pull: "Récupération des images", build: "Construction des images", purge: "Purge des images",
		};
		return action === "pull" || action === "build"
			? labels[action] + " pour " + name + "…"
			: labels[action] + " de " + name + "…";
	}

	private actionSuccess(action: ComposeAction, name: string): string {
		const labels: Record<ComposeAction, string> = {
			start: "démarré", stop: "arrêté", restart: "redémarré",
			pull: "images récupérées", build: "images construites", purge: "images purgées",
		};
		return name + " : " + labels[action] + ".";
	}
}
