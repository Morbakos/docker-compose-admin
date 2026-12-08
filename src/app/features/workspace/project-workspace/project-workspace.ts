import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from "@angular/core";
import { ServiceSelection } from "../service-selection/service-selection";
import { ContainerList } from "../container-list/container-list";
import { LogsPanel } from "../logs-panel/logs-panel";
import type { ComposeProject, ComposeContainer } from "@bindings";
import { ComposeAction, DockerService } from "@services";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";
import { findApplicationUrl, orderComposeFiles } from "./workspace-configuration";

@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [ServiceSelection, ContainerList, LogsPanel, LucideIcon],
	selector: "app-project-workspace",
	styleUrl: "./project-workspace.scss",
	templateUrl: "./project-workspace.html",
})
export class ProjectWorkspace {
	readonly project = input.required<ComposeProject>();
	readonly orderedComposeFiles = computed(() => {
		const project = this.project();
		return orderComposeFiles(project.availableComposeFiles, project.composeFiles);
	});
	readonly showAllComposeFiles = signal(true);
	readonly visibleComposeFiles = computed(() =>
		this.showAllComposeFiles() ? this.orderedComposeFiles() : this.project().composeFiles,
	);
	readonly containers = signal<ComposeContainer[]>([]);
	readonly consoleTab = signal<"logs" | "services" | "resources" | "details">("logs");
	readonly runningContainers = computed(() => this.containers().filter((container) => container.state === "running"));
	readonly resourceSummary = computed(() => {
		const containers = this.runningContainers();
		return {
			measured: containers.filter((container) => container.cpu !== null || container.memory !== null).length,
			total: containers.length,
		};
	});
	readonly containersLoading = signal(false);
	private readonly loadedContainerDirectories = signal(new Set<string>());
	readonly initialContainersLoading = computed(
		() => this.containersLoading() && !this.loadedContainerDirectories().has(this.project().directory),
	);
	readonly containerLoadError = output<string>();
	private readonly docker = inject(DockerService);
	readonly selectedServices = input<string[]>([]);
	readonly watchServices = input<string[]>([]);
	readonly busy = input(false);
	readonly cancellable = input(false);
	readonly activeComposeFiles = computed(() => this.project().composeFiles);

	composeFileName(file: string): string {
		return file.split(/[\\/]/).at(-1) ?? file;
	}

	isPrimaryComposeFile(file: string): boolean {
		const name = file.split(/[\\/]/).at(-1);
		return (
			name === "compose.yaml" ||
			name === "compose.yml" ||
			name === "docker-compose.yaml" ||
			name === "docker-compose.yml"
		);
	}

	readonly applicationUrl = computed(() => {
		return findApplicationUrl(this.containers());
	});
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
					if (!cancelled)
						this.containerLoadError.emit(error instanceof Error ? error.message : String(error));
				})
				.finally(() => {
					if (!cancelled) {
						this.loadedContainerDirectories.update((directories) =>
							new Set(directories).add(project.directory),
						);
						this.containersLoading.set(false);
					}
				});
		});
	}

	purgeImages(): void {
		const project = this.project();
		if (project.status === "running" || this.busy()) return;
		if (
			!window.confirm(
				"Purger « " +
					project.name +
					" » ? Les conteneurs et le réseau Compose seront supprimés avec toutes les images utilisées par ce projet. Les volumes (et leurs données) seront conservés. Les images partagées peuvent aussi être utilisées par d’autres projets.",
			)
		)
			return;
		this.projectAction.emit("purge");
	}

	openApp(): void {
		const url = this.applicationUrl();
		if (url) this.openApplication.emit(url);
	}

	toggleComposeFileVisibility(): void {
		this.showAllComposeFiles.update((showAll) => !showAll);
	}

	toggleComposeFile(file: string, checked: boolean): void {
		const current = this.project().composeFiles;
		const next = checked ? [...current, file] : current.filter((item) => item !== file);
		if (next.length > 0) this.composeFilesChange.emit(next);
	}

	moveComposeFile(file: string, offset: number): void {
		const next = [...this.project().composeFiles];
		const index = next.indexOf(file);
		const target = index + offset;
		if (index < 0 || target < 0 || target >= next.length) return;
		[next[index], next[target]] = [next[target], next[index]];
		this.composeFilesChange.emit(next);
	}
}
