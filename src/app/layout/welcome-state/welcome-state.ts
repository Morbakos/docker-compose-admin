import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import { LucideIcon, type LucideIconName } from "@shared/lucide-icon/lucide-icon";

/** Centered empty / loading / error state of the main area, with an optional call to action. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [LucideIcon],
	selector: "app-welcome-state",
	styleUrl: "./welcome-state.scss",
	templateUrl: "./welcome-state.html",
})
export class WelcomeState {
	readonly icon = input.required<LucideIconName>();
	readonly eyebrow = input<string | null>(null);
	readonly heading = input.required<string>();
	readonly message = input.required<string>();
	readonly actionLabel = input<string | null>(null);
	readonly actionDisabled = input(false);
	readonly action = output<void>();
}
