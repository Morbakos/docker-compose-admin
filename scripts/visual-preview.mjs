import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import os from "node:os";

const root = process.cwd();
const port = Number(process.env.VISUAL_PREVIEW_PORT ?? 4173);
const baseUrl = `http://127.0.0.1:${port}`;
const outputDirectory = process.env.VISUAL_PREVIEW_OUTPUT ?? path.join(os.tmpdir(), "compose-admin-visual-preview");
const server = spawn("bun", ["run", "start", "--", "--host", "127.0.0.1", "--port", String(port)], {
  cwd: root,
  stdio: ["ignore", "pipe", "pipe"],
  env: process.env,
});

let serverOutput = "";
server.stdout.on("data", (chunk) => { serverOutput += chunk.toString(); });
server.stderr.on("data", (chunk) => { serverOutput += chunk.toString(); });

const mockTauri = () => {
  const callbacks = new Map();
  const eventListeners = new Map();
  let nextCallbackId = 1;
  const project = {
    name: "Portail métier",
    directory: "/workspace/portail-metier",
    relativeDirectory: "portail-metier",
    composeFiles: ["compose.yaml", "compose.watch.yaml"],
    availableComposeFiles: ["compose.yaml", "compose.watch.yaml", "compose.override.yaml"],
    services: ["api", "web", "database", "redis"],
    watchServices: ["web"],
    status: "running",
    rootDirectory: "/workspace",
    selectedServices: ["api", "web", "database"],
    accessible: true,
  };
  const containers = [
    { id: "c1", name: "portail-web-1", service: "web", state: "running", status: "Up 18 minutes", ports: ["0.0.0.0:4200->80/tcp"], cpu: "1.2%", memory: "148 MiB" },
    { id: "c2", name: "portail-api-1", service: "api", state: "running", status: "Up 18 minutes", ports: ["0.0.0.0:8080->8080/tcp"], cpu: "2.4%", memory: "312 MiB" },
    { id: "c3", name: "portail-database-1", service: "database", state: "running", status: "Up 18 minutes", ports: ["5432/tcp"], cpu: "0.8%", memory: "426 MiB" },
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
        case "list_registered_projects": return [project];
        case "get_build_info": return { version: "0.1.0", commit: "preview", updaterEnabled: false };
        case "get_docker_engine_status": return { connected: true, version: "28.0.1", error: null };
        case "get_compose_containers": return containers;
        case "get_compose_logs": return "Application démarrée\nConnexion à la base de données établie\nServeur HTTP prêt sur le port 8080";
        case "plugin:event|listen": eventListeners.set(args.event, args.handler); return 1;
        case "plugin:event|unlisten": eventListeners.delete(args.event); return null;
        case "start_compose_logs": {
          const callback = callbacks.get(eventListeners.get("compose-output"));
          const now = Date.now() / 1000;
          const messages = [
            { source: "container", stream: "stdout", line: "Application démarrée sur le port 8080" },
            { source: "action", operation: "build", stream: "stdout", line: "Construction de l’image web" },
            { source: "action", operation: "build", stream: "stdout", line: "Image web construite avec succès" },
            { source: "watch", stream: "stdout", line: "Synchronisation des fichiers activée" },
          ];
          messages.forEach((message, index) => callback?.({ payload: { projectDirectory: project.directory, operation: message.operation ?? null, timestamp: now + index, ...message } }));
          return null;
        }
        case "stop_compose_logs": return null;
        case "get_compose_output": return [];
        case "save_project_services": return null;
        case "save_project_compose_files": return project;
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

async function waitForServer() {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (server.exitCode !== null) throw new Error(`Angular server exited.\n${serverOutput}`);
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {}
    await delay(500);
  }
  throw new Error(`Angular server did not become ready.\n${serverOutput}`);
}

let browser;
try {
  await waitForServer();
  await mkdir(outputDirectory, { recursive: true });
  try {
    browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error("Impossible de démarrer Chromium. Le navigateur doit être installé dans l’environnement de développement (bunx playwright install chromium) et ses bibliothèques système doivent être présentes. Dans rust-learning-environment, elles seront fournies par l’image Docker. Cause : " + reason);
  }
  const sizes = [
    { name: "desktop", width: 1440, height: 1000 },
    { name: "laptop", width: 1024, height: 768 },
    { name: "mobile", width: 390, height: 844 },
  ];

  for (const size of sizes) {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });
    await page.addInitScript(mockTauri);
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.waitForSelector(".app-shell");
    await page.waitForTimeout(500);
    const screenshotPath = path.join(outputDirectory, `${size.name}.jpg`);
    await page.screenshot({ path: screenshotPath, type: "jpeg", quality: 55, fullPage: true });
    const details = await page.evaluate(() => ({
      title: document.title,
      viewport: { width: innerWidth, height: innerHeight },
      document: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight },
      projectVisible: document.body.innerText.includes("Portail métier"),
      consoleVisible: Boolean(document.querySelector(".action-console")),
      overflowingElements: [...document.querySelectorAll("body *")]
        .map((element) => ({
          tag: element.tagName.toLowerCase(),
          className: typeof element.className === "string" ? element.className : "",
          right: Math.round(element.getBoundingClientRect().right),
          width: Math.round(element.getBoundingClientRect().width),
        }))
        .filter((element) => element.right > innerWidth + 1)
        .slice(0, 8),
    }));
    console.log(JSON.stringify({ screenshot: screenshotPath, ...details, pageErrors }));
    if (!details.projectVisible) throw new Error("Le projet de démonstration n'est pas apparu à " + size.name + ".");
    if (pageErrors.length > 0) throw new Error("Erreurs JavaScript à " + size.name + " : " + pageErrors.join("; "));
    await page.close();
  }
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}
