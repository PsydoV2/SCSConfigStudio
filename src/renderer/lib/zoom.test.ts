import { expect, it } from "vitest";
import { resolveZoom, zoomCommandForKey } from "./zoom";

it("steps through the levels and stops at both ends", () => {
  expect(resolveZoom(1, "in")).toBe(1.1);
  expect(resolveZoom(1, "out")).toBe(0.9);
  expect(resolveZoom(1.3, "out")).toBe(1.25);
  expect(resolveZoom(2, "in")).toBe(2);
  expect(resolveZoom(0.8, "out")).toBe(0.8);
  expect(resolveZoom(1.5, "reset")).toBe(1);
});

it("recognises the zoom shortcuts only", () => {
  const key = (key: string, mods = {}) => ({ key, code: "", ctrlKey: true, metaKey: false, altKey: false, ...mods });
  expect(zoomCommandForKey(key("+"))).toBe("in");
  expect(zoomCommandForKey(key("-"))).toBe("out");
  expect(zoomCommandForKey(key("0"))).toBe("reset");
  expect(zoomCommandForKey(key("s"))).toBeNull();
  expect(zoomCommandForKey(key("+", { ctrlKey: false }))).toBeNull();
});
