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

async function createWorkspace(containers: ComposeContainer[]) {
	const docker = {
		getContainers: vi.fn().mockResolvedValue(containers),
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
	return { docker, fixture, host: fixture.nativeElement as HTMLElement };
}

describe("ProjectWorkspace", () => {
	it("composes the header, action bar, configuration panels and console in order", async () => {
		const { docker, fixture, host } = await createWorkspace([]);
		await vi.waitFor(() => expect(docker.getContainers).toHaveBeenCalledOnce());

		const actionBar = host.querySelector(".action-bar") as HTMLElement;
		const servicesPanel = host.querySelector(".services-panel") as HTMLElement;
		const composePanel = host.querySelector(".compose-panel") as HTMLElement;
		const consolePanel = host.querySelector(".workspace-console") as HTMLElement;
		expect(host.querySelector(".project-header h1")?.textContent).toBe("Example");
		expect(servicesPanel.compareDocumentPosition(consolePanel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(composePanel.compareDocumentPosition(consolePanel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(actionBar.querySelectorAll(".action-group-label")).toHaveLength(3);
		expect(actionBar.querySelectorAll(".environment-actions button")).toHaveLength(4);
		expect(actionBar.querySelector<HTMLButtonElement>(".environment-actions .cancel-action")?.disabled).toBe(false);
		const statusBanner = host.querySelector(".environment-status-banner");
		expect(statusBanner?.textContent).toContain("Environnement arrêté");
		expect(statusBanner?.classList.contains("is-running")).toBe(false);
		expect(host.querySelectorAll(".console-tabs [role=tab]")).toHaveLength(4);
		fixture.destroy();
	});

	it("forwards child events through its own outputs", async () => {
		const { fixture, host } = await createWorkspace([]);
		const actions = vi.fn();
		const files = vi.fn();
		fixture.componentInstance.projectAction.subscribe(actions);
		fixture.componentInstance.composeFilesChange.subscribe(files);

		host.querySelector<HTMLButtonElement>(".environment-actions button.primary")?.click();
		expect(actions).toHaveBeenCalledWith("start");

		host.querySelector<HTMLButtonElement>('.file-order-actions button[title="Descendre"]')?.click();
		expect(files).toHaveBeenCalledWith(["/work/example/compose.dev.yaml", "/work/example/compose.yaml"]);
		fixture.destroy();
	});

	it("derives the application URL from the first published TCP port and opens it", async () => {
		const { docker, fixture, host } = await createWorkspace([container]);
		await vi.waitFor(() => expect(fixture.componentInstance.applicationUrl()).toBe("http://localhost:4200"));
		expect(docker.getContainers).toHaveBeenCalledWith(project.rootDirectory, project.directory);

		const opened = vi.fn();
		fixture.componentInstance.openApplication.subscribe(opened);
		fixture.detectChanges();
		host.querySelector<HTMLButtonElement>(".open-app")?.click();
		expect(opened).toHaveBeenCalledWith("http://localhost:4200");
		fixture.destroy();
	});
});
