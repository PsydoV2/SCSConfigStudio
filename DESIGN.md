# SCS Config Studio — Design System v3 "Night Shift Cluster"

Source of truth for the v3 redesign. Every renderer file follows this document.

## 1. Brief

**What it is:** a small Windows utility. It edits hidden `uset` lines in `config.cfg` for Euro Truck Simulator 2 and American Truck Simulator.

**Who uses it, and what each group wants:**
- **Casual players:** more traffic.
- **Map-mod players:** buffer fixes.
- **VR drivers:** supersampling.
- **Virtual photographers:** LOD and the dev camera.
- **Explorers:** the dev console and teleport.

**Typical session:** close the game, open the tool, change 1–3 values, save, launch the game, test, then come back and tweak.

**The UI must answer four questions at a glance:**
1. Which file am I editing, and is the game running?
2. What differs from vanilla?
3. What will be written when I press Save?
4. How do I get back to how it was?

**Primary job:** change a value safely and know exactly what happened.
**Not its job:** look like a SaaS dashboard.

## 2. Concept

A truck instrument cluster at night, in an inspector-style layout.

- **Calm, near-black glass.** White readouts.
- **Color means state, never decoration.** It works like dashboard telltales.
  - **Amber:** pending, changed but not saved yet. It is the only "loud" color and it means *you have unsaved changes here*.
  - **Teal:** differs from game default and is written to the file. This is the "mod active" telltale.
  - **Red:** fault or risk.
  - **Blue:** info.
- **Settings are manifest rows, not cards.** Label, plain hint, `cvar` key, control, readout.
- **The one bold element is the gauge control.** It is a segmented bar slider with tick marks for **default** (white notch) and **recommended** (teal notch), plus a large tabular readout in Barlow Condensed. Everything around it stays quiet.

### What we avoid on purpose
- Identical rounded cards with shadows. Gradient washes. Glassmorphism. Hazard stripes. Truck illustrations in the chrome.
- ALL-CAPS tracked eyebrows above every heading. Sentence case everywhere. The only exception is 2–4 letter telltale abbreviations like `ETS2`, `ATS`, `VR`, `GPU`.
- `→` appended to buttons. `A · B · C` meta strings. Monospace used as decoration. Mono is only for real config keys, file paths and `uset` lines.
- macOS traffic lights on Windows.
- Toasts that carry important state. Persistent state goes in banners or the status strip. Toasts only confirm and offer Undo.
- `window.confirm`. Use Undo, or the in-app `ConfirmDialog` with outcome-named buttons.

## 3. Tokens

The tokens are defined in `src/renderer/styles/tokens.css`. Always use the variables, never raw hex values.

### Dark theme (default, "night")

| Token | Hex | Use |
|---|---|---|
| `--c-bg` | `#0C1013` | window background (cab glass) |
| `--c-surface` | `#12171B` | rail, inspector, status strip |
| `--c-raised` | `#181E23` | row hover, inputs, popovers |
| `--c-overlay` | `#1F262C` | menus, palette, dialogs |
| `--c-line` | `#232B31` | hairlines |
| `--c-line-strong` | `#334049` | input borders, segment off-state |
| `--c-text` | `#E6EDF2` | primary text |
| `--c-text-2` | `#9AA7B1` | secondary text, hints |
| `--c-text-3` | `#808D97` | tertiary text (≥ 4.5:1 on bg and surface) |
| `--c-control-off` | `#5B6A75` | off-state fills: toggle track, unlit gauge segments (≥ 3:1) |
| `--c-amber` | `#FFB000` | pending / unsaved |
| `--c-teal` | `#2BD4C4` | modified from default, active in file, "ok" |
| `--c-red` | `#FF5A4E` | fault / risk |
| `--c-blue` | `#5BA8FF` | info, links |

### Light theme ("day", `[data-theme="light"]`)

A cool, daylight-cluster palette. It is not cream paper.

| Token | Hex |
|---|---|
| bg | `#EEF1F3` |
| surface | `#F7F9FA` |
| raised | `#FFFFFF` |
| overlay | `#FFFFFF` |
| line | `#D9DFE3` |
| line-strong | `#B9C3CA` |
| text | `#11171B` |
| text-2 | `#4E5B65` |
| text-3 | `#5F6B74` |
| control-off | `#7A8892` |
| amber | `#935800` for text, `#FFB000` for fills with dark text on top |
| teal | `#00796E` |
| red | `#C62F25` |
| blue | `#1C5FC4` |

### Type

Fonts are bundled offline through `@fontsource`.

| Role | Font | Spec |
|---|---|---|
| UI | Barlow | 400 / 500 / 600. Base 13px / 1.45. Labels 13.5px 500. Hints 12px 400 in `--c-text-2`. |
| Readouts and headings | Barlow Condensed | 500 / 600. Readout 22px 600 tabular-nums. Section headings 15px 600. Window title 13px 600. |
| Mono | JetBrains Mono | 400 / 500. 11.5px. Only for cvar keys, paths and diff lines. |

