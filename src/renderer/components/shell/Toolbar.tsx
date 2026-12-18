import { useRef } from "react";
import { Icon } from "../ui/Icons";
import { Button, Segmented } from "../ui/primitives";
import { useStudio, type ListFilter } from "../../state/studio";

/** "Unsaved 3": the count only when there is something to count. */
function countLabel(label: string, n: number) {
  if (n === 0) return label;
  return (
    <>
      {label} <span className="sh-toolbar__count num">{n}</span>
    </>
  );
}

/** Header of the main column: inline filter, list filter, presets. Undo/redo live in the palette and Ctrl Z / Ctrl Y. */
export function Toolbar() {
  const { state, setUi, modifiedKeys, unsavedKeys } = useStudio();
  const inputRef = useRef<HTMLInputElement>(null);
  const { query, filter } = state.ui;

  return (
    <div className="sh-toolbar" role="group" aria-label="List tools">
      <label className="sh-filter-input">
        <Icon name="search" size={14} className="sh-filter-input__icon" />
        <span className="visually-hidden">Filter settings</span>
        <input
          ref={inputRef}
          type="search"
          value={query}
          placeholder="Filter settings"
          spellCheck={false}
          onChange={(e) => setUi({ query: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              if (query) setUi({ query: "" });
              else inputRef.current?.blur();
            }
          }}
        />
        {query && (
          <button
            type="button"
            className="sh-filter-input__clear"
            aria-label="Clear filter"
            title="Clear filter"
            onClick={() => {
              setUi({ query: "" });
              inputRef.current?.focus();
            }}
          >
            <Icon name="x" size={12} />
          </button>
        )}
      </label>

      <Segmented<ListFilter>
        size="sm"
        label="Show"
        value={filter}
        onChange={(f) => setUi({ filter: f })}
        options={[
          { value: "all", label: "All" },
          {
            value: "modified",
            label: countLabel("Changed", modifiedKeys.length),
            title: "Changed from the game default",
            ariaLabel: modifiedKeys.length ? `Changed from default, ${modifiedKeys.length}` : "Changed from default",
          },
          {
            value: "unsaved",
            label: countLabel("Unsaved", unsavedKeys.length),
            ariaLabel: unsavedKeys.length ? `Unsaved, ${unsavedKeys.length}` : "Unsaved",
          },
        ]}
      />

      <div className="sh-toolbar__end">
        <Button
          variant="ghost"
          size="sm"
          icon="layers"
          onClick={() => setUi({ inspectorOpen: true, inspectorTab: "presets" })}
        >
          Presets
        </Button>
      </div>
    </div>
  );
}
