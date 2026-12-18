import { memo } from "react";

export type ControlTone = "unsaved" | "modified" | "default";

interface ToggleSwitchProps {
  checked: boolean;
  tone: ControlTone;
  labelledBy: string;
  describedBy?: string;
  /** Saved value text, shown as "was X" under On/Off while unsaved. */
  was?: string;
  onToggle: () => void;
}

/** On/off switch. The "On"/"Off" text sits in the readout column so rows align. */
export const ToggleSwitch = memo(function ToggleSwitch({ checked, tone, labelledBy, describedBy, was, onToggle }: ToggleSwitchProps) {
  return (
    <div className={`st-toggle st-toggle--${tone}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={`st-toggle__track ${checked ? "is-on" : ""}`}
        onClick={onToggle}
      >
        <span className="st-toggle__knob" aria-hidden="true" />
      </button>
      <span className="st-toggle__text" aria-hidden="true">
        {checked ? "On" : "Off"}
        {was !== undefined && <span className="st-was">was {was}</span>}
      </span>
    </div>
  );
});
