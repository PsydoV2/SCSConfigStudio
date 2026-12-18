import { useEffect, useState } from "react";

/** Windows caption buttons (Segoe Fluent Icons glyphs), 46×40 each. */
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
        <span className="sh-caption__glyph" aria-hidden="true">
          {"\uE921"}
        </span>
      </button>
      <button
        type="button"
        className="sh-caption__btn"
        aria-label={maximized ? "Restore" : "Maximize"}
        title={maximized ? "Restore" : "Maximize"}
        onClick={() => window.api.window.maximize()}
      >
        <span className="sh-caption__glyph" aria-hidden="true">
          {maximized ? "\uE923" : "\uE922"}
        </span>
      </button>
      <button
        type="button"
        className="sh-caption__btn sh-caption__btn--close"
        aria-label="Close"
        title="Close"
        onClick={() => window.api.window.close()}
      >
        <span className="sh-caption__glyph" aria-hidden="true">
          {"\uE8BB"}
        </span>
      </button>
    </div>
  );
}
