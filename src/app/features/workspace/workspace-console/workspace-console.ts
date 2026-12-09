import { ChangeDetectionStrategy, Component, input, output, signal } from "@angular/core";
import type { ComposeContainer, ComposeProject } from "@bindings";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";
import { ContainerList } from "../container-list/container-list";
import { DetailsTab } from "../details-tab/details-tab";
import { LogsPanel } from "../logs-panel/logs-panel";
import { ResourcesTab } from "../resources-tab/resources-tab";

export type ConsoleTab = "logs" | "services" | "resources" | "details";

/** Tabbed console of a project: logs, services, resources and configuration details. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [ContainerList, DetailsTab, LogsPanel, LucideIcon, ResourcesTab],
	selector: "app-workspace-console",
	styleUrl: "./workspace-console.scss",
	templateUrl: "./workspace-console.html",
})
export class WorkspaceConsole {
	readonly project = input.required<ComposeProject>();
	readonly containers = input<ComposeContainer[]>([]);
	readonly loading = input(false);
	readonly busy = input(false);
	readonly selectedServices = input<string[]>([]);
	readonly watchServices = input<string[]>([]);
	readonly serviceAction = output<{
		container: ComposeContainer;
		action: "start" | "stop" | "restart";
	}>();
	readonly consoleTab = signal<ConsoleTab>("logs");
}
