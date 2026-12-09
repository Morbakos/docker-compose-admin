import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from "@angular/core";
import type { ComposeContainer, ComposeProject } from "@bindings";
import { ComposeAction, DockerService } from "@services";
import { ActionBar } from "../action-bar/action-bar";
import { ComposeFilesPanel } from "../compose-files-panel/compose-files-panel";
import { EnvironmentStatusBanner } from "../environment-status-banner/environment-status-banner";
import { ProjectHeader } from "../project-header/project-header";
import { ServiceSelection } from "../service-selection/service-selection";
import { WorkspaceConsole } from "../workspace-console/workspace-console";
import { findApplicationUrl } from "./workspace-configuration";

/**
 * Workspace of one project. Owns the container list (loaded from Docker) and composes the header, action bar,
 * configuration panels and console; everything it displays is delegated to those parts.
 */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [ActionBar, ComposeFilesPanel, EnvironmentStatusBanner, ProjectHeader, ServiceSelection, WorkspaceConsole],
	selector: "app-project-workspace",
	styleUrl: "./project-workspace.scss",
	templateUrl: "./project-workspace.html",
})
export class ProjectWorkspace {
	private readonly docker = inject(DockerService);

	readonly project = input.required<ComposeProject>();
	readonly selectedServices = input<string[]>([]);
	readonly watchServices = input<string[]>([]);
	readonly busy = input(false);
	readonly cancellable = input(false);

	readonly projectAction = output<ComposeAction>();
	readonly cancelAction = output<void>();
	readonly serviceToggle = output<string>();
	readonly composeFilesChange = output<string[]>();
	readonly selectAll = output<void>();
	readonly clearSelection = output<void>();
	readonly serviceAction = output<{
		container: ComposeContainer;
		action: "start" | "stop" | "restart";
	}>();
	readonly openApplication = output<string>();
	readonly containerLoadError = output<string>();

	readonly containers = signal<ComposeContainer[]>([]);
	readonly containersLoading = signal(false);
	private readonly loadedContainerDirectories = signal(new Set<string>());
	readonly initialContainersLoading = computed(
		() => this.containersLoading() && !this.loadedContainerDirectories().has(this.project().directory),
	);
	readonly applicationUrl = computed(() => findApplicationUrl(this.containers()));

	constructor() {
		effect((onCleanup) => {
			const project = this.project();
			let cancelled = false;
			onCleanup(() => {
				cancelled = true;
			});
			this.containers.set([]);
			if (!project.accessible) {
				this.containersLoading.set(false);
				return;
			}
			this.containersLoading.set(true);
			void this.docker
				.getContainers(project.rootDirectory, project.directory)
				.then((containers) => {
					if (!cancelled) this.containers.set(containers);
				})
				.catch((error: unknown) => {
					if (!cancelled) this.containerLoadError.emit(error instanceof Error ? error.message : String(error));
				})
				.finally(() => {
					if (!cancelled) {
						this.loadedContainerDirectories.update((directories) => new Set(directories).add(project.directory));
						this.containersLoading.set(false);
					}
				});
		});
	}

	openApp(): void {
		const url = this.applicationUrl();
		if (url) this.openApplication.emit(url);
	}
}
