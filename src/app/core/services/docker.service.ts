import { Injectable } from "@angular/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { commands, type ComposeContainer, type ComposeProject, type DockerEngineStatus } from "@bindings";

export type { ComposeContainer, ComposeProject, DockerEngineStatus };
export type PersistedComposeProject = ComposeProject & {
	rootDirectory: string;
	selectedServices: string[];
	accessible: boolean;
};
export type DockerEngineStatusWithChecking = DockerEngineStatus & {
	checking?: boolean;
};
export type ComposeAction = "start" | "stop" | "restart" | "pull" | "build" | "purge";
export interface BuildInfo {
	version: string;
	commit: string;
	updaterEnabled: boolean;
}
export interface UpdateInfo {
	version: string;
	notes: string | null;
}
export interface ComposeOutput {
	projectDirectory: string;
	source: "watch" | "container" | "action";
	operation?: string;
	stream: "stdout" | "stderr";
	line: string;
	timestamp: number;
}

/** Single typed gateway to the Rust backend (generated `commands`) and the opener plugin. */
@Injectable({ providedIn: "root" })
export class DockerService {
	getBuildInfo(): Promise<BuildInfo> {
		return commands.getBuildInfo();
	}
	checkForUpdate(): Promise<UpdateInfo | null> {
		return commands.checkForUpdate();
	}
	async installUpdate(version: string): Promise<void> {
		await commands.installUpdate(version);
	}
	getEngineStatus(): Promise<DockerEngineStatusWithChecking> {
		return commands.getDockerEngineStatus();
	}
	listRegisteredProjects(): Promise<PersistedComposeProject[]> {
		return commands.listRegisteredProjects() as Promise<PersistedComposeProject[]>;
	}
	addRegisteredProjects(directory: string): Promise<PersistedComposeProject[]> {
		return commands.addRegisteredProjects(directory) as Promise<PersistedComposeProject[]>;
	}
	async removeRegisteredProject(directory: string): Promise<void> {
		await commands.removeRegisteredProject(directory);
	}
	saveProjectComposeFiles(directory: string, files: string[]): Promise<ComposeProject> {
		return commands.saveProjectComposeFiles(directory, files);
	}
	async saveProjectServices(directory: string, services: string[]): Promise<void> {
		await commands.saveProjectServices(directory, services);
	}
	chooseDirectory(): Promise<string | null> {
		return commands.pickComposeDirectory();
	}
	scanDirectory(rootDirectory: string): Promise<ComposeProject[]> {
		return commands.scanComposeDirectory(rootDirectory);
	}
	getContainers(rootDirectory: string, projectDirectory: string): Promise<ComposeContainer[]> {
		return commands.getComposeContainers(rootDirectory, projectDirectory);
	}
	runServiceAction(
		rootDirectory: string,
		projectDirectory: string,
		service: string,
		action: "start" | "stop" | "restart",
	): Promise<string> {
		return commands.runComposeServiceAction(rootDirectory, projectDirectory, service, action);
	}
	runAction(
		rootDirectory: string,
		projectDirectory: string,
		action: ComposeAction,
		services: string[],
	): Promise<string> {
		return commands.runComposeAction(rootDirectory, projectDirectory, action, services);
	}
	async cancelComposeOperation(projectDirectory: string): Promise<void> {
		await commands.cancelComposeOperation(projectDirectory);
	}
	openExternalUrl(url: string): Promise<void> {
		return openUrl(url);
	}
	async startComposeLogs(rootDirectory: string, projectDirectory: string): Promise<void> {
		await commands.startComposeLogs(rootDirectory, projectDirectory);
	}
	async stopComposeLogs(projectDirectory: string): Promise<void> {
		await commands.stopComposeLogs(projectDirectory);
	}
}
