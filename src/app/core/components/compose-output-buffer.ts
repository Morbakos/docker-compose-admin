import type { ComposeOutput } from "../services/docker.service";

export const MAX_COMPOSE_OUTPUT_LINES = 5000;

function normalizeDirectory(directory: string): string {
	const normalized = directory.replace(/\\/g, "/").replace(/\/+$/, "");
	return /^[a-z]:/i.test(normalized) ? normalized.toLowerCase() : normalized;
}

export function appendComposeOutput(
	current: ComposeOutput[],
	output: ComposeOutput,
	projectDirectory: string,
	source: ComposeOutput["source"],
): ComposeOutput[] {
	if (normalizeDirectory(output.projectDirectory) !== normalizeDirectory(projectDirectory) || output.source !== source) return current;
	return [...current, output].slice(-MAX_COMPOSE_OUTPUT_LINES);
}
