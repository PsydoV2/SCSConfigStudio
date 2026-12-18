/**
 * Shell-level actions shared by the command palette, shortcuts and toolbar,
 * so every entry point behaves (and confirms) the same way.
 */
import { useCallback } from "react";
import { useStudio } from "../../state/studio";
import { useConfirm, useToast } from "../feedback";
import type { ParamValues, ThemePreference } from "../../../shared/types";
import { plural } from "./shellUtils";

/** Structural subset of PresetDef (constants/presets) that the shell needs. */
export interface PresetLike {
  id: string;
  name: string;
  values: ParamValues;
}

const THEME_CYCLE: ThemePreference[] = ["system", "dark", "light"];

export const THEME_LABEL: Record<ThemePreference, string> = { system: "System", dark: "Dark", light: "Light" };

export function nextTheme(t: ThemePreference): ThemePreference {
  return THEME_CYCLE[(THEME_CYCLE.indexOf(t) + 1) % THEME_CYCLE.length];
}

export function useShellActions() {
  const studio = useStudio();
  const toast = useToast();
  const confirm = useConfirm();
  const { reload, unsavedKeys, stageMany, discardAll, setUi, setTheme, state } = studio;
  const unsavedCount = unsavedKeys.length;

  const reloadWithConfirm = useCallback(async () => {
    if (unsavedCount > 0) {
      const ok = await confirm({
        title: "Reload config.cfg from disk?",
        body: `Your ${plural(unsavedCount, "unsaved change")} will be discarded.`,
        confirmLabel: "Discard and reload",
        cancelLabel: "Keep my changes",
        tone: "danger",
      });
      if (!ok) return;
    }
    const ok = await reload();
    toast.show(
      ok
        ? { message: "Reloaded config.cfg from disk.", tone: "info" }
        : { message: "Couldn't reload config.cfg. Check the file location and try again.", tone: "error" },
    );
  }, [unsavedCount, confirm, reload, toast]);

  const applyPreset = useCallback(
    (preset: PresetLike) => {
      const revert = stageMany(preset.values);
      if (!revert) return; // preset already matches: nothing to undo or announce
      toast.show({
        message: `Applied ${preset.name}. Review the changes and save.`,
        tone: "info",
        action: { label: "Undo", onClick: revert },
      });
    },
    [stageMany, toast],
  );

  const discardWithUndo = useCallback(() => {
    if (unsavedCount === 0) return;
    const count = unsavedCount;
    const revert = discardAll();
    if (!revert) return;
    toast.show({
      message: `Discarded ${plural(count, "change")}.`,
      tone: "info",
      action: { label: "Undo", onClick: revert },
    });
  }, [unsavedCount, discardAll, toast]);

  const toggleInspector = useCallback(
    () => setUi({ inspectorOpen: !state.ui.inspectorOpen }),
    [setUi, state.ui.inspectorOpen],
  );

  const openPalette = useCallback(() => setUi({ paletteOpen: true }), [setUi]);

  const theme = state.settings?.theme ?? "system";
  const cycleTheme = useCallback(() => setTheme(nextTheme(theme)), [setTheme, theme]);

  return { reloadWithConfirm, applyPreset, discardWithUndo, toggleInspector, openPalette, cycleTheme, theme };
}
