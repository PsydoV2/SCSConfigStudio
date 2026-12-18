/**
 * Save and restore flows with their guards (game running / status unknown →
 * confirm + force, external change pending → block) and confirmations
 * (toast with "Show backups"). Failures persist as a banner (errorStore).
 */
import { useCallback, useRef } from "react";
import { GAMES } from "../../../constants/parameters";
import type { BackupEntry, GameId } from "../../../shared/types";
import { useStudio } from "../../state/studio";
import { useConfirm } from "./ConfirmProvider";
import { clearLastError, setLastError } from "./errorStore";
import { formatClock, formatDate } from "./time";
import { errorText, plural } from "./text";
import { useToast } from "./ToastProvider";

export interface SaveOptions {
  /** Skip the game-running check (the user already chose "Save anyway"). */
  force?: boolean;
}

export interface SaveFlow {
  saveNow: (opts?: SaveOptions) => Promise<void>;
  restoreNow: (backup: BackupEntry) => Promise<void>;
}

/** Shared by every hook instance: save and restore never overlap. */
let inFlight = false;

function nameOf(game: GameId): string {
  return GAMES.find((g) => g.id === game)?.name ?? "The game";
}

export function useSaveFlow(): SaveFlow {
  const studio = useStudio();
  const confirm = useConfirm();
  const toast = useToast();

  // Always read the freshest studio state inside async flows.
  const ref = useRef(studio);
  ref.current = studio;

  const showBackups = useCallback(() => {
    ref.current.setUi({ inspectorOpen: true, inspectorTab: "backups" });
  }, []);

  const saveNow = useCallback(
    async (opts?: SaveOptions) => {
      const s = ref.current;
      if (!s.isDirty || s.state.saving || inFlight) return;
      if (s.current.externalChangePending) {
        toast.show({
          tone: "warning",
          message: "config.cfg changed outside the app. Choose Keep my changes or Reload from disk first.",
        });
        return;
      }
      const game = s.state.game;
      const name = nameOf(game);
      inFlight = true;
      try {
        const count = s.unsavedKeys.length;
        let res = await s.save({ game, force: opts?.force });
        const code: string | undefined = res.success ? undefined : res.errorCode;
        if (code === "GAME_RUNNING" || code === "GAME_STATUS_UNKNOWN") {
          const ok = await confirm(
            code === "GAME_RUNNING"
              ? {
                  title: `${name} is running`,
                  body: "The game rewrites config.cfg when it closes, so these changes would be lost. Close the game first, or save anyway and don't change settings in-game.",
                  confirmLabel: "Save anyway",
                  cancelLabel: "Cancel",
                }
              : {
                  title: `Couldn't check if ${name} is running`,
                  body: "If the game is open it rewrites config.cfg when it closes. Close it first, or save anyway.",
                  confirmLabel: "Save anyway",
                  cancelLabel: "Cancel",
                },
          );
          if (!ok) return;
          res = await ref.current.save({ game, force: true });
        }
        if (res.success) {
          clearLastError(game);
          if (res.unchanged) {
            toast.show({ tone: "info", message: "config.cfg already has these values. Nothing to save." });
          } else {
            toast.show({
              tone: "success",
              message: `Saved ${plural(count, "change")} to config.cfg. Backup created.`,
              action: { label: "Show backups", onClick: showBackups },
            });
          }
        } else {
          setLastError({ game, message: errorText(`save ${name}'s config.cfg`, res.error), retry: "save" });
        }
      } finally {
        inFlight = false;
      }
    },
    [confirm, toast, showBackups],
  );

  const restoreNow = useCallback(
    async (backup: BackupEntry) => {
      if (inFlight) return;
      const s = ref.current;
      const game = s.state.game;
      const name = nameOf(game);
      inFlight = true;
      try {
        const when = `${formatClock(backup.createdAt)}, ${formatDate(backup.createdAt)}`;
        const unsaved = s.unsavedKeys.length;
        const body =
          "config.cfg will be replaced with this backup. The current file is backed up first, so you can undo this." +
          (unsaved > 0 ? ` Your ${plural(unsaved, "unsaved change")} will be discarded.` : "");
        const ok = await confirm({ title: `Restore backup from ${when}?`, body, confirmLabel: "Restore backup" });
        if (!ok) return;

        let res = await ref.current.restoreBackup(backup.path, { game });
        const code: string | undefined = res.success ? undefined : res.errorCode;
        if (code === "GAME_RUNNING" || code === "GAME_STATUS_UNKNOWN") {
          const force = await confirm(
            code === "GAME_RUNNING"
              ? {
                  title: `${name} is running`,
                  body: "The game rewrites config.cfg when it closes, so the restored file would be overwritten. Close the game first, or restore anyway and don't change settings in-game.",
                  confirmLabel: "Restore anyway",
                  cancelLabel: "Cancel",
                }
              : {
                  title: `Couldn't check if ${name} is running`,
                  body: "If the game is open it rewrites config.cfg when it closes. Close it first, or restore anyway.",
                  confirmLabel: "Restore anyway",
                  cancelLabel: "Cancel",
                },
          );
          if (!force) return;
          res = await ref.current.restoreBackup(backup.path, { game, force: true });
        }
        if (res.success) {
          clearLastError(game);
          toast.show({ tone: "success", message: "Backup restored. The previous file was backed up first." });
        } else {
          setLastError({ game, message: errorText(`restore ${name}'s backup`, res.error), retry: null });
        }
      } finally {
        inFlight = false;
      }
    },
    [confirm, toast],
  );

  return { saveNow, restoreNow };
}
