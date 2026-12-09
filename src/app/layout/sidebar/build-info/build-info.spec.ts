import { TestBed } from "@angular/core/testing";
import { describe, expect, it, vi } from "vitest";
import { BuildInfo } from "./build-info";

async function render(inputs: Record<string, unknown> = {}) {
	await TestBed.configureTestingModule({ imports: [BuildInfo] }).compileComponents();
	const fixture = TestBed.createComponent(BuildInfo);
	fixture.componentRef.setInput("info", { version: "1.2.3", commit: "abc1234", updaterEnabled: true });
	for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
	fixture.detectChanges();
	return { fixture, comp: fixture.componentInstance, host: fixture.nativeElement as HTMLElement };
}

describe("BuildInfo", () => {
	it("shows the version and offers to check for updates", async () => {
		const { fixture, comp, host } = await render();
		const check = vi.fn();
		comp.check.subscribe(check);
		expect(host.textContent).toContain("v1.2.3 · abc1234");
		host.querySelector<HTMLButtonElement>("button")?.click();
		expect(check).toHaveBeenCalledTimes(1);
		fixture.destroy();
	});

	it("offers to install an available update", async () => {
		const { fixture, comp, host } = await render({ update: { version: "2.0.0", notes: null } });
		const install = vi.fn();
		comp.install.subscribe(install);
		expect(host.querySelector(".update-available")?.textContent).toContain("2.0.0");
		host.querySelector<HTMLButtonElement>("button")?.click();
		expect(install).toHaveBeenCalledTimes(1);
		fixture.destroy();
	});

	it("shows no button when the updater is disabled", async () => {
		const { fixture, host } = await render({ info: { version: "1.2.3", commit: "abc", updaterEnabled: false } });
		expect(host.querySelector("button")).toBeNull();
		fixture.destroy();
	});
});
