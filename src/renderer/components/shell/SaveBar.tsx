import { Button, Telltale } from "../ui/primitives";
import { useStudio } from "../../state/studio";
import { useSaveFlow } from "../feedback";
import { plural } from "./shellUtils";
import { useShellActions } from "./useShellActions";

/**
 * Bottom-of-list save bar (DESIGN.md §7). Rendered by App only while there are
 * unsaved edits and the inspector (which has its own Save) is closed.
 */
export function SaveBar() {
  const { state, unsavedKeys, setUi } = useStudio();
  const { saveNow } = useSaveFlow();
  const { discardWithUndo } = useShellActions();
  const count = unsavedKeys.length;

  return (
    <div className="sh-savebar" role="region" aria-label="Unsaved changes">
      <span className="sh-savebar__summary">
        <Telltale tone="amber" />
        <span className="num">{plural(count, "unsaved change")}</span>
      </span>
      <Button variant="ghost" size="sm" onClick={() => setUi({ inspectorOpen: true, inspectorTab: "changes" })}>
        Review
      </Button>
      <Button variant="ghost" size="sm" onClick={discardWithUndo} disabled={state.saving}>
        Discard
      </Button>
      <span className="sh-savebar__spacer" />
      <Button variant="primary" size="sm" kbd="Ctrl S" loading={state.saving} onClick={() => void saveNow()}>
        {`Save ${plural(count, "change")}`}
      </Button>
    </div>
  );
}
