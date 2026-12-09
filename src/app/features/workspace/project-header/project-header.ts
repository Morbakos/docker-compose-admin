import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import type { ComposeProject } from "@bindings";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";

/** Project identity, environment status and the "open application" shortcut. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [LucideIcon],
	selector: "app-project-header",
	styleUrl: "./project-header.scss",
	templateUrl: "./project-header.html",
})
export class ProjectHeader {
	readonly project = input.required<ComposeProject>();
	readonly applicationUrl = input<string | null>(null);
	readonly openApp = output<void>();
}
