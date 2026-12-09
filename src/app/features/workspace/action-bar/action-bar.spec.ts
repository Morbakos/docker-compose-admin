import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComposeProject } from "@bindings";
import { ActionBar } from "./action-bar";

const project: ComposeProject = {
	name: "Example",
	directory: "/work/example",
	relativeDirectory: ".",
	composeFiles: ["/work/example/compose.yaml"],
	availableComposeFiles: ["/work/example/compose.yaml"],
	services: ["api"],
	watchServices: [],
	status: "stopped",
	rootDirectory: "/work/example",
	selectedServices: ["api"],
	accessible: true,
};

async function render(inputs: Record<string, unknown> = {}) {
	await TestBed.configureTestingModule({ imports: [ActionBar] }).compileComponents();
	const fixture = TestBed.createComponent(ActionBar);
	fixture.componentRef.setInput("project", project);
	fixture.componentRef.setInput("selectedServices", ["api"]);
	for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
	fixture.detectChanges();
	return { fixture, bar: fixture.componentInstance, host: fixture.nativeElement as HTMLElement };
}

describe("ActionBar", () => {
	afterEach(() => vi.restoreAllMocks());

	it("groups actions by environment, images and maintenance", async () => {
		const { fixture, host } = await render();
		expect(host.querySelectorAll(".action-group-label")).toHaveLength(3);
		expect(host.querySelectorAll(".environment-actions button")).toHaveLength(4);
		expect(host.querySelector(".image-actions button")?.textContent).toContain("Construire");
		fixture.destroy();
	});

	it("emits the chosen action and the cancellation", async () => {
		const { fixture, bar, host } = await render({ cancellable: true });
		const action = vi.fn();
		const cancel = vi.fn();
		bar.projectAction.subscribe(action);
		bar.cancelAction.subscribe(cancel);
		host.querySelector<HTMLButtonElement>(".environment-actions button.primary")?.click();
		host.querySelector<HTMLButtonElement>(".cancel-action")?.click();
		expect(action).toHaveBeenCalledWith("start");
		expect(cancel).toHaveBeenCalledTimes(1);
		fixture.destroy();
	});

	it("purges only after confirmation", async () => {
		const { fixture, bar } = await render();
		const action = vi.fn();
		bar.projectAction.subscribe(action);
		vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
		bar.purgeImages();
		expect(action).not.toHaveBeenCalled();
		bar.purgeImages();
		expect(action).toHaveBeenCalledWith("purge");
		fixture.destroy();
	});

	it("never purges a running environment", async () => {
		const { fixture, bar } = await render({ project: { ...project, status: "running" } });
		const confirm = vi.spyOn(window, "confirm");
		bar.purgeImages();
		expect(confirm).not.toHaveBeenCalled();
		fixture.destroy();
	});
});
