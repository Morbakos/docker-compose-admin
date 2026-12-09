import { TestBed } from "@angular/core/testing";
import { describe, expect, it, vi } from "vitest";
import type { ComposeContainer, ComposeProject } from "@bindings";
import { DockerService, SseService } from "@services";
import { WorkspaceConsole } from "./workspace-console";

const project: ComposeProject = {
	name: "Example",
	directory: "/work/example",
	relativeDirectory: ".",
	composeFiles: ["/work/example/compose.yaml"],
	availableComposeFiles: ["/work/example/compose.yaml"],
	services: ["web"],
	watchServices: ["web"],
	status: "running",
	rootDirectory: "/work/example",
	selectedServices: ["web"],
	accessible: true,
};

const running: ComposeContainer = {
	id: "c1",
	name: "web-1",
	service: "web",
	state: "running",
	status: "Up",
	ports: [],
	cpu: "1.5%",
	memory: "20MiB",
};

describe("WorkspaceConsole", () => {
	it("switches between logs, services, resources and details", async () => {
		await TestBed.configureTestingModule({
			imports: [WorkspaceConsole],
			providers: [
				{ provide: DockerService, useValue: { startComposeLogs: vi.fn().mockResolvedValue(undefined), stopComposeLogs: vi.fn().mockResolvedValue(undefined) } },
				{ provide: SseService, useValue: { listenComposeOutput: vi.fn().mockResolvedValue(() => undefined) } },
			],
		}).compileComponents();
		const fixture = TestBed.createComponent(WorkspaceConsole);
		fixture.componentRef.setInput("project", project);
		fixture.componentRef.setInput("containers", [running]);
		fixture.componentRef.setInput("selectedServices", ["web"]);
		fixture.componentRef.setInput("watchServices", ["web"]);
		fixture.detectChanges();
		const host = fixture.nativeElement as HTMLElement;
		const tabs = host.querySelectorAll<HTMLButtonElement>(".console-tabs [role=tab]");

		expect(tabs).toHaveLength(4);
		expect(fixture.componentInstance.consoleTab()).toBe("logs");
		expect(host.querySelector("app-logs-panel")).toBeTruthy();

		tabs[2].click();
		fixture.detectChanges();
		expect(fixture.componentInstance.consoleTab()).toBe("resources");
		expect(tabs[2].getAttribute("aria-selected")).toBe("true");
		expect(host.textContent).toContain("Services actifs");
		expect(host.textContent).toContain("1.5%");

		tabs[3].click();
		fixture.detectChanges();
		expect(host.textContent).toContain("Configuration active");
		fixture.destroy();
	});
});
