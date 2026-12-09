import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectCatalogFacade, ProjectEnvironmentService } from "@features/projects";
import { ApplicationUpdateService, DockerEngineMonitorService, type PersistedComposeProject } from "@services";
import { Sidebar } from "./sidebar";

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

async function render(update: { version: string; notes: null } | null = null) {
	const catalog = {
		projects: signal([project]),
		selectedProject: signal<PersistedComposeProject | null>(project),
		choosingDirectory: signal(false),
		selectProject: vi.fn(),
		chooseDirectory: vi.fn(),
		removeProject: vi.fn().mockResolvedValue(undefined),
		isRunning: (candidate: PersistedComposeProject) => candidate.status === "running",
	};
	const updates = {
		buildInfo: signal({ version: "1.2.3", commit: "abc1234", updaterEnabled: true }),
		availableUpdate: signal(update),
		checking: signal(false),
		installing: signal(false),
		checkForUpdates: vi.fn(),
		installUpdate: vi.fn().mockResolvedValue(undefined),
	};
	await TestBed.configureTestingModule({
		imports: [Sidebar],
		providers: [
			{ provide: ProjectCatalogFacade, useValue: catalog },
			{ provide: ProjectEnvironmentService, useValue: { busyDirectory: signal(null), setNotice: vi.fn() } },
			{ provide: ApplicationUpdateService, useValue: updates },
			{ provide: DockerEngineMonitorService, useValue: { status: signal({ connected: true, version: "28.0.1", error: null }) } },
		],
	}).compileComponents();
	const fixture = TestBed.createComponent(Sidebar);
	fixture.detectChanges();
	return { fixture, catalog, updates, host: fixture.nativeElement as HTMLElement };
}

describe("Sidebar", () => {
	afterEach(() => vi.restoreAllMocks());

	it("lists the registered projects and selects one on click", async () => {
		const { fixture, catalog, host } = await render();
		expect(host.querySelector(".project-count")?.textContent).toBe("1");
		host.querySelector<HTMLButtonElement>(".sidebar-project")?.click();
		expect(catalog.selectProject).toHaveBeenCalledWith("/work/example");
		fixture.destroy();
	});

	it("shows the Docker engine and build information", async () => {
		const { fixture, host } = await render();
		expect(host.querySelector(".connection-copy")?.textContent).toContain("Connecté · v28.0.1");
		expect(host.querySelector(".app-build-info")?.textContent).toContain("v1.2.3 · abc1234");
		fixture.destroy();
	});

	it("removes a project only after confirmation", async () => {
		const { fixture, catalog, host } = await render();
		const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
		const remove = () => host.querySelector<HTMLButtonElement>(".remove-project")?.click();
		remove();
		expect(catalog.removeProject).not.toHaveBeenCalled();
		remove();
		expect(catalog.removeProject).toHaveBeenCalledWith(project);
		expect(confirm).toHaveBeenCalledTimes(2);
		fixture.destroy();
	});

	it("offers to install an available update after confirmation", async () => {
		const { fixture, updates, host } = await render({ version: "2.0.0", notes: null });
		expect(host.querySelector(".update-available")?.textContent).toContain("2.0.0");
		vi.spyOn(window, "confirm").mockReturnValue(true);
		host.querySelector<HTMLButtonElement>(".app-build-info button")?.click();
		await fixture.whenStable();
		expect(updates.installUpdate).toHaveBeenCalledTimes(1);
		fixture.destroy();
	});
});
