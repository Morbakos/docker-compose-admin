import { TestBed } from "@angular/core/testing";
import { describe, expect, it, vi } from "vitest";
import type { ComposeOutput } from "@services";
import { ActionConsole } from "./action-console";

describe("ActionConsole", () => {
	it("renders the supplied entries and emits clear without owning the data", async () => {
		const entries: ComposeOutput[] = [{
			projectDirectory: "/work/app",
			source: "action",
			operation: "build",
			stream: "stderr",
			line: "image build failed",
			timestamp: 1,
		}];
		await TestBed.configureTestingModule({ imports: [ActionConsole] }).compileComponents();
		const fixture = TestBed.createComponent(ActionConsole);
		fixture.componentRef.setInput("title", "Construction des images");
		fixture.componentRef.setInput("entries", entries);
		fixture.detectChanges();
		const clear = vi.fn();
		fixture.componentInstance.clear.subscribe(clear);
		expect(fixture.nativeElement.textContent).toContain("Construction des images");
		expect(fixture.nativeElement.textContent).toContain("image build failed");
		fixture.nativeElement.querySelector(".clear-action").click();
		expect(clear).toHaveBeenCalledOnce();
		expect(fixture.componentInstance.entries()).toBe(entries);
		expect(fixture.nativeElement.textContent).toContain("Construction");
		fixture.nativeElement.querySelector('.source-filters button:nth-child(2)').click();
		fixture.detectChanges();
		expect(fixture.nativeElement.textContent).toContain("image build failed");
		expect(fixture.nativeElement.textContent).not.toContain("Aucun message dans cette catégorie");
		fixture.nativeElement.querySelector('.source-filters button:nth-child(3)').click();
		fixture.detectChanges();
		expect(fixture.nativeElement.textContent).toContain("Aucun message dans cette catégorie.");
	});
	it("parses reference-style log rows into timestamp, service, separator, and message", async () => {
		const entries: ComposeOutput[] = [{
			projectDirectory: "/work/app",
			source: "container",
			stream: "stdout",
			line: "[14:32:18] compose | Starting services...",
			timestamp: 1,
		}];
		await TestBed.configureTestingModule({ imports: [ActionConsole] }).compileComponents();
		const fixture = TestBed.createComponent(ActionConsole);
		fixture.componentRef.setInput("title", "Logs");
		fixture.componentRef.setInput("entries", entries);
		fixture.detectChanges();

		expect(fixture.componentInstance.parseConsoleLine("[14:32:19] web | Server ready")).toEqual({
			timestamp: "[14:32:19]",
			source: "web",
			message: "Server ready",
		});
		expect(fixture.componentInstance.parseConsoleLine("plain log line")).toBeNull();

		const row = fixture.nativeElement.querySelector(".activity-line");
		expect(row.querySelector(".timestamp").textContent.trim()).toBe("[14:32:18]");
		expect(row.querySelector(".source-label").textContent.trim()).toBe("compose");
		expect(row.querySelector(".source-label").classList.contains("compose")).toBe(true);
		expect(row.querySelector(".log-separator").textContent.trim()).toBe("|");
		expect(row.querySelector(".message").textContent.trim()).toBe("Starting services...");
	});

	it("keeps the reader position when new logs arrive above the bottom", async () => {
		await TestBed.configureTestingModule({ imports: [ActionConsole] }).compileComponents();
		const fixture = TestBed.createComponent(ActionConsole);
		fixture.componentRef.setInput("title", "Logs");
		fixture.componentRef.setInput("entries", [{
			projectDirectory: "/work/app", source: "container", stream: "stdout", line: "first", timestamp: 1,
		} satisfies ComposeOutput]);
		fixture.detectChanges();

		const output = fixture.nativeElement.querySelector(".console-output") as HTMLElement;
		Object.defineProperties(output, {
			scrollHeight: { configurable: true, value: 500 },
			clientHeight: { configurable: true, value: 100 },
		});
		output.scrollTop = 120;
		output.dispatchEvent(new Event("scroll"));
		fixture.componentRef.setInput("entries", [{
			projectDirectory: "/work/app", source: "container", stream: "stdout", line: "first", timestamp: 1,
		}, {
			projectDirectory: "/work/app", source: "container", stream: "stdout", line: "second", timestamp: 2,
		} satisfies ComposeOutput]);
		fixture.detectChanges();

		expect(fixture.componentInstance.followOutput()).toBe(false);
		expect(output.scrollTop).toBe(120);
		fixture.destroy();
	});

	it("exposes cancellation and toggles fullscreen on the console", async () => {
		await TestBed.configureTestingModule({ imports: [ActionConsole] }).compileComponents();
		const fixture = TestBed.createComponent(ActionConsole);
		fixture.componentRef.setInput("title", "Operation");
		fixture.componentRef.setInput("entries", []);
		fixture.componentRef.setInput("isRunning", true);
		fixture.componentRef.setInput("cancellable", true);
		fixture.detectChanges();
		const cancel = vi.fn();
		fixture.componentInstance.cancelRequested.subscribe(cancel);
		fixture.nativeElement.querySelector(".cancel-action").click();
		expect(cancel).toHaveBeenCalledOnce();
		fixture.nativeElement.querySelector(".console-actions button:last-child").click();
		fixture.detectChanges();
		expect(fixture.nativeElement.querySelector(".action-console").classList.contains("is-fullscreen")).toBe(true);
	});

});
