// Computed-style snapshot of the whole UI, used to prove that a styling refactor changes nothing.
//
//   bun scripts/style-snapshot.mjs --out /tmp/before.json     capture (starts `ng serve` on its own port)
//   bun scripts/style-snapshot.mjs --compare a.json b.json    diff two captures
//
// For every scenario (state x viewport x console tab) every element is recorded with its bounding box and a
// curated list of computed properties. Tauri is mocked (scripts/tauri-mock.mjs); no Docker is involved.
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { mockTauri } from "./tauri-mock.mjs";

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1]; };

const PROPS = [
  "display", "position", "top", "right", "bottom", "left", "z-index", "float", "box-sizing",
  "width", "height", "min-width", "min-height", "max-width", "max-height",
  "margin-top", "margin-right", "margin-bottom", "margin-left",
  "padding-top", "padding-right", "padding-bottom", "padding-left",
  "border-top-width", "border-right-width", "border-bottom-width", "border-left-width",
  "border-top-style", "border-right-style", "border-bottom-style", "border-left-style",
  "border-top-color", "border-right-color", "border-bottom-color", "border-left-color",
  "border-top-left-radius", "border-top-right-radius", "border-bottom-left-radius", "border-bottom-right-radius",
  "background-color", "background-image", "background-size", "background-position", "color", "opacity",
  "box-shadow", "outline-width", "outline-style", "outline-color", "outline-offset", "transform", "filter",
  "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing", "text-transform",
  "text-align", "text-decoration-line", "text-overflow", "white-space", "word-break", "overflow-wrap", "vertical-align",
  "overflow-x", "overflow-y", "visibility", "cursor", "pointer-events", "user-select", "content",
  "flex-direction", "flex-wrap", "flex-grow", "flex-shrink", "flex-basis", "align-items", "align-self", "align-content",
  "justify-content", "justify-items", "justify-self", "order", "row-gap", "column-gap",
  "grid-template-columns", "grid-template-rows", "grid-auto-flow", "grid-column-start", "grid-column-end",
  "grid-row-start", "grid-row-end", "list-style-type", "appearance", "accent-color", "scroll-snap-type",
  "fill", "stroke", "stroke-width",
];

const WIDE = [
  [320, 720], [360, 640], [390, 844], [760, 900], [761, 900], [820, 900], [900, 900], [901, 900], [960, 640], [980, 680],
  [1008, 630], [1024, 700], [1024, 768], [1180, 600], [1181, 560], [1181, 700], [1280, 640], [1280, 820], [1331, 691],
  [1399, 800], [1400, 800], [1440, 900], [1664, 864], [1920, 1080],
];
const FEW = [[390, 844], [820, 900], [1008, 630], [1280, 820], [1920, 1080]];

const SCENARIOS = [
  { name: "stopped", options: {}, sizes: WIDE, tabs: true, sidebar: true },
  { name: "running", options: { status: "running" }, sizes: FEW, tabs: true },
  { name: "update", options: { update: true }, sizes: FEW },
  { name: "empty", options: { noProjects: true }, sizes: FEW, sidebar: true },
  { name: "inaccessible", options: { accessible: false }, sizes: FEW },
  { name: "docker-down", options: { docker: "down" }, sizes: FEW },
  { name: "notice", options: { noProjects: true, pickDirectory: "C:/dev/x" }, sizes: FEW, click: ".welcome-button" },
  // Forced pseudo-classes (hover / focus / disabled) on every interactive element.
  { name: "stopped-pseudo", options: {}, sizes: [[1280, 820], [1008, 630], [390, 844]], tabs: true, pseudo: true },
  { name: "running-pseudo", options: { status: "running" }, sizes: [[1280, 820]], pseudo: true },
  { name: "update-pseudo", options: { update: true }, sizes: [[1280, 820]], pseudo: true },
  { name: "empty-pseudo", options: { noProjects: true }, sizes: [[1280, 820]], pseudo: true },
  { name: "docker-down-pseudo", options: { docker: "down" }, sizes: [[1280, 820]], pseudo: true },
];

