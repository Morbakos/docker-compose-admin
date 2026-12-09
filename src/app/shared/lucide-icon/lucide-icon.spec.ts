import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import { LucideIcon, type LucideIconName } from "./lucide-icon";

const NAMES: LucideIconName[] = [
	"layers", "box", "folder", "layout-dashboard", "plus", "play", "square", "rotate-cw", "hammer", "package",
	"download", "external-link", "monitor", "scroll-text", "trash-2", "x", "refresh-cw", "alert-triangle",
	"loader-circle", "layout-grid", "chevron-up", "chevron-down", "stop-circle", "maximize", "minimize", "check",
	"check-circle", "info", "settings", "grip-vertical",
];

describe("LucideIcon", () => {
	it.each(NAMES)("draws the %s icon", async (name) => {
		await TestBed.configureTestingModule({ imports: [LucideIcon] }).compileComponents();
		const fixture = TestBed.createComponent(LucideIcon);
		fixture.componentRef.setInput("name", name);
		fixture.detectChanges();
		const svg = (fixture.nativeElement as HTMLElement).querySelector("svg");
		expect(svg?.getAttribute("aria-hidden")).toBe("true");
		expect(svg?.querySelectorAll("path, line, polyline, polygon, circle, ellipse, rect").length).toBeGreaterThan(0);
		fixture.destroy();
	});

	it("updates the drawing when the name changes", async () => {
		await TestBed.configureTestingModule({ imports: [LucideIcon] }).compileComponents();
		const fixture = TestBed.createComponent(LucideIcon);
		fixture.componentRef.setInput("name", "check");
		fixture.detectChanges();
		const element = fixture.nativeElement as HTMLElement;
		const before = element.innerHTML;
		fixture.componentRef.setInput("name", "box");
		fixture.detectChanges();
		expect(element.innerHTML).not.toBe(before);
		fixture.destroy();
	});
});
