import { memo } from "react";
import type { ImpactLevels } from "../../../shared/types";

const LEVEL_WORD = ["none", "low", "medium", "high"] as const;
const ORDER: Array<{ id: keyof ImpactLevels; name: string }> = [
  { id: "gpu", name: "GPU" },
  { id: "cpu", name: "CPU" },
  { id: "vram", name: "VRAM" },
];

/** Performance cost as plain text for the expanded details: "GPU cost: medium". */
export const ImpactFacts = memo(function ImpactFacts({ impact }: { impact?: ImpactLevels }) {
  if (!impact) return null;
  const items = ORDER.filter((o) => (impact[o.id] ?? 0) > 0);
  if (items.length === 0) return null;
  return (
    <>
      {items.map((o) => (
        <span key={o.id}>
          {o.name} cost: <span className="st-details__val">{LEVEL_WORD[impact[o.id] ?? 0]}</span>
        </span>
      ))}
    </>
  );
});
