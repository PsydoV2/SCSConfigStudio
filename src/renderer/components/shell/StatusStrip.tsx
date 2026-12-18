import { IconButton, Telltale } from "../ui/primitives";
import { useStudio } from "../../state/studio";
import { useZoom, zoomPercent, ZOOM_MAX, ZOOM_MIN } from "./hooks";
import { gameName } from "./shellUtils";

function Hairline() {
  return <span className="sh-status__rule" aria-hidden="true" />;
}

/**
 * Bottom strip (DESIGN.md §7): game process, then problems only, then zoom.
 * Saved/unsaved state lives in the save bar; the version is in the title-bar brand tooltip.
 */
export function StatusStrip() {
  const { state, current, isGameRunning, launchGame } = useStudio();
  const name = gameName(state.game);
  const statusUnknown = !isGameRunning && state.gameStatus[state.game]?.unknown === true;

  const fileProblem =
    current.status === "missing"
      ? "config.cfg not found"
      : current.status === "error"
        ? "Couldn't read config.cfg"
        : null;

  return (
    <footer className="sh-status" aria-label="Status">
      <span className={`sh-status__item ${statusUnknown ? "sh-status__unknown" : ""}`} role="status">
        {/* Running is worth one small amber lamp (the game rewrites config.cfg on exit), but no pulse and no tinted text. */}
        <Telltale tone={isGameRunning ? "amber" : "off"} />
        <span className={isGameRunning ? "sh-status__strong" : statusUnknown ? "sh-status__red" : undefined}>
          {isGameRunning
            ? `${name} is running`
            : statusUnknown
              ? "Couldn't check if the game is running"
              : "Game not running"}
        </span>
        {!isGameRunning && !statusUnknown && (
          <button type="button" className="sh-status__link" onClick={() => void launchGame()}>
            Launch
          </button>
        )}
      </span>
      {fileProblem && (
        <>
          <Hairline />
          <span className="sh-status__item" title={current.configPath ?? undefined} role="status">
            <Telltale tone="red" />
            <span className="sh-status__red">{fileProblem}</span>
          </span>
        </>
      )}
      <span className="sh-status__spacer" />
      <ZoomControl />
    </footer>
  );
}

/** − 100 % + : UI scale. The percentage resets to 100 %. */
function ZoomControl() {
  const { factor, zoom } = useZoom();
  const pct = zoomPercent(factor);
  return (
    <span className="sh-status__item sh-zoom" role="group" aria-label={`Interface size ${pct}`}>
      <IconButton
        icon="minus"
        size="sm"
        label="Make interface smaller"
        shortcut="Ctrl −"
        keyshortcuts="Control+Minus"
        disabled={factor <= ZOOM_MIN + 0.001}
        onClick={() => zoom("out")}
      />
      <button
        type="button"
        className={`sh-zoom__value num ${Math.abs(factor - 1) > 0.001 ? "is-scaled" : ""}`}
        onClick={() => zoom("reset")}
        title="Reset interface size to 100 %  Ctrl 0"
        aria-label={`Interface size ${pct}. Reset to 100 %`}
        aria-keyshortcuts="Control+0"
      >
        {pct}
      </button>
      <IconButton
        icon="plus"
        size="sm"
        label="Make interface larger"
        shortcut="Ctrl +"
        keyshortcuts="Control+Plus"
        disabled={factor >= ZOOM_MAX - 0.001}
        onClick={() => zoom("in")}
      />
    </span>
  );
}
