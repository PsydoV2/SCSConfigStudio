import { useEffect, useRef, useState } from "react";
import { useStudio } from "./state/studio";
import { SettingsList } from "./components/settings/SettingsList";
import { Inspector } from "./components/inspector/Inspector";
import { BannerStack } from "./components/feedback";
import { TitleBar } from "./components/shell/TitleBar";
import { SectionRail } from "./components/shell/SectionRail";
import { Toolbar } from "./components/shell/Toolbar";
import { StatusStrip } from "./components/shell/StatusStrip";
import { SaveBar } from "./components/shell/SaveBar";
import { CommandPalette } from "./components/shell/CommandPalette";
import { ConfigMissing } from "./components/shell/ConfigMissing";
import { LoadingSkeleton } from "./components/shell/LoadingSkeleton";
import { Welcome } from "./components/shell/Welcome";
import { useShortcuts } from "./components/shell/useShortcuts";
import { useExternalChangeToast } from "./components/shell/useExternalChangeToast";
import { useMediaQuery } from "./components/shell/hooks";

/** Below this width the inspector floats over the list instead of taking a column. */
const NARROW_QUERY = "(max-width: 1099.98px)";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function App() {
  const { state, current, isDirty, setUi } = useStudio();
  const narrow = useMediaQuery(NARROW_QUERY);
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const { inspectorOpen, paletteOpen } = state.ui;

  useShortcuts();
  useExternalChangeToast();

  // Auto-collapse the inspector when the window becomes narrow.
  const wasNarrow = useRef(narrow);
  useEffect(() => {
    if (narrow && !wasNarrow.current) setUi({ inspectorOpen: false });
    wasNarrow.current = narrow;
  }, [narrow, setUi]);

  // Esc closes the slide-over inspector (the palette handles its own Esc).
  useEffect(() => {
    if (!narrow || !inspectorOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || paletteOpen) return;
      if (document.querySelector('[role="alertdialog"][aria-modal="true"]')) return;
      setUi({ inspectorOpen: false });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [narrow, inspectorOpen, paletteOpen, setUi]);

  // Narrow slide-over is modal: remember focus, move it in, restore it on close.
  const overlay = narrow && inspectorOpen;
  const overlayRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!overlay) return;
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const raf = requestAnimationFrame(() => {
      const root = overlayRef.current;
      if (!root || root.contains(document.activeElement)) return;
      const target =
        root.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ??
        root.querySelector<HTMLElement>(FOCUSABLE) ??
        root;
      target.focus();
    });
    return () => {
      cancelAnimationFrame(raf);
      if (returnTo && document.contains(returnTo)) returnTo.focus();
    };
  }, [overlay]);

  const firstLoad = (current.status === "idle" || current.status === "loading") && current.mtimeMs === null;
  const unavailable = current.status === "missing" || current.status === "error";
  const showWelcome = state.settings?.onboardingDone === false && !welcomeDismissed;

  return (
    <div className={`sh-app ${narrow ? "is-narrow" : ""}`}>
      <TitleBar />
      <div className="sh-banners" role="status" aria-live="polite">
        <BannerStack />
      </div>

      <div className={`sh-body ${inspectorOpen && !narrow ? "has-inspector" : ""}`}>
        <div className="sh-rail-slot" inert={overlay || undefined}>
          <SectionRail />
        </div>

        <main id="sh-main" className="sh-main" aria-label="Settings" inert={overlay || undefined}>
          {unavailable ? (
            <div className="sh-main__scroll">
              <ConfigMissing />
            </div>
          ) : (
            <>
              <Toolbar />
              <div className="sh-main__body">{firstLoad ? <LoadingSkeleton /> : <SettingsList />}</div>
              {isDirty && !inspectorOpen && !firstLoad && <SaveBar />}
            </>
          )}
        </main>

        {inspectorOpen && (
          <>
            {narrow && (
              <div className="sh-scrim" aria-hidden="true" onClick={() => setUi({ inspectorOpen: false })} />
            )}
            {narrow ? (
              <div
                ref={overlayRef}
                className="sh-inspector sh-inspector--overlay"
                role="dialog"
                aria-modal="true"
                aria-label="Inspector"
                data-modal="inspector"
                tabIndex={-1}
              >
                <Inspector />
              </div>
            ) : (
              <div className="sh-inspector">
                <Inspector />
              </div>
            )}
          </>
        )}
      </div>

      <StatusStrip />

      {paletteOpen && <CommandPalette />}
      {showWelcome && <Welcome onDone={() => setWelcomeDismissed(true)} />}
    </div>
  );
}
