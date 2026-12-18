/** Read-only diff lines: label, cvar key, old → new. */
import type { DiffRow } from "./params";

export function DiffList({ rows, label }: { rows: DiffRow[]; label: string }) {
  if (rows.length === 0) return <p className="in-diff__empty">No differences.</p>;
  return (
    <ul className="in-diff" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key} className="in-diff__row">
          <span className="in-diff__label">{r.label}</span>
          <span className="in-diff__line">
            <code className="in-key">{r.cfgKey}</code>
            <ValueChange from={r.from} to={r.to} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ValueChange({ from, to }: { from: string; to: string }) {
  return (
    <span className="in-change num">
      <span className="in-change__from">{from}</span>
      <span className="in-change__arrow" aria-hidden="true">
        →
      </span>
      <span className="visually-hidden"> to </span>
      <span className="in-change__to">{to}</span>
    </span>
  );
}
