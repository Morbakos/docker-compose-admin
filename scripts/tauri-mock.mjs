/**
 * Browser-side Tauri mock injected with page.addInitScript(mockTauri, options).
 * options: { status, noProjects, accessible, docker: "up"|"down", update, pickDirectory }
 */
export const mockTauri = (options = {}) => {
  const callbacks = new Map();
  const eventListeners = new Map();
  let nextCallbackId = 1;
  const project = {
    name: "Mon projet",
    directory: "C:/dev/mon-projet",
    relativeDirectory: "mon-projet",
    composeFiles: ["C:/dev/mon-projet/compose.yaml", "C:/dev/mon-projet/compose.override.yaml", "C:/dev/mon-projet/compose.dev.yaml"],
    availableComposeFiles: ["C:/dev/mon-projet/compose.yaml", "C:/dev/mon-projet/compose.override.yaml", "C:/dev/mon-projet/compose.dev.yaml"],
    services: ["web", "api", "worker", "db"],
    watchServices: ["web"],
    status: options.status ?? "stopped",
    rootDirectory: "C:/dev",
    selectedServices: ["web", "api", "db"],
    accessible: options.accessible ?? true,
  };
  const containers = [
    { id: "web-1", name: "mon-projet-web-1", service: "web", state: "exited", status: "Exited", ports: ["4200:80/tcp"], cpu: null, memory: null },
    { id: "api-1", name: "mon-projet-api-1", service: "api", state: "exited", status: "Exited", ports: ["8080:8080/tcp"], cpu: null, memory: null },
  ];

  window.__TAURI_INTERNALS__ = {
    transformCallback(callback) {
      const id = nextCallbackId++;
      callbacks.set(id, callback);
      return id;
    },
    unregisterCallback(id) { callbacks.delete(id); },
    invoke: async (command, args = {}) => {
      switch (command) {
        case "list_registered_projects": return options.noProjects ? [] : [project];
        case "add_registered_projects": return [project];
        case "pick_compose_directory": return options.pickDirectory ?? null;
        case "check_for_update": return options.update ? { version: "0.2.0", notes: null } : null;
        case "get_build_info": return { version: "0.1.0", commit: "preview", updaterEnabled: Boolean(options.update) };
        case "get_docker_engine_status": return options.docker === "down" ? { connected: false, version: null, error: "Cannot connect to the Docker daemon" } : { connected: true, version: "28.0.1", error: null };
        case "get_compose_containers": return containers;
        case "get_compose_logs": return [
          "[14:32:18] compose | Starting services...",
          "[14:32:19] web     | ✓ Server started on http://localhost:4200",
          "[14:32:20] api     | ✓ API ready",
          "[14:32:21] db      | ✓ Database initialized",
          "[14:32:22] compose | All services are up!",
        ].join("\n");
        case "plugin:event|listen": eventListeners.set(args.event, args.handler); return 1;
        case "plugin:event|unlisten": eventListeners.delete(args.event); return null;
        case "start_compose_logs": {
          const callback = callbacks.get(eventListeners.get("compose-output"));
          const now = Date.now() / 1000;
          const messages = [
            { source: "container", stream: "stdout", line: "[14:32:18] compose | Starting services..." },
            { source: "container", stream: "stdout", line: "[14:32:19] web     | ✓ Server started on http://localhost:4200" },
            { source: "container", stream: "stdout", line: "[14:32:20] api     | ✓ API ready" },
            { source: "container", stream: "stdout", line: "[14:32:21] db      | ✓ Database initialized" },
            { source: "container", stream: "stdout", line: "[14:32:22] compose | All services are up!" },
          ];
          messages.forEach((message, index) => callback?.({ payload: { projectDirectory: project.directory, operation: message.operation ?? null, timestamp: now + index, ...message } }));
          return null;
        }
        case "stop_compose_logs": return null;
        case "get_compose_output": return [];
        case "save_project_services": project.selectedServices = [...args.services]; return null;
        case "save_project_compose_files": project.composeFiles = [...args.files]; return project;
        case "run_compose_action": return "Opération simulée";
        case "cancel_compose_operation": return null;
        case "plugin:opener|open_url": return null;
        default:
          console.warn("[visual-preview] Unmocked Tauri command:", command, args);
          return null;
      }
    },
  };
};
