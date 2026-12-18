import { useState } from "react";
import { Button, Telltale } from "../ui/primitives";
import { useStudio } from "../../state/studio";
import { GAME_IDS } from "../../../shared/types";
import { gameName } from "./shellUtils";

/** Full-pane state when config.cfg can't be found or read for the active game. */
export function ConfigMissing() {
  const { state, current, pickPath, launchGame, reload, switchGame } = useStudio();
  const [busy, setBusy] = useState(false);
  const name = gameName(state.game);
  const isError = current.status === "error";
  const other = GAME_IDS.find((g) => g !== state.game);
  const otherState = other ? state.games[other] : null;

  const tryAgain = async () => {
    setBusy(true);
    try {
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="sh-empty" aria-labelledby="sh-empty-title">
      <h1 id="sh-empty-title" className="sh-empty__title">
        {isError ? `Couldn't read config.cfg for ${name}` : `No config.cfg found for ${name}`}
      </h1>
      {isError ? (
        <p className="sh-empty__body">{current.error ?? "The file exists but could not be read."}</p>
      ) : (
        <p className="sh-empty__body">
          The game creates config.cfg the first time it starts. Launch the game once and quit from the main menu, or
          point the app at the file if you keep your profile somewhere else.
        </p>
      )}

      <div className="sh-empty__path">
        <span className="sh-empty__path-label">Checked location</span>
        <code className="sh-empty__path-value">{current.configPath ?? "No Documents folder detected"}</code>
      </div>

      <div className="sh-empty__actions">
        <Button variant="primary" icon="file" onClick={() => void pickPath()}>
          Locate config.cfg…
        </Button>
        <Button variant="secondary" icon="play" onClick={() => void launchGame()}>
          Launch game
        </Button>
        <Button variant="ghost" icon="refresh" loading={busy} onClick={() => void tryAgain()}>
          Try again
        </Button>
      </div>

      {other && otherState && (
        <p className="sh-empty__other">
          <Telltale tone={otherState.status === "ready" ? "teal" : "off"} />
          <span>
            {gameName(other)}: {otherState.status === "ready" ? "config.cfg found" : "config.cfg not found"}
          </span>
          {otherState.status === "ready" && (
            <button type="button" className="sh-empty__link" onClick={() => switchGame(other)}>
              Switch to {gameName(other)}
            </button>
          )}
        </p>
      )}
    </section>
  );
}
