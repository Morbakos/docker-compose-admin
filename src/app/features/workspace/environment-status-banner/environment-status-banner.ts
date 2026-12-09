import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";

/** One-line summary of the environment state ("running", "stopped" or unknown). */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [LucideIcon],
	selector: "app-environment-status-banner",
	styleUrl: "./environment-status-banner.scss",
	templateUrl: "./environment-status-banner.html",
})
export class EnvironmentStatusBanner {
	readonly status = input.required<string>();
}
