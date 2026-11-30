import { describe, expect, it } from "vitest";
import type { ComposeOutput } from "../services/docker.service";
import { appendComposeOutput } from "./compose-output-buffer";

describe("appendComposeOutput", () => {
	it("matches project directories regardless of slash style", () => {
		const line: ComposeOutput = {
			projectDirectory: "C:\\Work\\Example",
			source: "action",
			operation: "build",
			stream: "stdout",
			line: "building",
			timestamp: 1,
		};
		expect(appendComposeOutput([], line, "c:/work/example/", "action")).toEqual([line]);
	});
});
