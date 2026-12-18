import { useEffect, useRef, useState } from "react";
import { BrandMark } from "../ui/Icons";
import { Button, Telltale } from "../ui/primitives";
import { useStudio } from "../../state/studio";
import { GAME_IDS } from "../../../shared/types";
import { gameName } from "./shellUtils";

/** One-screen first-run overlay. */
export function Welcome({ onDone }: { onDone: () => void }) {
  const { state, updateSettings } = useStudio();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => buttonRef.current?.focus(), []);

  const finish = async () => {
    setBusy(true);
    try {
      await updateSettings({ onboardingDone: true });
    } catch {
      /* Not fatal: the welcome shows again next launch. */
    } finally {
      onDone();
    }
  };

  return (
    <div className="sh-welcome-scrim">
      <div
        className="sh-welcome"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sh-welcome-title"
        onKeyDown={(e) => {
          if (e.key === "Tab") {
            e.preventDefault();
            buttonRef.current?.focus();
          }
        }}
      >
        <BrandMark size={48} plate />
        <h1 id="sh-welcome-title" className="sh-welcome__title">
          Tune what the game menu hides
        </h1>

        <ul className="sh-welcome__facts">
          <li>
            <div className="sh-welcome__games">
              {GAME_IDS.map((id) => {
                const g = state.games[id];
                const found = g.status === "ready";
                const checking = g.status === "idle" || g.status === "loading";
                return (
                  <div key={id} className="sh-welcome__game">
                    <Telltale tone={found ? "teal" : "off"} />
                    <span className="sh-welcome__game-name">{gameName(id)}</span>
                    <span className={found ? "sh-welcome__found" : "sh-welcome__muted"}>
                      {checking ? "Checking" : found ? "Found" : "Not found"}
                    </span>
                    {found && g.configPath && (
                      <code className="sh-welcome__path" title={g.configPath}>
                        {g.configPath}
                      </code>
                    )}
                  </div>
                );
              })}
            </div>
          </li>
          <li>A backup is made before every save.</li>
          <li>Close the game before saving — it rewrites config.cfg when it exits.</li>
        </ul>

        <Button ref={buttonRef} variant="primary" loading={busy} onClick={() => void finish()}>
          Get started
        </Button>
        <p className="sh-welcome__legal">Unofficial tool. Not affiliated with SCS Software.</p>
      </div>
    </div>
  );
}
