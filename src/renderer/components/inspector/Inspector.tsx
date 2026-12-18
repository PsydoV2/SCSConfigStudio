/**
 * Right-hand inspector: Changes (staged diff + Save), Presets, Backups.
 * Answers "what will be written" and "how do I get back" (DESIGN.md §1).
 * The shell provides the landmark / dialog around it.
 */
import "../../styles/inspector.css";
import { useRef, type ReactNode } from "react";
import { useStudio, type InspectorTab } from "../../state/studio";
import { IconButton } from "../ui/primitives";
import { BackupsTab } from "./BackupsTab";
import { ChangesTab } from "./ChangesTab";
import { PresetsTab } from "./PresetsTab";

interface TabDef {
  value: InspectorTab;
  label: ReactNode;
  ariaLabel?: string;
}

const TAB_ORDER: InspectorTab[] = ["changes", "presets", "backups"];

export function Inspector({ className = "" }: { className?: string }) {
  const { state, unsavedKeys, setUi } = useStudio();
  const tab = state.ui.inspectorTab;
  const unsaved = unsavedKeys.length;
  const refs = useRef<Partial<Record<InspectorTab, HTMLButtonElement | null>>>({});

  const tabs: TabDef[] = [
    {
      value: "changes",
      ariaLabel: unsaved > 0 ? `Changes, ${unsaved} unsaved` : "Changes",
      label: (
        <span className="in-tab">
          Changes
          {unsaved > 0 && <span className="in-tab__count num">{unsaved}</span>}
        </span>
      ),
    },
    { value: "presets", label: "Presets" },
    { value: "backups", label: "Backups" },
  ];

  function select(t: InspectorTab, focus: boolean) {
    setUi({ inspectorTab: t });
    if (focus) refs.current[t]?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const i = Math.max(0, TAB_ORDER.indexOf(tab));
    const last = TAB_ORDER.length - 1;
    let next: number | null = null;
    switch (e.key) {
      case "ArrowRight":
        next = i === last ? 0 : i + 1;
        break;
      case "ArrowLeft":
        next = i === 0 ? last : i - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
    }
    if (next === null) return;
    e.preventDefault();
    select(TAB_ORDER[next], true);
  }

  return (
    <div className={`in-root ${className}`}>
      <header className="in-header">
        <div className="ui-seg ui-seg--sm in-tabs" role="tablist" aria-label="Inspector view" onKeyDown={onKeyDown}>
          {tabs.map((t) => {
            const selected = t.value === tab;
            return (
              <button
                key={t.value}
                ref={(el) => {
                  refs.current[t.value] = el;
                }}
                type="button"
                role="tab"
                id={`in-tab-${t.value}`}
                aria-controls={selected ? `in-panel-${t.value}` : undefined}
                aria-selected={selected}
                aria-label={t.ariaLabel}
                tabIndex={selected ? 0 : -1}
                className={`ui-seg__item ${selected ? "is-selected" : ""}`}
                onClick={() => select(t.value, false)}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <IconButton
          icon="x"
          size="sm"
          label="Close inspector"
          shortcut="Ctrl I"
          keyshortcuts="Control+I"
          onClick={() => setUi({ inspectorOpen: false })}
        />
      </header>
      <div
        className="in-panel"
        role="tabpanel"
        id={`in-panel-${tab}`}
        aria-labelledby={`in-tab-${tab}`}
        tabIndex={0}
      >
        {tab === "changes" && <ChangesTab />}
        {tab === "presets" && <PresetsTab />}
        {tab === "backups" && <BackupsTab />}
      </div>
    </div>
  );
}
