/*
 * Modello delle impostazioni "Display" — ricalca due pagine del Pannello di controllo NVIDIA:
 *  - Display › Regola le impostazioni del colore del desktop
 *  - Display › Regola dimensioni e posizione del desktop
 * e alimenta l'anteprima dal vivo (filtro colore per canale + geometria dello schermo).
 */

export type ChannelKey = "all" | "red" | "green" | "blue";
export type PlainChannel = Exclude<ChannelKey, "all">;
export type ChannelTune = { brightness: number; contrast: number; gamma: number };
export type TuneField = keyof ChannelTune;
export type ColorSource = "nvidia" | "other";

export type ColorSettings = {
  source: ColorSource;
  channels: Record<PlainChannel, ChannelTune>;
  vibrance: number;
  hue: number;
};

export type ScalingMode = "aspect" | "fullscreen" | "none" | "integer";
export type PerformOn = "gpu" | "display";
export type ScalingSettings = { mode: ScalingMode; performOn: PerformOn; override: boolean };

export type Resolution = { w: number; h: number };

export type DisplaySettings = {
  monitor: Resolution;
  game: Resolution;
  color: ColorSettings;
  scaling: ScalingSettings;
};

/* ───────────── Limiti e valori predefiniti (come nel pannello NVIDIA) ───────────── */

export const CHANNELS: PlainChannel[] = ["red", "green", "blue"];

export const LIMITS = {
  brightness: { min: 0, max: 100, step: 1, def: 50 },
  contrast: { min: 0, max: 100, step: 1, def: 50 },
  gamma: { min: 0.3, max: 2.8, step: 0.01, def: 1 },
  vibrance: { min: 0, max: 100, step: 1, def: 50 },
  hue: { min: 0, max: 359, step: 1, def: 0 },
} as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const makeTune = (): ChannelTune => ({ brightness: 50, contrast: 50, gamma: 1 });

export const makeColor = (): ColorSettings => ({
  source: "nvidia",
  channels: { red: makeTune(), green: makeTune(), blue: makeTune() },
  vibrance: 50,
  hue: 0,
});

export const makeScaling = (): ScalingSettings => ({ mode: "fullscreen", performOn: "gpu", override: true });

export const makeDisplay = (): DisplaySettings => ({
  monitor: { w: 1920, h: 1080 },
  game: { w: 1280, h: 960 },
  color: makeColor(),
  scaling: makeScaling(),
});

/* ───────────── Risoluzioni ───────────── */

export const MONITORS: Resolution[] = [
  { w: 1920, h: 1080 },
  { w: 2560, h: 1440 },
  { w: 1920, h: 1200 },
  { w: 3440, h: 1440 },
  { w: 3840, h: 2160 },
];

const COMMON_GAME_RESOLUTIONS: Resolution[] = [
  { w: 1920, h: 1080 },
  { w: 1680, h: 1050 },
  { w: 1440, h: 1080 },
  { w: 1280, h: 960 },
  { w: 1280, h: 1024 },
  { w: 1024, h: 768 },
  { w: 1280, h: 720 },
];

export const sameRes = (a: Resolution, b: Resolution) => a.w === b.w && a.h === b.h;
export const resKey = (r: Resolution) => `${r.w}x${r.h}`;

const KNOWN_RATIOS: [number, number][] = [[16, 9], [16, 10], [4, 3], [5, 4], [21, 9], [3, 2], [1, 1]];

export function ratioLabel(r: Resolution): string {
  const v = r.w / r.h;
  for (const [a, b] of KNOWN_RATIOS) if (Math.abs(v / (a / b) - 1) < 0.03) return `${a}:${b}`;
  return `${v.toFixed(2)}:1`;
}

export const resLabel = (r: Resolution) => `${r.w} × ${r.h}`;

/** Risoluzioni proposte per un monitor: prima quella nativa, poi quelle più comuni che ci stanno. */
export function gameOptions(monitor: Resolution): Resolution[] {
  const out: Resolution[] = [monitor];
  for (const r of COMMON_GAME_RESOLUTIONS) {
    if (r.w <= monitor.w && r.h <= monitor.h && !out.some((o) => sameRes(o, r))) out.push(r);
  }
  return out;
}