const INTERACTIVE = 'button, a, summary, input, select, textarea, [role="tab"], [tabindex]';

async function capture(out) {
  const port = Number(process.env.STYLE_SNAPSHOT_PORT ?? 4174);
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn("bun", ["run", "start", "--", "--host", "127.0.0.1", "--port", String(port)], { stdio: "ignore" });
  try {
    for (let attempt = 0; ; attempt++) {
      if (attempt > 120) throw new Error("Angular server did not become ready.");
      try { if ((await fetch(baseUrl)).ok) break; } catch {}
      await delay(500);
    }
    const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
    const result = { props: PROPS, signatures: [], scenarios: {} };
    const signatureIds = new Map();

    const snapshot = (page) => page.evaluate((props) => {
      const rows = [];
      // `display: contents` hosts take no part in layout: they are transparent so that extracting a
      // component (which adds such a host) does not change the snapshot.
      const logicalChildren = (element) => Array.from(element.children).flatMap((child) => {
        if (["SCRIPT", "STYLE", "LINK", "META", "TITLE"].includes(child.tagName)) return [];
        return getComputedStyle(child).display === "contents" ? logicalChildren(child) : [child];
      });
      const walk = (element, path) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        const klass = typeof element.className === "string" && element.className ? "." + element.className.trim().split(/\s+/).join(".") : "";
        rows.push([
          path + ">" + element.tagName.toLowerCase() + klass,
          [rect.x, rect.y, rect.width, rect.height].map((value) => Math.round(value * 100) / 100).join(","),
          props.map((name) => style.getPropertyValue(name)).join("|"),
        ]);
        // The inner shapes of an icon come from the icon set (not from our styles): only its box is compared.
        if (element.tagName.toLowerCase() === "svg" && element.closest("app-lucide-icon")) return;
        logicalChildren(element).forEach((child, index) => walk(child, path + ">" + element.tagName.toLowerCase() + "[" + index + "]"));
      };
      walk(document.body, "");
      return rows;
    }, PROPS);

    for (const scenario of SCENARIOS) {
      for (const [width, height] of scenario.sizes) {
        const page = await browser.newPage({ viewport: { width, height } });
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.addInitScript(mockTauri, scenario.options);
        await page.goto(baseUrl, { waitUntil: "networkidle" });
        await page.waitForSelector(".app-shell");
        await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}" });
        if (scenario.click) { await page.click(scenario.click); await page.waitForTimeout(300); }
        await page.waitForTimeout(500);
        const record = async (label) => {
          await page.evaluate(() => window.scrollTo(0, 0));
          const rows = await snapshot(page);
          result.scenarios[`${scenario.name}@${width}x${height}:${label}`] = rows.map(([key, rect, signature]) => {
            let id = signatureIds.get(signature);
            if (id === undefined) { id = result.signatures.length; result.signatures.push(signature); signatureIds.set(signature, id); }
            return [key, rect, id];
          });
        };
        if (scenario.pseudo) {
          await page.evaluate(() => { const menu = document.querySelector(".sidebar-project-menu"); if (menu) menu.open = true; });
          const cdp = await page.context().newCDPSession(page);
          const forceAll = async (classes) => {
            await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
            const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
            const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: INTERACTIVE });
            for (const nodeId of nodeIds) await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: classes });
            return nodeIds;
          };
          const tabs = page.locator('.console-tabs [role="tab"]');
          const tabCount = scenario.tabs ? await tabs.count() : 0;
          for (let tab = -1; tab < tabCount; tab++) {
            if (tab >= 0) { await tabs.nth(tab).click(); await page.waitForTimeout(150); }
            const prefix = tab >= 0 ? `tab${tab}-` : "";
            for (const [label, classes] of [["hover", ["hover"]], ["focus", ["focus", "focus-visible", "focus-within"]], ["active", ["active", "hover"]]]) {
              await forceAll(classes);
              await record(prefix + label);
              await forceAll([]);
            }
          }
          await page.evaluate((selector) => document.querySelectorAll(selector).forEach((element) => { if ("disabled" in element) element.disabled = true; }), INTERACTIVE);
          await record("disabled");
          await page.close();
          continue;
        }
        await record("default");
        if (scenario.sidebar) {
          await page.evaluate(() => { const menu = document.querySelector(".sidebar-project-menu"); if (menu) menu.open = true; });
          await page.waitForTimeout(100);
          await record("sidebar-open");
        }
        if (scenario.tabs) {
          const tabs = page.locator('.console-tabs [role="tab"]');
          for (let index = 0; index < (await tabs.count()); index++) {
            await tabs.nth(index).click();
            await page.waitForTimeout(150);
            await record(`tab${index}`);
          }
        }
        if (errors.length) result.scenarios[`${scenario.name}@${width}x${height}:errors`] = errors;
        await page.close();
      }
    }
    await browser.close();
    await writeFile(out, JSON.stringify(result));
    console.log(`Snapshot written to ${out}: ${Object.keys(result.scenarios).length} scenarios, ${result.signatures.length} unique style signatures.`);
  } finally {
    server.kill();
  }
}

