import type { CategoryDef, GameInfo, ParameterDef } from "../shared/types";

// ─── Games ────────────────────────────────────────────────────────────────────

export const GAMES: GameInfo[] = [
  {
    id: "ets2",
    name: "Euro Truck Simulator 2",
    shortName: "ETS2",
    flag: "EU",
    configSubPath: "Euro Truck Simulator 2/config.cfg",
  },
  {
    id: "ats",
    name: "American Truck Simulator",
    shortName: "ATS",
    flag: "US",
    configSubPath: "American Truck Simulator/config.cfg",
  },
];

// ─── Categories ───────────────────────────────────────────────────────────────

export const CATEGORIES: CategoryDef[] = [
  {
    id: "traffic",
    label: "Traffic",
    icon: "traffic",
    blurb: "How many AI vehicles and pedestrians share the road, and how far you see them.",
  },
  {
    id: "graphics",
    label: "Graphics",
    icon: "graphics",
    blurb: "Shadow detail and map-mod fixes beyond the in-game menu.",
  },
  {
    id: "mirrors",
    label: "Mirrors",
    icon: "mirror",
    blurb: "Sharper mirrors that show more of the road behind you.",
  },
  {
    id: "vr",
    label: "VR",
    icon: "vr",
    blurb: "Headset image quality. Only matters if you play in VR.",
  },
  {
    id: "devtools",
    label: "Dev console",
    icon: "terminal",
    blurb: "Free camera, console commands and on-screen debug info.",
  },
  {
    id: "driving",
    label: "Driving",
    icon: "truck",
    blurb: "How the truck behaves between drives.",
  },
];

// ─── Parameters ───────────────────────────────────────────────────────────────
// Every cfgKey below appears in a real ETS2 1.62 config.cfg. key === cfgKey.

type Def = Omit<ParameterDef, "key">;

