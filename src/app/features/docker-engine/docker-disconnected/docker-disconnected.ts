import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";

/** Full-page state shown while the Docker engine cannot be reached. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [LucideIcon],
	selector: "app-docker-disconnected",
	styleUrl: "./docker-disconnected.scss",
	templateUrl: "./docker-disconnected.html",
})
export class DockerDisconnected {
	/** Technical reason reported by the backend, shown only in a collapsed section. */
	readonly error = input<string | null>(null);
	readonly checking = input(false);
	readonly retry = output<void>();
}
