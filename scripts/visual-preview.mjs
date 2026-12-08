import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";

const root = process.cwd();
const port = Number(process.env.VISUAL_PREVIEW_PORT ?? 4173);
const baseUrl = `http://127.0.0.1:${port}`;
const outputDirectory = process.env.VISUAL_PREVIEW_OUTPUT ?? path.join(os.tmpdir(), "compose-admin-visual-preview");
const visualSpec = JSON.parse(await readFile(path.join(root, "tests/visual/reference-layout.json"), "utf8"));
const assertReference = process.argv.includes("--assert-reference") || process.env.VISUAL_ASSERT_REFERENCE === "1";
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
    name: "Mon projet",
    directory: "C:/dev/mon-projet",
    relativeDirectory: "mon-projet",
    composeFiles: ["C:/dev/mon-projet/compose.yaml", "C:/dev/mon-projet/compose.override.yaml", "C:/dev/mon-projet/compose.dev.yaml"],
    availableComposeFiles: ["C:/dev/mon-projet/compose.yaml", "C:/dev/mon-projet/compose.override.yaml", "C:/dev/mon-projet/compose.dev.yaml"],
    services: ["web", "api", "worker", "db"],
    watchServices: ["web"],
    status: "stopped",
    rootDirectory: "C:/dev",
    selectedServices: ["web", "api", "db"],
    accessible: true,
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
        case "list_registered_projects": return [project];
        case "get_build_info": return { version: "0.1.0", commit: "preview", updaterEnabled: false };
        case "get_docker_engine_status": return { connected: true, version: "28.0.1", error: null };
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
    { name: "mockup-size", width: 1008, height: 630, deviceScaleFactor: 1.574 },
    { name: "audit-1920x1080", width: 1920, height: 1080 },
    { name: "desktop", width: 1440, height: 1000 },
    { name: "audit-1440x900", width: 1440, height: 900 },
    { name: "native-default", width: 1280, height: 820 },
    { name: "plan-intermediate", width: 1280, height: 800 },
    { name: "audit-dpi-125", width: 1280, height: 820, deviceScaleFactor: 1.25 },
    { name: "audit-dpi-150", width: 1280, height: 820, deviceScaleFactor: 1.5 },
    { name: "native-screenshot", width: 1664, height: 864 },
    { name: "native-scaled", width: 1331, height: 691 },
    { name: "native-minimum", width: 1280, height: 640 },
    { name: "native-large", width: 1915, height: 1127 },
    { name: "laptop", width: 1024, height: 768 },
    { name: "plan-compact", width: 1024, height: 700 },
    { name: "minimum-supported", width: 960, height: 640 },
    { name: "desktop-breakpoint", width: 901, height: 900 },
    { name: "tablet", width: 820, height: 900 },
    { name: "audit-768x900", width: 768, height: 900 },
    { name: "tablet-breakpoint", width: 761, height: 900 },
    { name: "mobile-breakpoint", width: 760, height: 900 },
    { name: "mobile", width: 390, height: 844 },
    { name: "mobile-small", width: 320, height: 720 },
  ];

  for (const size of sizes) {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.deviceScaleFactor ?? 1 });
    await page.addInitScript(mockTauri);
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.waitForSelector(".app-shell");
    await page.waitForSelector('.console-tabs [role="tab"]');
    for (const [index, label] of ["Logs", "Services", "Resources", "Détails"].entries()) {
      const tab = page.locator('.console-tabs [role="tab"]').nth(index);
      await tab.click();
      await page.waitForFunction(
        (tabIndex) => document.querySelectorAll('.console-tabs [role="tab"]')[tabIndex]?.getAttribute("aria-selected") === "true",
        index,
      );
    }
    await page.locator('.console-tabs [role="tab"]').first().click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    if (size.name === "mockup-size" && process.env.VISUAL_CONSOLE_FONT) {
      const fontFamily = JSON.stringify(process.env.VISUAL_CONSOLE_FONT);
      await page.addStyleTag({ content: `.console-output, .console-output * { font-family: ${fontFamily}, monospace !important; }` });
    }

    const screenshotPath = path.join(outputDirectory, `${size.name}.jpg`);
    await page.screenshot({ path: screenshotPath, type: "jpeg", quality: 55, fullPage: true });
    if (size.width <= 760) {
      await page.screenshot({ path: path.join(outputDirectory, `${size.name}-viewport.jpg`), type: "jpeg", quality: 70 });
      const navigation = page.locator(".sidebar-navigation");
      const navigationCanScroll = await navigation.evaluate((element) => element.scrollWidth > element.clientWidth);
      if (size.width <= 360 && navigationCanScroll) throw new Error(`La navigation devrait tenir sans défilement horizontal sur ${size.name}.`);
      if (size.width > 360 && navigationCanScroll) {
        await navigation.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
      }
      const lastNavigationItem = await page.locator(".sidebar-navigation > .nav-item, .sidebar-project-menu > summary").last().boundingBox();
      if (!lastNavigationItem || lastNavigationItem.x + lastNavigationItem.width > size.width + 1) throw new Error(`Le dernier élément de navigation n'est pas accessible sur ${size.name}.`);
      await navigation.evaluate((element) => { element.scrollLeft = 0; });
      await page.locator(".console-actions").scrollIntoViewIfNeeded();
      const consoleActionsReachable = await page.locator(".console-actions button").first().isVisible();
      if (!consoleActionsReachable) throw new Error(`Les commandes de console sont inaccessibles au défilement sur ${size.name}.`);
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    if (size.name === "mockup-size") {
      await page.screenshot({ path: path.join(outputDirectory, "workspace-clip.jpg"), type: "jpeg", quality: 18, clip: { x: 160, y: 200, width: 500, height: 300 } });
      await page.screenshot({ path: path.join(outputDirectory, "mockup-size-viewport.jpg"), type: "jpeg", quality: 65 });
      await page.screenshot({ path: path.join(outputDirectory, "mockup-preview.jpg"), type: "jpeg", quality: 25, scale: "css" });
      const png = await page.screenshot({ path: path.join(outputDirectory, "mockup-size.png"), type: "png" });
      const reference = await readFile(path.join(root, "tests/visual/approved-reference-full.png"));
      const comparison = await page.evaluate(async ({ referenceData, applicationData }) => {
        const load = (data, type) => new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = `data:image/${type};base64,${data}`; });
        const [ref, app] = await Promise.all([load(referenceData, "png"), load(applicationData, "png")]);
        const canvas = document.createElement("canvas"); canvas.width = ref.naturalWidth; canvas.height = ref.naturalHeight;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(ref, 0, 0);
        const referencePixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        context.clearRect(0, 0, canvas.width, canvas.height); context.drawImage(app, 0, 0, canvas.width, canvas.height);
        const applicationPixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let absoluteError = 0; let squaredError = 0; let channelCount = 0;
        for (let index = 0; index < referencePixels.length; index += 4) {
          for (let channel = 0; channel < 3; channel++) { const delta = Math.abs(referencePixels[index + channel] - applicationPixels[index + channel]); absoluteError += delta; squaredError += delta * delta; channelCount++; }
        }
        context.globalAlpha = 0.5; context.drawImage(app, 0, 0, canvas.width, canvas.height); context.globalAlpha = 1;
        return { width: canvas.width, height: canvas.height, meanAbsoluteError: absoluteError / channelCount, rootMeanSquareError: Math.sqrt(squaredError / channelCount), overlay: canvas.toDataURL("image/png").split(",")[1] };
      }, { referenceData: reference.toString("base64"), applicationData: png.toString("base64") });
      await writeFile(path.join(outputDirectory, "reference-overlay.png"), Buffer.from(comparison.overlay, "base64"));
      delete comparison.overlay;
      console.log(JSON.stringify({ referenceComparison: comparison }));
      if (assertReference && comparison.meanAbsoluteError > visualSpec.maxMeanAbsoluteError) {
        throw new Error(`Écart pixel moyen trop élevé : ${comparison.meanAbsoluteError.toFixed(2)} (maximum ${visualSpec.maxMeanAbsoluteError}).`);
      }
    }
    const details = await page.evaluate(() => ({
      title: document.title,
      viewport: { width: innerWidth, height: innerHeight, devicePixelRatio, visualViewportHeight: visualViewport?.height ?? null },
      document: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight },
      fitsViewport: document.documentElement.scrollHeight <= innerHeight,
      scrollContainers: [...document.querySelectorAll("html, body, app-root, .app-shell, .new-main, .new-content, app-project-workspace, .workspace-configuration, .services-panel, .compose-panel, .workspace-console, .console-output")].map((el) => { const r=el.getBoundingClientRect(); const style=getComputedStyle(el); return {selector: el.tagName.toLowerCase() + (typeof el.className === "string" && el.className ? "." + el.className.trim().replace(/\s+/g,".") : ""), top:Math.round(r.top),bottom:Math.round(r.bottom),height:Math.round(r.height),clientHeight:el.clientHeight,scrollHeight:el.scrollHeight,offsetHeight:el.offsetHeight,overflowY:style.overflowY,minHeight:style.minHeight,flexBasis:style.flexBasis,display:style.display,scrollbar:el.scrollHeight > el.clientHeight + 1}; }),
      layoutChain: (() => {
        const chain = [];
        let element = document.querySelector(".console-output");
        while (element) {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          chain.push({
            selector: element.tagName.toLowerCase() + (typeof element.className === "string" && element.className ? "." + element.className.trim().replace(/\s+/g, ".") : ""),
            rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) },
            clientHeight: element.clientHeight,
            scrollHeight: element.scrollHeight,
            offsetHeight: element.offsetHeight,
            overflowY: style.overflowY,
            minHeight: style.minHeight,
            flexBasis: style.flexBasis,
            display: style.display,
            position: style.position,
            boxSizing: style.boxSizing,
            marginBlock: style.marginBlock,
            paddingBlock: style.paddingBlock,
          });
          element = element.parentElement;
        }
        return chain;
      })(),
      projectVisible: document.querySelector(".project-title h1")?.textContent?.trim() === "Mon projet",
      referenceContent: {
        services: [...document.querySelectorAll(".service-choice .service-name")].map((node) => node.textContent.trim()),
        selectedServices: [...document.querySelectorAll(".service-choice")].filter((node) => node.querySelector("input")?.checked).map((node) => node.querySelector(".service-name")?.textContent.trim()),
        composeFiles: [...document.querySelectorAll(".compose-file-name")].map((node) => node.textContent.trim()),
        composeFilePaths: [...document.querySelectorAll(".compose-file-name")].map((node) => node.getAttribute("title")),
        selectedComposeFiles: document.querySelectorAll(".compose-file-choice.active").length,
        descriptions: document.querySelectorAll(".service-description").length,
        openApplicationEnabled: !document.querySelector(".open-app")?.hasAttribute("disabled"),
        readyLabel: getComputedStyle(document.querySelector(".sidebar-footer .connection-copy"), "::after").content.replaceAll('"', ""),
      dockerEngineText: document.querySelector(".sidebar-footer .connection-copy")?.innerText?.replace(/\s+/g, " ").trim() ?? "",
      appBuildInfoVisible: (() => { const el=document.querySelector(".app-build-info"); const r=el?.getBoundingClientRect(); return Boolean(r && r.width > 0 && r.height > 0 && getComputedStyle(el).display !== "none"); })(),
      appBuildInfoText: document.querySelector(".app-build-info")?.innerText?.replace(/\s+/g, " ").trim() ?? "",
      composeCliVersionVisible: (() => { const el=document.querySelector(".compose-cli-version"); const r=el?.getBoundingClientRect(); return Boolean(r && r.width > 0 && r.height > 0); })(),
      },
      projectHeading: document.querySelector(".project-title h1")?.textContent?.trim() ?? null,
      headerStatusVisible: (() => { const el = document.querySelector(".project-header > .status"); const rect = el?.getBoundingClientRect(); return Boolean(rect && rect.width > 0 && rect.height > 0 && getComputedStyle(el).display !== "none"); })(),
      environmentStatus: document.querySelector(".environment-status-banner strong")?.textContent?.trim() ?? null,
      consoleVisible: Boolean(document.querySelector(".action-console")),
      consoleActionsVisible: [...document.querySelectorAll(".console-actions button")].every((button) => {
        const rect = button.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.top >= 0 && rect.bottom <= innerHeight;
      }),
      statusBannerVisible: (() => {
        const banner = document.querySelector(".environment-status-banner");
        const rect = banner?.getBoundingClientRect();
        return Boolean(rect && rect.width > 0 && rect.height > 0);
      })(),
      statusBannerRunning: document.querySelector(".environment-status-banner")?.classList.contains("is-running") ?? false,
      panelsLayout: (() => {
        const services = document.querySelector(".services-panel")?.getBoundingClientRect();
        const compose = document.querySelector(".compose-panel")?.getBoundingClientRect();
        if (!services || !compose || services.width <= 0 || compose.width <= 0) return "missing";
        return Math.abs(services.top - compose.top) < 2 ? "side-by-side" : services.top < compose.top ? "stacked" : "unexpected";
      })(),
      consoleSurface: (() => {
        const surface = document.querySelector(".console-tab-content .console-output");
        const rect = surface?.getBoundingClientRect();
        const background = surface ? getComputedStyle(surface).backgroundColor : "transparent";
        const channels = background.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [];
        const luminance = channels.length === 3 ? (channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722) : 255;
        const line = surface?.querySelector(".activity-line");
        const lineStyle = line ? getComputedStyle(line) : null;
        const parts = ["timestamp", "source-label", "log-separator", "message"].map((selector) => {
          const element = line?.querySelector("." + selector);
          const box = element?.getBoundingClientRect();
          const style = element ? getComputedStyle(element) : null;
          return { selector, text: element?.textContent?.trim() ?? "", x: box ? box.x : null, width: box ? box.width : null, color: style?.color ?? null, flexBasis: style?.flexBasis ?? null };
        });
        return {
          visible: Boolean(rect && rect.width > 0 && rect.height > 0),
          background, luminance,
          messageColor: line?.querySelector(".message") ? getComputedStyle(line.querySelector(".message")).color : null,
          messageFont: line?.querySelector(".message") ? getComputedStyle(line.querySelector(".message")).font : null,
          lineGap: lineStyle?.gap ?? null,
          lineParts: parts,
          visibleLogLines: surface?.querySelectorAll(".log-line").length ?? 0,
          logRows: [...(surface?.querySelectorAll(".activity-line") ?? [])].map((element) => {
            const r=element.getBoundingClientRect(),s=getComputedStyle(element);
            return {y:r.y,height:r.height,top:s.top,paddingTop:s.paddingTop,paddingBottom:s.paddingBottom,marginTop:s.marginTop,marginBottom:s.marginBottom,lineHeight:s.lineHeight,transform:s.transform};
          }),
          actions: [...document.querySelectorAll(".console-actions button")].map((element) => {
            const box = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            return { text: element.textContent?.trim() ?? "", disabled: element.disabled, x: box.x, y: box.y, width: box.width, height: box.height, color: style.color, opacity: style.opacity };
          }),
          liveLabel: (() => { const element=document.querySelector(".console-actions .live-label"); const box=element?.getBoundingClientRect(); const style=element?getComputedStyle(element):null; return {text:element?.textContent?.trim()??"",x:box?.x??null,y:box?.y??null,color:style?.color??null}; })(),
        };
      })(),
      panelWidths: (() => { const a=document.querySelector(".services-panel")?.getBoundingClientRect(); const b=document.querySelector(".compose-panel")?.getBoundingClientRect(); return { services: Math.round(a?.width ?? 0), compose: Math.round(b?.width ?? 0), grid: getComputedStyle(document.querySelector(".workspace-configuration")).gridTemplateColumns }; })(),
      shellLayout: (() => { const sidebar=document.querySelector(".sidebar")?.getBoundingClientRect(); const main=document.querySelector(".new-main")?.getBoundingClientRect(); const active=document.querySelector(".sidebar-navigation > .nav-item.active"); const inactive=document.querySelector(".sidebar-project-menu > summary"); return { sidebar: sidebar ? {x:sidebar.x,y:sidebar.y,width:sidebar.width,height:sidebar.height} : null, main: main ? {x:main.x,y:main.y,width:main.width} : null, navigationVisible: [...document.querySelectorAll(".sidebar-navigation > .nav-item, .sidebar-project-menu > summary")].some(el => { const r=el.getBoundingClientRect(); return r.width>0 && r.height>0; }), navigationItems: [...document.querySelectorAll(".sidebar-navigation > .nav-item, .sidebar-project-menu > summary")].map(el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return {text:el.textContent.trim(),x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height,background:s.backgroundColor,padding:s.padding}; }), navigationStyles: { activeBackground: active ? getComputedStyle(active).backgroundColor : null, activeColor: active ? getComputedStyle(active).color : null, inactiveBackground: inactive ? getComputedStyle(inactive).backgroundColor : null, inactiveColor: inactive ? getComputedStyle(inactive).color : null } }; })(),
      visualMetrics: (() => {
        const box = (selector) => { const el=document.querySelector(selector); const r=el?.getBoundingClientRect(); return r ? {x:r.x,y:r.y,width:r.width,height:r.height} : null; };
        const color = (selector, property="backgroundColor") => { const el=document.querySelector(selector); return el ? getComputedStyle(el)[property] : null; };
        return {
          sidebar: box(".sidebar"), projectHeader: box(".project-header"), actionBar: box(".action-bar"),
          actionGroups: Object.fromEntries([".environment-actions", ".image-actions", ".maintenance-actions"].map(selector => {
            const group=document.querySelector(selector);
            const measure=(element)=>{if(!element)return null;const r=element.getBoundingClientRect();const s=getComputedStyle(element);return{x:r.x,y:r.y,width:r.width,height:r.height,color:s.color,background:s.backgroundColor,font:s.font,text:element.textContent.trim().replace(/\\s+/g," ")};};
            return [selector,{box:measure(group),label:measure(group?.querySelector(".action-group-label")),buttons:[...(group?.querySelectorAll(".action-group-buttons button")??[])].map(measure)}];
          })),
          statusBanner: box(".environment-status-banner"), configuration: box(".workspace-configuration"),
          console: box(".workspace-console"), consoleTabs: box(".console-tabs"),
          tabs: [...document.querySelectorAll(".console-tabs button")].map(element => {
            const measure=(selector)=>{const r=element.querySelector(selector)?.getBoundingClientRect();return r?{x:r.x,y:r.y,width:r.width,height:r.height}:null;};
            const r=element.getBoundingClientRect();
            return {text:element.textContent.trim(),x:r.x,y:r.y,width:r.width,height:r.height,active:element.classList.contains("active"),content:measure(".tab-button-content"),icon:measure("app-lucide-icon"),label:measure(".tab-label")};
          }),
          services: box(".services-panel"), serviceCard: box(".services-panel .services-card"), serviceHeading: box(".services-panel .card-heading"),
          serviceToolbar: box(".services-panel .selection-toolbar"),
          serviceRows: [...document.querySelectorAll(".services-panel .service-choice")].map(element => {
            const box = (selector) => { const r=element.querySelector(selector)?.getBoundingClientRect(); return r ? {x:r.x,y:r.y,width:r.width,height:r.height} : null; };
            const r=element.getBoundingClientRect();
            return {text:element.textContent.trim().replace(/\\s+/g," "),x:r.x,y:r.y,width:r.width,height:r.height,checkmark:box(".checkmark"),name:box(".service-name"),badge:box(".watch-badge"),description:box(".service-description")};
          }),
          compose: box(".compose-panel"), composeHeading: box(".compose-panel h2"),
          composeRows: [...document.querySelectorAll(".compose-file-choice")].map(element => {
            const measure=(selector)=>{const r=element.querySelector(selector)?.getBoundingClientRect();return r?{x:r.x,y:r.y,width:r.width,height:r.height}:null;};
            const r=element.getBoundingClientRect();
            return {text:element.textContent.trim().replace(/\\s+/g," "),x:r.x,y:r.y,width:r.width,height:r.height,order:measure(".compose-order"),file:measure(".compose-file-name"),badge:measure(".primary-file-badge"),drag:measure(".compose-drag-handle"),actions:measure(".file-order-actions")};
          }),
          composeManage: box(".manage-compose-selection"),
          workspace: box("app-project-workspace"), consoleOutput: box(".console-output"), composeManageButton: box(".manage-compose-selection"),
          colors: {
            sidebar: color(".sidebar"), console: color(".console-output"),
            primaryAction: color(".action-group.environment-actions button.primary"),
            statusBanner: color(".environment-status-banner")
          },
          projectHeaderStyle: (() => {
            const header=document.querySelector(".project-header");
            const open=header?.querySelector(".open-app");
            const hs=header?getComputedStyle(header):null;
            const os=open?getComputedStyle(open):null;
            return {background:hs?.backgroundColor??null,openApp:os?{background:os.backgroundColor,color:os.color,border:os.borderColor,opacity:os.opacity,disabled:open.disabled}:null};
          })()
        };
      })(),
      verticalLayout: Object.fromEntries([".project-header", ".action-bar", ".environment-status-banner", ".workspace-configuration", ".workspace-console", ".console-tabs", "app-logs-panel", ".console-header", ".source-filters", ".console-output"].map(selector => { const el=document.querySelector(selector); const r=el?.getBoundingClientRect(); return [selector, r ? {top:Math.round(r.top),bottom:Math.round(r.bottom),height:Math.round(r.height),display:getComputedStyle(el).display} : null]; })),
      overflowingElements: [...document.querySelectorAll("body *")]
        .map((element) => ({
          tag: element.tagName.toLowerCase(),
          className: typeof element.className === "string" ? element.className : "",
          right: Math.round(element.getBoundingClientRect().right),
          width: Math.round(element.getBoundingClientRect().width),
          parentClass: typeof element.parentElement?.className === "string" ? element.parentElement.className : "",
        }))
        .filter((element) => element.right > innerWidth + 1 && !element.parentClass.split(" ").some((name) => ["console-tabs", "sidebar-projects", "sidebar-navigation"].includes(name)))
        .slice(0, 8),
    }));
    console.log(JSON.stringify({ screenshot: screenshotPath, ...details, pageErrors }));
    if (!details.projectVisible) throw new Error(`Le projet de référence n'est pas affiché dans l'en-tête à ${size.name} (reçu : ${details.projectHeading ?? "aucun"}).`);
    if (size.name === "mockup-size") {
      const expectedServices = ["web", "api", "worker", "db"];
      const expectedSelectedServices = ["web", "api", "db"];
      const expectedComposeFiles = ["compose.yaml", "compose.override.yaml", "compose.dev.yaml"];
      const actual = details.referenceContent;
      const expectedComposePaths = expectedComposeFiles.map((name) => `C:/dev/mon-projet/${name}`);
      if (JSON.stringify(actual.services) !== JSON.stringify(expectedServices)
        || JSON.stringify(actual.selectedServices) !== JSON.stringify(expectedSelectedServices)
        || JSON.stringify(actual.composeFiles) !== JSON.stringify(expectedComposeFiles)
        || JSON.stringify(actual.composeFilePaths) !== JSON.stringify(expectedComposePaths)
        || actual.selectedComposeFiles !== 3 || actual.descriptions !== 4 || !actual.openApplicationEnabled) {
        throw new Error("Le contenu simulé ne correspond pas à la maquette : " + JSON.stringify(actual));
      }
    }
    if (size.name === "mockup-size" && details.headerStatusVisible) throw new Error("Le badge d'état dans l'en-tête ne doit pas être visible dans la maquette.");
    if (details.environmentStatus !== "Environnement arrêté") throw new Error(`L'état de référence attendu n'est pas affiché à ${size.name} (reçu : ${details.environmentStatus ?? "aucun"}).`);
    const expectedPanelsLayout = size.width <= 900 ? "stacked" : "side-by-side";
    if (!details.statusBannerVisible || (size.width > 760 && !details.consoleActionsVisible) || !details.consoleSurface.visible || (details.consoleSurface.luminance > 90) || details.panelsLayout !== expectedPanelsLayout) {
      throw new Error(`Disposition incorrecte à ${size.name} : bannière=${details.statusBannerVisible}/${details.statusBannerRunning}, console=${JSON.stringify(details.consoleSurface)}, panneaux=${details.panelsLayout} (attendu : ${expectedPanelsLayout}).`);
    }
    if (pageErrors.length > 0) throw new Error("Erreurs JavaScript à " + size.name + " : " + pageErrors.join("; "));
    if (size.name === "mockup-size" && assertReference) {
      const m = details.visualMetrics;
      const t = visualSpec.desktopTargets;
      const checks = [
        ["sidebarWidth", m.sidebar?.width, t.sidebarWidth],
        ["projectHeaderX", m.projectHeader?.x, t.projectHeaderX],
        ["projectHeaderY", m.projectHeader?.y, t.projectHeaderY],
        ["actionBarX", m.actionBar?.x, t.actionBarX],
        ["actionBarY", m.actionBar?.y, t.actionBarY],
        ["statusBannerY", m.statusBanner?.y, t.statusBannerY],
        ["configurationX", m.configuration?.x, t.configurationX],
        ["configurationY", m.configuration?.y, t.configurationY],
        ["consoleX", m.console?.x, t.consoleX],
        ["consoleY", m.console?.y, t.consoleY],
      ];
      const violations = checks.filter(([name, actual, target]) => actual === null || Math.abs(actual - target.value) > target.tolerance)
        .map(([name, actual, target]) => `${name}: mesuré=${actual === null ? "absent" : actual.toFixed(1)}, cible=${target.value} ± ${target.tolerance}`);
      const rgb = (value) => value?.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [];
      for (const [name, target] of Object.entries(visualSpec.colors)) {
        const actual = rgb(m.colors[name]);
        if (actual.length !== 3 || actual.some((channel, index) => Math.abs(channel - target.rgb[index]) > target.tolerance)) {
          violations.push(`couleur ${name}: mesurée=${m.colors[name]}, cible=rgb(${target.rgb.join(", ")}) ± ${target.tolerance}`);
        }
      }
      if (violations.length) throw new Error("Écarts à la maquette de référence :\n- " + violations.join("\n- "));
    }
    if (size.width > 900 && !details.fitsViewport) throw new Error("Le workspace dépasse la hauteur disponible à " + size.name + ".");
    if (size.width >= 1181 && size.height >= 560) {
      const sidebarRight = (details.shellLayout.sidebar?.x ?? 0) + (details.shellLayout.sidebar?.width ?? 0);
      const mainLeft = details.shellLayout.main?.x ?? 0;
      if (Math.abs(sidebarRight - mainLeft) > 1) throw new Error(`Un espace apparaît entre la sidebar et le contenu à ${size.name} : sidebarRight=${sidebarRight}px, mainLeft=${mainLeft}px.`);
      if (details.document.height > size.height || !details.fitsViewport) throw new Error(`Un scroll vertical global inutile subsiste à ${size.name} : document=${details.document.height}px, viewport=${size.height}px.`);
      if (!details.referenceContent.appBuildInfoVisible || !details.referenceContent.composeCliVersionVisible || !details.referenceContent.dockerEngineText.includes("Docker Engine") || !details.referenceContent.appBuildInfoText.includes("Compose Admin")) throw new Error(`Les informations Docker et version de l'application ne sont pas visibles dans la barre latérale à ${size.name} : ${JSON.stringify(details.referenceContent)}.`);
      const workspace = details.visualMetrics.workspace;
      const configuration = details.visualMetrics.configuration;
      const consolePanel = details.visualMetrics.console;
      const consoleOutput = details.visualMetrics.consoleOutput;
      if (!workspace || workspace.y + workspace.height < size.height - 70) throw new Error(`Le workspace ne remplit pas la hauteur disponible à ${size.name} : ${JSON.stringify(workspace)}.`);
      const minimumConfigurationHeight = size.height <= 700 ? 160 : size.height <= 900 ? 220 : 280;
      const minimumConsoleHeight = size.height <= 700 ? 200 : size.height <= 900 ? 260 : 300;
      const minimumConsoleOutputHeight = size.height <= 700 ? 150 : 200;
      if (!configuration || configuration.height < minimumConfigurationHeight || !consolePanel || consolePanel.height < minimumConsoleHeight || !consoleOutput || consoleOutput.height < minimumConsoleOutputHeight) throw new Error(`Les panneaux sont trop tassés dans une grande fenêtre à ${size.name} : ${JSON.stringify({configuration, consolePanel, consoleOutput})}.`);
      const unexpectedScroll = details.scrollContainers.filter((entry) => ["html", "body", "app-root", "div.app-shell.new-shell", "main.main-shell.new-main", "div.content.new-content", "app-project-workspace", "section.workspace-console"].includes(entry.selector) && entry.scrollbar);
      if (unexpectedScroll.length) throw new Error(`Un conteneur de page conserve un scroll à ${size.name} : ${JSON.stringify(unexpectedScroll)}.`);
      const workspaceBounds = details.visualMetrics.workspace;
      for (const [name, box] of Object.entries({
        projectHeader: details.visualMetrics.projectHeader,
        actionBar: details.visualMetrics.actionBar,
        statusBanner: details.visualMetrics.statusBanner,
        configuration,
        console: consolePanel,
      })) {
        if (!box || box.y < workspaceBounds.y - 1 || box.y + box.height > workspaceBounds.y + workspaceBounds.height + 1) {
          throw new Error(`Le panneau ${name} est coupé hors du workspace à ${size.name} : ${JSON.stringify({ workspaceBounds, box })}.`);
        }
      }
      const initialWindowScrollY = await page.evaluate(() => ({ window: window.scrollY, document: document.documentElement.scrollTop, body: document.body.scrollTop }));
      for (const y of [Math.round(size.height * 0.25), Math.round(size.height * 0.5), size.height - 8]) {
        await page.mouse.move(size.width - 8, y);
        await page.mouse.wheel(0, 900);
        await page.waitForTimeout(40);
      }
      const finalWindowScrollY = await page.evaluate(() => ({ window: window.scrollY, document: document.documentElement.scrollTop, body: document.body.scrollTop }));
      if (JSON.stringify(finalWindowScrollY) !== JSON.stringify(initialWindowScrollY)) throw new Error(`La molette fait encore défiler la page à ${size.name} : ${JSON.stringify(initialWindowScrollY)} → ${JSON.stringify(finalWindowScrollY)}.`);

      for (const selector of [".services-panel", ".compose-panel"]) {
        const panel = page.locator(selector);
        const dimensions = await panel.evaluate((element) => ({ clientHeight: element.clientHeight, scrollHeight: element.scrollHeight }));
        if (dimensions.scrollHeight > dimensions.clientHeight) {
          const bounds = await panel.boundingBox();
          if (!bounds) throw new Error(`Le panneau ${selector} n'a pas de zone visible à ${size.name}.`);
          await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
          await page.mouse.wheel(0, 500);
          await page.waitForTimeout(80);
          const scrollTop = await panel.evaluate((element) => element.scrollTop);
          if (scrollTop <= 0) throw new Error(`Le scroll interne de ${selector} ne répond pas à la molette à ${size.name}.`);
          await panel.evaluate((element) => { element.scrollTop = 0; });
        }
      }

      const consoleOutputLocator = page.locator(".console-output");
      await consoleOutputLocator.evaluate((element) => {
        element.replaceChildren(...Array.from({ length: 80 }, (_, index) => {
          const line = document.createElement("div");
          line.style.height = "24px";
          line.textContent = `[audit ${index}] ligne de log de test`;
          return line;
        }));
      });
      const consoleBounds = await consoleOutputLocator.boundingBox();
      if (!consoleBounds) throw new Error(`La console n'a pas de zone visible à ${size.name}.`);
      await page.mouse.move(consoleBounds.x + consoleBounds.width / 2, consoleBounds.y + consoleBounds.height / 2);
      await page.mouse.wheel(0, 700);
      await page.waitForTimeout(80);
      const consoleScrollTop = await consoleOutputLocator.evaluate((element) => element.scrollTop);
      if (consoleScrollTop <= 0) throw new Error(`Le scroll interne des logs ne répond pas à la molette à ${size.name}.`);
      const windowAfterPanelScroll = await page.evaluate(() => ({ window: window.scrollY, document: document.documentElement.scrollTop, body: document.body.scrollTop }));
      if (JSON.stringify(windowAfterPanelScroll) !== JSON.stringify(initialWindowScrollY)) throw new Error(`Le scroll interne fait également défiler la page à ${size.name} : ${JSON.stringify(windowAfterPanelScroll)}.`);

      if (size.width >= 1400) {
        const composeManageButton = details.visualMetrics.composeManageButton;
        if (!composeManageButton || !details.visualMetrics.compose || composeManageButton.width < details.visualMetrics.compose.width - 50) throw new Error(`Le bouton de gestion Compose n'utilise pas la largeur disponible à ${size.name} : ${JSON.stringify({composeManageButton, compose: details.visualMetrics.compose})}.`);
      }
      if (size.width >= 1400) {
        const consoleFontSize = Number.parseFloat(await page.locator(".console-output").evaluate((element) => getComputedStyle(element).fontSize));
        if (consoleFontSize < 12) throw new Error(`La typographie de la console est trop petite à ${size.name} : ${consoleFontSize}px.`);
      }
    }
    if (details.document.width > size.width) throw new Error("Débordement horizontal global à " + size.name + ".");
    if (size.width <= 760 && Math.abs((details.shellLayout.sidebar?.width ?? 0) - size.width) > 1) throw new Error("La navigation mobile ne s'étend pas sur toute la largeur à " + size.name + ".");
    if (size.width <= 760 && !details.shellLayout.navigationVisible) throw new Error("La navigation principale est masquée sur mobile à " + size.name + ".");
    if (size.width <= 760) {
      const nav = details.shellLayout.navigationStyles;
      if (nav.activeBackground !== "rgb(220, 233, 251)" || nav.activeColor !== "rgb(36, 94, 185)" || nav.inactiveBackground !== "rgba(0, 0, 0, 0)") {
        throw new Error(`Les styles de navigation mobile ne respectent pas la charte existante à ${size.name} : ${JSON.stringify(nav)}.`);
      }
      const navItems = details.shellLayout.navigationItems;
      if (size.width > 360 && navItems.some((item, index) => index > 0 && item.x < navItems[index - 1].right - 1)) {
        throw new Error(`Les éléments de navigation se chevauchent sur ${size.name} : ${JSON.stringify(navItems)}.`);
      }
    }
    if (size.width > 760 && size.width <= 900 && details.panelsLayout !== "stacked") throw new Error("Les panneaux devraient être empilés sur tablette à " + size.name + ".");
    if (size.width > 760 && size.width <= 900 && details.shellLayout.navigationItems.some((item) => item.x < 0 || item.width < 100)) throw new Error(`La navigation latérale est tronquée sur tablette à ${size.name} : ${JSON.stringify(details.shellLayout.navigationItems)}.`);
    if (details.overflowingElements.length > 0) throw new Error("Éléments débordant horizontalement à " + size.name + " : " + JSON.stringify(details.overflowingElements));

    // Exercise the real Angular controls at every viewport, not only their CSS layout.
    const projectsMenu = page.locator(".sidebar-project-menu");
    await projectsMenu.locator("summary").click();
    if (!(await projectsMenu.locator(".sidebar-projects").isVisible())) throw new Error(`Le menu Projets ne s'ouvre pas à ${size.name}.`);
    await projectsMenu.locator("summary").click();
    if (await projectsMenu.locator(".sidebar-projects").isVisible()) throw new Error(`Le menu Projets ne se referme pas à ${size.name}.`);

    const workerChoice = page.locator(".service-choice").filter({ hasText: "worker" });
    await workerChoice.click();
    if (!(await workerChoice.locator('input[type="checkbox"]').isChecked())) throw new Error(`La sélection d'un service ne fonctionne pas à ${size.name}.`);
    await workerChoice.click();
    if (await workerChoice.locator('input[type="checkbox"]').isChecked()) throw new Error(`La désélection d'un service ne fonctionne pas à ${size.name}.`);

    await page.getByRole("button", { name: "Tout désélectionner" }).click();
    await page.waitForFunction(() => document.querySelectorAll('.service-choice input:checked').length === 0);
    await page.getByRole("button", { name: "Tout sélectionner" }).click();
    await page.waitForFunction(() => document.querySelectorAll('.service-choice input:checked').length === 4);

    const secondComposeFile = page.locator(".compose-file-choice").filter({ hasText: "compose.override.yaml" });
    await secondComposeFile.getByRole("button", { name: "Monter le fichier" }).click();
    await page.waitForFunction(() => document.querySelector(".compose-file-choice .compose-file-name")?.textContent?.trim() === "compose.override.yaml");
    const reorderedFiles = await page.locator(".compose-file-choice .compose-file-name").allTextContents();
    if (reorderedFiles.slice(0, 2).join("|") !== "compose.override.yaml|compose.yaml") throw new Error(`Le réordonnancement Compose ne fonctionne pas à ${size.name} : ${reorderedFiles.join(", ")}.`);
    await page.locator(".compose-file-choice").filter({ hasText: "compose.override.yaml" }).getByRole("button", { name: "Descendre le fichier" }).click();
    await page.waitForFunction(() => document.querySelector(".compose-file-choice .compose-file-name")?.textContent?.trim() === "compose.yaml");
    const restoredFiles = await page.locator(".compose-file-choice .compose-file-name").allTextContents();
    if (restoredFiles.slice(0, 2).join("|") !== "compose.yaml|compose.override.yaml") throw new Error(`Le réordonnancement Compose inverse ne fonctionne pas à ${size.name}.`);

    const composeVisibility = page.locator(".manage-compose-selection");
    await composeVisibility.click();
    await page.waitForFunction(() => document.querySelector(".manage-compose-selection")?.getAttribute("aria-expanded") === "false");
    await composeVisibility.click();
    await page.waitForFunction(() => document.querySelector(".manage-compose-selection")?.getAttribute("aria-expanded") === "true");
    await page.close();
  }
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}
