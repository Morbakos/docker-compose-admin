import { DatePipe } from "@angular/common";
import {
	afterRenderEffect,
	ChangeDetectionStrategy,
	computed,
	Component,
	ElementRef,
	HostListener,
	input,
	output,
	signal,
	viewChild,
} from "@angular/core";
import type { ComposeOutput } from "@services";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";
import { groupConsoleEntries } from "./console-activity";

interface ParsedConsoleLine {
	timestamp: string;
	source: string;
	message: string;
}

@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [DatePipe, LucideIcon],
	selector: "app-action-console",
	styleUrl: "./action-console.scss",
	templateUrl: "./action-console.html",
})
export class ActionConsole {
	readonly title = input.required<string>();
	readonly description = input<string | null>(null);
	readonly entries = input.required<ComposeOutput[]>();
	readonly error = input<string | null>(null);
	readonly isRunning = input(false);
	readonly cancellable = input(false);
	readonly clear = output<void>();
	readonly cancelRequested = output<void>();
	readonly fullscreen = signal(false);
	readonly followOutput = signal(true);
	readonly selectedSource = signal<"all" | ComposeOutput["source"]>("all");
	readonly visibleEntries = computed(() => {
		const source = this.selectedSource();
		return source === "all" ? this.entries() : this.entries().filter((entry) => entry.source === source);
	});
	readonly activityItems = computed(() => groupConsoleEntries(this.visibleEntries()));

	private readonly consoleElement = viewChild<ElementRef<HTMLElement>>("console");

	constructor() {
		afterRenderEffect(() => {
			this.entries();
			this.error();
			const element = this.consoleElement()?.nativeElement;
			if (element && this.followOutput()) element.scrollTop = element.scrollHeight;
		});
	}

	updateScrollFollow(): void {
		const element = this.consoleElement()?.nativeElement;
		if (!element) return;
		const distanceFromBottom = element.scrollHeight - element.scrollTop - element.clientHeight;
		this.followOutput.set(distanceFromBottom <= 24);
	}

	parseConsoleLine(line: string): ParsedConsoleLine | null {
		const match = /^(\[\d{2}:\d{2}:\d{2}\])\s+([a-zA-Z0-9_.-]+)\s+\|\s?(.*)$/.exec(line);
		if (!match) return null;
		return {
			timestamp: match[1] ?? "",
			source: match[2] ?? "",
			message: match[3] ?? "",
		};
	}

	sourceLabel(source: ComposeOutput["source"]): string {
		return source === "container" ? "Application" : source === "watch" ? "Démarrage / Watch" : "Opération";
	}

	operationLabel(operation: string | undefined): string {
		const labels: Record<string, string> = { build: "Construction", pull: "Récupération", stop: "Arrêt", purge: "Purge" };
		return operation ? labels[operation] ?? operation : "";
	}

	toggleFullscreen(): void {
		this.fullscreen.update((value) => !value);
	}

	@HostListener("document:keydown.escape")
	onEscape(): void {
		this.fullscreen.set(false);
	}
}
