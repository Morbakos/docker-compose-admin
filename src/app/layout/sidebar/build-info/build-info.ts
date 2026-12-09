import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import type { BuildInfo as AppBuildInfo, UpdateInfo } from "@services";

/** Application version, Docker Compose requirement and update controls. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: "app-build-info",
	styleUrl: "./build-info.scss",
	templateUrl: "./build-info.html",
})
export class BuildInfo {
	readonly info = input.required<AppBuildInfo>();
	readonly update = input<UpdateInfo | null>(null);
	readonly checking = input(false);
	readonly installing = input(false);
	readonly install = output<void>();
	readonly check = output<void>();
}
