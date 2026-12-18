/**
 * Persistent state banners under the title bar, for the active game only.
 * Banners carry state that must not disappear on its own (DESIGN.md §2, §5).
 * The shell makes the wrapper a live region, so banners carry no role.
 */
import type { ReactNode } from "react";
import { GAMES } from "../../../constants/parameters";
import { useStudio } from "../../state/studio";
import { Button, IconButton, Telltale } from "../ui/primitives";
import { clearLastError, useLastError } from "./errorStore";
import { useSaveFlow } from "./useSaveFlow";

interface BannerProps {
  tone: "amber" | "red" | "blue";
  children: ReactNode;
  actions?: ReactNode;
}

function Banner({ tone, children, actions }: BannerProps) {
  return (
    <div className={`fb-banner fb-banner--${tone}`}>
      <div className="fb-banner__inner">
        <Telltale tone={tone} />
        <p className="fb-banner__text">{children}</p>
        {actions && <div className="fb-banner__actions">{actions}</div>}
      </div>
    </div>
  );
}

export function BannerStack() {
  const { state, current, isDirty, isGameRunning, keepMineAfterExternalChange, reload } = useStudio();
  const { saveNow } = useSaveFlow();
  const lastError = useLastError();
  const gameName = GAMES.find((g) => g.id === state.game)?.name ?? "The game";
  const error = lastError && lastError.game === state.game ? lastError : null;

  if (!isGameRunning && !current.externalChangePending && !error) return null;

  return (
    <div className="fb-banners">
      {error && (
        <Banner
          key={`error-${state.game}`}
          tone="red"
          actions={
            <>
              {error.retry === "save" && isDirty && (
                <Button size="sm" variant="secondary" onClick={() => void saveNow()} disabled={state.saving}>
                  Try again
                </Button>
              )}
              <IconButton icon="x" size="sm" label="Dismiss error" onClick={() => clearLastError()} />
            </>
          }
        >
          {error.message}
        </Banner>
      )}
      {isGameRunning && (
        <Banner
          key={`running-${state.game}`}
          tone="amber"
          actions={
            isDirty ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void saveNow({ force: true })}
                disabled={state.saving}
              >
                Save anyway
              </Button>
            ) : undefined
          }
        >
          {gameName} is running. It rewrites config.cfg when it closes, so your changes would be lost.
        </Banner>
      )}
      {current.externalChangePending && (
        <Banner
          key={`external-${state.game}`}
          tone="amber"
          actions={
            <>
              <Button size="sm" variant="secondary" onClick={keepMineAfterExternalChange}>
                Keep my changes
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void reload()}>
                Reload and discard mine
              </Button>
            </>
          }
        >
          config.cfg changed outside the app while you had unsaved changes.
        </Banner>
      )}
    </div>
  );
}
