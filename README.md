<p align="center">
  <img src="docs/brand/banner.png" alt="SCS Config Studio: tune what the game menu hides" width="100%" />
</p>

SCS Config Studio is a small desktop app that edits the hidden settings in the `config.cfg` of Euro Truck Simulator 2 and American Truck Simulator, with a review step before every save and a backup after it.

> Unofficial tool. Not affiliated with SCS Software. Euro Truck Simulator 2 and American Truck Simulator are trademarks of SCS Software.

## Why

Both games keep dozens of `uset` lines in their `config.cfg` (on Windows in `Documents\<game>`) that the options menu never shows: traffic density beyond the slider, shadow resolution above Ultra, the dev console, VR supersampling and more. Editing the file by hand means knowing the key names and valid ranges, and remembering to close the game first, because the game rewrites the file when it exits.

SCS Config Studio gives each of these settings a proper control with a plain-language hint, the game default and a recommended value, and it shows exactly which lines will change before anything touches the disk.

## Features

- **About 20 settings** across Traffic, Graphics, Mirrors, VR, Dev tools and Driving. Each row shows the label, a short hint, the config key, the game default and a recommended value.
- **Staged changes with review.** Edits stay pending (amber) until you save. The Changes panel lists every line as `old → new`, and the Save button says how many changes it will write.
- **Undo and redo** across every edit, including applied presets and reset-all.
- **Presets.** Built-in presets (Vanilla, Recommended, Busy roads, Photo mode, VR comfort, Dev explorer) and your own. Share a preset as plain `uset` text and import one by pasting it.
- **Backup timeline.** Every save backs up the current file first. Browse backups by day, see what differs from your current values, and restore one with a single click.
- **Game-running detection.** If the game is running, the app warns you that your changes would be overwritten when it closes, and holds the save until you confirm.
- **External change detection.** If `config.cfg` changes on disk while the app is open, it reloads, or asks first when you have unsaved changes.
- **Command palette** (`Ctrl+K`) to jump to any setting by name, key or hint, and to run any action.
- **ETS2 and ATS side by side.** Both games are detected automatically and tracked separately.
- **Light and dark theme.**
- **System tray.** Optionally keep the app in the tray when you close the window. A second launch focuses the running window.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+S` | Save changes |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` or `Ctrl+Shift+Z` | Redo |
| `Ctrl+K` or `Ctrl+F` | Open the command palette |
| `Ctrl+1` / `Ctrl+2` | Switch to ETS2 / ATS |
| `Ctrl+I` | Show or hide the inspector |
| `Ctrl+R` | Reload from disk (asks first if you have unsaved changes) |
| `Ctrl` `+` / `Ctrl` `-` | Make the interface larger or smaller (80–200 %, also Ctrl + mouse wheel) |
| `Ctrl+0` | Reset the interface size to 100 % |

## Safety

- **Close the game before saving.** The game writes `config.cfg` when it exits, which would overwrite your changes.
- **A backup before every write.** The current file is copied next to it as `config.cfg.bak_<timestamp>`. The newest 25 backups per game are kept.
- **Atomic writes.** The new file is written to a temporary file and then renamed over `config.cfg`, so a crash mid-save cannot leave a half-written file.
- **Restoring is undoable.** Restoring a backup first backs up the current file, so you can always step back.
- The app only reads and writes `config.cfg` and its backups. It does not touch game files, profiles or saves.

## Install

Download the file for your system from the [latest release](https://github.com/PsydoV2/SCSConfigStudio/releases/latest):

| System | File |
|---|---|
| Windows 10/11 | `x64-setup.exe` (installer, per user) or `x64-portable.exe` (runs without installing) |
| macOS, Intel and Apple Silicon | `universal.dmg` |
| Linux, Ubuntu 22.04 or similar and newer | `amd64.AppImage` (runs without installing) or `amd64.deb` |

The builds are not registered with Microsoft or Apple, so your system may ask you to confirm the first launch. On Windows the app uses the WebView2 runtime, which is part of Windows 11 and current versions of Windows 10. The installer adds it if it is missing, the portable version does not.

Coming from version 2.x? Uninstall it first, the new installer does not replace it. Your `config.cfg` and its backups stay where they are.

## Development

Requirements: Node.js 24, Rust (stable) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system.

```bash
npm install          # install dependencies
npm run app          # start with hot reload
npm run typecheck    # type-check
npm run lint         # eslint
npm test             # frontend tests
npm run test:rust    # backend tests
npm run tauri build  # build the app and the installer
npm run icons        # regenerate icons, installer art and brand images
```

To try things out without touching your real game config, set `SCS_CONFIG_STUDIO_HOME` to an empty folder before `npm run app`. The app then looks for `Euro Truck Simulator 2/config.cfg` and `American Truck Simulator/config.cfg` in there and also keeps its settings there. This works in development builds only.

`npm run icons` renders everything in `src-tauri/icons/` and `src-tauri/installer/` and the images in `docs/brand/` from the SVG sources in `docs/brand/logo/`. See [docs/brand/BRAND.md](docs/brand/BRAND.md) for the logo, colours and type.

Stack: Tauri 2 (Rust), React 19, TypeScript 5, Vite 7, plain CSS with design tokens. The design system is described in [DESIGN.md](DESIGN.md). Rust (`src-tauri/src/`) does everything that touches the disk or the system, and `src/renderer/lib/api.ts` is the only place in the frontend that calls it.

### Releasing

GitHub Actions checks and builds the app for Windows, macOS and Linux, but only for a version tag or when you start the workflow by hand. To publish a release:

1. Set the version in `package.json` and `src-tauri/Cargo.toml`.
2. Write the release notes in `docs/releases/v<version>.md`.
3. Push the tag `v<version>`.

## Author

Built by [Psydo](https://www.sfalter.de).

## License

MIT
