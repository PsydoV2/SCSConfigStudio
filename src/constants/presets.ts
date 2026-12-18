import type { PresetDef } from "../shared/types";
import { DEFAULT_VALUES, RECOMMENDED_VALUES } from "./parameters";

export const BUILTIN_PRESETS: PresetDef[] = [
  {
    id: "vanilla",
    name: "Vanilla",
    description: "Every setting back to the game's default.",
    values: { ...DEFAULT_VALUES },
  },
  {
    id: "recommended",
    name: "Recommended",
    description: "Busier roads, less pop-in and sharper mirrors without a big frame rate hit.",
    values: { ...RECOMMENDED_VALUES },
  },
  {
    id: "busy-roads",
    name: "Busy roads",
    description: "Heavy traffic that still flows, with AI cars visible from further away.",
    values: {
      g_traffic: 3,
      g_lod_factor_traffic: 1.5,
      g_lod_factor_parked: 1.5,
      g_pedestrian: 1,
    },
  },
  {
    id: "photo-mode",
    name: "Photo mode",
    description: "Free camera with a slow speed for framing, plus full detail and sharper shadows. Needs 8 GB VRAM for 8192 shadows.",
    values: {
      g_developer: 1,
      g_flyspeed: 20,
      g_lod_factor_traffic: 2,
      g_lod_factor_parked: 2,
      g_lod_factor_pedestrian: 2,
      r_sun_shadow_texture_size: 8192,
      r_mirror_scale_x: 2,
      r_mirror_scale_y: 2,
    },
  },
  {
    id: "vr-clarity",
    name: "VR clarity",
    description: "Supersamples the headset image for a sharper view on a strong GPU.",
    values: {
      r_manual_stereo_buffer_scale: 1.5,
    },
  },
  {
    id: "dev-explorer",
    name: "Dev explorer",
    description: "Free camera, console and the mini console with an FPS counter.",
    values: {
      g_developer: 1,
      g_console: 1,
      g_minicon: 1,
      g_fps: 1,
    },
  },
];
