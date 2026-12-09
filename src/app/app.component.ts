import { ChangeDetectionStrategy, Component, DestroyRef, inject } from "@angular/core";
import { ProjectWorkspace } from "@features/workspace/project-workspace/project-workspace";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";
import { ApplicationUpdateService, DockerEngineMonitorService, PersistedComposeProject } from "@services";
import { ProjectCatalogFacade, ProjectEnvironmentService } from "@features/projects";
import { DockerDisconnected } from "@features/docker-engine/docker-disconnected/docker-disconnected";

const PROJECT_REFRESH_INTERVAL_MS = 15000;

@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: "app-root",
	imports: [ProjectWorkspace, LucideIcon, DockerDisconnected],
	templateUrl: "./app.component.html",
	styleUrl: "./app.component.scss",
})
export class AppComponent {
	// Services used directly by the template (actions are not re-wrapped here).
	protected readonly catalog = inject(ProjectCatalogFacade);
	protected readonly environment = inject(ProjectEnvironmentService);
	protected readonly updates = inject(ApplicationUpdateService);
	protected readonly engineMonitor = inject(DockerEngineMonitorService);

	readonly projects = this.catalog.projects;
	readonly scanning = this.catalog.scanning;
	readonly selectedProject = this.catalog.selectedProject;
	readonly selectedServices = this.catalog.selectedServices;
	readonly choosingDirectory = this.catalog.choosingDirectory;
	readonly busyDirectory = this.environment.busyDirectory;
	readonly cancellableDirectory = this.environment.cancellableDirectory;
	readonly notice = this.environment.notice;
	readonly buildInfo = this.updates.buildInfo;
	readonly availableUpdate = this.updates.availableUpdate;
	readonly checkingForUpdates = this.updates.checking;
	readonly installingUpdate = this.updates.installing;
	readonly dockerEngine = this.engineMonitor.status;

	constructor() {
		void this.catalog.refresh();
		const refreshTimer = window.setInterval(() => {
			if (this.dockerEngine().connected && !this.scanning()) void this.catalog.refresh(true);
		}, PROJECT_REFRESH_INTERVAL_MS);
		inject(DestroyRef).onDestroy(() => window.clearInterval(refreshTimer));
	}

	// Only actions that need a user confirmation stay here.
	async installUpdate(): Promise<void> {
		const update = this.availableUpdate();
		if (!update || this.installingUpdate()) return;
		if (!window.confirm("Installer la version " + update.version + " et redémarrer Compose Admin ?")) return;
		try {
			await this.updates.installUpdate();
		} catch (error) {
			this.environment.setNotice("error", error instanceof Error ? error.message : String(error));
		}
	}

	removeProject(project: PersistedComposeProject): void {
		if (!window.confirm("Retirer « " + project.name + " » de Compose Admin ? Ses fichiers ne seront pas modifiés et un environnement Docker déjà lancé ne sera pas arrêté.")) return;
		void this.catalog.removeProject(project);
	}
}
