import { useCallback, useEffect, useMemo, useState } from "react";
import { CATEGORIES } from "../../../constants/parameters";
import { Icon } from "../ui/Icons";
import { useStudio } from "../../state/studio";
import { categoryIcon, PARAM_MAP, prefersReducedMotion } from "./shellUtils";
import { RailFileBlock } from "./RailFileBlock";

const SCROLL_ID = "settings-scroll";

function findSection(id: string): HTMLElement | null {
  return document.getElementById(`section-${id}`);
}

/** Scroll-spy table of contents for the settings list. */
export function SectionRail() {
  const { unsavedKeys, state, setUi } = useStudio();
  const [active, setActive] = useState<string | null>(CATEGORIES[0]?.id ?? null);

  // Unsaved edits per category. Only an amber dot is shown; the count is for screen readers.
  const unsavedByCat = useMemo(() => {
    const out: Record<string, number> = {};
    for (const k of unsavedKeys) {
      const cat = PARAM_MAP.get(k)?.category;
      if (cat) out[cat] = (out[cat] ?? 0) + 1;
    }
    return out;
  }, [unsavedKeys]);

  // Scroll-spy. Re-attaches whenever the set of rendered sections changes.
  useEffect(() => {
    let io: IntersectionObserver | null = null;
    let signature = "";
    let raf = 0;
    const visible = new Map<string, boolean>();

    const attach = () => {
      const root = document.getElementById(SCROLL_ID);
      const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-section]"));
      const nextSig = (root ? "r:" : "-:") + sections.map((s) => s.dataset.section).join(",");
      if (nextSig === signature) return;
      signature = nextSig;
      io?.disconnect();
      io = null;
      visible.clear();
      if (!root || sections.length === 0) return;

      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            const id = (e.target as HTMLElement).dataset.section;
            if (id) visible.set(id, e.isIntersecting);
          }
          // First section (in document order) that overlaps the top band.
          const current = Array.from(document.querySelectorAll<HTMLElement>("[data-section]"))
            .map((s) => s.dataset.section ?? "")
            .find((id) => visible.get(id));
          if (current) setActive(current);
        },
        { root, rootMargin: "0px 0px -65% 0px", threshold: 0 },
      );
      sections.forEach((s) => io?.observe(s));
    };

    attach();
    const host = document.getElementById("sh-main") ?? document.body;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(attach);
    });
    mo.observe(host, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      io?.disconnect();
    };
  }, []);

  const jumpTo = useCallback(
    (id: string) => {
      setActive(id);
      const go = () => {
        const el = findSection(id);
        el?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
      };
      if (findSection(id)) {
        go();
      } else if (state.ui.filter !== "all" || state.ui.query) {
        // Section is filtered out: clear filters, then scroll once it renders.
        setUi({ filter: "all", query: "" });
        requestAnimationFrame(() => requestAnimationFrame(go));
      }
    },
    [setUi, state.ui.filter, state.ui.query],
  );

  return (
    <aside className="sh-rail">
      <nav className="sh-rail__nav" aria-label="Sections">
        <ul className="sh-rail__list">
          {CATEGORIES.map((c) => {
            const unsaved = unsavedByCat[c.id] ?? 0;
            const isActive = active === c.id;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  className={`sh-rail__item ${isActive ? "is-active" : ""}`}
                  aria-current={isActive ? "location" : undefined}
                  title={c.label}
                  aria-label={unsaved > 0 ? `${c.label}, ${unsaved} unsaved` : c.label}
                  onClick={() => jumpTo(c.id)}
                >
                  <span className="sh-rail__icon">
                    <Icon name={categoryIcon(c.icon)} size={16} />
                    {unsaved > 0 && <span className="sh-rail__dot sh-rail__dot--compact" aria-hidden="true" />}
                  </span>
                  <span className="sh-rail__label">{c.label}</span>
                  {unsaved > 0 && (
                    <span className="sh-rail__meta" aria-hidden="true">
                      <span className="sh-rail__dot" />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <RailFileBlock />
    </aside>
  );
}
