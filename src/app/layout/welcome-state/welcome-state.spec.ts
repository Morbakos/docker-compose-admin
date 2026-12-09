import { TestBed } from "@angular/core/testing";
import { describe, expect, it, vi } from "vitest";
import { WelcomeState } from "./welcome-state";

async function render(inputs: Record<string, unknown>) {
	await TestBed.configureTestingModule({ imports: [WelcomeState] }).compileComponents();
	const fixture = TestBed.createComponent(WelcomeState);
	fixture.componentRef.setInput("icon", "layout-grid");
	fixture.componentRef.setInput("heading", "Titre");
	fixture.componentRef.setInput("message", "Message");
	for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
	fixture.detectChanges();
	return { fixture, comp: fixture.componentInstance, host: fixture.nativeElement as HTMLElement };
}

describe("WelcomeState", () => {
	it("renders the heading and message without a button by default", async () => {
		const { fixture, host } = await render({});
		expect(host.querySelector("h1")?.textContent).toBe("Titre");
		expect(host.querySelector("p")?.textContent).toBe("Message");
		expect(host.querySelector(".eyebrow")).toBeNull();
		expect(host.querySelector("button")).toBeNull();
		fixture.destroy();
	});

	it("shows the eyebrow and emits the action when a label is given", async () => {
		const { fixture, comp, host } = await render({ eyebrow: "ESPACE", actionLabel: "Choisir" });
		const action = vi.fn();
		comp.action.subscribe(action);
		expect(host.querySelector(".eyebrow")?.textContent).toBe("ESPACE");
		host.querySelector<HTMLButtonElement>(".welcome-button")?.click();
		expect(action).toHaveBeenCalledTimes(1);
		fixture.destroy();
	});

	it("disables the action while busy", async () => {
		const { fixture, host } = await render({ actionLabel: "Choisir", actionDisabled: true });
		expect(host.querySelector<HTMLButtonElement>(".welcome-button")?.disabled).toBe(true);
		fixture.destroy();
	});
});
