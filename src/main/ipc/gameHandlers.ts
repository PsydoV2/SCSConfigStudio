import { ipcMain } from "electron";
import type { IpcGameStatus, IpcSimpleResult } from "../../shared/types";
import { IPC } from "./channels";
import { getGameStatus, launchGame } from "../services/gameService";
import { errorMessage, assertGameId } from "../services/validation";

export function registerGameHandlers(): void {
  ipcMain.handle(IPC.GAME_GET_STATUS, (): IpcGameStatus => getGameStatus());

  ipcMain.handle(IPC.GAME_LAUNCH, async (_e, gameId: unknown): Promise<IpcSimpleResult> => {
    try {
      return await launchGame(assertGameId(gameId));
    } catch (err) {
      return { success: false, error: errorMessage(err) };
    }
  });
}
