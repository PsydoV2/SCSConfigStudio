/**
 * One manifest row: [marker][label · hint][control][reset]. Calm at rest (DESIGN.md §7):
 * key, range, impact, default/recommended and the raw line live in the details.
 * Clicking the row background (or the label) expands the details.
 */
import { memo, useCallback, useId, useState, type MouseEvent } from "react";
import { PARAM_BY_KEY } from "../../../constants/parameters";
import type { ParameterDef, ParamValues } from "../../../shared/types";
import { formatValue } from "../../state/studio";
import { Icon } from "../ui/Icons";
import { IconButton, Segmented } from "../ui/primitives";
import { GaugeSlider } from "./GaugeSlider";
import { ImpactFacts } from "./ImpactChips";
import { fixed, rawNumber } from "./numbers";
import { ToggleSwitch, type ControlTone } from "./ToggleSwitch";

export interface SettingRowProps {
  def: ParameterDef;
  value: number;
  saved: number;
  /** Comma-joined indexes into def.requires that are not satisfied ("" = all fine). */
  unmet: string;
  /** Non-zero when the row was just located (palette, rail). Changes re-trigger the flash. */
  flashNonce: number;
  setValue: (key: string, value: number, opts?: { coalesce?: boolean }) => void;
  resetKey: (key: string) => void;
  stageMany: (patch: ParamValues) => void;
}

/** Selects with more options than this, or long labels, use a native select. */
const MAX_SEGMENTS = 5;
const MAX_SEGMENT_CHARS = 30;

function fitsSegmented(def: ParameterDef): boolean {
  const opts = def.options ?? [];
  if (opts.length === 0 || opts.length > MAX_SEGMENTS) return false;
  return opts.reduce((n, o) => n + o.label.length, 0) <= MAX_SEGMENT_CHARS;
}

