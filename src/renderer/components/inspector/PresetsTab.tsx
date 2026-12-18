/** Built-in and user presets. Applying only stages values (DESIGN.md §5). */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { DEFAULT_VALUES } from "../../../constants/parameters";
import { BUILTIN_PRESETS } from "../../../constants/presets";
import type { ParamValues } from "../../../shared/types";
import { useStudio } from "../../state/studio";
import { plural, useConfirm, useToast } from "../feedback";
import { useShellActions } from "../shell/useShellActions";
import { Icon } from "../ui/Icons";
import { Button } from "../ui/primitives";
import { DiffList } from "./DiffList";
import { OverflowMenu, type MenuItem } from "./Menu";
import { diffRows, parsePresetText, presetDiffCount, presetToText } from "./params";
import { useUserPresets, type Preset } from "./userPresets";

type Panel = "none" | "save" | "import";

export function PresetsTab() {
  const { current } = useStudio();
  const { applyPreset } = useShellActions();
  const toast = useToast();
  const confirm = useConfirm();
  const user = useUserPresets();
  const [panel, setPanel] = useState<Panel>("none");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);

  const builtins: Preset[] = useMemo(
    () => BUILTIN_PRESETS.map((p) => ({ id: p.id, name: p.name, description: p.description, values: p.values })),
    [],
  );

  function apply(p: Preset) {
    applyPreset({ id: p.id, name: p.name, values: p.values });
  }

  async function copy(p: Preset) {
    const { text, lines } = presetToText(p.name, p.values);
    try {
      await navigator.clipboard.writeText(text);
      toast.show({ tone: "success", message: `Copied ${plural(lines, "line")}.` });
    } catch {
      toast.show({ tone: "error", message: "Couldn't copy to the clipboard. Try again." });
    }
  }

  async function remove(p: Preset) {
    const ok = await confirm({
      title: `Delete preset "${p.name}"?`,
      body: "This removes the preset from this app. Settings already saved to config.cfg stay as they are.",
      confirmLabel: "Delete preset",
      tone: "danger",
    });
    if (!ok) return;
    user.remove(p.id);
    toast.show({ message: `Deleted ${p.name}.` });
  }

  function renderRow(p: Preset, isUser: boolean) {
    const items: MenuItem[] = [{ label: "Copy as text", onSelect: () => void copy(p) }];
    if (isUser) {
      items.push({ label: "Rename", onSelect: () => setRenaming(p.id) });
      items.push({ label: "Delete", onSelect: () => void remove(p), danger: true });
    }
    return (
      <PresetRow
        key={p.id}
        preset={p}
        values={current.values}
        expanded={expanded === p.id}
        onToggle={() => setExpanded((e) => (e === p.id ? null : p.id))}
        onApply={() => apply(p)}
        menu={items}
        renaming={renaming === p.id}
        onRename={(name) => {
          if (name !== null && name.trim() && name.trim() !== p.name) user.rename(p.id, name.trim());
          setRenaming(null);
        }}
      />
    );
  }

  return (
    <div className="in-scroll">
      <div className="in-toolbar">
        <Button
          size="sm"
          variant={panel === "save" ? "secondary" : "ghost"}
          icon="plus"
          aria-expanded={panel === "save"}
          onClick={() => setPanel((x) => (x === "save" ? "none" : "save"))}
        >
          Save current as preset…
        </Button>
        <Button
          size="sm"
          variant={panel === "import" ? "secondary" : "ghost"}
          icon="paste"
          aria-expanded={panel === "import"}
          onClick={() => setPanel((x) => (x === "import" ? "none" : "import"))}
        >
          Import from text…
        </Button>
      </div>

      {panel === "save" && (
        <SavePresetForm
          values={current.values}
          onCancel={() => setPanel("none")}
          onSave={(name, values) => {
            user.add(name, values);
            setPanel("none");
            toast.show({ tone: "success", message: `Saved preset ${name}.` });
          }}
        />
      )}
      {panel === "import" && (
        <ImportPresetForm
          onCancel={() => setPanel("none")}
          onImport={(name, values) => {
            const p = user.add(name, values);
            setPanel("none");
            toast.show({
              tone: "success",
              message: `Imported ${name}.`,
              action: { label: "Apply", onClick: () => apply(p) },
            });
          }}
        />
      )}

      <section className="in-group" aria-labelledby="in-presets-builtin">
        <h3 className="in-group__title" id="in-presets-builtin">
          Built-in
        </h3>
        <ul className="in-presets">{builtins.map((p) => renderRow(p, false))}</ul>
      </section>

      <section className="in-group" aria-labelledby="in-presets-user">
        <h3 className="in-group__title" id="in-presets-user">
          Your presets
        </h3>
        {user.presets.length === 0 ? (
          <p className="in-group__empty">Save the current values as a preset to switch back to them later.</p>
        ) : (
          <ul className="in-presets">{user.presets.map((p) => renderRow(p, true))}</ul>
        )}
      </section>
    </div>
  );
}

