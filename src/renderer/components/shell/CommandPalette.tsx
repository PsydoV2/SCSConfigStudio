import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { PARAMETERS } from "../../../constants/parameters";
import { BUILTIN_PRESETS } from "../../../constants/presets";
import { Icon, type IconName } from "../ui/Icons";
import { Kbd } from "../ui/primitives";
import { formatValue, useStudio } from "../../state/studio";
import { GAME_IDS, type ThemePreference } from "../../../shared/types";
import { useSaveFlow } from "../feedback";
import { gameName, plural, type ParamMeta } from "./shellUtils";
import { THEME_LABEL, useShellActions, type PresetLike } from "./useShellActions";

interface PaletteItem {
  id: string;
  group: "settings" | "actions";
  label: string;
  /** Secondary text (cfg key for settings). */
  sub?: string;
  /** Right-aligned readout (current value). */
  value?: string;
  kbd?: string;
  icon?: IconName;
  disabled?: boolean;
  /** Lowercased text searched in addition to the label. */
  haystack: string;
  run: () => void;
}

const SETTINGS_LIMIT = 40;

/** Returns a score > 0 when `item` matches `q` (lowercased, trimmed). */
function score(item: PaletteItem, q: string): number {
  if (!q) return 1;
  const label = item.label.toLowerCase();
  if (label.startsWith(q)) return 100;
  if (label.split(/\s+/).some((w) => w.startsWith(q))) return 90;
  if (label.includes(q)) return 80;
  if (item.sub?.toLowerCase().includes(q)) return 70;
  const tokens = q.split(/\s+/).filter(Boolean);
  const hay = `${label} ${item.haystack}`;
  if (tokens.every((t) => hay.includes(t))) return 50;
  // Loose subsequence on the label ("trdn" → "Traffic density").
  let i = 0;
  for (const ch of label) if (ch === q[i]) i++;
  return i === q.length ? 20 : 0;
}

