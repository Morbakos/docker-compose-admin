import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import type { PersistedComposeProject } from "@services";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";

/** Collapsible list of the registered projects, with the "add a project" action. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [LucideIcon],
	selector: "app-project-menu",
	styleUrl: "./project-menu.scss",
	templateUrl: "./project-menu.html",
})
export class ProjectMenu {
	readonly projects = input.required<PersistedComposeProject[]>();
	readonly selectedDirectory = input<string | null>(null);
	readonly busy = input(false);
	readonly choosing = input(false);
	readonly projectSelect = output<string>();
	readonly projectRemove = output<PersistedComposeProject>();
	readonly projectAdd = output<void>();
}
