import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import type { ComposeProject } from "@bindings";

/** Read-only summary of the active Compose configuration. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: "app-details-tab",
	styleUrl: "./details-tab.scss",
	templateUrl: "./details-tab.html",
})
export class DetailsTab {
	readonly project = input.required<ComposeProject>();
	readonly selectedServices = input<string[]>([]);
	readonly watchServices = input<string[]>([]);
}
