import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import { DockerDisconnected } from "./docker-disconnected";

describe("DockerDisconnected", () => {
	it("renders the disconnected state", async () => {
		await TestBed.configureTestingModule({ imports: [DockerDisconnected] }).compileComponents();
		const fixture = TestBed.createComponent(DockerDisconnected);
		fixture.detectChanges();
		expect((fixture.nativeElement as HTMLElement).textContent?.trim().length).toBeGreaterThan(0);
		fixture.destroy();
	});
});