Always set `font-variant-numeric: tabular-nums` on any changing number.

### Space, radius, elevation and motion

- **Space scale (4px base):** 2, 4, 6, 8, 12, 16, 20, 24, 32. Vars `--s-1` … `--s-9`.
- **Radius:** `--r-xs: 3px` for segments and chips, `--r-sm: 5px` for inputs and buttons, `--r-md: 8px` for popovers and dialogs. Rows have no radius; they are a list.
- **Elevation:** only for floating layers (menus, palette, dialog, toast): `--shadow-float`. Nothing else casts a shadow.
- **Motion:** `--ease-out: cubic-bezier(.2,.8,.2,1)`, `--t-fast: 90ms`, `--t-med: 160ms`. Motion only responds to the user. The single orchestrated moment is the save confirmation: pending amber markers sweep to teal. Respect `prefers-reduced-motion`.
- **Focus:** `outline: 2px solid var(--c-focus); outline-offset: 2px` on `:focus-visible`. `--c-focus` is amber in dark and blue in light.

## 4. Layout (window 1180×760, min 900×600)

```
┌ TitleBar 40px ───────────────────────────────────────────────────────────────┐
│ [icon] SCS Config Studio   [ ETS2 | ATS ]   ......   [⌕ Search… Ctrl K]  – □ ✕ │
├ Banner (only when needed: game running / changed on disk / file not found) ──┤
├──────────────┬─────────────────────────────────────────┬─────────────────────┤
│ SectionRail  │ Toolbar: [filter: All | Changed from     │ Inspector 340px      │
│ 208px        │  default 4 | Unsaved 2]   [Preset ▾]     │ [Changes|Presets|    │
│ Traffic   4  │─────────────────────────────────────────│  Backups]            │
│ Graphics  1  │ Traffic ─────────────────────────────── │  Changes: diff list  │
│ Mirrors      │ ▌ Traffic density                 [===] │  g_traffic 1 → 3  ⟲  │
│ VR           │   More AI cars than the in-game…  3.0×  │  …                   │
│ Dev tools    │   g_traffic                             │  [Save 2 changes]    │
│ Camera…      │ ...                                     │                      │
│ ──────────── │                                         │                      │
│ file: …/ETS2 │                                         │                      │
├──────────────┴─────────────────────────────────────────┴─────────────────────┤
│ StatusStrip 28px: ● ETS2 not running   config.cfg   2 unsaved   Backup 2 h ago │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Main list:** one scrolling list grouped by sections. The rail is a scroll-spy table of contents. It is not a tab switcher, so all settings stay one scroll away.
- **Rows** are left aligned and sit on a 12-column inner grid: `[marker 3px][label+hint+key 1fr][impact chips auto][control 280px][reset 28px]`. Minimum height 64px. Clicking the row background expands the details: full description, warnings, linked settings, "since game version", default and recommended values, and the raw `uset` line.
- **Row markers** (left 3px bar):
  - amber: unsaved
  - teal: differs from default and saved
  - none: vanilla
- **Inspector:** collapsible with `Ctrl+I`. It auto-collapses below 1100px into a slide-over.
- **Narrow windows:** below 1000px the rail collapses to icons.

## 5. Interaction model

- **Staged edits.** Nothing touches disk until you save.
  - The Save button (Inspector, Changes tab, and `Ctrl+S`) is labelled "Save N changes".
  - When saving, it shows the diff count. After a successful save the toast reads "Saved 2 changes to config.cfg — backup created" with "Show backup".
- **Undo/redo.** `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` work across all staged edits, and also across preset application and reset-all.
- **Reset per row** sets the game default, so it is staged too. "Discard changes" reverts to what is on disk.
- **Game running.** A persistent amber banner reads "Euro Truck Simulator 2 is running. It rewrites config.cfg when it closes, so your changes would be lost." The banner offers two actions: Close the game first / Save anyway. While the game is running, Save is guarded: the backend returns `GAME_RUNNING`, and the UI then offers "Save anyway" (force).
- **File changed on disk** (watcher):
  - with nothing pending: reload silently and show the toast "config.cfg changed outside the app — reloaded".
  - with changes pending: show a banner with "Reload and discard mine" / "Keep my changes".
- **File not found.** Full-pane state: the path we checked, a "Locate config.cfg…" button (pickPath), "Launch the game once to create it", and the other game's status.
- **Presets.**
  - **Built-in:** Vanilla, Recommended, Busy roads, Photo mode, VR comfort, Dev explorer.
  - **User presets:** "Save current as preset…" stores them in localStorage, per app, not per game.
  - Applying a preset only stages it; the preview shows the diff count first.
  - Share a preset by copying it as `uset` lines text; import works by pasting that text.
- **Backups.**
  - A timeline grouped by day, with time, the number of differences from the current values, and an expandable diff.
  - Restore stages nothing: it writes the file immediately. The backend backs up the current file first, so a restore is itself undoable via the newest backup.
  - Restore uses a `ConfirmDialog`: "Restore backup from 14:32" with the buttons "Restore backup" and "Cancel".
- **Command palette (`Ctrl+K`).**
  - Searches settings by label, key and hint. Selecting a result scrolls to it, flashes the row and focuses its control.
  - Actions: save, discard, undo, apply preset X, switch game, open config folder, launch game, toggle theme, toggle inspector.
- **Shortcuts:**
  - `Ctrl+S` save
  - `Ctrl+Z` / `Ctrl+Y` undo / redo
  - `Ctrl+K` or `Ctrl+F` palette
  - `Ctrl+1` / `Ctrl+2` switch game
  - `Ctrl+I` toggle inspector
  - `Ctrl+R` reload from disk (asks first if dirty)
  - `Ctrl` `+` / `Ctrl` `-` / `Ctrl+0` and Ctrl + mouse wheel: interface size, 80–200 % in steps (80, 90, 100, 110, 125, 140, 150, 175, 200). Owned by main (`zoomService`), saved as `settings.zoom`, shown and adjustable in the status strip (`− 100 % +`; clicking the percentage resets).
  - Shortcuts appear in tooltips and in the palette.
- **Linked settings.**
  - `g_fps` only shows when `g_minicon` is on, and `g_console` needs `g_developer`.
  - Inline hint: "Needs Developer mode — turn on". The "turn on" link stages the dependency.

## 6. Voice

- Use the players' words: Traffic, Mirrors, Dev console, Photo mode, Map-mod fixes.
- Active verbs, sentence case, no exclamation marks, no apologies.
- **Errors** say what happened and what to do next, e.g. "Couldn't write config.cfg: the file is read-only. Remove the read-only flag and try again."
- **Footer disclaimer** (About dialog and README): "Unofficial tool. Not affiliated with SCS Software. Euro Truck Simulator 2 and American Truck Simulator are trademarks of SCS Software."

## 7. Calm rules (v3.1, after "feels restless and cluttered")

Every piece of information appears in exactly one place, and details show on demand.

- **One main view.** The list is the app. The inspector is closed by default and opens on demand (Review, Presets, Backups, `Ctrl+I`).
- **Unsaved state lives in two places only:** the amber row marker and the save bar. The save bar appears at the bottom of the list only when there are edits:
  `● 3 unsaved changes   Review   Discard        [Save 3 changes  Ctrl S]`
  It hides while the inspector is open, because the inspector has its own Save.
- **Collapsed rows:**
  - Show two lines at most: label, and a one-line hint.
  - Show the control and readout on the right.
  - The cvar key, impact meters, min/max values, default/recommended and the raw `uset` line move to the expanded details. Search still matches them.
- **"was X"** shows only for unsaved rows, as small text under the readout, next to the value it belongs to.
- **Gauge at rest:**
  - At most 12 segments.
  - The default and recommended ticks only appear on hover or focus, or while dragging.
  - No risk tint on unlit segments. Lit segments turn red only once the value is actually risky, with the one-line risk message.
  - Rows at their game default use a receding tone, so changed rows (teal or amber) are the only things that stand out.
- **Reset per row** is visible only on hover or focus (it stays keyboard reachable).
- **Chrome:**
  - Section headers show the name only.
  - The rail shows only an amber dot for unsaved edits, with no counts.
  - The toolbar holds search, the filter and Presets.
  - The status strip shows the game process, problems only (file missing or unreadable, or the status can't be checked), and zoom.
- **Color budget:** on a calm screen, the only saturated color is the brand mark. Amber appears only when something is unsaved.

## 8. File ownership (v3 swarm)

| Area | Owner | Paths |
|---|---|---|
| Foundation | lead | `DESIGN.md`, `styles/tokens.css`, `styles/base.css`, `state/**`, `components/ui/**` |
| Backend | backend agent | `src-tauri/src/**`, `src/renderer/lib/**`, `src/shared/types.ts` (IPC types) |
| Param data | data agent | `src/constants/parameters.ts`, `src/constants/presets.ts`, `ParameterDef` block in `src/shared/types.ts` |
| Shell | shell agent | `App.tsx`, `main.tsx`, `index.html`, `components/shell/**`, `styles/shell.css` |
| Settings rows | settings agent | `components/settings/**`, `styles/settings.css` |
| Inspector / feedback | inspector agent | `components/inspector/**`, `components/feedback/**`, `styles/inspector.css`, `styles/feedback.css` |
| Brand | brand agent | `src-tauri/icons/**`, `src-tauri/installer/**`, `scripts/**`, `docs/brand/**`, `README.md` |

Each component area has its own CSS file, imported from its component's entry file. Use BEM-ish class prefixes per area: `sh-` (shell), `st-` (settings), `in-` (inspector), `fb-` (feedback), `ui-` (primitives).
