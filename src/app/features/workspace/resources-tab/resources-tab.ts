import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import type { ComposeContainer } from "@bindings";

/** CPU / memory figures of the running containers, as reported by Docker Stats. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: "app-resources-tab",
	styleUrl: "./resources-tab.scss",
	templateUrl: "./resources-tab.html",
})
export class ResourcesTab {
	readonly containers = input.required<ComposeContainer[]>();
	readonly runningContainers = computed(() => this.containers().filter((container) => container.state === "running"));
	readonly resourceSummary = computed(() => {
		const containers = this.runningContainers();
		return {
			measured: containers.filter((container) => container.cpu !== null || container.memory !== null).length,
			total: containers.length,
		};
	});
}
