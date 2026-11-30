import { ChangeDetectionStrategy, Component, input } from "@angular/core";

export type LucideIconName = "layers" | "plus" | "play" | "square" | "rotate-cw" | "hammer" | "download" | "external-link" | "monitor" | "scroll-text" | "trash-2";

@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: "app-lucide-icon",
	standalone: true,
	template: `
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
			@switch (name()) {
				@case ("layers") {
					<path d="m12 2 9 5-9 5-9-5 9-5Z" />
					<path d="m3 12 9 5 9-5" />
					<path d="m3 17 9 5 9-5" />
				}
				@case ("plus") { <path d="M12 5v14M5 12h14" /> }
				@case ("play") { <polygon points="6 3 20 12 6 21 6 3" /> }
				@case ("square") { <rect x="4" y="4" width="16" height="16" rx="2" /> }
				@case ("rotate-cw") {
					<path d="M20 7v5h-5" /><path d="M4 17v-5h5" />
					<path d="M5.6 9A8 8 0 0 1 19 5.6L20 7" /><path d="M4 17l.6 1.4A8 8 0 0 0 18.4 15" />
				}
				@case ("hammer") {
					<path d="m15 12-8.5 8.5a2.1 2.1 0 0 1-3-3L12 9" />
					<path d="m17.6 15 4.4-4.4" /><path d="m20.9 6.1-4.2-4.2a2.1 2.1 0 0 0-3 0L11.6 4l8.5 8.5 2.1-2.1a2.1 2.1 0 0 0 0-3Z" />
				}
				@case ("download") {
					<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
					<path d="m7 10 5 5 5-5M12 15V3" />
				}
				@case ("external-link") {
					<path d="M15 3h6v6M10 14 21 3" />
					<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
				}
				@case ("monitor") {
					<rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" />
				}
				@case ("trash-2") { <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /> }
				@case ("scroll-text") {
					<path d="M8 2h12v20H8a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4Z" />
					<path d="M4 6h4M4 18h4M12 7h4M12 11h4M12 15h4" />
				}
			}
		</svg>
	`,
	styles: [`:host { display:inline-flex; width:1em; height:1em; flex:0 0 auto; vertical-align:-0.15em; } svg { display:block; width:100%; height:100%; }`],
})
export class LucideIcon {
	readonly name = input.required<LucideIconName>();
}
