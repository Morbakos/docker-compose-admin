import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import type { ComposeProject } from "@bindings";
import { ComposeAction } from "@services";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";

/** Environment, image and maintenance actions of a project. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [LucideIcon],
	selector: "app-action-bar",
	styleUrl: "./action-bar.scss",
	templateUrl: "./action-bar.html",
})
export class ActionBar {
	readonly project = input.required<ComposeProject>();
	readonly selectedServices = input<string[]>([]);
	readonly busy = input(false);
	readonly cancellable = input(false);
	readonly projectAction = output<ComposeAction>();
	readonly cancelAction = output<void>();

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
}
