import { TestBed } from "@angular/core/testing";
import { describe, expect, it, vi } from "vitest";
import type { PersistedComposeProject } from "@services";
import { ProjectMenu } from "./project-menu";

const project = {
	name: "Example",
	directory: "/work/example",
	relativeDirectory: ".",
	composeFiles: [],
	availableComposeFiles: [],
	services: [],
	watchServices: [],
	status: "running",
	rootDirectory: "/work",
	selectedServices: [],
	accessible: true,
} satisfies PersistedComposeProject;

async function render(inputs: Record<string, unknown> = {}) {
	await TestBed.configureTestingModule({ imports: [ProjectMenu] }).compileComponents();
	const fixture = TestBed.createComponent(ProjectMenu);
	fixture.componentRef.setInput("projects", [project]);
	for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
	fixture.detectChanges();
	return { fixture, menu: fixture.componentInstance, host: fixture.nativeElement as HTMLElement };
}

describe("ProjectMenu", () => {
	it("shows the project count, the running state and the current project", async () => {
		const { fixture, host } = await render({ selectedDirectory: "/work/example" });
		expect(host.querySelector(".project-count")?.textContent).toBe("1");
		expect(host.querySelector(".mini-status")?.classList.contains("is-running")).toBe(true);
		expect(host.querySelector(".sidebar-project")?.classList.contains("current")).toBe(true);
		fixture.destroy();
	});

	it("shows an empty message when no project is registered", async () => {
		const { fixture, host } = await render({ projects: [] });
		expect(host.querySelector(".sidebar-empty")?.textContent).toContain("Aucun projet enregistré");
		fixture.destroy();
	});

	it("emits selection, removal and addition", async () => {
		const { fixture, menu, host } = await render();
		const select = vi.fn();
		const remove = vi.fn();
		const add = vi.fn();
		menu.projectSelect.subscribe(select);
		menu.projectRemove.subscribe(remove);
		menu.projectAdd.subscribe(add);
		host.querySelector<HTMLButtonElement>(".sidebar-project")?.click();
		host.querySelector<HTMLButtonElement>(".remove-project")?.click();
		host.querySelector<HTMLButtonElement>(".add-project")?.click();
		expect(select).toHaveBeenCalledWith("/work/example");
		expect(remove).toHaveBeenCalledWith(project);
		expect(add).toHaveBeenCalledTimes(1);
		fixture.destroy();
	});

	it("disables the actions while busy", async () => {
		const { fixture, host } = await render({ busy: true });
		expect(host.querySelector<HTMLButtonElement>(".sidebar-project")?.disabled).toBe(true);
		expect(host.querySelector<HTMLButtonElement>(".add-project")?.disabled).toBe(true);
		fixture.destroy();
	});
});