export type Format = "16:9" | "4:3" | "5:4";

export function resolutionForFormat(format: Format, monitor: Resolution): Resolution {
  if (format === "4:3") return { w: 1280, h: 960 };
  if (format === "5:4") return { w: 1280, h: 1024 };
  return monitor.w / monitor.h >= 16 / 9
    ? { w: Math.round((monitor.h * 16) / 9), h: monitor.h }
    : { w: monitor.w, h: Math.round((monitor.w * 9) / 16) };
}

/* ───────────── Geometria: come l'immagine di gioco occupa lo schermo ───────────── */

export type Layout = {
  /** rettangolo di gioco, in frazioni dello schermo (0–1) */
  x: number;
  y: number;
  w: number;
  h: number;
  /** scala pixel di gioco → pixel del monitor */
  kx: number;
  ky: number;
  /** deformazione orizzontale rispetto all'immagine originale (1 = nessuna) */
  sx: number;
};

export function computeLayout(monitor: Resolution, game: Resolution, mode: ScalingMode): Layout {
  const fit = Math.min(monitor.w / game.w, monitor.h / game.h);
  let kx: number;
  let ky: number;
  switch (mode) {
    case "fullscreen":
      kx = monitor.w / game.w;
      ky = monitor.h / game.h;
      break;
    case "none":
      kx = ky = Math.min(1, fit);
      break;
    case "integer": {
      const n = Math.floor(fit);
      kx = ky = n >= 1 ? n : fit;
      break;
    }
    default:
      kx = ky = fit;
  }
  const w = (game.w * kx) / monitor.w;
  const h = (game.h * ky) / monitor.h;
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h, kx, ky, sx: kx / ky };
}

export function badgeLabel(display: DisplaySettings, layout: Layout): string {
  const { monitor, game, scaling } = display;
  if (Math.abs(layout.sx - 1) > 0.01) return "STRETCHED";
  if (layout.w > 0.995 && layout.h > 0.995) return sameRes(monitor, game) ? "NATIVA" : "SCALATA";
  if (scaling.mode === "integer") return `INTERO ×${Number(layout.ky.toFixed(2))}`;
  if (scaling.mode === "none") return "1:1";
  return "BANDE NERE";
}

export const MODE_LABELS: Record<ScalingMode, string> = {
  aspect: "Proporzioni",
  fullscreen: "A schermo intero",
  none: "Nessun ridimensionamento",
  integer: "Ridimensionamento a numero intero",
};

/* ───────────── Colore: da valori NVIDIA a parametri di filtro SVG ───────────── */

export function readTune(color: ColorSettings, key: ChannelKey): ChannelTune {
  if (key !== "all") return color.channels[key];
  const avg = (f: TuneField) => CHANNELS.reduce((sum, c) => sum + color.channels[c][f], 0) / CHANNELS.length;
  return {
    brightness: Math.round(avg("brightness")),
    contrast: Math.round(avg("contrast")),
    gamma: Math.round(avg("gamma") * 100) / 100,
  };
}

const roundField = (field: TuneField, v: number) => {
  const { min, max } = LIMITS[field];
  return clamp(field === "gamma" ? Math.round(v * 100) / 100 : Math.round(v), min, max);
};

/**
 * Scrive un valore su un canale. Con «Tutti i canali» sposta i tre canali dello stesso scarto,
 * così le differenze già impostate tra rosso, verde e blu non vanno perse.
 */
export function writeTune(color: ColorSettings, key: ChannelKey, field: TuneField, value: number): ColorSettings {
  const channels = { ...color.channels };
  if (key === "all") {
    const delta = value - readTune(color, "all")[field];
    for (const c of CHANNELS) channels[c] = { ...channels[c], [field]: roundField(field, channels[c][field] + delta) };
  } else {
    channels[key] = { ...channels[key], [field]: roundField(field, value) };
  }
  return { ...color, channels };
}

export function isNeutralColor(color: ColorSettings): boolean {
  return (
    color.vibrance === LIMITS.vibrance.def &&
    color.hue === LIMITS.hue.def &&
    CHANNELS.every((c) => {
      const t = color.channels[c];
      return t.brightness === 50 && t.contrast === 50 && t.gamma === 1;
    })
  );
}

