import { ChangeDetectionStrategy, Component, DestroyRef, inject } from "@angular/core";
import { ProjectWorkspace } from "@features/workspace/project-workspace/project-workspace";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";
import { ApplicationUpdateService, DockerEngineMonitorService, PersistedComposeProject } from "@services";
import { ProjectCatalogFacade, ProjectEnvironmentService, confirmProjectRemoval } from "@features/projects";
import { DockerDisconnected } from "@features/docker-engine/docker-disconnected/docker-disconnected";
import { Sidebar } from "./layout/sidebar/sidebar";
import { WelcomeState } from "./layout/welcome-state/welcome-state";

const PROJECT_REFRESH_INTERVAL_MS = 15000;

@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: "app-root",
	imports: [ProjectWorkspace, LucideIcon, DockerDisconnected, Sidebar, WelcomeState],
	templateUrl: "./app.component.html",
	styleUrl: "./app.component.scss",
})
export class AppComponent {
	// Services used directly by the template (actions are not re-wrapped here).
	protected readonly catalog = inject(ProjectCatalogFacade);
	protected readonly environment = inject(ProjectEnvironmentService);
	protected readonly engineMonitor = inject(DockerEngineMonitorService);
	private readonly updates = inject(ApplicationUpdateService);

	readonly scanning = this.catalog.scanning;
	readonly selectedProject = this.catalog.selectedProject;
	readonly selectedServices = this.catalog.selectedServices;
	readonly choosingDirectory = this.catalog.choosingDirectory;
	readonly busyDirectory = this.environment.busyDirectory;
	readonly cancellableDirectory = this.environment.cancellableDirectory;
	readonly notice = this.environment.notice;
	readonly buildInfo = this.updates.buildInfo;
	readonly dockerEngine = this.engineMonitor.status;

	constructor() {
		void this.catalog.refresh();
		const refreshTimer = window.setInterval(() => {
			if (this.dockerEngine().connected && !this.scanning()) void this.catalog.refresh(true);
		}, PROJECT_REFRESH_INTERVAL_MS);
		inject(DestroyRef).onDestroy(() => window.clearInterval(refreshTimer));
	}

	removeProject(project: PersistedComposeProject): void {
		if (confirmProjectRemoval(project)) void this.catalog.removeProject(project);
	}
}
