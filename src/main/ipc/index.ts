import { registerConfigHandlers } from "./configHandlers";
import { registerBackupHandlers } from "./backupHandlers";
import { registerGameHandlers } from "./gameHandlers";
import { registerSystemHandlers } from "./systemHandlers";
import { registerWindowHandlers } from "./windowHandlers";
import { registerSettingsHandlers } from "./settingsHandlers";

export function registerAllIpcHandlers(): void {
  registerConfigHandlers();
  registerBackupHandlers();
  registerGameHandlers();
  registerSystemHandlers();
  registerWindowHandlers();
  registerSettingsHandlers();
}
