import { useEffect, useRef, useState } from "react";
import type { FocusEvent, ReactNode } from "react";
import { ArrowLeft, Check, ChevronDown, ChevronRight, ChevronUp, ClipboardCheck, Copy, Info, Maximize2, Monitor, Palette, RotateCcw } from "lucide-react";
import {
  COLOR_PROFILES,
  LIMITS,
  MODE_LABELS,
  MONITORS,
  STRETCH_PROFILES,
  colorSummary,
  computeLayout,
  gameOptions,
  isProfileActive,
  makeColor,
  makeScaling,
  ratioLabel,
  readTune,
  resKey,
  resLabel,
  sameColor,
  sameRes,
  stretchSummary,
  summaryText,
  writeTune,
} from "./display";
import type {
  ChannelKey,
  ColorSettings,
  DisplaySettings,
  Layout,
  PerformOn,
  Resolution,
  ScalingMode,
  ScalingSettings,
  SummaryBlock,
  TuneField,
} from "./display";
import { RangeControl } from "./ui";

export type DisplayPage = "home" | "color" | "stretch";
type Update = (fn: (d: DisplaySettings) => DisplaySettings) => void;

/* ───────────── Testi della box «Descrizione / Scenari di utilizzo tipici» ───────────── */

type HintKey =
  | "home"
  | "color-intro" | "source" | "channel" | "brightness" | "contrast" | "gamma" | "vibrance" | "hue" | "profiles"
  | "stretch-intro" | "monitor" | "resolution" | "aspect" | "fullscreen" | "none" | "integer" | "perform" | "override" | "shortcuts";

