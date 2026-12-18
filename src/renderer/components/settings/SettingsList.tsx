/**
 * The main settings list: one scroll, grouped by category. The shell's rail
 * scroll-spies `section[data-section]` inside `#settings-scroll`.
 */
import "../../styles/settings.css";
import { useEffect, useMemo, useState } from "react";
import { CATEGORIES, PARAMETERS } from "../../../constants/parameters";
import type { ParameterDef, ParamValues } from "../../../shared/types";
import { useStudio, type ListFilter } from "../../state/studio";
import { Button } from "../ui/primitives";
import { SettingRow } from "./SettingRow";

const FLASH_MS = 900;
const PRIMARY_CONTROL =
  'input[type="range"], [role="switch"], [role="radio"][tabindex="0"], select';

function matches(p: ParameterDef, q: string): boolean {
  if (!q) return true;
  const hay = [p.label, p.cfgKey, p.hint, p.description, ...(p.tags ?? [])].join("\n").toLowerCase();
  return hay.includes(q);
}

function unmetOf(p: ParameterDef, values: ParamValues): string {
  if (!p.requires?.length) return "";
  const out: number[] = [];
  p.requires.forEach((r, i) => {
    if (values[r.key] !== r.value) out.push(i);
  });
  return out.join(",");
}

function emptyMessage(filter: ListFilter, query: string): string {
  if (query.trim()) return `No settings match “${query.trim()}”`;
  if (filter === "unsaved") return "No unsaved changes";
  if (filter === "modified") return "Every setting is at its game default";
  return "No settings to show";
}

export function SettingsList() {
  const { current, unsavedKeys, modifiedKeys, state, setUi, setValue, resetKey, stageMany } = useStudio();
  const { filter, query, focusRequest } = state.ui;
  const { values, saved } = current;
  const q = query.trim().toLowerCase();

  const unsavedSet = useMemo(() => new Set(unsavedKeys), [unsavedKeys]);
  const modifiedSet = useMemo(() => new Set(modifiedKeys), [modifiedKeys]);

  const groups = useMemo(() => {
    const pass = (p: ParameterDef) =>
      (filter === "all" || (filter === "modified" ? modifiedSet.has(p.key) : unsavedSet.has(p.key))) &&
      matches(p, q);
    return CATEGORIES.map((cat) => ({
      cat,
      params: PARAMETERS.filter((p) => p.category === cat.id && pass(p)),
    })).filter((g) => g.params.length > 0);
  }, [filter, q, modifiedSet, unsavedSet]);

  // ── Locate a row (palette, rail, inspector) ────────────────────────────────
  const [flash, setFlash] = useState<{ key: string; nonce: number } | null>(null);

  useEffect(() => {
    if (!focusRequest) return;
    const { key, nonce } = focusRequest;
    let timer = 0;
    const raf = requestAnimationFrame(() => {
      const row = document.getElementById(`row-${key}`);
      if (!row) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      row.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
      row.querySelector<HTMLElement>(`.st-control :is(${PRIMARY_CONTROL})`)?.focus({ preventScroll: true });
      setFlash({ key, nonce });
      timer = window.setTimeout(() => setFlash((f) => (f?.nonce === nonce ? null : f)), FLASH_MS + 50);
    });
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [focusRequest]);

  return (
    <div id="settings-scroll" className="st-scroll">
      {groups.length === 0 ? (
        <div className="st-empty" role="status">
          <p className="st-empty__title">{emptyMessage(filter, query)}</p>
          <Button variant="ghost" size="sm" onClick={() => setUi({ query: "", filter: "all" })}>
            Clear filter
          </Button>
        </div>
      ) : (
        groups.map(({ cat, params }) => (
          <section
            key={cat.id}
            id={`section-${cat.id}`}
            data-section={cat.id}
            className="st-section"
            aria-labelledby={`section-title-${cat.id}`}
          >
            <header className="st-section__head">
              <h2 id={`section-title-${cat.id}`} className="st-section__title">
                {cat.label}
              </h2>
            </header>
            <div className="st-rows">
              {params.map((p) => (
                <SettingRow
                  key={p.key}
                  def={p}
                  value={values[p.key] ?? p.defaultValue}
                  saved={saved[p.key] ?? p.defaultValue}
                  unmet={unmetOf(p, values)}
                  flashNonce={flash?.key === p.key ? flash.nonce : 0}
                  setValue={setValue}
                  resetKey={resetKey}
                  stageMany={stageMany}
                />
              ))}
            </div>
          </section>
        ))
      )}
      <div className="st-end" aria-hidden="true" />
    </div>
  );
}
