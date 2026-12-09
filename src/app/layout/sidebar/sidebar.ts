import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { ProjectCatalogFacade, ProjectEnvironmentService, confirmProjectRemoval } from "@features/projects";
import { ApplicationUpdateService, DockerEngineMonitorService, PersistedComposeProject } from "@services";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";
import { BuildInfo } from "./build-info/build-info";
import { EngineStatus } from "./engine-status/engine-status";
import { ProjectMenu } from "./project-menu/project-menu";

/** Application sidebar: navigation, registered projects, Docker engine state and update controls. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [BuildInfo, EngineStatus, LucideIcon, ProjectMenu],
	selector: "app-sidebar",
	styleUrl: "./sidebar.scss",
	templateUrl: "./sidebar.html",
})
export class Sidebar {
	protected readonly catalog = inject(ProjectCatalogFacade);
	protected readonly updates = inject(ApplicationUpdateService);
	private readonly environment = inject(ProjectEnvironmentService);
	private readonly engineMonitor = inject(DockerEngineMonitorService);

	readonly projects = this.catalog.projects;
	readonly selectedProject = this.catalog.selectedProject;
	readonly choosingDirectory = this.catalog.choosingDirectory;
	readonly busyDirectory = this.environment.busyDirectory;
	readonly buildInfo = this.updates.buildInfo;
	readonly availableUpdate = this.updates.availableUpdate;
	readonly checkingForUpdates = this.updates.checking;
	readonly installingUpdate = this.updates.installing;
	readonly dockerEngine = this.engineMonitor.status;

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
		if (confirmProjectRemoval(project)) void this.catalog.removeProject(project);
	}
}
