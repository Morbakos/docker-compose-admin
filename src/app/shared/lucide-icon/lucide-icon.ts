import { ChangeDetectionStrategy, Component, input } from "@angular/core";

export type LucideIconName = "layers" | "box" | "folder" | "layout-dashboard" | "plus" | "play" | "square" | "rotate-cw" | "hammer" | "package" | "download" | "external-link" | "monitor" | "scroll-text" | "trash-2" | "x" | "refresh-cw" | "alert-triangle" | "loader-circle" | "layout-grid" | "chevron-up" | "chevron-down" | "stop-circle" | "maximize" | "minimize" | "check" | "check-circle" | "info" | "settings" | "grip-vertical";
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: "app-lucide-icon",
	standalone: true,
	template: `
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
			@switch (name()) {
				@case ("layers") { <path d="m12 2 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 17l9 5 9-5" /> }
				@case ("box") { <path d="m12 3 9 5v8l-9 5-9-5V8l9-5Z" /><path d="m3 8 9 5 9-5M12 13v8M7.5 5.5l9 5" /> }
				@case ("folder") { <path d="M3 6h7l2 3h9a1 1 0 0 1 1 1v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 1-2Z" /><path d="M2 9h19" /> }
				@case ("layout-dashboard") { <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 9v12" /> }
				@case ("plus") { <path d="M12 5v14M5 12h14" /> }
				@case ("play") { <polygon points="6 3 20 12 6 21 6 3" /> }
				@case ("square") { <rect x="4" y="4" width="16" height="16" rx="2" /> }
				@case ("rotate-cw") { <path d="M20 7v5h-5M4 17v-5h5M5.6 9A8 8 0 0 1 19 5.6L20 7M4 17l.6 1.4A8 8 0 0 0 18.4 15" /> }
				@case ("hammer") { <path d="m15 12-8.5 8.5a2.1 2.1 0 0 1-3-3L12 9m5.6 6 4.4-4.4m-.1-4.5-4.2-4.2a2.1 2.1 0 0 0-3 0L11.6 4l8.5 8.5 2.1-2.1a2.1 2.1 0 0 0 0-3Z" /> }
				@case ("package") { <path d="m12 2 9 5-9 5-9-5 9-5Z" /><path d="M3 7v10l9 5 9-5V7M12 12v10" /> }
				@case ("download") { <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m4-5 5 5 5-5M12 15V3" /> }
				@case ("external-link") { <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /> }
				@case ("monitor") { <rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /> }
				@case ("trash-2") { <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /> }
				@case ("scroll-text") { <path d="M8 2h12v20H8a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4Z" /><path d="M4 6h4M4 18h4M12 7h4M12 11h4M12 15h4" /> }
				@case ("x") { <path d="M18 6 6 18M6 6l12 12" /> }
				@case ("refresh-cw") { <path d="M20 7v5h-5M4 17v-5h5M5.5 9A8 8 0 0 1 19 5.5L20 7M4 17l1.5 1.5A8 8 0 0 0 18.5 15" /> }
				@case ("alert-triangle") { <path d="m10.3 3.9-8 14a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 4h.01" /> }
				@case ("loader-circle") { <path d="M21 12a9 9 0 1 1-9-9" /> }
				@case ("layout-grid") { <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /> }
				@case ("chevron-up") { <path d="m18 15-6-6-6 6" /> }
				@case ("chevron-down") { <path d="m6 9 6 6 6-6" /> }
				@case ("stop-circle") { <circle cx="12" cy="12" r="10" /><rect x="9" y="9" width="6" height="6" rx="1" /> }
				@case ("maximize") { <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3" /> }
				@case ("minimize") { <path d="M8 3v5H3m13-5v5h5M3 16h5v5m8-5h5v5" /> }
				@case ("check") { <path d="m5 12 4 4L19 6" /> }
				@case ("check-circle") { <circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /> }
				@case ("info") { <circle cx="12" cy="12" r="10" /><path d="M12 16v-4m0-4h.01" /> }
				@case ("grip-vertical") { <circle cx="9" cy="5" r="1" /><circle cx="15" cy="5" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="9" cy="19" r="1" /><circle cx="15" cy="19" r="1" /> }
				@case ("settings") { <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" /> }
			}
		</svg>
	`,
	styles: [`:host { display:inline-flex; width:1em; height:1em; flex:0 0 auto; vertical-align:-0.15em; } svg { display:block; width:var(--icon-size, 100%); height:var(--icon-size, 100%); stroke-width:var(--icon-stroke-width, 1.8); }`],
})
export class LucideIcon {
	readonly name = input.required<LucideIconName>();
}
