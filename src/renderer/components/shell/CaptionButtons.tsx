import { useEffect, useState } from "react";

/** Drawn instead of taken from Segoe Fluent Icons, because Linux doesn't have that font. */
function Glyph({ d }: { d: string }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Windows-style caption buttons, 46×40 each. */
export function CaptionButtons() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let alive = true;
    window.api.window
      .isMaximized()
      .then((m) => alive && setMaximized(m))
      .catch(() => undefined);
    const off = window.api.window.onMaximizedChange(setMaximized);
    return () => {
      alive = false;
      off();
    };
  }, []);

  return (
    <div className="sh-caption" role="group" aria-label="Window">
      <button
        type="button"
        className="sh-caption__btn"
        aria-label="Minimize"
        title="Minimize"
        onClick={() => window.api.window.minimize()}
      >
        <Glyph d="M0 5.5h10" />
      </button>
      <button
        type="button"
        className="sh-caption__btn"
        aria-label={maximized ? "Restore" : "Maximize"}
        title={maximized ? "Restore" : "Maximize"}
        onClick={() => window.api.window.maximize()}
      >
        <Glyph d={maximized ? "M.5 2.5h7v7h-7zM2.5 2.5v-2h7v7h-2" : "M.5.5h9v9h-9z"} />
      </button>
      <button
        type="button"
        className="sh-caption__btn sh-caption__btn--close"
        aria-label="Close"
        title="Close"
        onClick={() => window.api.window.close()}
      >
        <Glyph d="M.5.5l9 9M9.5.5l-9 9" />
      </button>
    </div>
  );
}
