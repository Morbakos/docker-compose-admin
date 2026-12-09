import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import { EngineStatus } from "./engine-status";

async function render(status: { connected: boolean; version: string | null; error: string | null; checking?: boolean }) {
	await TestBed.configureTestingModule({ imports: [EngineStatus] }).compileComponents();
	const fixture = TestBed.createComponent(EngineStatus);
	fixture.componentRef.setInput("status", status);
	fixture.detectChanges();
	return { fixture, host: fixture.nativeElement as HTMLElement };
}

describe("EngineStatus", () => {
	it("shows the Docker version when connected", async () => {
		const { fixture, host } = await render({ connected: true, version: "28.0.1", error: null });
		expect(host.querySelector(".connection-copy")?.textContent).toContain("Connecté · v28.0.1");
		expect(host.querySelector(".connection-indicator")?.classList.contains("is-connected")).toBe(true);
		fixture.destroy();
	});

	it("shows the checking state", async () => {
		const { fixture, host } = await render({ connected: false, version: null, error: null, checking: true });
		expect(host.textContent).toContain("Vérification…");
		fixture.destroy();
	});

	it("shows the unavailable state", async () => {
		const { fixture, host } = await render({ connected: false, version: null, error: "x", checking: false });
		expect(host.textContent).toContain("Indisponible");
		expect(host.querySelector(".connection-indicator")?.classList.contains("is-disconnected")).toBe(true);
		fixture.destroy();
	});
});
