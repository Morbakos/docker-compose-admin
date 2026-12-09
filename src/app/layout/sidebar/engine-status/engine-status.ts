import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import type { DockerEngineStatusWithChecking } from "@services";

/** Docker Engine connection indicator shown at the bottom of the sidebar. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: "app-engine-status",
	styleUrl: "./engine-status.scss",
	templateUrl: "./engine-status.html",
})
export class EngineStatus {
	readonly status = input.required<DockerEngineStatusWithChecking>();
}
