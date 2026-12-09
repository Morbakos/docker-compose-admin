import { TestBed } from "@angular/core/testing";
import { describe, expect, it, vi } from "vitest";
import type { ComposeProject } from "@bindings";
import { ComposeFilesPanel } from "./compose-files-panel";

const project: ComposeProject = {
	name: "Example",
	directory: "/work/example",
	relativeDirectory: ".",
	composeFiles: ["/work/example/compose.yaml", "/work/example/compose.dev.yaml"],
	availableComposeFiles: [
		"/work/example/compose.yaml",
		"/work/example/compose.dev.yaml",
		"/work/example/compose.local.yaml",
	],
	services: ["api"],
	watchServices: [],
	status: "stopped",
	rootDirectory: "/work/example",
	selectedServices: [],
	accessible: true,
};

async function render() {
	await TestBed.configureTestingModule({ imports: [ComposeFilesPanel] }).compileComponents();
	const fixture = TestBed.createComponent(ComposeFilesPanel);
	fixture.componentRef.setInput("project", project);
	fixture.detectChanges();
	return { fixture, panel: fixture.componentInstance, host: fixture.nativeElement as HTMLElement };
}

describe("ComposeFilesPanel", () => {
	it("extracts file names and detects primary Compose files", async () => {
		const { fixture, panel } = await render();
		expect(panel.composeFileName("/work/example/compose.yaml")).toBe("compose.yaml");
		expect(panel.composeFileName("C:\\work\\example\\compose.override.yaml")).toBe("compose.override.yaml");
		expect(panel.isPrimaryComposeFile("/work/example/compose.yaml")).toBe(true);
		expect(panel.isPrimaryComposeFile("/work/example/compose.override.yaml")).toBe(false);
		fixture.destroy();
	});

	it("lists selected files first, then toggles between all files and the active ones", async () => {
		const { fixture, panel, host } = await render();
		expect(panel.orderedComposeFiles()).toEqual([
			"/work/example/compose.yaml",
			"/work/example/compose.dev.yaml",
			"/work/example/compose.local.yaml",
		]);
		expect(panel.visibleComposeFiles()).toHaveLength(3);
		panel.toggleComposeFileVisibility();
		fixture.detectChanges();
		expect(panel.visibleComposeFiles()).toEqual(project.composeFiles);
		expect(host.textContent).toContain("Afficher tous les fichiers");
		fixture.destroy();
	});

	it("emits the new order when a file is moved, and never an empty selection", async () => {
		const { fixture, panel } = await render();
		const changed = vi.fn();
		panel.composeFilesChange.subscribe(changed);

		panel.moveComposeFile("/work/example/compose.yaml", 1);
		expect(changed).toHaveBeenLastCalledWith(["/work/example/compose.dev.yaml", "/work/example/compose.yaml"]);

		panel.moveComposeFile("/work/example/compose.yaml", -1);
		expect(changed).toHaveBeenCalledTimes(1);

		panel.toggleComposeFile("/work/example/compose.local.yaml", true);
		expect(changed).toHaveBeenLastCalledWith([...project.composeFiles, "/work/example/compose.local.yaml"]);
		fixture.destroy();
	});
});
