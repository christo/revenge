---
name: run-revenge
description: Start, run, build, test and drive the Revenge web app (Vite client on 5173 + Bun API server on 3001). Use when asked to run Revenge, start the dev servers, load a binary in the UI, check a UI change in a browser, take a screenshot, or run the client/server tests.
---

Revenge is a Vite/React client backed by a Bun/Express API server. Agents
drive it headless: start both dev servers, then pipe commands to
`.claude/skills/run-revenge/driver.ts`, a small Playwright command
interpreter that loads files, clicks, and takes screenshots.

All paths are relative to the repo root. Verified on macOS (arm64) with Bun 1.4.4
and Google Chrome installed. It has not been tried on Linux.

## Setup

```bash
(cd server && bun install) && (cd client && bun install)
```

The driver needs no install step. It imports `playwright-core@1.65.2` by
version, and Bun installs it automatically the first time it runs, because
there is no `node_modules` above `.claude/`. The browser is the installed
Google Chrome (`channel: "chrome"`). To use another Chromium, set
`CHROME=/path/to/binary`.

## Run (agent path)

Start both servers as background tasks: they run until killed.

```bash
cd server && bun dev     # API on :3001, serves /api/quickloads from server/data/preload
cd client && bun dev     # Vite on :5173, proxies /api to :3001
```

Wait until both respond:

```bash
timeout 60 bash -c 'until curl -sf localhost:3001/api/quickloads >/dev/null && curl -sf localhost:5173 >/dev/null; do sleep 1; done' && echo up
```

Drive the app from the repo root. The first argument is the screenshot
directory, which must already exist:

```bash
OUT=$TMPDIR/revenge-run && mkdir -p $OUT && bun .claude/skills/run-revenge/driver.ts $OUT <<'EOF'
open
click button:has-text("GRIDRUNNER")
loaded Gridrunner.prg
click text=DISASSEMBLY
shot disassembly
pick client/data/Killer Comet.prg
loaded Killer Comet.prg
click text=HEX DUMP
shot hexdump
drop server/data/preload/vic20/warrior.prg
loaded warrior.prg
shot-el .dropZoneActual dropzone
errors
EOF
```

Each command prints `ok` or `FAIL`. The first `FAIL` stops the script,
writes `$OUT/failure.png` and exits with code 1. Always **look at** the
screenshots: an `ok` only means the command ran.

| command | what it does |
|---|---|
| `open [url]` | loads the app and prints the quickloads status and counts, e.g. `quickloads 200 VIC20:9 C64:8` |
| `loaded <filename>` | waits until that file's title is shown and its analysis spinner has gone. Use this to confirm a file loaded |
| `wait <text>` | waits until the text is visible |
| `click <selector>` | clicks a Playwright selector: `text=HEX DUMP`, `button:has-text("WARRIOR")` |
| `pick <path>` | picks a file through the drop zone's file picker |
| `drop <path>` | drags and drops a file onto the drop zone (simulated events) |
| `text <selector>` | prints the element's text |
| `shot <name>` / `shot-el <selector> <name>` | screenshot of the page or of one element, saved as `$OUT/<name>.png` |
| `errors` | browser console errors, deduplicated, with counts |

Stop both servers:

```bash
lsof -ti:5173,3001 -sTCP:LISTEN | xargs kill
```

## Run (human path)

Run `bun dev` in `server/` and in `client/`, each in its own shell, then
open http://localhost:5173/.

## Test

```bash
cd client && bun run lint && bun run test && bun run build
cd server && bun run lint && bun run compile && bun run test
```

Changes to the shared analysis code (`server/src/common`) are tested under
`server/test/`. Run a single file with `cd server && bun test test/common/machine/sim/Tracer.test.ts`.

## Gotchas

- **`wait <filename>` succeeds before the file has loaded.** Each quickload
  button contains the same filename (shown in capitals by CSS), so
  `wait` matches the button. Use `loaded <filename>`, which matches the
  title next to "N bytes" exactly, including case.
- **Clicking the quickload for the file already shown does nothing.** It
  passes the same file object, so React doesn't re-render and the selected
  tab stays. Another file, or a `pick` or `drop`, starts on the first tab.
- **Console errors from small files are existing behaviour.** Loading a
  file of a few bytes logs `file is too small to be a valid basic program`
  dozens of times: the BASIC sniffers throw repeatedly within one sniffing pass. The page
  still shows the file as "unknown" with a hex dump. Don't count these as
  a regression.
- **`pick` ignores the file picker's extension filter.** Playwright's file
  chooser can set any file, which is how to test rejection: pick a `.txt`,
  then `wait unsupported file type`.
- **`drop` uses simulated events.** It runs the React drag/drop handlers,
  not a real drag from Finder.
- **`wait` succeeds before a menu has finished fading in.** Playwright
  counts an element at opacity 0 as visible. `shot` and `shot-el` take
  screenshots with animations disabled, so they show the end state.
- **`click button:has-text(...)` ignores case,** so
  `has-text("GRIDRUNNER")` matches the quickload button whatever case the
  filename has.

## Troubleshooting

- **The Playwright browser revision is missing from
  `~/Library/Caches/ms-playwright`:** `playwright-core` 1.65.2 expects
  Chromium revision 1255, and the cache here only had 1243. That's why
  the driver uses the installed Chrome instead. Don't run
  `playwright install`, which downloads a browser; set `CHROME` if Chrome
  isn't installed.
- **Background `bun dev` tasks report "failed, exit code 143":** this is
  the SIGTERM from the `lsof … | xargs kill` stop command. It's normal.
- **The editor shows type errors in `driver.ts`** (`Cannot find module
  'playwright-core@1.65.2'`, `process`): the driver is outside both
  packages' `tsconfig`s. Bun runs it fine, and lint and build don't
  include it.