export type FilterParams = {
  exponent: number[];
  slope: number[];
  intercept: number[];
  saturation: number;
  hue: number;
};

const slopeOf = (contrast: number) => 0.3 + 0.014 * contrast; // 50 → 1.00

/** Restituisce null quando non c'è nulla da applicare (impostazioni predefinite o di altre app). */
export function filterParams(color: ColorSettings): FilterParams | null {
  if (color.source !== "nvidia" || isNeutralColor(color)) return null;
  const t = CHANNELS.map((c) => color.channels[c]);
  const slope = t.map((c) => slopeOf(c.contrast));
  const v = color.vibrance;
  return {
    exponent: t.map((c) => 1 / c.gamma),
    slope,
    intercept: t.map((c, i) => 0.5 - 0.5 * slope[i] + ((c.brightness - 50) / 50) * 0.35),
    saturation: v <= 50 ? v / 50 : 1 + ((v - 50) / 50) * 1.6,
    hue: color.hue,
  };
}

/** Identificativo stabile del filtro: cambia con i valori, così ogni browser lo ricalcola. */
export function filterId(p: FilterParams | null): string {
  if (!p) return "nv-none";
  const s = JSON.stringify(p, (_k, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v));
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return `nv-${(h >>> 0).toString(36)}`;
}

/* ───────────── Profili rapidi ───────────── */

type ProfileInput = {
  all?: Partial<ChannelTune>;
  red?: Partial<ChannelTune>;
  green?: Partial<ChannelTune>;
  blue?: Partial<ChannelTune>;
  vibrance?: number;
  hue?: number;
};

function profile(input: ProfileInput): ColorSettings {
  const c = makeColor();
  for (const ch of CHANNELS) c.channels[ch] = { ...c.channels[ch], ...input.all, ...input[ch] };
  c.vibrance = input.vibrance ?? 50;
  c.hue = input.hue ?? 0;
  return c;
}

export const COLOR_PROFILES: { id: string; label: string; title: string; color: ColorSettings }[] = [
  { id: "default", label: "Predefinito", title: "Tutti i valori neutri", color: profile({}) },
  { id: "competitive", label: "Competitivo", title: "Vibranza 70% · Contrasto 53% · Gamma 1.10", color: profile({ all: { contrast: 53, gamma: 1.1 }, vibrance: 70 }) },
  { id: "vivid", label: "Vivido", title: "Vibranza 88% · Contrasto 58%", color: profile({ all: { contrast: 58 }, vibrance: 88 }) },
  { id: "night", label: "Notturno", title: "Più scuro, meno luce blu", color: profile({ all: { brightness: 46, gamma: 0.95 }, blue: { brightness: 38 }, vibrance: 44 }) },
];

export const sameColor = (a: ColorSettings, b: ColorSettings) => JSON.stringify(a) === JSON.stringify(b);

export type StretchProfile = {
  id: string;
  label: string;
  title: string;
  apply: (d: DisplaySettings) => DisplaySettings;
};

const withScaling = (d: DisplaySettings, game: Resolution, mode: ScalingMode): DisplaySettings => ({
  ...d,
  game,
  scaling: { mode, performOn: "gpu", override: true },
});

export const STRETCH_PROFILES: StretchProfile[] = [
  { id: "s43", label: "Stretch 4:3", title: "1280 × 960 · A schermo intero · GPU", apply: (d) => withScaling(d, { w: 1280, h: 960 }, "fullscreen") },
  { id: "s54", label: "Stretch 5:4", title: "1280 × 1024 · A schermo intero · GPU", apply: (d) => withScaling(d, { w: 1280, h: 1024 }, "fullscreen") },
  { id: "b43", label: "Bande nere", title: "1280 × 960 · Proporzioni (senza deformare)", apply: (d) => withScaling(d, { w: 1280, h: 960 }, "aspect") },
  { id: "native", label: "Nativo", title: "Risoluzione nativa del monitor", apply: (d) => withScaling(d, { ...d.monitor }, "aspect") },
];

export const isProfileActive = (p: StretchProfile, d: DisplaySettings) => {
  const next = p.apply(d);
  return sameRes(next.game, d.game) && next.scaling.mode === d.scaling.mode && d.scaling.performOn === "gpu" && d.scaling.override;
};

