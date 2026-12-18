import { Segmented, type SegmentOption } from "../ui/primitives";
import { useStudio, diffKeys } from "../../state/studio";
import { GAME_IDS, type GameId } from "../../../shared/types";
import { gameName, gameShortName } from "./shellUtils";

/** ETS2 / ATS segmented switch with per-game telltales (missing config, unsaved edits). */
export function GameSwitcher() {
  const { state, switchGame } = useStudio();

  const options: SegmentOption<GameId>[] = GAME_IDS.map((id) => {
    const g = state.games[id];
    const missing = g.status === "missing" || g.status === "error";
    const unsaved = diffKeys(g.values, g.saved).length > 0;
    const notes = [missing ? "config.cfg not found" : null, unsaved ? "unsaved changes" : null].filter(Boolean);
    const full = gameName(id);
    const described = notes.length ? `${full} (${notes.join(", ")})` : full;
    return {
      value: id,
      title: `${described}  Ctrl ${GAME_IDS.indexOf(id) + 1}`,
      ariaLabel: described,
      label: (
        <span className="sh-game-seg">
          {gameShortName(id)}
          {unsaved ? (
            <span className="sh-game-seg__dot sh-game-seg__dot--unsaved" aria-hidden="true" />
          ) : missing ? (
            <span className="sh-game-seg__dot sh-game-seg__dot--missing" aria-hidden="true" />
          ) : null}
        </span>
      ),
    };
  });

  return (
    <Segmented<GameId>
      className="sh-game-switch"
      size="sm"
      label="Game"
      value={state.game}
      options={options}
      onChange={switchGame}
    />
  );
}