// ─── Row ──────────────────────────────────────────────────────────────────────

interface PresetRowProps {
  preset: Preset;
  values: ParamValues;
  expanded: boolean;
  onToggle: () => void;
  onApply: () => void;
  menu: MenuItem[];
  renaming: boolean;
  /** null = cancelled. */
  onRename: (name: string | null) => void;
}

function PresetRow({ preset, values, expanded, onToggle, onApply, menu, renaming, onRename }: PresetRowProps) {
  const count = presetDiffCount(values, preset.values);
  const detailId = useId();
  const rows = useMemo(
    () => (expanded ? diffRows(values, preset.values, Object.keys(preset.values)) : []),
    [expanded, values, preset.values],
  );

  return (
    <li className={`in-preset ${expanded ? "is-expanded" : ""}`}>
      <div className="in-preset__head">
        <button
          type="button"
          className="in-preset__toggle"
          aria-expanded={expanded}
          aria-controls={expanded ? detailId : undefined}
          aria-label={`${expanded ? "Hide" : "Show"} what ${preset.name} changes`}
          onClick={onToggle}
        >
          <Icon name="chevronRight" size={14} className="in-chevron" />
        </button>
        <div className="in-preset__text">
          {renaming ? (
            <RenameInput initial={preset.name} onDone={onRename} />
          ) : (
            <span className="in-preset__name">{preset.name}</span>
          )}
          {preset.description && <span className="in-preset__desc">{preset.description}</span>}
          <span className={`in-preset__status num ${count === 0 ? "is-match" : ""}`}>
            {count === 0 ? (
              <>
                <Icon name="check" size={13} />
                Matches current
              </>
            ) : (
              `Changes ${plural(count, "setting")}`
            )}
          </span>
        </div>
        <div className="in-preset__actions">
          <Button size="sm" variant="secondary" onClick={onApply} disabled={count === 0}>
            Apply
          </Button>
          <OverflowMenu label={`More actions for ${preset.name}`} items={menu} />
        </div>
      </div>
      {expanded && (
        <div className="in-preset__detail" id={detailId}>
          {count === 0 ? (
            <p className="in-diff__empty">Applying this preset changes nothing.</p>
          ) : (
            <DiffList rows={rows} label={`${preset.name} changes`} />
          )}
        </div>
      )}
    </li>
  );
}

function RenameInput({ initial, onDone }: { initial: string; onDone: (name: string | null) => void }) {
  const [name, setName] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  // Enter/Escape unmount the input, which also fires blur: finish only once.
  const doneRef = useRef(false);
  useEffect(() => {
    ref.current?.select();
  }, []);
  function finish(value: string | null) {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(value);
  }
  return (
    <input
      ref={ref}
      className="in-input in-input--inline"
      value={name}
      aria-label="Preset name"
      maxLength={60}
      onChange={(e) => setName(e.target.value)}
      onBlur={() => finish(name)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          finish(name);
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          finish(null);
        }
      }}
    />
  );
}

