// Headless browser driver for the Revenge client. Reads one command per line from stdin.
// Usage: bun .claude/skills/run-revenge/driver.ts <outDir> < commands
// Commands:
//   open [url]                 load the app (default APP_URL) and report the quickloads response
//   wait <text>                wait until text is visible (quickload buttons count: they repeat filenames)
//   loaded <filename>          wait until that file is the one shown and its analysis has finished
//   click <selector>           Playwright selector, e.g. text=HEX DUMP or button:has-text("WARRIOR")
//   pick <path>                choose a file through the drop zone's file picker
//   drop <path>                drag-and-drop a file onto the drop zone
//   text <selector>            print the element's text
//   shot <name>                full-page screenshot to <outDir>/<name>.png
//   shot-el <selector> <name>  screenshot of one element
//   errors                     print browser console errors, deduplicated, with counts
// Blank lines and lines starting with # are ignored.
import {chromium} from "playwright-core@1.65.2";
import {basename} from "path";
import {readFileSync} from "fs";

const APP_URL = "http://localhost:5173/";
const QUICKLOADS_PATH = "/api/quickloads";
const DROP_ZONE = ".dropZoneActual";
const FILE_CONTENTS = ".contents";
const SPINNER = ".MuiCircularProgress-root";
const TIMEOUT_MS = 15_000;
const VIEWPORT = {width: 1400, height: 900};
// finishes CSS transitions such as MUI's menu fade-in, so screenshots show the end state
const SHOT_OPTIONS = {animations: "disabled" as const};

const outDir = process.argv[2] ?? `${process.env.TMPDIR ?? "/tmp"}/revenge-run`;
const browser = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {channel: "chrome"});
const page = await (await browser.newContext({viewport: VIEWPORT})).newPage();
page.setDefaultTimeout(TIMEOUT_MS);
const errors = new Map<string, number>();
const recordError = (e: string) => errors.set(e.split("\n")[0], (errors.get(e.split("\n")[0]) ?? 0) + 1);
page.on("console", m => m.type() === "error" && recordError(m.text()));
page.on("pageerror", e => recordError(String(e)));

const commands: Record<string, (arg: string) => Promise<unknown>> = {
  open: async url => {
    const quickloads = page.waitForResponse(r => r.url().endsWith(QUICKLOADS_PATH));
    await page.goto(url || APP_URL);
    const r = await quickloads;
    const body = await r.json();
    return `quickloads ${r.status()} ${Object.entries(body).map(([k, v]) => `${k}:${(v as unknown[]).length}`).join(" ")}`;
  },
  wait: text => page.getByText(text).first().waitFor(),
  loaded: async name => {
    await page.waitForFunction(n => [...document.querySelectorAll("p")]
        .some(p => p.textContent === n && p.nextElementSibling?.textContent?.endsWith(" bytes")), name);
    await page.locator(`${FILE_CONTENTS} ${SPINNER}`).waitFor({state: "detached"});
  },
  click: sel => page.locator(sel).first().click(),
  pick: async path => {
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator(DROP_ZONE).click()]);
    await chooser.setFiles(path);
  },
  drop: async path => {
    const bytes = [...readFileSync(path)];
    const dt = await page.evaluateHandle(([b, name]) => {
      const d = new DataTransfer();
      d.items.add(new File([new Uint8Array(b as number[])], name as string));
      return d;
    }, [bytes, basename(path)]);
    await page.locator(DROP_ZONE).dispatchEvent("dragover", {dataTransfer: dt});
    await page.locator(DROP_ZONE).dispatchEvent("drop", {dataTransfer: dt});
  },
  text: sel => page.locator(sel).first().textContent(),
  shot: async name => {
    await page.screenshot({path: `${outDir}/${name}.png`, ...SHOT_OPTIONS});
    return `${outDir}/${name}.png`;
  },
  "shot-el": async arg => {
    const split = arg.lastIndexOf(" ");
    const path = `${outDir}/${arg.slice(split + 1)}.png`;
    await page.locator(arg.slice(0, split)).first().screenshot({path, ...SHOT_OPTIONS});
    return path;
  },
  errors: async () => errors.size ? [...errors].map(([e, n]) => `${n}x ${e}`).join("\n") : "none",
};

let failed = false;
for (const line of (await Bun.stdin.text()).split("\n").map(l => l.trim())) {
  if (failed || !line || line.startsWith("#")) continue;
  const space = line.indexOf(" ");
  const [cmd, arg] = space === -1 ? [line, ""] : [line.slice(0, space), line.slice(space + 1)];
  const run = commands[cmd];
  try {
    if (!run) throw new Error(`unknown command: ${cmd}`);
    const result = await run(arg);
    console.log(`ok   ${line}${result ? `\n     ${String(result).replaceAll("\n", "\n     ")}` : ""}`);
  } catch (e) {
    console.log(`FAIL ${line}\n     ${String(e).split("\n")[0]}`);
    await page.screenshot({path: `${outDir}/failure.png`}).catch(() => undefined);
    failed = true;
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
