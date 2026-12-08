import { ChangeDetectionStrategy, Component } from "@angular/core";

@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [],
	selector: "app-docker-disconnected",
	styleUrl: "./docker-disconnected.scss",
	templateUrl: "./docker-disconnected.html",
})
export class DockerDisconnected {}
