/**
 * Global keyboard shortcuts (DESIGN.md §5). Undo/redo yield to native text
 * undo while focus is in a text field.
 */
import { useEffect, useRef } from "react";
import { useStudio } from "../../state/studio";
import { GAME_IDS } from "../../../shared/types";
import { useSaveFlow } from "../feedback";
import { isTextEditingTarget } from "./shellUtils";
import { useShellActions } from "./useShellActions";

/** Modals (other than the palette) own the keyboard while open; they handle their own Esc. */
const BLOCKING_MODAL =
  '[role="alertdialog"][aria-modal="true"], .sh-welcome[aria-modal="true"]';

export function useShortcuts() {
  const studio = useStudio();
  const { saveNow } = useSaveFlow();
  const actions = useShellActions();

  // Keep the latest closures without re-binding the listener on every render.
  const ref = useRef({ studio, saveNow, actions });
  ref.current = { studio, saveNow, actions };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (document.querySelector(BLOCKING_MODAL)) return;
      const { studio: s, saveNow: save, actions: a } = ref.current;

      if (e.key === "Escape" && s.state.ui.paletteOpen) {
        e.preventDefault();
        s.setUi({ paletteOpen: false });
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (!mod || e.altKey) return;
      const key = e.key.toLowerCase();
      const inText = isTextEditingTarget(e.target);

      switch (key) {
        case "s":
          e.preventDefault();
          if (inText) {
            // Commit a typed readout (it commits on blur) before saving.
            (e.target as HTMLElement).blur();
            setTimeout(() => {
              const cur = ref.current;
              if (cur.studio.isDirty && !cur.studio.state.saving) void cur.saveNow();
            }, 0);
            return;
          }
          if (s.isDirty && !s.state.saving) void save();
          return;
        case "z":
          if (inText) return;
          e.preventDefault();
          if (e.shiftKey) s.redo();
          else s.undo();
          return;
        case "y":
          if (inText) return;
          e.preventDefault();
          s.redo();
          return;
        case "k":
        case "f":
          e.preventDefault();
          s.setUi({ paletteOpen: !s.state.ui.paletteOpen || key === "f" });
          return;
        case "i":
          e.preventDefault();
          a.toggleInspector();
          return;
        case "r":
          e.preventDefault(); // also blocks the dev-mode page reload
          if (!e.repeat) void a.reloadWithConfirm();
          return;
        default: {
          const n = Number.parseInt(e.key, 10);
          if (!e.shiftKey && n >= 1 && n <= GAME_IDS.length) {
            e.preventDefault();
            s.switchGame(GAME_IDS[n - 1]);
          }
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