export function CommandPalette() {
  const studio = useStudio();
  const { state, current, isDirty, unsavedKeys, canUndo, canRedo, setUi, focusParam, undo, redo, switchGame, launchGame } =
    studio;
  const { saveNow } = useSaveFlow();
  const actions = useShellActions();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const baseId = useId();

  const close = () => setUi({ paletteOpen: false });

  // Remember and restore focus.
  useLayoutEffect(() => {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    inputRef.current?.focus();
    return () => {
      const el = returnFocusRef.current;
      if (el && document.contains(el)) el.focus();
    };
  }, []);

  const items = useMemo<PaletteItem[]>(() => {
    const settings: PaletteItem[] = (PARAMETERS as ParamMeta[]).map((p) => ({
      id: `s-${p.key}`,
      group: "settings",
      label: p.label,
      sub: p.cfgKey,
      value: formatValue(p.key, current.values[p.key]),
      haystack: [p.cfgKey, p.hint ?? "", ...(p.tags ?? [])].join(" ").toLowerCase(),
      run: () => focusParam(p.key),
    }));

    const themeItems: PaletteItem[] = (["system", "dark", "light"] as ThemePreference[]).map((t) => ({
      id: `a-theme-${t}`,
      group: "actions",
      label: `Theme: ${THEME_LABEL[t]}`,
      icon: t === "light" ? "sun" : t === "dark" ? "moon" : "graphics",
      haystack: "theme appearance color mode",
      disabled: actions.theme === t,
      run: () => studio.setTheme(t),
    }));

    const presetItems: PaletteItem[] = (BUILTIN_PRESETS as PresetLike[]).map((p) => ({
      id: `a-preset-${p.id}`,
      group: "actions",
      label: `Apply preset ${p.name}`,
      icon: "layers",
      haystack: "preset apply",
      run: () => actions.applyPreset(p),
    }));

    const gameItems: PaletteItem[] = GAME_IDS.filter((g) => g !== state.game).map((g) => ({
      id: `a-game-${g}`,
      group: "actions",
      label: `Switch to ${gameName(g)}`,
      icon: "truck",
      kbd: `Ctrl ${GAME_IDS.indexOf(g) + 1}`,
      haystack: `game switch ${g}`,
      run: () => switchGame(g),
    }));

    const base: PaletteItem[] = [
      {
        id: "a-save",
        group: "actions",
        label: isDirty ? `Save ${plural(unsavedKeys.length, "change")}` : "Save changes",
        icon: "save",
        kbd: "Ctrl S",
        disabled: !isDirty,
        haystack: "save write config",
        run: () => void saveNow(),
      },
      {
        id: "a-discard",
        group: "actions",
        label: "Discard changes",
        icon: "trash",
        disabled: !isDirty,
        haystack: "discard revert",
        run: actions.discardWithUndo,
      },
      { id: "a-undo", group: "actions", label: "Undo", icon: "undo", kbd: "Ctrl Z", disabled: !canUndo, haystack: "undo", run: undo },
      { id: "a-redo", group: "actions", label: "Redo", icon: "redo", kbd: "Ctrl Y", disabled: !canRedo, haystack: "redo", run: redo },
      ...presetItems,
      ...gameItems,
      {
        id: "a-folder",
        group: "actions",
        label: "Open config folder",
        icon: "folder",
        disabled: !current.configPath,
        haystack: "open folder explorer file location",
        run: studio.openConfigFolder,
      },
      {
        id: "a-change-location",
        group: "actions",
        label: "Change config.cfg location…",
        icon: "file",
        haystack: "change location pick browse path custom config file",
        run: () => void studio.pickPath(),
      },
      {
        id: "a-reset-location",
        group: "actions",
        label: "Reset config.cfg location to auto-detect",
        icon: "reset",
        disabled: !current.isCustomPath,
        haystack: "reset auto detect location path custom config file",
        run: () => void studio.clearCustomPath(),
      },
      {
        id: "a-launch",
        group: "actions",
        label: `Launch ${gameName(state.game)}`,
        icon: "play",
        haystack: "launch start run game steam",
        run: () => void launchGame(),
      },
      {
        id: "a-inspector",
        group: "actions",
        label: state.ui.inspectorOpen ? "Hide inspector" : "Show inspector",
        icon: "panelRight",
        kbd: "Ctrl I",
        haystack: "toggle inspector panel changes",
        run: actions.toggleInspector,
      },
      ...themeItems,
      {
        id: "a-zoom-in",
        group: "actions",
        label: "Make interface larger",
        icon: "zoomIn",
        kbd: "Ctrl +",
        haystack: "zoom in larger bigger scale size ui interface font",
        run: () => void window.api.window.zoom("in"),
      },
      {
        id: "a-zoom-out",
        group: "actions",
        label: "Make interface smaller",
        icon: "zoomOut",
        kbd: "Ctrl −",
        haystack: "zoom out smaller scale size ui interface font",
        run: () => void window.api.window.zoom("out"),
      },
      {
        id: "a-zoom-reset",
        group: "actions",
        label: "Reset interface size to 100 %",
        icon: "search",
        kbd: "Ctrl 0",
        haystack: "zoom reset 100 default scale size ui interface",
        run: () => void window.api.window.zoom("reset"),
      },
      {
        id: "a-reload",
        group: "actions",
        label: "Reload from disk",
        icon: "refresh",
        kbd: "Ctrl R",
        haystack: "reload refresh disk",
        run: () => void actions.reloadWithConfirm(),
      },
    ];
    return [...settings, ...base];
  }, [current.values, current.configPath, current.isCustomPath, state.game, state.ui.inspectorOpen, isDirty, unsavedKeys.length, canUndo, canRedo, actions, studio, focusParam, undo, redo, switchGame, launchGame, saveNow]);

  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    const ranked = items
      .map((item, order) => ({ item, s: score(item, q), order }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s || a.order - b.order)
      .map((r) => r.item);
    const settings = ranked.filter((i) => i.group === "settings").slice(0, SETTINGS_LIMIT);
    const acts = ranked.filter((i) => i.group === "actions");
    const groups: Array<{ key: "settings" | "actions"; label: string; items: PaletteItem[] }> = q
      ? [
          { key: "settings", label: "Settings", items: settings },
          { key: "actions", label: "Actions", items: acts },
        ]
      : [
          { key: "actions", label: "Actions", items: acts },
          { key: "settings", label: "Settings", items: settings },
        ];
    return groups.filter((g) => g.items.length > 0);
  }, [items, q]);

  const flat = useMemo(() => results.flatMap((g) => g.items), [results]);

  useEffect(() => setActiveIndex(0), [q]);

  const active = flat[Math.min(activeIndex, flat.length - 1)];
  const optionId = (item: PaletteItem) => `${baseId}-${item.id}`;

  useEffect(() => {
    if (!active) return;
    document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id]);

  const runItem = (item: PaletteItem | undefined) => {
    if (!item || item.disabled) return;
    close();
    item.run();
  };

  const move = (delta: number) => {
    if (flat.length === 0) return;
    setActiveIndex((i) => (Math.min(i, flat.length - 1) + delta + flat.length) % flat.length);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        break;
      case "Home":
        if (e.ctrlKey) {
          e.preventDefault();
          setActiveIndex(0);
        }
        break;
      case "End":
        if (e.ctrlKey) {
          e.preventDefault();
          setActiveIndex(flat.length - 1);
        }
        break;
      case "Enter":
        e.preventDefault();
        runItem(active);
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
      case "Tab":
        // Focus trap: the input is the only tab stop in the dialog.
        e.preventDefault();
        inputRef.current?.focus();
        break;
    }
  };

  const listId = `${baseId}-list`;

  return (
    <div className="sh-palette-scrim" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        className="sh-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Search settings and actions"
        onKeyDown={onKeyDown}
      >
        <div className="sh-palette__search">
          <Icon name="search" size={16} className="sh-palette__search-icon" />
          <input
            ref={inputRef}
            className="sh-palette__input"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active ? optionId(active) : undefined}
            placeholder="Search settings and actions"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Kbd>Esc</Kbd>
        </div>

        <div className="sh-palette__list" id={listId} role="listbox" aria-label="Results" ref={listRef}>
          {flat.length === 0 && (
            <p className="sh-palette__empty">
              Nothing matches “{query.trim()}”. Try a config key like <code>g_traffic</code>.
            </p>
          )}
          {results.map((group) => {
            const headId = `${baseId}-g-${group.key}`;
            return (
              <div key={group.key} role="group" aria-labelledby={headId} className="sh-palette__group">
                <div id={headId} className="sh-palette__group-label" role="presentation">
                  {group.label}
                </div>
                {group.items.map((item) => {
                  const selected = item === active;
                  return (
                    <div
                      key={item.id}
                      id={optionId(item)}
                      role="option"
                      aria-selected={selected}
                      aria-disabled={item.disabled || undefined}
                      className={`sh-palette__option ${selected ? "is-active" : ""} ${item.disabled ? "is-disabled" : ""}`}
                      onMouseMove={() => {
                        const idx = flat.indexOf(item);
                        if (idx !== activeIndex) setActiveIndex(idx);
                      }}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => runItem(item)}
                    >
                      {item.group === "settings" ? (
                        <>
                          <span className="sh-palette__label">{item.label}</span>
                          <span className="sh-palette__key mono">{item.sub}</span>
                          <span className="sh-palette__value num">{item.value}</span>
                        </>
                      ) : (
                        <>
                          <span className="sh-palette__icon">{item.icon && <Icon name={item.icon} size={14} />}</span>
                          <span className="sh-palette__label">{item.label}</span>
                          {item.kbd && <Kbd>{item.kbd}</Kbd>}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