// ─── Save current ─────────────────────────────────────────────────────────────

function SavePresetForm({
  values,
  onSave,
  onCancel,
}: {
  values: ParamValues;
  onSave: (name: string, values: ParamValues) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const errorId = useId();

  const changed = useMemo(() => {
    const out: ParamValues = {};
    for (const [k, v] of Object.entries(values)) {
      if (k in DEFAULT_VALUES && DEFAULT_VALUES[k] !== v) out[k] = v;
    }
    return out;
  }, [values]);
  const n = Object.keys(changed).length;

  function submit() {
    if (n === 0) return setError("All settings are at the game default. Change something first.");
    if (!name.trim()) return setError("Enter a name for the preset.");
    onSave(name.trim(), changed);
  }

  return (
    <form
      className="in-form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label className="in-form__label" htmlFor={inputId}>
        Preset name
      </label>
      <input
        id={inputId}
        className="in-input"
        value={name}
        autoFocus
        maxLength={60}
        placeholder="e.g. Night convoy"
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onCancel();
          }
        }}
      />
      <p className="in-form__hint num">
        {n === 0 ? "Nothing to store yet: every setting is at the game default." : `Stores the ${plural(n, "setting")} that differ from the game default.`}
      </p>
      {error && (
        <p className="in-form__error" id={errorId} role="alert">
          {error}
        </p>
      )}
      <div className="in-form__actions">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" variant="secondary">
          Save preset
        </Button>
      </div>
    </form>
  );
}

// ─── Import ───────────────────────────────────────────────────────────────────

function ImportPresetForm({
  onImport,
  onCancel,
}: {
  onImport: (name: string, values: ParamValues) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const textId = useId();
  const nameId = useId();
  const statusId = useId();
  const parsed = useMemo(() => parsePresetText(text), [text]);
  const effectiveName = name.trim() || parsed.name || "Imported preset";
  const hasText = text.trim().length > 0;
  const error = touched && hasText && parsed.found === 0;

  let status = "";
  if (hasText) {
    status = parsed.found > 0 ? `Found ${plural(parsed.found, "setting")}.` : "No known settings found.";
    const skipped = parsed.unknown.length + parsed.invalid.length;
    if (skipped > 0) status += ` ${plural(skipped, "line")} skipped.`;
  }

  return (
    <form
      className="in-form"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (parsed.found > 0) onImport(effectiveName, parsed.values);
      }}
    >
      <label className="in-form__label" htmlFor={textId}>
        Paste uset lines
      </label>
      <textarea
        id={textId}
        className="in-input in-textarea mono"
        rows={6}
        autoFocus
        spellCheck={false}
        placeholder={'uset g_traffic "3"'}
        value={text}
        aria-invalid={error}
        aria-describedby={statusId}
        onChange={(e) => {
          setText(e.target.value);
          setTouched(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onCancel();
          }
        }}
      />
      <p
        id={statusId}
        className={`in-form__hint num ${error ? "in-form__error" : parsed.found > 0 ? "is-ok" : ""}`}
        aria-live="polite"
      >
        {status || "Only settings this app knows are imported. Other lines are skipped."}
      </p>
      {parsed.found > 0 && (
        <>
          <label className="in-form__label" htmlFor={nameId}>
            Preset name
          </label>
          <input
            id={nameId}
            className="in-input"
            value={name}
            maxLength={60}
            placeholder={parsed.name ?? "Imported preset"}
            onChange={(e) => setName(e.target.value)}
          />
        </>
      )}
      <div className="in-form__actions">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" variant="secondary" disabled={parsed.found === 0}>
          {parsed.found > 0 ? `Import ${plural(parsed.found, "setting")}` : "Import"}
        </Button>
      </div>
    </form>
  );
}
