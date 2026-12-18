import { Icon } from "../ui/Icons";
import { IconButton } from "../ui/primitives";
import { useStudio } from "../../state/studio";

/**
 * One-line "which file am I editing" footer of the rail. The full path is in the
 * tooltip; changing or resetting the location lives in the command palette.
 */
export function RailFileBlock() {
  const { current, openConfigFolder } = useStudio();
  const path = current.configPath;
  const title = path ? (current.isCustomPath ? `${path}\nCustom location` : path) : "config.cfg not found";

  return (
    <section className="sh-file" aria-label="Config file">
      <span className="sh-file__name" title={title}>
        <Icon name="file" size={14} className="sh-file__icon" />
        <span className="sh-file__path mono">config.cfg</span>
        {current.isCustomPath && <span className="visually-hidden">, custom location</span>}
      </span>
      <IconButton icon="folder" size="sm" label="Open folder" disabled={!path} onClick={openConfigFolder} />
    </section>
  );
}