const HINTS: Record<HintKey, { desc: string; use: string }> = {
  home: {
    desc: "Due riquadri: i colori dello schermo e la risoluzione di gioco con lo scaling. Scegli uno per iniziare.",
    use: "Regola i colori per far risaltare il mirino, oppure la risoluzione per giocare in stretched.",
  },
  "color-intro": {
    desc: "Corregge il colore di tutto lo schermo, mirino compreso, come fa la GPU prima di inviare l'immagine al monitor.",
    use: "Far risaltare nemici e mirino senza toccare il monitor. Passa su un controllo per i dettagli.",
  },
  source: {
    desc: "«Usa le impostazioni NVIDIA» attiva i cursori e li applica subito all'anteprima. Con «Altre applicazioni…» l'app non applica nessuna correzione.",
    use: "Escludere le correzioni per confrontare con l'immagine originale.",
  },
  channel: {
    desc: "Regola tutti i colori insieme oppure solo rosso, verde o blu. «Tutti» sposta i tre canali dello stesso valore.",
    use: "Correggere una dominante di colore o bilanciare il bianco.",
  },
  brightness: {
    desc: "Alza o abbassa il livello del nero di tutta l'immagine. Valori alti rendono i neri grigiastri e l'immagine slavata.",
    use: "Schiarire mappe molto scure. Nei giochi competitivi conviene restare vicino al 50%.",
  },
  contrast: {
    desc: "Regola la differenza tra le parti più chiare e più scure. Valori alti danno immagini più decise ma possono bruciare i dettagli.",
    use: "Staccare le sagome dei nemici dallo sfondo.",
  },
  gamma: {
    desc: "Regola la luminosità delle mezzetinte senza toccare nero e bianco puri. Sopra 1.00 si schiarisce, sotto si scurisce.",
    use: "Vedere negli angoli bui senza sovraesporre le zone luminose. Di solito si resta tra 1.00 e 1.10.",
  },
  vibrance: {
    desc: "Aumenta o riduce l'intensità dei colori. 50% è neutra, 0% dà un'immagine in bianco e nero, 100% è il massimo.",
    use: "Far spiccare i modelli dei nemici e il mirino. Nei giochi competitivi si usa spesso 60–80%.",
  },
  hue: {
    desc: "Ruota tutti i colori lungo la ruota cromatica. 0° è l'immagine originale.",
    use: "Correggere una dominante o adattare i colori alla propria vista. Cambia anche il colore apparente del mirino.",
  },
  profiles: {
    desc: "Configurazioni pronte: impostano luminosità, contrasto, gamma e vibranza con un clic. Poi puoi rifinire i valori.",
    use: "Partire da una base e confrontarla con l'originale tenendo premuto «Confronta» sull'anteprima.",
  },
  "stretch-intro": {
    desc: "Come l'immagine a risoluzione ridotta (es. 1280×960) viene adattata al monitor scelto. Qui vedi subito il risultato sull'anteprima.",
    use: "Giocare in 4:3 o 5:4 stretched per avere modelli e mirino più larghi.",
  },
  monitor: {
    desc: "Risoluzione nativa del monitor su cui viene adattata l'immagine di gioco.",
    use: "Scegli il tuo monitor: il risultato dipende dal rapporto tra schermo e risoluzione di gioco.",
  },
  resolution: {
    desc: "Risoluzione a cui gira il gioco. Scegli una delle proposte, oppure crea una personalizzata con Larghezza × Altezza.",
    use: "1280×960 e 1024×768 (4:3) o 1280×1024 (5:4) sono le più usate per lo stretched.",
  },
  aspect: {
    desc: "Ingrandisce l'immagine il più possibile mantenendo le proporzioni originali: nessuna deformazione, ma possono comparire bande nere.",
    use: "Giocare in 4:3 senza deformare l'immagine.",
  },
  fullscreen: {
    desc: "Allarga l'immagine fino a riempire tutto lo schermo, deformandola se le proporzioni sono diverse. È la modalità dello «stretched».",
    use: "Modelli dei giocatori e mirino più larghi in CS2, Valorant, Fortnite e simili.",
  },
  none: {
    desc: "Mostra l'immagine alla dimensione originale, centrata, con un bordo nero tutto intorno.",
    use: "Massima nitidezza quando va bene un'immagine più piccola.",
  },
  integer: {
    desc: "Ingrandisce duplicando i pixel di un fattore intero (2×, 3×…) per mantenere i bordi nitidi. Richiede il ridimensionamento su GPU (schede recenti).",
    use: "Pixel art, emulatori, contenuti 1080p su schermi 4K.",
  },
  perform: {
    desc: "GPU: è la scheda video a ridimensionare l'immagine prima di inviarla al monitor. Display: lo fa il monitor, con le sue regole.",
    use: "Per lo stretched scegli GPU: il risultato è lo stesso su qualsiasi monitor.",
  },
  override: {
    desc: "Impedisce a giochi e programmi di cambiare la modalità di ridimensionamento impostata qui.",
    use: "Attivala se il gioco continua a mostrare bande nere nonostante lo schermo intero.",
  },
  shortcuts: {
    desc: "Impostano in un colpo solo risoluzione, modalità, GPU e la spunta «Ignora…», come si fa di solito per lo stretched.",
    use: "Passare subito da stretched a bande nere per confrontare mirino e modelli.",
  },
};

type Point = (key: HintKey) => { onPointerEnter: () => void; onFocus: (e: FocusEvent) => void };
type PageProps = { display: DisplaySettings; update: Update; point: Point; notify: (message: string) => void };

/* ───────────── Piccoli componenti in stile pannello NVIDIA ───────────── */

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="dp-step">
      <h4 className="dp-step-title">
        <i>{n}</i>
        {title}
      </h4>
      {children}
    </section>
  );
}

function NvSelect({ value, onChange, label, children }: { value: string; onChange: (value: string) => void; label: string; children: ReactNode }) {
  return (
    <div className="nv-select">
      <select value={value} aria-label={label} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
      <ChevronDown size={14} />
    </div>
  );
}

