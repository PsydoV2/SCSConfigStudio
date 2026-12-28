import { describe, expect, it } from "vitest";
import { applyParamValuesToContent, contentToParamValues, sanitizeParamValues } from "./configFormat";

describe("applyParamValuesToContent", () => {
  it("changes only the given keys and keeps line endings, spacing and comments", () => {
    const cfg = '# config\r\nuset g_traffic "1.0"\r\n  uset  g_fps  "0" # x\r\nuset r_unknown "abc"\r\n';
    expect(applyParamValuesToContent(cfg, { g_traffic: 2.5, g_fps: 1 })).toBe(
      '# config\r\nuset g_traffic "2.5"\r\n  uset  g_fps  "1" # x\r\nuset r_unknown "abc"\r\n',
    );
  });

  it("leaves numerically equal values alone", () => {
    const cfg = 'uset g_traffic "1.0"\n';
    expect(applyParamValuesToContent(cfg, { g_traffic: 1 })).toBe(cfg);
  });

  it("adds missing keys once, and only when they differ from the default", () => {
    expect(applyParamValuesToContent('uset x "1"', { g_traffic: 3, g_fps: 0 })).toBe(
      'uset x "1"\nuset g_traffic "3"',
    );
  });

  it("writes no floating point noise", () => {
    expect(applyParamValuesToContent('uset r_manual_stereo_buffer_scale "1"', { r_manual_stereo_buffer_scale: 0.1 + 1.1 })).toBe(
      'uset r_manual_stereo_buffer_scale "1.2"',
    );
  });
});

it("reads values and falls back to defaults", () => {
  const values = contentToParamValues('uset g_traffic "3.5"\nuset g_console "oops"\n');
  expect(values.g_traffic).toBe(3.5);
  expect(values.g_console).toBe(0);
  expect(values.r_mirror_view_distance).toBe(80);
});

it("brings values into the range of their parameter", () => {
  expect(
    sanitizeParamValues({ g_traffic: 99, g_fps: 5, r_sun_shadow_texture_size: 3000, nonsense: 1 }),
  ).toEqual({ g_traffic: 10, g_fps: 1 });
  expect(() => sanitizeParamValues({ g_traffic: NaN })).toThrow("finite number");
});