const DEFS: Def[] = [
  // ── Traffic ──
  {
    cfgKey: "g_traffic",
    label: "Traffic density",
    hint: "More AI cars than the in-game slider allows",
    description:
      "Multiplies the number of AI vehicles on the road. The in-game slider stops at 1×. Between 1.5× and 3× roads feel busy but still flow.",
    type: "slider",
    category: "traffic",
    defaultValue: 1,
    recommended: 2,
    min: 0,
    max: 10,
    step: 0.5,
    unit: "×",
    impact: { cpu: 3, gpu: 1 },
    risk: { above: 5, message: "Above 5× traffic jams form fast and the CPU struggles." },
    tags: ["ai cars", "traffic", "busy roads", "rush hour", "density"],
  },
  {
    cfgKey: "g_lod_factor_traffic",
    label: "AI car detail distance",
    hint: "How far away AI cars keep their full detail",
    description:
      "Raises the distance at which AI vehicles switch to simpler models, so cars pop in less. Useful between 0.5× and 2×; higher costs GPU time.",
    type: "slider",
    category: "traffic",
    defaultValue: 1,
    recommended: 1.5,
    min: 0.5,
    max: 3,
    step: 0.25,
    unit: "×",
    impact: { gpu: 2, cpu: 1 },
    risk: { above: 2, message: "Above 2× the visual gain is small and frame rate drops in cities." },
    tags: ["lod", "pop-in", "ai cars", "draw distance"],
  },
  {
    cfgKey: "g_lod_factor_parked",
    label: "Parked car detail distance",
    hint: "How far away parked cars keep their full detail",
    description:
      "Same as AI car detail distance, but for vehicles parked along the road and in lots. Useful between 0.5× and 2×.",
    type: "slider",
    category: "traffic",
    defaultValue: 1,
    recommended: 1.5,
    min: 0.5,
    max: 3,
    step: 0.25,
    unit: "×",
    impact: { gpu: 2 },
    risk: { above: 2, message: "Above 2× the visual gain is small and frame rate drops in cities." },
    tags: ["lod", "pop-in", "parked cars", "draw distance"],
  },
  {
    cfgKey: "g_pedestrian",
    label: "Pedestrians",
    hint: "Show people walking in towns and at depots",
    description:
      "Turns pedestrians on or off. Turning them off saves a little CPU time in cities.",
    type: "toggle",
    category: "traffic",
    defaultValue: 1,
    impact: { cpu: 1 },
    tags: ["people", "walkers", "npc"],
  },
  {
    cfgKey: "g_lod_factor_pedestrian",
    label: "Pedestrian detail distance",
    hint: "How far away pedestrians keep their full detail",
    description:
      "Raises the distance at which pedestrians switch to simpler models. Only has an effect while pedestrians are on.",
    type: "slider",
    category: "traffic",
    defaultValue: 1,
    min: 0.5,
    max: 3,
    step: 0.25,
    unit: "×",
    impact: { gpu: 1 },
    requires: [{ key: "g_pedestrian", value: 1, reason: "Needs Pedestrians" }],
    tags: ["lod", "people", "pop-in"],
  },

  // ── Graphics ──
  {
    cfgKey: "r_sun_shadow_texture_size",
    label: "Sun shadow resolution",
    hint: "Sharper shadows from the sun, at a VRAM cost",
    description:
      "Size of the texture the sun's shadows are drawn into. Bigger means crisper shadow edges. 8192 needs a lot of video memory.",
    type: "select",
    category: "graphics",
    defaultValue: 4096,
    options: [
      { value: 1024, label: "1024", note: "Low" },
      { value: 2048, label: "2048" },
      { value: 4096, label: "4096", note: "Default" },
      { value: 8192, label: "8192", note: "Needs 8 GB VRAM" },
    ],
    impact: { gpu: 2, vram: 3 },
    risk: { above: 4096, message: "8192 can stutter on cards with less than 8 GB of VRAM." },
    tags: ["shadows", "shadow quality", "sharpness"],
  },
  {
    cfgKey: "r_buffer_page_size",
    label: "Buffer page size",
    hint: "Old map-mod fix for stutter and crashes",
    description:
      "Size value for the engine's streaming buffer, which the renderer uses to stream geometry. It is a raw engine number with no unit; the default is 10. Older map-mod guides told players to raise it to 30 or 50.",
    type: "slider",
    category: "graphics",
    defaultValue: 10,
    recommended: 10,
    min: 10,
    max: 100,
    step: 5,
    unit: "",
    impact: { vram: 1 },
    note: "Legacy fix: since game 1.59 the engine manages this. Keep 10 unless a mod guide says otherwise.",
    tags: ["promods", "map mods", "stutter", "crash", "memory", "legacy"],
  },

  // ── Mirrors ──
  {
    cfgKey: "r_mirror_view_distance",
    label: "Mirror view distance",
    hint: "See traffic further back in your mirrors",
    description:
      "How far behind the truck the mirrors render the world. Players often use 200–400 m. Higher distances cost GPU time.",
    type: "slider",
    category: "mirrors",
    defaultValue: 80,
    recommended: 200,
    min: 40,
    max: 400,
    step: 10,
    unit: "m",
    impact: { gpu: 2, cpu: 1 },
    tags: ["mirror distance", "rear view", "draw distance"],
  },
  {
    cfgKey: "r_mirror_scale_x",
    label: "Mirror sharpness (width)",
    hint: "Render mirrors at a higher horizontal resolution",
    description:
      "Resolution multiplier for the mirror image across its width. 2× gives noticeably sharper mirrors and costs GPU time.",
    type: "slider",
    category: "mirrors",
    defaultValue: 1,
    recommended: 1.5,
    min: 0.5,
    max: 2,
    step: 0.25,
    unit: "×",
    impact: { gpu: 2 },
    tags: ["mirror quality", "mirror resolution", "blurry mirrors"],
  },
  {
    cfgKey: "r_mirror_scale_y",
    label: "Mirror sharpness (height)",
    hint: "Render mirrors at a higher vertical resolution",
    description:
      "Resolution multiplier for the mirror image across its height. Set it to the same value as the width for an even image.",
    type: "slider",
    category: "mirrors",
    defaultValue: 1,
    recommended: 1.5,
    min: 0.5,
    max: 2,
    step: 0.25,
    unit: "×",
    impact: { gpu: 2 },
    tags: ["mirror quality", "mirror resolution", "blurry mirrors"],
  },

  // ── VR ──
  {
    cfgKey: "r_manual_stereo_buffer_scale",
    label: "VR render scale",
    hint: "Supersample the headset image for a sharper view",
    description:
      "Renders each eye at a multiple of the headset's resolution. Around 1.5× removes most shimmer but needs a strong GPU. Has no effect outside VR.",
    type: "slider",
    category: "vr",
    defaultValue: 1,
    min: 0.5,
    max: 2,
    step: 0.1,
    unit: "×",
    impact: { gpu: 3, vram: 2 },
    risk: { above: 1.6, message: "Above 1.6× most GPUs can't hold the headset's frame rate." },
    tags: ["supersampling", "vr resolution", "headset", "openxr", "steamvr", "clarity"],
  },

  // ── Dev console ──
  {
    cfgKey: "g_developer",
    label: "Developer mode",
    hint: "Free camera on key 0 and extra console commands",
    description:
      "Unlocks the free camera (key 0) and developer commands such as goto. Needed for the console, free-camera speed and most photo setups.",
    type: "toggle",
    category: "devtools",
    defaultValue: 0,
    note: "Don't use developer commands while driving World of Trucks jobs.",
    tags: ["free camera", "free cam", "photo mode", "teleport", "goto", "debug"],
  },
  {
    cfgKey: "g_console",
    label: "Dev console",
    hint: "Open the command console with the ~ key",
    description:
      "Lets you open the in-game console to type commands, for example to teleport, change time or weather.",
    type: "toggle",
    category: "devtools",
    defaultValue: 0,
    requires: [{ key: "g_developer", value: 1, reason: "Needs Developer mode" }],
    tags: ["console", "commands", "tilde", "cheats", "teleport", "weather", "time"],
  },
  {
    cfgKey: "g_minicon",
    label: "Mini console",
    hint: "Show the last console lines at the top of the screen",
    description:
      "Keeps a small overlay with recent console and log output on screen while you drive. Also where the FPS counter appears.",
    type: "toggle",
    category: "devtools",
    defaultValue: 0,
    tags: ["overlay", "log", "minicon", "debug"],
  },
  {
    cfgKey: "g_fps",
    label: "FPS counter",
    hint: "Show frames per second in the mini console",
    description:
      "Adds a frame rate readout to the mini console. It does not limit your frame rate and stays hidden while the mini console is off.",
    type: "toggle",
    category: "devtools",
    defaultValue: 0,
    requires: [{ key: "g_minicon", value: 1, reason: "Needs Mini console" }],
    tags: ["fps counter", "frame rate", "performance", "framerate"],
  },
  {
    cfgKey: "g_flyspeed",
    label: "Free camera speed",
    hint: "How fast the free camera moves",
    description:
      "Movement speed of the developer free camera. Lower values make precise framing for screenshots easier.",
    type: "slider",
    category: "devtools",
    defaultValue: 100,
    min: 5,
    max: 500,
    step: 5,
    unit: "",
    requires: [{ key: "g_developer", value: 1, reason: "Needs Developer mode" }],
    tags: ["free camera", "free cam", "fly speed", "photo mode", "screenshots"],
  },

  // ── Driving ──
  {
    cfgKey: "g_suspension_auto_reset",
    label: "Auto-reset air suspension",
    hint: "On: raised or lowered height returns to normal by itself",
    description:
      "On (default): the game automatically resets air suspension you raised or lowered back to normal height. Off: your adjusted height stays until you change it.",
    type: "toggle",
    category: "driving",
    defaultValue: 1,
    tags: ["suspension", "ride height", "air suspension", "chassis"],
  },
];

export const PARAMETERS: ParameterDef[] = DEFS.map((d) => ({ key: d.cfgKey, ...d }));

// ─── Derived helpers ──────────────────────────────────────────────────────────

export const PARAM_BY_KEY: Record<string, ParameterDef> = Object.fromEntries(
  PARAMETERS.map((p) => [p.key, p]),
);

export const DEFAULT_VALUES: Record<string, number> = Object.fromEntries(
  PARAMETERS.map((p) => [p.key, p.defaultValue]),
);

export const RECOMMENDED_VALUES: Record<string, number> = Object.fromEntries(
  PARAMETERS.filter((p) => p.recommended !== undefined).map((p) => [
    p.key,
    p.recommended as number,
  ]),
);