async function compare(fileA, fileB) {
  const [a, b] = await Promise.all([fileA, fileB].map(async (file) => JSON.parse(await readFile(file, "utf8"))));
  const limit = Number(flag("--limit") ?? 25);
  const detail = new Map();
  let differing = 0, scenarios = 0, shown = 0;
  for (const name of Object.keys(a.scenarios)) {
    scenarios++;
    const rowsA = a.scenarios[name], rowsB = b.scenarios[name];
    if (!rowsB) { console.log(`MISSING in B: ${name}`); differing++; continue; }
    if (name.endsWith(":errors")) { if (JSON.stringify(rowsA) !== JSON.stringify(rowsB)) { console.log(`ERRORS differ in ${name}`); differing++; } continue; }
    if (rowsA.length !== rowsB.length) { console.log(`DOM size differs in ${name}: ${rowsA.length} vs ${rowsB.length}`); differing++; continue; }
    let scenarioDiffs = 0;
    for (let index = 0; index < rowsA.length; index++) {
      const [key, rectA, idA] = rowsA[index], [keyB, rectB, idB] = rowsB[index];
      const sameStyle = a.signatures[idA] === b.signatures[idB];
      if (key === keyB && rectA === rectB && sameStyle) continue;
      scenarioDiffs++;
      const dedupe = `${key}|${rectA === rectB}|${sameStyle ? "" : a.signatures[idA] + "->" + b.signatures[idB]}`;
      if (shown < limit && !detail.has(dedupe)) {
        detail.set(dedupe, true); shown++;
        const changed = [];
        if (key !== keyB) changed.push(`key ${keyB}`);
        if (rectA !== rectB) changed.push(`rect ${rectA} -> ${rectB}`);
        if (!sameStyle) {
          const va = a.signatures[idA].split("|"), vb = b.signatures[idB].split("|");
          a.props.forEach((prop, i) => { if (va[i] !== vb[i]) changed.push(`${prop}: ${va[i]} -> ${vb[i]}`); });
        }
        console.log(`[${name}] ${key}\n    ${changed.join("\n    ")}`);
      }
    }
    if (scenarioDiffs) differing++;
  }
  console.log(`\n${differing} of ${scenarios} scenarios differ.`);
  process.exit(differing ? 1 : 0);
}

if (flag("--compare") !== undefined) await compare(flag("--compare"), args[args.indexOf("--compare") + 2]);
else await capture(flag("--out") ?? "style-snapshot.json");
