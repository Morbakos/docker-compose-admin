import { TestBed } from "@angular/core/testing";
import { describe, expect, it, vi } from "vitest";
import { DockerDisconnected } from "./docker-disconnected";

async function render(inputs: { error?: string | null; checking?: boolean } = {}) {
	await TestBed.configureTestingModule({ imports: [DockerDisconnected] }).compileComponents();
	const fixture = TestBed.createComponent(DockerDisconnected);
	for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
	fixture.detectChanges();
	return { fixture, element: fixture.nativeElement as HTMLElement };
}

describe("DockerDisconnected", () => {
	it("explains that Docker is not connected and offers a retry", async () => {
		const { fixture, element } = await render();
		expect(element.querySelector("h1")?.textContent).toContain("Docker n'est pas connecté");
		expect(element.querySelector<HTMLButtonElement>(".retry")?.textContent?.trim()).toBe("Réessayer");
		expect(element.querySelector(".technical-details")).toBeNull();
		fixture.destroy();
	});

	it("emits retry when the button is clicked", async () => {
		const { fixture, element } = await render();
		const listener = vi.fn();
		fixture.componentInstance.retry.subscribe(listener);
		element.querySelector<HTMLButtonElement>(".retry")?.click();
		expect(listener).toHaveBeenCalledTimes(1);
		fixture.destroy();
	});

	it("disables the button while checking", async () => {
		const { fixture, element } = await render({ checking: true });
		const button = element.querySelector<HTMLButtonElement>(".retry");
		expect(button?.disabled).toBe(true);
		expect(button?.textContent?.trim()).toBe("Vérification…");
		fixture.destroy();
	});

	it("shows the technical reason in a collapsed section only when provided", async () => {
		const { fixture, element } = await render({ error: "Cannot connect to the Docker daemon" });
		const details = element.querySelector<HTMLDetailsElement>(".technical-details");
		expect(details?.open).toBe(false);
		expect(details?.querySelector("pre")?.textContent).toContain("Cannot connect to the Docker daemon");
		fixture.destroy();
	});
});
