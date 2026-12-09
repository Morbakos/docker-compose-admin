import { ChangeDetectionStrategy, Component, computed, input, output, signal } from "@angular/core";
import type { ComposeProject } from "@bindings";
import { LucideIcon } from "@shared/lucide-icon/lucide-icon";
import { orderComposeFiles } from "../project-workspace/workspace-configuration";

const PRIMARY_COMPOSE_FILE_NAMES = ["compose.yaml", "compose.yml", "docker-compose.yaml", "docker-compose.yml"];

/** Ordered selection of the Compose files that define the project configuration. */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [LucideIcon],
	selector: "app-compose-files-panel",
	styleUrl: "./compose-files-panel.scss",
	templateUrl: "./compose-files-panel.html",
})
export class ComposeFilesPanel {
	readonly project = input.required<ComposeProject>();
	readonly composeFilesChange = output<string[]>();

	readonly showAllComposeFiles = signal(true);
	readonly orderedComposeFiles = computed(() => {
		const project = this.project();
		return orderComposeFiles(project.availableComposeFiles, project.composeFiles);
	});
	readonly visibleComposeFiles = computed(() =>
		this.showAllComposeFiles() ? this.orderedComposeFiles() : this.project().composeFiles,
	);

	composeFileName(file: string): string {
		return file.split(/[\\/]/).at(-1) ?? file;
	}

	isPrimaryComposeFile(file: string): boolean {
		return PRIMARY_COMPOSE_FILE_NAMES.includes(this.composeFileName(file));
	}

	toggleComposeFileVisibility(): void {
		this.showAllComposeFiles.update((showAll) => !showAll);
	}

	toggleComposeFile(file: string, checked: boolean): void {
		const current = this.project().composeFiles;
		const next = checked ? [...current, file] : current.filter((item) => item !== file);
		if (next.length > 0) this.composeFilesChange.emit(next);
	}

	moveComposeFile(file: string, offset: number): void {
		const next = [...this.project().composeFiles];
		const index = next.indexOf(file);
		const target = index + offset;
		if (index < 0 || target < 0 || target >= next.length) return;
		[next[index], next[target]] = [next[target], next[index]];
		this.composeFilesChange.emit(next);
	}
}
