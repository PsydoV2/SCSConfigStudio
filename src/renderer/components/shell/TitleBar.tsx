import { BrandMark, Icon } from "../ui/Icons";
import { IconButton, Kbd } from "../ui/primitives";
import { useStudio } from "../../state/studio";
import { CaptionButtons } from "./CaptionButtons";
import { GameSwitcher } from "./GameSwitcher";
import { useAppVersion } from "./hooks";
import { useShellActions } from "./useShellActions";

/** macOS keeps its own window buttons, they sit on top of the left end of the bar. */
const isMac = navigator.userAgent.includes("Macintosh");

export function TitleBar() {
  const { state } = useStudio();
  const { openPalette, toggleInspector } = useShellActions();
  const version = useAppVersion();

  return (
    <header className={`sh-titlebar ${isMac ? "is-mac" : ""}`} data-tauri-drag-region="deep">
      <div className="sh-titlebar__brand" title={version ? `SCS Config Studio v${version}` : "SCS Config Studio"}>
        <BrandMark size={18} />
        <span className="sh-titlebar__name">SCS Config Studio</span>
      </div>

      <div className="sh-titlebar__games">
        <GameSwitcher />
      </div>

      <div className="sh-titlebar__drag" />

      <button
        type="button"
        className="sh-search-trigger" onClick={openPalette}
        aria-label="Search settings and actions"
        aria-keyshortcuts="Control+K"
      >
        <Icon name="search" size={14} />
        <span className="sh-search-trigger__label">Search settings and actions</span>
        <Kbd>Ctrl K</Kbd>
      </button>

      <div className="sh-titlebar__tools">
        <IconButton
          icon="panelRight"
          label={state.ui.inspectorOpen ? "Hide inspector" : "Show inspector"}
          shortcut="Ctrl I"
          keyshortcuts="Control+I"
          active={state.ui.inspectorOpen}
          aria-pressed={state.ui.inspectorOpen}
          onClick={toggleInspector}
        />
      </div>

      {!isMac && <CaptionButtons />}
    </header>
  );
}
