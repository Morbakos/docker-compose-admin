import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import {
	AlertTriangle,
	Box,
	Check,
	CheckCircle,
	ChevronDown,
	ChevronUp,
	Download,
	ExternalLink,
	Folder,
	GripVertical,
	Hammer,
	Info,
	Layers,
	LayoutDashboard,
	LayoutGrid,
	Loader2,
	Maximize,
	Minimize,
	Monitor,
	Package,
	Play,
	Plus,
	RefreshCw,
	RotateCw,
	ScrollText,
	Settings,
	Square,
	StopCircle,
	Trash2,
	X,
} from "lucide";

/** Icons used by the application. Importing them one by one keeps the bundle limited to these. */
const ICONS = {
	layers: Layers,
	box: Box,
	folder: Folder,
	"layout-dashboard": LayoutDashboard,
	plus: Plus,
	play: Play,
	square: Square,
	"rotate-cw": RotateCw,
	hammer: Hammer,
	package: Package,
	download: Download,
	"external-link": ExternalLink,
	monitor: Monitor,
	"scroll-text": ScrollText,
	"trash-2": Trash2,
	x: X,
	"refresh-cw": RefreshCw,
	"alert-triangle": AlertTriangle,
	"loader-circle": Loader2,
	"layout-grid": LayoutGrid,
	"chevron-up": ChevronUp,
	"chevron-down": ChevronDown,
	"stop-circle": StopCircle,
	maximize: Maximize,
	minimize: Minimize,
	check: Check,
	"check-circle": CheckCircle,
	info: Info,
	settings: Settings,
	"grip-vertical": GripVertical,
} as const;

export type LucideIconName = keyof typeof ICONS;

/**
 * Application icon: a Lucide icon sized by the font (`1em`) and tinted by `currentColor`.
 * The shapes come from the official `lucide` package (plain data); only the icons listed above are bundled.
 * Tune it from the outside with `--icon-size` and `--icon-stroke-width`.
 */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: "app-lucide-icon",
	template: `
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true">
			@for (node of nodes(); track $index) {
				@switch (node[0]) {
					@case ("path") {
						<svg:path [attr.d]="node[1]['d']" />
					}
					@case ("line") {
						<svg:line
							[attr.x1]="node[1]['x1']"
							[attr.y1]="node[1]['y1']"
							[attr.x2]="node[1]['x2']"
							[attr.y2]="node[1]['y2']" />
					}
					@case ("polyline") {
						<svg:polyline [attr.points]="node[1]['points']" />
					}
					@case ("polygon") {
						<svg:polygon [attr.points]="node[1]['points']" />
					}
					@case ("circle") {
						<svg:circle
							[attr.cx]="node[1]['cx']"
							[attr.cy]="node[1]['cy']"
							[attr.r]="node[1]['r']" />
					}
					@case ("ellipse") {
						<svg:ellipse
							[attr.cx]="node[1]['cx']"
							[attr.cy]="node[1]['cy']"
							[attr.rx]="node[1]['rx']"
							[attr.ry]="node[1]['ry']" />
					}
					@case ("rect") {
						<svg:rect
							[attr.x]="node[1]['x']"
							[attr.y]="node[1]['y']"
							[attr.width]="node[1]['width']"
							[attr.height]="node[1]['height']"
							[attr.rx]="node[1]['rx']"
							[attr.ry]="node[1]['ry']" />
					}
				}
			}
		</svg>
	`,
	styles: [
		`
			:host {
				display: inline-flex;
				width: 1em;
				height: 1em;
				flex: 0 0 auto;
				vertical-align: -0.15em;
			}
			svg {
				display: block;
				width: var(--icon-size, 100%);
				height: var(--icon-size, 100%);
				stroke-width: var(--icon-stroke-width, 1.8);
			}
		`,
	],
})
export class LucideIcon {
	readonly name = input.required<LucideIconName>();
	protected readonly nodes = computed(() => ICONS[this.name()]);
}
