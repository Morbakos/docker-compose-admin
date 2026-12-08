import { describe, expect, it } from "vitest";
import type { ComposeOutput } from "@services";
import { groupConsoleEntries } from "./console-activity";

function output(overrides: Partial<ComposeOutput> = {}): ComposeOutput {
	return {
		projectDirectory: "/work/app",
		source: "action",
		operation: "build",
		stream: "stdout",
		line: "Build output",
		timestamp: 1,
		...overrides,
	};
}

describe("groupConsoleEntries", () => {
	it("groups adjacent lines from the same operation and preserves their raw output", () => {
		const items = groupConsoleEntries([
			output({ line: "Step 1" }),
			output({ line: "Step 2", timestamp: 2, stream: "stderr" }),
		]);
		expect(items).toHaveLength(1);
		expect(items[0]).toMatchObject({ kind: "operation", operation: "build", severity: "normal" });
		if (items[0]?.kind === "operation") {
			expect(items[0].entries.map((entry) => entry.line)).toEqual(["Step 1", "Step 2"]);
		}
	});

	it("does not classify stderr as an error without an error message", () => {
		const [item] = groupConsoleEntries([output({ stream: "stderr", line: "Some progress information" })]);
		expect(item?.severity).toBe("normal");
	});

	it("marks explicit warnings and errors without hiding their output", () => {
		const [warning, error] = groupConsoleEntries([
			output({ line: "WARNING: deprecated option" }),
			output({ operation: "pull", line: "Build failed: dependency unavailable", timestamp: 2 }),
		]);
		expect(warning?.severity).toBe("warning");
		expect(error?.severity).toBe("error");
	});

	it("keeps watch and application messages as separate chronological entries", () => {
		const items = groupConsoleEntries([
			output({ source: "watch", operation: undefined, line: "watch started" }),
			output({ source: "container", operation: undefined, line: "application ready", timestamp: 2 }),
		]);
		expect(items.map((item) => item.kind)).toEqual(["line", "line"]);
	});
});
