import type { ComposeOutput } from "../../services/docker.service";

export type ConsoleSeverity = "normal" | "warning" | "error";

export type ConsoleItem =
	| { kind: "line"; key: string; entry: ComposeOutput; severity: ConsoleSeverity }
	| { kind: "operation"; key: string; operation: string; entries: ComposeOutput[]; severity: ConsoleSeverity };

function severityOf(entry: ComposeOutput): ConsoleSeverity {
	const text = entry.line.toLowerCase();
	if (/\b(error|fatal|failed|failure|exception|denied|cannot|unable|unavailable)\b/.test(text)) return "error";
	if (/\b(warn(ing)?|deprecated)\b/.test(text)) return "warning";
	return "normal";
}

function strongestSeverity(entries: ComposeOutput[]): ConsoleSeverity {
	const severities = entries.map(severityOf);
	if (severities.includes("error")) return "error";
	if (severities.includes("warning")) return "warning";
	return "normal";
}

/** Groups adjacent lines from one finite Compose action without hiding its raw output. */
export function groupConsoleEntries(entries: ComposeOutput[]): ConsoleItem[] {
	const items: ConsoleItem[] = [];
	for (const [index, entry] of entries.entries()) {
		const previous = items.at(-1);
		if (entry.source === "action" && entry.operation && previous?.kind === "operation" && previous.operation === entry.operation) {
			previous.entries.push(entry);
			previous.severity = strongestSeverity(previous.entries);
			continue;
		}
		if (entry.source === "action" && entry.operation) {
			items.push({
				kind: "operation",
				key: `operation-${index}`,
				operation: entry.operation,
				entries: [entry],
				severity: severityOf(entry),
			});
			continue;
		}
		items.push({ kind: "line", key: `line-${index}`, entry, severity: severityOf(entry) });
	}
	return items;
}