export const SettingRow = memo(function SettingRow({
  def,
  value,
  saved,
  unmet,
  flashNonce,
  setValue,
  resetKey,
  stageMany,
}: SettingRowProps) {
  const [expanded, setExpanded] = useState(false);
  const uid = useId();
  const labelId = `${uid}-label`;
  const detailsId = `${uid}-details`;
  const hintId = `${uid}-hint`;
  const stateId = `${uid}-state`;

  const unsaved = value !== saved;
  const wasText = unsaved ? formatValue(def.key, saved) : undefined;
  const modified = value !== def.defaultValue;
  const tone: ControlTone = unsaved ? "unsaved" : modified ? "modified" : "default";
  /** Hint + (when not at default/saved) the row state, for every control. */
  const describedBy = unsaved || modified ? `${hintId} ${stateId}` : hintId;

  const risk = def.risk;
  const risky =
    !!risk && ((risk.above !== undefined && value > risk.above) || (risk.below !== undefined && value < risk.below));

  const unmetReqs =
    unmet === "" || !def.requires
      ? []
      : unmet
          .split(",")
          .map((i) => def.requires?.[Number(i)])
          .filter((r): r is NonNullable<typeof r> => !!r);

  const change = useCallback(
    (v: number, coalesce = false) => setValue(def.key, v, coalesce ? { coalesce: true } : undefined),
    [setValue, def.key],
  );

  const onRowClick = (e: MouseEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (t.closest("button, input, select, a, .st-control, .st-row__details")) return;
    setExpanded((x) => !x);
  };

  // ── Control ────────────────────────────────────────────────────────────────
  let control: React.ReactNode = null;
  if (def.type === "slider") {
    control = (
      <GaugeSlider
        paramKey={def.key}
        label={def.label}
        labelId={labelId}
        value={value}
        min={def.min ?? 0}
        max={def.max ?? 1}
        step={def.step ?? 1}
        defaultValue={def.defaultValue}
        recommended={def.recommended}
        unit={def.unit}
        tone={tone}
        was={wasText}
        riskAbove={risk?.above}
        riskBelow={risk?.below}
        describedBy={describedBy}
        onChange={change}
      />
    );
  } else if (def.type === "toggle") {
    control = (
      <ToggleSwitch
        checked={value !== 0}
        tone={tone}
        labelledBy={labelId}
        describedBy={describedBy}
        was={wasText}
        onToggle={() => change(value !== 0 ? 0 : 1)} />
    );
  } else if (fitsSegmented(def)) {
    control = (
      <div className={`st-select-wrap st-select-wrap--${tone}`}>
        <Segmented<number>
          size="sm"
          label={def.label}
          describedBy={describedBy}
          value={value}
          onChange={(v) => change(v)}
          options={(def.options ?? []).map((o) => ({ value: o.value, label: o.label, title: o.note }))}
          className="st-seg"
        />
        {wasText !== undefined && <span className="st-was" aria-hidden="true">was {wasText}</span>}
      </div>
    );
  } else {
    const known = def.options?.some((o) => o.value === value);
    control = (
      <div className={`st-select-wrap st-select-wrap--${tone}`}>
        <span className="st-select">
          <select
            aria-labelledby={labelId}
            aria-describedby={describedBy}
            value={value}
            onChange={(e) => change(Number(e.currentTarget.value))}
          >
            {!known && <option value={value}>{rawNumber(value)} (custom)</option>}
            {(def.options ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.note ? `${o.label} (${o.note})` : o.label}
              </option>
            ))}
          </select>
          <Icon name="chevronDown" size={14} className="st-select__chev" />
        </span>
        {wasText !== undefined && <span className="st-was" aria-hidden="true">was {wasText}</span>}
      </div>
    );
  }

  const showRec = def.recommended !== undefined && def.recommended !== value;

  return (
    <div
      id={`row-${def.key}`}
      data-key={def.key}
      className={`st-row st-row--${tone}${expanded ? " is-expanded" : ""}${risky ? " is-risky" : ""}`}
      onClick={onRowClick}
    >
      {flashNonce > 0 && <span key={flashNonce} className="st-row__flash" aria-hidden="true" />}
      <span className="st-row__marker" aria-hidden="true" />

      <div className="st-row__meta">
        <button
          type="button"
          id={labelId}
          className="st-row__label"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded((x) => !x)}
        >
          <span>{def.label}</span>
          <Icon name="chevronRight" size={12} className="st-row__chev" />
        </button>
        {(unsaved || modified) && (
          <span id={stateId} className="visually-hidden">
            {unsaved ? `Unsaved change, was ${wasText}` : "Changed from default"}
          </span>
        )}
        <p id={hintId} className="st-row__hint" title={def.hint}>
          {def.hint}
        </p>

        {risky && risk && (
          <p className="st-row__note st-row__note--risk" role="status">
            <Icon name="alert" size={13} />
            <span className="st-row__note-text" title={risk.message}>{risk.message}</span>
          </p>
        )}
        {unmetReqs.map((req) => {
          const dep = PARAM_BY_KEY[req.key];
          const depLabel = dep?.label ?? req.key;
          const turnOn = dep?.type === "toggle" && req.value === 1;
          const target = formatValue(req.key, req.value);
          const action = turnOn ? "turn on" : `set to ${target}`;
          const actionLabel = turnOn ? `Turn on ${depLabel}` : `Set ${depLabel} to ${target}`;
          return (
            <p key={req.key} className="st-row__note st-row__note--link">
              <Icon name="link" size={13} />
              <span className="st-row__note-text" title={req.reason}>
                {req.reason}
                <span aria-hidden="true"> —</span>
              </span>
              <button
                type="button"
                className="st-textbtn"
                aria-label={actionLabel}
                onClick={() => stageMany({ [req.key]: req.value })}
              >
                {action}
              </button>
            </p>
          );
        })}
      </div>

      <div className="st-control">{control}</div>

      <div className="st-row__actions">
        <IconButton
          icon="reset"
          size="sm"
          label={`Reset to default (${formatValue(def.key, def.defaultValue)})`}
          className={`st-reset${modified ? "" : " is-idle"}`}
          tabIndex={modified ? 0 : -1}
          aria-hidden={modified ? undefined : true}
          onClick={() => resetKey(def.key)}
        />
      </div>

      <div className="st-row__details" id={detailsId} inert={!expanded}>
        <div className="st-row__details-inner">
          <div className="st-details">
            {def.description && <p className="st-details__desc">{def.description}</p>}
            {def.note && (
              <p className="st-details__note">
                <Icon name="info" size={13} />
                <span>{def.note}</span>
              </p>
            )}
            {def.restart && <p className="st-details__restart">Takes effect after you restart the game.</p>}
            <div className="st-details__facts">
              <code className="st-details__key">{def.cfgKey}</code>
              {def.type === "slider" && (
                <span>
                  Range{" "}
                  <span className="num st-details__val">
                    {fixed(def.min ?? 0, def.step)}–{fixed(def.max ?? 1, def.step)}
                    {def.unit ? ` ${def.unit}` : ""}
                  </span>
                </span>
              )}
              <span>
                Default <span className="num st-details__val">{formatValue(def.key, def.defaultValue)}</span>
              </span>
              {def.recommended !== undefined && (
                <span className="st-details__rec">
                  Recommended <span className="num st-details__val">{formatValue(def.key, def.recommended)}</span>
                  {showRec && def.recommended !== undefined && (
                    <button
                      type="button"
                      className="st-textbtn"
                      onClick={() => def.recommended !== undefined && change(def.recommended)}
                    >
                      Use recommended
                    </button>
                  )}
                </span>
              )}
              <ImpactFacts impact={def.impact} />
            </div>
            <code className="st-details__line">
              uset {def.cfgKey} "{rawNumber(value)}"
            </code>
          </div>
        </div>
      </div>
    </div>
  );
});