/* ───────────── Riepilogo dei valori applicati ───────────── */

export type SummaryBlock = { title: string; items: string[] };

const fmtGamma = (g: number) => g.toFixed(2);

export function colorSummary(color: ColorSettings): SummaryBlock[] {
  if (color.source !== "nvidia") {
    return [{ title: "Colore del desktop", items: ["Correzione colore disattivata: l'anteprima mostra l'immagine originale"] }];
  }
  const items: string[] = [];
  const [r, g, b] = CHANNELS.map((c) => color.channels[c]);
  const same = (x: ChannelTune, y: ChannelTune) => x.brightness === y.brightness && x.contrast === y.contrast && x.gamma === y.gamma;
  const line = (t: ChannelTune) => `Luminosità ${t.brightness}% · Contrasto ${t.contrast}% · Gamma ${fmtGamma(t.gamma)}`;
  if (same(r, g) && same(g, b)) {
    items.push(`Tutti i canali — ${line(r)}`);
  } else {
    items.push(`Rosso — ${line(r)}`, `Verde — ${line(g)}`, `Blu — ${line(b)}`);
  }
  items.push(`Vibranza digitale ${color.vibrance}% · Tonalità ${color.hue}°`);
  return [{ title: "Colore applicato", items }];
}

export function stretchSummary(display: DisplaySettings): SummaryBlock[] {
  const { game, scaling } = display;
  const res = `${game.w} × ${game.h}`;
  return [
    {
      title: "Scaling applicato",
      items: [
        `Risoluzione di gioco ${res} · ${MODE_LABELS[scaling.mode]}`,
        `Ridimensionamento su ${scaling.performOn === "gpu" ? "GPU" : "Display"}`,
        `Ignora giochi e programmi: ${scaling.override ? "sì" : "no"}`,
      ],
    },
  ];
}

export const summaryText = (blocks: SummaryBlock[]) =>
  blocks.map((b) => `${b.title}\n${b.items.map((i) => `  • ${i}`).join("\n")}`).join("\n\n");

/* ───────────── Salvataggio locale ───────────── */

const STORAGE_KEY = "aimlab-display-v1";

const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? clamp(v, min, max) : fallback;

function readRes(v: unknown, fallback: Resolution): Resolution {
  const r = v as Partial<Resolution> | null;
  if (!r || typeof r !== "object") return fallback;
  return { w: Math.round(num(r.w, 320, 7680, fallback.w)), h: Math.round(num(r.h, 240, 4320, fallback.h)) };
}

export function loadDisplay(): DisplaySettings {
  const base = makeDisplay();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const s = JSON.parse(raw) as Partial<DisplaySettings>;
    const monitor = readRes(s.monitor, base.monitor);
    const color = makeColor();
    if (s.color) {
      color.source = s.color.source === "other" ? "other" : "nvidia";
      for (const c of CHANNELS) {
        const t = s.color.channels?.[c];
        color.channels[c] = {
          brightness: roundField("brightness", num(t?.brightness, 0, 100, 50)),
          contrast: roundField("contrast", num(t?.contrast, 0, 100, 50)),
          gamma: roundField("gamma", num(t?.gamma, 0.3, 2.8, 1)),
        };
      }
      color.vibrance = Math.round(num(s.color.vibrance, 0, 100, 50));
      color.hue = Math.round(num(s.color.hue, 0, 359, 0));
    }
    const modes: ScalingMode[] = ["aspect", "fullscreen", "none", "integer"];
    const scaling: ScalingSettings = {
      mode: modes.includes(s.scaling?.mode as ScalingMode) ? (s.scaling!.mode as ScalingMode) : base.scaling.mode,
      performOn: s.scaling?.performOn === "display" ? "display" : "gpu",
      override: typeof s.scaling?.override === "boolean" ? s.scaling.override : base.scaling.override,
    };
    if (scaling.mode === "integer" && scaling.performOn === "display") scaling.performOn = "gpu";
    return { monitor, game: readRes(s.game, base.game), color, scaling };
  } catch {
    return base;
  }
}

export function saveDisplay(d: DisplaySettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
  } catch {
    // localStorage può non essere disponibile (navigazione privata): l'app funziona comunque.
  }
}
