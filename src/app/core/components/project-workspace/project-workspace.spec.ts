import { TestBed } from "@angular/core/testing";
import { describe, expect, it, vi } from "vitest";
import type { ComposeContainer, ComposeProject } from "@bindings";
import { DockerService, SseService } from "@services";
import { ProjectWorkspace } from "./project-workspace";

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
	services: ["api", "web"],
	watchServices: ["web"],
	status: "stopped",
	rootDirectory: "/work/example",
	selectedServices: ["api", "web"],
	accessible: true,
};

const container: ComposeContainer = {
	id: "container-1",
	name: "web-1",
	service: "web",
	state: "running",
	status: "Up",
	ports: ["4200:80/tcp"],
	cpu: null,
	memory: null,
};

describe("ProjectWorkspace", () => {
	it("orders selected Compose files first and emits reordering changes", async () => {
		const docker = {
			getContainers: vi.fn().mockResolvedValue([]),
			listenComposeOutput: vi.fn().mockResolvedValue(() => undefined),
			startComposeLogs: vi.fn().mockResolvedValue(undefined),
			stopComposeLogs: vi.fn().mockResolvedValue(undefined),
		};
		await TestBed.configureTestingModule({
			imports: [ProjectWorkspace],
			providers: [
				{ provide: DockerService, useValue: docker },
				{ provide: SseService, useValue: { listenComposeOutput: vi.fn().mockResolvedValue(() => undefined) } },
			],
		}).compileComponents();

		const fixture = TestBed.createComponent(ProjectWorkspace);
		fixture.componentRef.setInput("project", project);
		fixture.componentRef.setInput("selectedServices", project.selectedServices);
		fixture.componentRef.setInput("cancellable", true);
		fixture.detectChanges();
		await vi.waitFor(() => expect(docker.getContainers).toHaveBeenCalledOnce());

		const host = fixture.nativeElement as HTMLElement;
		const actionBar = host.querySelector(".action-bar") as HTMLElement;
		const servicesPanel = host.querySelector(".services-panel") as HTMLElement;
		const composePanel = host.querySelector(".compose-panel") as HTMLElement;
		const consolePanel = host.querySelector(".workspace-console") as HTMLElement;
		expect(servicesPanel).toBeTruthy();
		expect(composePanel).toBeTruthy();
		expect(servicesPanel.compareDocumentPosition(consolePanel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(composePanel.compareDocumentPosition(consolePanel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(actionBar.querySelectorAll(".action-group-label")).toHaveLength(3);
		expect(actionBar.textContent).toContain("Environnement");
		expect(actionBar.textContent).toContain("Images");
		expect(actionBar.textContent).toContain("Maintenance");
		const statusBanner = host.querySelector(".environment-status-banner");
		expect(statusBanner?.textContent).toContain("Environnement arrêté");
		expect(statusBanner?.classList.contains("is-running")).toBe(false);
		expect(actionBar.querySelector(".environment-actions .cancel-action")?.textContent).toContain("Annuler");
		expect(actionBar.querySelectorAll(".environment-actions button")).toHaveLength(4);
		expect(actionBar.querySelector<HTMLButtonElement>(".environment-actions button.primary")?.disabled).toBe(false);
		expect(actionBar.querySelector<HTMLButtonElement>(".environment-actions .cancel-action")?.disabled).toBe(false);
		expect(actionBar.querySelector(".image-actions button")?.textContent).toContain("Construire");
		expect(host.querySelectorAll(".console-tabs [role=tab]")).toHaveLength(4);
		expect(fixture.componentInstance.consoleTab()).toBe("logs");
		(host.querySelector(".console-tabs button:nth-child(3)") as HTMLButtonElement).click();
		fixture.detectChanges();
		expect(fixture.componentInstance.consoleTab()).toBe("resources");
		expect(host.textContent).toContain("Services actifs");

		expect(fixture.componentInstance.composeFileName("/work/example/compose.yaml")).toBe("compose.yaml");
		expect(fixture.componentInstance.composeFileName("C:\\work\\example\\compose.override.yaml")).toBe("compose.override.yaml");
		expect(fixture.componentInstance.isPrimaryComposeFile("/work/example/compose.yaml")).toBe(true);
		expect(fixture.componentInstance.isPrimaryComposeFile("/work/example/compose.override.yaml")).toBe(false);
		expect(fixture.componentInstance.orderedComposeFiles()).toEqual([
			"/work/example/compose.yaml",
			"/work/example/compose.dev.yaml",
			"/work/example/compose.local.yaml",
		]);
		expect(fixture.componentInstance.visibleComposeFiles()).toHaveLength(3);
		fixture.componentInstance.toggleComposeFileVisibility();
		fixture.detectChanges();
		expect(fixture.componentInstance.visibleComposeFiles()).toEqual(project.composeFiles);
		expect(host.textContent).toContain("Afficher tous les fichiers");
		const changed = vi.fn();
		fixture.componentInstance.composeFilesChange.subscribe(changed);
		fixture.componentInstance.moveComposeFile("/work/example/compose.yaml", 1);
		expect(changed).toHaveBeenCalledWith(["/work/example/compose.dev.yaml", "/work/example/compose.yaml"]);
		fixture.destroy();
	});

	it("derives the application URL from the first published TCP port", async () => {
		const docker = {
			getContainers: vi.fn().mockResolvedValue([container]),
			listenComposeOutput: vi.fn().mockResolvedValue(() => undefined),
			startComposeLogs: vi.fn().mockResolvedValue(undefined),
			stopComposeLogs: vi.fn().mockResolvedValue(undefined),
		};
		await TestBed.configureTestingModule({
			imports: [ProjectWorkspace],
			providers: [
				{ provide: DockerService, useValue: docker },
				{ provide: SseService, useValue: { listenComposeOutput: vi.fn().mockResolvedValue(() => undefined) } },
			],
		}).compileComponents();

		const fixture = TestBed.createComponent(ProjectWorkspace);
		fixture.componentRef.setInput("project", project);
		fixture.detectChanges();
		await vi.waitFor(() => expect(fixture.componentInstance.applicationUrl()).toBe("http://localhost:4200"));

		expect(fixture.componentInstance.applicationUrl()).toBe("http://localhost:4200");
		expect(docker.getContainers).toHaveBeenCalledWith(project.rootDirectory, project.directory);
		fixture.destroy();
	});
});