function RadioRow({ name, checked, onChange, title }: { name: string; checked: boolean; onChange: () => void; title: string }) {
  return (
    <label className={`nv-radio${checked ? " checked" : ""}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span className="dot" />
      <span className="txt">{title}</span>
    </label>
  );
}

function MiniMonitor({ monitor, layout }: { monitor: Resolution; layout: Layout }) {
  return (
    <span className="mini-monitor" style={{ aspectRatio: `${monitor.w} / ${monitor.h}` }} aria-hidden>
      <i style={{ left: `${layout.x * 100}%`, top: `${layout.y * 100}%`, width: `${layout.w * 100}%`, height: `${layout.h * 100}%` }}>
        <b style={{ transform: `scaleX(${layout.sx})` }} />
      </i>
    </span>
  );
}

function ResultCard({ blocks, notify, onFullscreen }: { blocks: SummaryBlock[]; notify: (message: string) => void; onFullscreen: () => void }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText(blocks));
      notify("Valori copiati negli appunti");
    } catch {
      notify("Copia non disponibile: seleziona il testo a mano");
    }
  };
  return (
    <section className="dp-apply">
      <div className="dp-apply-head">
        <ClipboardCheck size={16} />
        <span>
          <b>Risultato applicato</b>
          <small>I valori che l'app sta usando ora</small>
        </span>
      </div>
      <div className="dp-apply-body">
        <p className="dp-note">
          <Info size={12} />
          <span>Tutto qui dentro: l'app applica i valori all'anteprima e a schermo intero, senza programmi esterni.</span>
        </p>
        {blocks.map((block) => (
          <div className="dp-block" key={block.title}>
            <b>{block.title}</b>
            <ul>
              {block.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
        <div className="dp-apply-actions">
          <button type="button" className="button primary" onClick={onFullscreen}>
            <Maximize2 size={14} /> Schermo intero
          </button>
          <button type="button" className="button secondary" onClick={copy}>
            <Copy size={14} /> Copia valori
          </button>
        </div>
      </div>
    </section>
  );
}

/* ───────────── Intestazione comune: profili rapidi + display ───────────── */

function ColorChips({ display, update, notify }: Omit<PageProps, "point">) {
  const active = COLOR_PROFILES.find((p) => sameColor(p.color, display.color));
  return (
    <div className="dp-chips">
      {COLOR_PROFILES.map((p) => (
        <button
          key={p.id}
          type="button"
          title={p.title}
          className={`chip${active?.id === p.id ? " active" : ""}`}
          onClick={() => {
            update((d) => ({ ...d, color: JSON.parse(JSON.stringify(p.color)) as ColorSettings }));
            notify(`Profilo «${p.label}» applicato`);
          }}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

function StretchChips({ display, update, notify }: Omit<PageProps, "point">) {
  return (
    <div className="dp-chips">
      {STRETCH_PROFILES.map((p) => (
        <button
          key={p.id}
          type="button"
          title={p.title}
          className={`chip${isProfileActive(p, display) ? " active" : ""}`}
          onClick={() => {
            update((d) => p.apply(d));
            notify(`${p.label} applicato`);
          }}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

function MonitorField({ display, update }: Pick<PageProps, "display" | "update">) {
  return (
    <div className="dp-field">
      <span className="dp-field-label">Seleziona il display da modificare</span>
      <NvSelect
        label="Display"
        value={resKey(display.monitor)}
        onChange={(v) => update((d) => ({ ...d, monitor: MONITORS.find((m) => resKey(m) === v) ?? d.monitor }))}
      >
        {MONITORS.map((m) => (
          <option key={resKey(m)} value={resKey(m)}>
            Monitor principale · {resLabel(m)} · {ratioLabel(m)}
          </option>
        ))}
      </NvSelect>
    </div>
  );
}

/* ───────────── Pagina: colore del desktop ───────────── */

const CHANNEL_UI: { key: ChannelKey; label: string; dot: string }[] = [
  { key: "all", label: "Tutti", dot: "conic-gradient(#ff5a6a, #ffd24d, #46e07a, #4d8dff, #ff5a6a)" },
  { key: "red", label: "Rosso", dot: "#ff5a6a" },
  { key: "green", label: "Verde", dot: "#46e07a" },
  { key: "blue", label: "Blu", dot: "#4d8dff" },
];

const HUE_TRACK =
  "linear-gradient(90deg, hsl(0 85% 58%), hsl(60 85% 55%), hsl(120 70% 50%), hsl(180 80% 50%), hsl(240 85% 64%), hsl(300 80% 60%), hsl(360 85% 58%))";

function ColorPage({ display, update, point }: Omit<PageProps, "notify">) {
  const { color } = display;
  const [channel, setChannel] = useState<ChannelKey>("all");
  const enabled = color.source === "nvidia";
  const tune = readTune(color, channel);
  const setTune = (field: TuneField) => (value: number) => update((d) => ({ ...d, color: writeTune(d.color, channel, field, value) }));
  const patch = (p: Partial<ColorSettings>) => update((d) => ({ ...d, color: { ...d.color, ...p } }));
  const L = LIMITS;

  return (
    <>
      <div {...point("source")}>
        <Step n={1} title="Scegli come impostare il colore">
          <RadioRow name="color-source" checked={!enabled} onChange={() => patch({ source: "other" })} title="Altre applicazioni controllano il colore" />
          <RadioRow name="color-source" checked={enabled} onChange={() => patch({ source: "nvidia" })} title="Usa le impostazioni NVIDIA" />
        </Step>
      </div>

      <Step n={2} title="Regola il colore">
        <div className="nv-field" {...point("channel")}>
          <span className="nv-label">Canale colore</span>
          <div className="nv-seg" role="radiogroup" aria-label="Canale colore">
            {CHANNEL_UI.map((c) => (
              <button
                key={c.key}
                type="button"
                role="radio"
                aria-checked={channel === c.key}
                disabled={!enabled}
                className={channel === c.key ? "active" : ""}
                onClick={() => setChannel(c.key)}
              >
                <i style={{ background: c.dot }} />
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="dp-sliders">
          <div {...point("brightness")}>
            <RangeControl label="Luminosità" value={tune.brightness} min={L.brightness.min} max={L.brightness.max} suffix="%" defaultValue={L.brightness.def} disabled={!enabled} onChange={setTune("brightness")} />
          </div>
          <div {...point("contrast")}>
            <RangeControl label="Contrasto" value={tune.contrast} min={L.contrast.min} max={L.contrast.max} suffix="%" defaultValue={L.contrast.def} disabled={!enabled} onChange={setTune("contrast")} />
          </div>
          <div {...point("gamma")}>
            <RangeControl label="Gamma" value={tune.gamma} min={L.gamma.min} max={L.gamma.max} step={L.gamma.step} format={(v) => v.toFixed(2)} defaultValue={L.gamma.def} disabled={!enabled} onChange={setTune("gamma")} />
          </div>
        </div>
      </Step>

      <Step n={3} title="Applica i seguenti miglioramenti">
        <div className="dp-sliders">
          <div {...point("vibrance")}>
            <RangeControl label="Vibranza digitale" value={color.vibrance} min={L.vibrance.min} max={L.vibrance.max} suffix="%" defaultValue={L.vibrance.def} disabled={!enabled} onChange={(v) => patch({ vibrance: v })} />
          </div>
          <div {...point("hue")}>
            <RangeControl label="Tonalità" value={color.hue} min={L.hue.min} max={L.hue.max} suffix="°" defaultValue={L.hue.def} track={HUE_TRACK} disabled={!enabled} onChange={(v) => patch({ hue: v })} />
          </div>
        </div>
      </Step>
    </>
  );
}

/* ───────────── Pagina: dimensioni e posizione (stretched) ───────────── */

const MODE_ROWS: { mode: ScalingMode; badge?: string }[] = [
  { mode: "aspect" },
  { mode: "fullscreen", badge: "STRETCHED" },
  { mode: "none" },
  { mode: "integer" },
];

function CustomResolution({ value, onChange, onEditing }: { value: Resolution; onChange: (r: Resolution) => void; onEditing: (editing: boolean) => void }) {
  const [w, setW] = useState(String(value.w));
  const [h, setH] = useState(String(value.h));
  useEffect(() => {
    setW(String(value.w));
    setH(String(value.h));
  }, [value.w, value.h]);

  const commit = (nextW: string, nextH: string) => {
    const a = parseInt(nextW, 10);
    const b = parseInt(nextH, 10);
    if (a >= 320 && a <= 7680 && b >= 240 && b <= 4320) onChange({ w: a, h: b });
  };
  const invalid = (v: string, min: number, max: number) => v !== "" && !(parseInt(v, 10) >= min && parseInt(v, 10) <= max);

  return (
    <div className="custom-res" onFocus={() => onEditing(true)} onBlur={() => onEditing(false)}>
      <label>
        <span>Larghezza</span>
        <input
          inputMode="numeric"
          value={w}
          aria-invalid={invalid(w, 320, 7680)}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 4);
            setW(v);
            commit(v, h);
          }}
        />
      </label>
      <em>×</em>
      <label>
        <span>Altezza</span>
        <input
          inputMode="numeric"
          value={h}
          aria-invalid={invalid(h, 240, 4320)}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 4);
            setH(v);
            commit(w, v);
          }}
        />
      </label>
    </div>
  );
}

function StretchPage({ display, update, point, notify }: PageProps) {
  const { monitor, game, scaling } = display;
  const layout = computeLayout(monitor, game, scaling.mode);
  const options = gameOptions(monitor);
  const inList = options.some((o) => sameRes(o, game));
  const [custom, setCustom] = useState(!inList);
  const editing = useRef(false);
  const gpu = scaling.performOn === "gpu";

  useEffect(() => {
    if (inList && !editing.current) setCustom(false);
  }, [game.w, game.h, inList]);

  const setScaling = (p: Partial<ScalingSettings>) => update((d) => ({ ...d, scaling: { ...d.scaling, ...p } }));
  const setPerformOn = (performOn: PerformOn) => {
    if (performOn === "display" && scaling.mode === "integer") notify("Il ridimensionamento a numero intero richiede la GPU");
    update((d) => ({
      ...d,
      scaling: { ...d.scaling, performOn, mode: performOn === "display" && d.scaling.mode === "integer" ? "aspect" : d.scaling.mode },
    }));
  };

  const stretchPct = Math.round((layout.sx - 1) * 100);
  const stretchText = Math.abs(stretchPct) < 1 ? "Nessuno" : `${stretchPct > 0 ? "+" : "−"}${Math.abs(stretchPct)}%`;
  const scaleText = Math.abs(layout.kx - layout.ky) < 0.005 ? `×${layout.ky.toFixed(2)}` : `×${layout.kx.toFixed(2)} · ×${layout.ky.toFixed(2)}`;
  const usedText = `${Math.round(layout.w * layout.h * 100)}%`;
  const oversize = game.w > monitor.w || game.h > monitor.h;

  return (
    <>
      <div {...point("resolution")}>
        <Step n={1} title="Scegli la risoluzione di gioco">
          <NvSelect
            label="Risoluzione di gioco"
            value={custom || !inList ? "custom" : resKey(game)}
            onChange={(v) => {
              if (v === "custom") {
                setCustom(true);
                return;
              }
              setCustom(false);
              const next = options.find((o) => resKey(o) === v);
              if (next) update((d) => ({ ...d, game: next }));
            }}
          >
            {options.map((o, i) => (
              <option key={resKey(o)} value={resKey(o)}>
                {resLabel(o)} · {ratioLabel(o)}
                {i === 0 ? " · nativa" : ""}
              </option>
            ))}
            <option value="custom">Personalizzata…</option>
          </NvSelect>
          {(custom || !inList) && (
            <>
              <CustomResolution value={game} onChange={(r) => update((d) => ({ ...d, game: r }))} onEditing={(v) => (editing.current = v)} />
              <p className="dp-help">{oversize ? "Più grande del monitor: l'immagine verrà ridotta. " : ""}Valori ammessi: da 320 × 240 a 7680 × 4320.</p>
            </>
          )}
        </Step>
      </div>

      <Step n={2} title="Seleziona una modalità di ridimensionamento">
        <div className="mode-list" role="radiogroup" aria-label="Modalità di ridimensionamento">
          {MODE_ROWS.map(({ mode, badge }) => {
            const disabled = mode === "integer" && !gpu;
            const checked = scaling.mode === mode;
            return (
              <label
                key={mode}
                className={`nv-radio mode-row${checked ? " checked" : ""}${disabled ? " disabled" : ""}`}
                title={disabled ? "Richiede il ridimensionamento su GPU" : undefined}
                {...point(mode)}
              >
                <input type="radio" name="scaling-mode" checked={checked} disabled={disabled} onChange={() => setScaling({ mode })} />
                <span className="dot" />
                <MiniMonitor monitor={monitor} layout={computeLayout(monitor, game, mode)} />
                <span className="txt">{MODE_LABELS[mode]}</span>
                {badge && <em className="mode-badge">{badge}</em>}
              </label>
            );
          })}
        </div>
        <div className="dp-result" aria-label="Risultato">
          <div><small>STRETCH</small><b>{stretchText}</b></div>
          <div><small>SCHERMO USATO</small><b>{usedText}</b></div>
          <div><small>SCALA X · Y</small><b>{scaleText}</b></div>
        </div>
      </Step>

      <Step n={3} title="Esegui ridimensionamento su">
        <div {...point("perform")}>
          <NvSelect label="Esegui ridimensionamento su" value={scaling.performOn} onChange={(v) => setPerformOn(v as PerformOn)}>
            <option value="gpu">GPU</option>
            <option value="display">Display</option>
          </NvSelect>
        </div>
        <label className={`nv-check${scaling.override ? " checked" : ""}`} {...point("override")}>
          <input type="checkbox" checked={scaling.override} onChange={(e) => setScaling({ override: e.target.checked })} />
          <span className="box">
            <Check size={11} strokeWidth={3} />
          </span>
          <span className="txt">Ignora la modalità di ridimensionamento impostata da giochi e programmi</span>
        </label>
        {!scaling.override && scaling.mode !== "aspect" && (
          <p className="dp-warn">
            <Info size={12} />
            <span>Senza questa spunta alcuni giochi possono sostituire la modalità scelta (per esempio con le bande nere).</span>
          </p>
        )}
        {!gpu && (
          <p className="dp-warn">
            <Info size={12} />
            <span>Con «Display» il risultato dipende dalle opzioni del menu OSD del monitor.</span>
          </p>
        )}
      </Step>
    </>
  );
}

function DisplayHome({ display, onPick, point }: { display: DisplaySettings; onPick: (page: DisplayPage) => void; point: Point }) {
  const profile = COLOR_PROFILES.find((p) => sameColor(p.color, display.color));
  const colorOn = display.color.source === "nvidia";
  const colorValue = colorOn ? `${profile ? profile.label : "Personalizzato"} · vibranza ${display.color.vibrance}%` : "Correzione disattivata";
  const stretchValue = `${resLabel(display.game)} · ${MODE_LABELS[display.scaling.mode]}`;

  return (
    <>
      <div className="dp-chooser" {...point("home")}>
        <button type="button" className="dp-tile" onClick={() => onPick("color")}>
          <span className="tile-icon"><Palette size={16} /></span>
          <ChevronRight size={15} className="tile-go" />
          <b>Colori</b>
          <small>Luminosità, contrasto, gamma e vibranza digitale</small>
          <em>{colorValue}</em>
        </button>
        <button type="button" className="dp-tile" onClick={() => onPick("stretch")}>
          <span className="tile-icon"><Monitor size={16} /></span>
          <ChevronRight size={15} className="tile-go" />
          <b>Risoluzione stretched</b>
          <small>Risoluzione di gioco, proporzioni e bande nere</small>
          <em>{stretchValue}</em>
        </button>
      </div>
      <p className="dp-note dp-home-note">
        <Info size={12} />
        <span>L'app fa tutto da sola: ogni modifica appare subito sull'anteprima e a schermo intero.</span>
      </p>
    </>
  );
}

/* ───────────── Pannello ───────────── */

const HINT_KEY = "aimlab-display-hint";

export default function DisplayPanel({
  display,
  update,
  page,
  onPage,
  notify,
  onFullscreen,
}: {
  display: DisplaySettings;
  update: Update;
  page: DisplayPage;
  onPage: (page: DisplayPage) => void;
  notify: (message: string) => void;
  onFullscreen: () => void;
}) {
  const intro: HintKey = page === "home" ? "home" : page === "color" ? "color-intro" : "stretch-intro";
  const [hintKey, setHintKey] = useState<HintKey>(intro);
  useEffect(() => setHintKey(intro), [intro]);
  const hint = HINTS[hintKey];

  const [hintOpen, setHintOpen] = useState(() => {
    try {
      return localStorage.getItem(HINT_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const setHintVisible = (open: boolean) => {
    setHintOpen(open);
    try {
      localStorage.setItem(HINT_KEY, open ? "1" : "0");
    } catch {
      // Local storage can be unavailable in private contexts.
    }
  };

  const point: Point = (key) => ({
    onPointerEnter: () => setHintKey(key),
    onFocus: (event) => {
      event.stopPropagation();
      setHintKey(key);
    },
  });

  const reset = () => {
    if (page === "color") {
      update((d) => ({ ...d, color: makeColor() }));
      notify("Impostazioni colore ripristinate");
    } else {
      update((d) => ({ ...d, game: { w: 1280, h: 960 }, scaling: makeScaling() }));
      notify("Ridimensionamento ripristinato");
    }
  };

  const pageProps = { display, update, point, notify };

  return (
    <div className="controls-scroll dp-scroll">
      <div className="dp-body">
        <div className="dp-top">
          {page === "home" ? (
            <span className="dp-top-title">Impostazioni display</span>
          ) : (
            <button type="button" className="dp-back" onClick={() => onPage("home")}>
              <ArrowLeft size={14} /> Tutte le impostazioni
            </button>
          )}
          {page !== "home" && (
            <button type="button" className="dp-reset" onClick={reset} aria-label="Ripristina i valori predefiniti" title="Ripristina i valori predefiniti">
              <RotateCcw size={15} />
            </button>
          )}
        </div>

        <header className="dp-head">
          <div>
            <span className="eyebrow"><span /> STILE NVIDIA · DISPLAY</span>
            <h3>{page === "home" ? "Cosa vuoi regolare?" : page === "color" ? "Regola le impostazioni del colore del desktop" : "Regola dimensioni e posizione del desktop"}</h3>
          </div>
          {page !== "home" && (
            <>
              <div {...point(page === "color" ? "profiles" : "shortcuts")}>
                {page === "color" ? <ColorChips {...pageProps} /> : <StretchChips {...pageProps} />}
              </div>
              <div {...point("monitor")}>
                <MonitorField display={display} update={update} />
              </div>
            </>
          )}
        </header>

        {page === "home" ? (
          <DisplayHome display={display} onPick={onPage} point={point} />
        ) : page === "color" ? (
          <ColorPage {...pageProps} />
        ) : (
          <StretchPage {...pageProps} />
        )}

        {page !== "home" && (
          <ResultCard
            blocks={page === "color" ? colorSummary(display.color) : stretchSummary(display)}
            notify={notify}
            onFullscreen={onFullscreen}
          />
        )}
      </div>

      <aside className={`nv-hint${hintOpen ? "" : " collapsed"}`} aria-live="polite">
        {hintOpen ? (
          <>
            <button type="button" className="nv-hint-toggle" onClick={() => setHintVisible(false)} aria-label="Comprimi la descrizione" title="Comprimi">
              <ChevronDown size={14} />
            </button>
            <p><b>Descrizione.</b> {hint.desc}</p>
            <p className="use"><b>Scenari tipici.</b> {hint.use}</p>
          </>
        ) : (
          <button type="button" className="nv-hint-bar" onClick={() => setHintVisible(true)} aria-expanded="false">
            <Info size={12} />
            <span>Descrizione e scenari di utilizzo</span>
            <ChevronUp size={14} />
          </button>
        )}
      </aside>
    </div>
  );
}
