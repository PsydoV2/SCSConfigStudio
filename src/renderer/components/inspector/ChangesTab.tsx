/** "What will be written when I press Save" — the staged diff. */
import { useMemo } from "react";
import { useStudio } from "../../state/studio";
import { plural, useSaveFlow, useToast } from "../feedback";
import { useShellActions } from "../shell/useShellActions";
import { Button, IconButton, Telltale } from "../ui/primitives";
import { ValueChange } from "./DiffList";
import { diffRows, shortPath } from "./params";

export function ChangesTab() {
  const studio = useStudio();
  const {
    current,
    unsavedKeys,
    modifiedKeys,
    isDirty,
    isGameRunning,
    state,
    revertKey,
    focusParam,
    resetAllToDefaults,
    setUi,
    openConfigFolder,
  } = studio;
  const { saveNow } = useSaveFlow();
  const { discardWithUndo } = useShellActions();
  const toast = useToast();

  const rows = useMemo(
    () => diffRows(current.saved, current.values, unsavedKeys),
    [current.saved, current.values, unsavedKeys],
  );
  const count = unsavedKeys.length;

  function onResetAll() {
    const n = modifiedKeys.length;
    const undoStep = resetAllToDefaults();
    if (!undoStep) return;
    let used = false;
    toast.show({
      message: `Reset ${plural(n, "setting")} to the game default. Save to write it.`,
      action: {
        label: "Undo",
        onClick: () => {
          if (used) return;
          used = true;
          undoStep();
        },
      },
    });
  }

  return (
    <>
      <div className="in-scroll">
        {!isDirty ? (
          <div className="in-empty">
            <p className="in-empty__title">No unsaved changes</p>
            <p className="in-empty__text">Edit any setting; changes stay here until you save.</p>
            {modifiedKeys.length > 0 && (
              <p className="in-empty__summary">
                <Telltale tone="teal" />
                <span>{plural(modifiedKeys.length, "setting")} differ from the game default.</span>
                <button type="button" className="in-link" onClick={() => setUi({ filter: "modified" })}>
                  Show them
                </button>
              </p>
            )}
          </div>
        ) : (
          <ul className="in-changes" aria-label="Unsaved changes">
            {rows.map((r) => (
              <li key={r.key} className="in-change-row">
                <button
                  type="button"
                  className="in-change-row__main"
                  onClick={() => focusParam(r.key)}
                  title={`Show ${r.label} in the list`}
                >
                  <span className="in-change-row__label">{r.label}</span>
                  <span className="in-change-row__line">
                    <code className="in-key">{r.cfgKey}</code>
                    <ValueChange from={r.from} to={r.to} />
                  </span>
                </button>
                <IconButton icon="undo" size="sm" label={`Revert ${r.label}`} onClick={() => revertKey(r.key)} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="in-footer">
        {isDirty && (
          <>
            {isGameRunning && (
              <p className="in-note in-note--amber">
                <Telltale tone="amber" />
                Close the game before saving.
              </p>
            )}
            <Button
              variant="primary"
              className="in-save"
              kbd="Ctrl S"
              icon="save"
              loading={state.saving}
              onClick={() => void saveNow()}
            >
              {`Save ${plural(count, "change")}`}
            </Button>
          </>
        )}
        <div className="in-footer__row">
          {isDirty && (
            <Button variant="ghost" size="sm" icon="trash" onClick={discardWithUndo}>
              Discard changes
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            icon="reset"
            onClick={onResetAll}
            disabled={modifiedKeys.length === 0}
            title={modifiedKeys.length === 0 ? "All settings are at the game default" : undefined}
          >
            Reset all to defaults
          </Button>
        </div>
        {current.configPath && (
          <div className="in-writes">
            <span className="in-writes__label">Writes to</span>
            <code className="in-writes__path" title={current.configPath}>
              {shortPath(current.configPath)}
            </code>
            <IconButton icon="folder" size="sm" label="Open config folder" onClick={openConfigFolder} />
          </div>
        )}
      </div>
    </>
  );
}
