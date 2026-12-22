import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  Aperture,
  Bookmark,
  Check,
  ChevronDown,
  CircleDot,
  Copy,
  Crosshair as CrosshairIcon,
  Dice5,
  Download,
  Eye,
  Grid2X2,
  Home,
  Layers3,
  Menu,
  Monitor,
  Moon,
  MoreHorizontal,
  Plus,
  Save,
  Search,
  Settings2,
  Share2,
  Sparkles,
  Sun,
  Trash2,
  UserRound,
  X,
  Zap,
} from "lucide-react";
import { ColorFilter } from "./ColorFilter";
import DisplayPanel from "./DisplayPanel";
import type { DisplayPage } from "./DisplayPanel";
import {
  badgeLabel,
  computeLayout,
  filterId,
  filterParams,
  loadDisplay,
  ratioLabel,
  resolutionForFormat,
  saveDisplay,
} from "./display";
import type { DisplaySettings, Format } from "./display";
import { RangeControl, Toggle } from "./ui";

type CrosshairSettings = {
  color: string;
  size: number;
  thickness: number;
  gap: number;
  opacity: number;
  outline: boolean;
  outlineSize: number;
  centerDot: boolean;
  tShape: boolean;
};

type SavedCrosshair = CrosshairSettings & { id: number; name: string };

type Toast = { id: number; message: string };

const defaultSettings: CrosshairSettings = {
  color: "#4DEBFF",
  size: 12,
  thickness: 3,
  gap: 5,
  opacity: 100,
  outline: true,
  outlineSize: 1,
  centerDot: true,
  tShape: false,
};

const SCENES = ["Arena", "Notte", "Chiaro"] as const;
type Scene = (typeof SCENES)[number];

const colorSwatches = ["#4DEBFF", "#B8FF5A", "#FF5A6A", "#FFB84D", "#FAFAFA", "#D06BFF"];

const presets: { name: string; tag: string; settings: CrosshairSettings }[] = [
  {
    name: "Pixel Mint",
    tag: "PRECISIONE",
    settings: { ...defaultSettings, color: "#B8FF5A", size: 9, thickness: 2, gap: 4, centerDot: false },
  },
  {
    name: "Aqua Dot",
    tag: "MINIMAL",
    settings: { ...defaultSettings, color: "#4DEBFF", size: 5, thickness: 2, gap: 3, centerDot: true },
  },
  {
    name: "Crimson Pro",
    tag: "AGGRESSIVA",
    settings: { ...defaultSettings, color: "#FF5A6A", size: 14, thickness: 3, gap: 6, centerDot: false },
  },
];

function CrosshairPreview({ settings, scale = 1 }: { settings: CrosshairSettings; scale?: number }) {
  const { color, size, thickness, gap, opacity, outline, outlineSize, centerDot, tShape } = settings;
  const shadow = outline ? `0 0 0 ${outlineSize}px rgba(0,0,0,.92)` : "none";
  const common: React.CSSProperties = {
    position: "absolute",
    backgroundColor: color,
    opacity: opacity / 100,
    boxShadow: shadow,
    borderRadius: Math.max(1, thickness * 0.35),
  };

  return (
    <div
      className="crosshair-render"
      style={{ width: 1, height: 1, transform: `translate(-50%, -50%) scale(${scale})` }}
      aria-label="Anteprima mirino"
    >
      <span style={{ ...common, width: size, height: thickness, right: gap, top: -thickness / 2 }} />
      <span style={{ ...common, width: size, height: thickness, left: gap, top: -thickness / 2 }} />
      {!tShape && <span style={{ ...common, width: thickness, height: size, bottom: gap, left: -thickness / 2 }} />}
      <span style={{ ...common, width: thickness, height: size, top: gap, left: -thickness / 2 }} />
      {centerDot && (
        <span
          style={{
            ...common,
            width: Math.max(2, thickness),
            height: Math.max(2, thickness),
            left: -Math.max(2, thickness) / 2,
            top: -Math.max(2, thickness) / 2,
          }}
        />
      )}
    </div>
  );
}

function Logo() {
  return (
    <div className="brand-mark" aria-label="Aimlab Studio logo">
      <span className="brand-corners top-left" />
      <span className="brand-corners top-right" />
      <span className="brand-corners bottom-left" />
      <span className="brand-corners bottom-right" />
      <i />
    </div>
  );
}

export default function App() {
  const [settings, setSettings] = useState<CrosshairSettings>(defaultSettings);
  const [display, setDisplay] = useState<DisplaySettings>(loadDisplay);
  const [displayPage, setDisplayPage] = useState<DisplayPage>("home");
  const [compare, setCompare] = useState(false);
  const [activeTab, setActiveTab] = useState<"editor" | "presets" | "display">("editor");
  const [displaySeen, setDisplaySeen] = useState(() => {
    try {
      return localStorage.getItem("aimlab-display-seen") === "1";
    } catch {
      return true;
    }
  });
  const [scene, setScene] = useState<Scene>("Arena");
  const [sceneMenu, setSceneMenu] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [themeLight, setThemeLight] = useState(false);
  const [saved, setSaved] = useState<SavedCrosshair[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("aimlab-crosshairs");
      if (stored) setSaved(JSON.parse(stored));
    } catch {
      // Local storage can be unavailable in private contexts.
    }
  }, []);

  useEffect(() => {
    saveDisplay(display);
  }, [display]);

  const update = <K extends keyof CrosshairSettings>(key: K, value: CrosshairSettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const notify = (message: string) => {
    const id = Date.now();
    setToasts((current) => [...current, { id, message }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 2600);
  };

  const stageRef = useRef<HTMLDivElement>(null);

  const openDisplay = (page?: DisplayPage) => {
    setActiveTab("display");
    setDisplayPage(page ?? "home");
    if (!displaySeen) {
      setDisplaySeen(true);
      try {
        localStorage.setItem("aimlab-display-seen", "1");
      } catch {
        // Local storage can be unavailable in private contexts.
      }
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await stageRef.current?.requestFullscreen();
        notify("Schermo intero attivo — premi Esc per uscire");
      }
    } catch {
      notify("Schermo intero non disponibile");
    }
  };

  const command = useMemo(() => {
    const rgb = settings.color.match(/\w\w/g)?.map((hex) => parseInt(hex, 16)) ?? [77, 235, 255];
    return `cl_crosshairsize ${settings.size}; cl_crosshairgap ${settings.gap}; cl_crosshairthickness ${settings.thickness}; cl_crosshaircolor 5; cl_crosshaircolor_r ${rgb[0]}; cl_crosshaircolor_g ${rgb[1]}; cl_crosshaircolor_b ${rgb[2]}; cl_crosshairdot ${settings.centerDot ? 1 : 0}; cl_crosshair_drawoutline ${settings.outline ? 1 : 0}`;
  }, [settings]);

  const saveCurrent = () => {
    const item: SavedCrosshair = { ...settings, id: Date.now(), name: `Mirino ${saved.length + 1}` };
    const next = [item, ...saved];
    setSaved(next);
    localStorage.setItem("aimlab-crosshairs", JSON.stringify(next));
    notify("Mirino salvato nella raccolta");
  };

  const deleteSaved = (id: number) => {
    const next = saved.filter((item) => item.id !== id);
    setSaved(next);
    localStorage.setItem("aimlab-crosshairs", JSON.stringify(next));
  };

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(command);
      notify("Comando copiato negli appunti");
    } catch {
      notify("Comando pronto da copiare");
    }
  };

  const randomize = () => {
    setSettings((current) => ({
      ...current,
      color: colorSwatches[Math.floor(Math.random() * colorSwatches.length)],
      size: 6 + Math.floor(Math.random() * 13),
      thickness: 1 + Math.floor(Math.random() * 4),
      gap: 2 + Math.floor(Math.random() * 8),
      centerDot: Math.random() > 0.45,
    }));
    notify("Nuovo mirino generato");
  };

  const layout = computeLayout(display.monitor, display.game, display.scaling.mode);
  const colorParams = filterParams(display.color);
  const colorId = filterId(colorParams);
  const hasColorFx = colorParams !== null;
  const gameRatio = ratioLabel(display.game);
  const stretchOn = display.scaling.mode === "fullscreen";
  // Il mirino cresce con la scala reale (pixel di gioco → pixel del monitor), relativa a un monitor 1920 px.
  const crosshairScale = 1.35 * (1920 / display.monitor.w) * layout.ky;

  useEffect(() => {
    if (!hasColorFx) setCompare(false);
  }, [hasColorFx]);

  const setFormat = (format: Format) => setDisplay((d) => ({ ...d, game: resolutionForFormat(format, d.monitor) }));
  const toggleStretch = () =>
    setDisplay((d) =>
      d.scaling.mode === "fullscreen"
        ? { ...d, scaling: { ...d.scaling, mode: "aspect" } }
        : { ...d, scaling: { mode: "fullscreen", performOn: "gpu", override: true } },
    );

  const exportFile = () => {
    const blob = new Blob([JSON.stringify({ app: "Aimlab Studio", version: 2, settings, aspect: gameRatio, stretch: stretchOn, display }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "aimlab-crosshair.json";
    anchor.click();
    URL.revokeObjectURL(url);
    notify("Configurazione esportata");
  };

  const sceneStyle = {
    Arena: { filter: "saturate(.84) contrast(1.06)", overlay: "scene-arena" },
    Notte: { filter: "saturate(.6) brightness(.58) hue-rotate(18deg)", overlay: "scene-night" },
    Chiaro: { filter: "saturate(.62) brightness(1.18)", overlay: "scene-light" },
  }[scene];

  return (
    <div className={`app-shell ${themeLight ? "light-mode" : ""}`}>
      <header className="topbar">
        <div className="top-brand">
          <Logo />
          <div>
            <strong>AIMLAB</strong>
            <span>STUDIO</span>
          </div>
        </div>
        <div className="project-crumb">
          <span className="status-dot" />
          <span className="muted">Progetto</span>
          <b>Nuovo mirino</b>
          <ChevronDown size={14} />
        </div>
        <div className="top-actions">
          <button className="icon-button theme-button" onClick={() => setThemeLight((value) => !value)} aria-label="Cambia tema">
            {themeLight ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button className="button secondary share-label" onClick={() => setShareOpen(true)}>
            <Share2 size={16} /> Condividi
          </button>
          <button className="button primary" onClick={saveCurrent}>
            <Save size={16} /> Salva <span className="desktop-only">mirino</span>
          </button>
          <button className="icon-button mobile-menu" onClick={() => setMobileNav((value) => !value)} aria-label="Apri menu">
            {mobileNav ? <X size={20} /> : <Menu size={20} />}
          </button>
          <button className="avatar" aria-label="Profilo utente"><UserRound size={16} /></button>
        </div>
      </header>

      <aside className={`sidebar ${mobileNav ? "mobile-open" : ""}`}>
        <nav>
          <button className={`nav-button${activeTab === "editor" ? " active" : ""}`} aria-label="Editor" data-tip="Editor" onClick={() => { setActiveTab("editor"); setMobileNav(false); }}><CrosshairIcon size={20} /></button>
          <button className="nav-button" aria-label="Home" data-tip="Home" onClick={() => notify("Sei già nell’editor principale")}><Home size={20} /></button>
          <button className="nav-button" aria-label="Raccolta" data-tip="Raccolta" onClick={() => { setLibraryOpen(true); setMobileNav(false); }}><Grid2X2 size={20} /></button>
          <button className={`nav-button${activeTab === "presets" ? " active" : ""}`} aria-label="Preset" data-tip="Preset" onClick={() => { setActiveTab("presets"); setMobileNav(false); }}><Sparkles size={20} /></button>
        </nav>
        <nav className="sidebar-bottom">
          <button className={`nav-button${activeTab === "display" ? " active" : ""}`} aria-label="Impostazioni display" data-tip="Display" onClick={() => { openDisplay(); setMobileNav(false); }}><Settings2 size={20} /></button>
          <button className="nav-button" aria-label="Profilo" data-tip="Profilo"><UserRound size={20} /></button>
        </nav>
      </aside>

      <main>
        <section className="workspace-heading">
          <div>
            <div className="eyebrow"><span /> CREA & PROVA</div>
            <h1>Il tuo mirino, <em>senza limiti.</em></h1>
            <p>Personalizza ogni dettaglio e provalo in tempo reale con la simulazione stretched.</p>
          </div>
          <button className="button ghost" onClick={randomize}><Dice5 size={17} /> Genera random</button>
        </section>

        <section className="studio-grid">
          <div className={`control-card panel${activeTab === "display" ? " is-display" : ""}`}>
            <div className="tabs" role="tablist">
              <button className={activeTab === "editor" ? "active" : ""} onClick={() => setActiveTab("editor")}>Editor</button>
              <button className={activeTab === "presets" ? "active" : ""} onClick={() => setActiveTab("presets")}>Preset</button>
              <button className={activeTab === "display" ? "active" : ""} onClick={() => openDisplay()}>Display{!displaySeen && <i className="new-pill">NEW</i>}</button>
            </div>

            {activeTab === "editor" ? (
              <div className="controls-scroll">
                <div className="control-section first-section">
                  <div className="section-title"><span>Aspetto</span><Aperture size={16} /></div>
                  <div className="color-row">
                    <div className="native-color-wrap" style={{ background: settings.color }}>
                      <input type="color" value={settings.color} onChange={(event) => update("color", event.target.value.toUpperCase())} aria-label="Colore personalizzato" />
                      <Plus size={15} />
                    </div>
                    <div className="swatches">
                      {colorSwatches.map((color) => (
                        <button
                          key={color}
                          aria-label={`Usa colore ${color}`}
                          className={settings.color.toUpperCase() === color ? "selected" : ""}
                          style={{ background: color }}
                          onClick={() => update("color", color)}
                        >
                          {settings.color.toUpperCase() === color && <Check size={11} color={color === "#FAFAFA" ? "#111" : "#061014"} />}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="hex-input">
                    <span style={{ background: settings.color }} />
                    <input
                      value={settings.color.toUpperCase()}
                      onChange={(event) => /^#[0-9A-Fa-f]{0,6}$/.test(event.target.value) && update("color", event.target.value)}
                      onBlur={() => settings.color.length !== 7 && update("color", "#4DEBFF")}
                      aria-label="Valore colore HEX"
                    />
                    <span>HEX</span>
                  </div>
                </div>

                <div className="control-section range-section">
                  <RangeControl label="Lunghezza" value={settings.size} min={3} max={24} onChange={(value) => update("size", value)} />
                  <RangeControl label="Spessore" value={settings.thickness} min={1} max={8} onChange={(value) => update("thickness", value)} />
                  <RangeControl label="Distanza" value={settings.gap} min={0} max={16} onChange={(value) => update("gap", value)} />
                  <RangeControl label="Opacità" value={settings.opacity} min={20} max={100} suffix="%" onChange={(value) => update("opacity", value)} />
                </div>

                <div className="control-section switches">
                  <div><span><b>Contorno</b><small>Migliora la visibilità</small></span><Toggle active={settings.outline} label="Contorno" onChange={() => update("outline", !settings.outline)} /></div>
                  {settings.outline && <RangeControl label="Spessore contorno" value={settings.outlineSize} min={1} max={3} onChange={(value) => update("outlineSize", value)} />}
                  <div><span><b>Punto centrale</b><small>Precisione al centro</small></span><Toggle active={settings.centerDot} label="Punto centrale" onChange={() => update("centerDot", !settings.centerDot)} /></div>
                  <div><span><b>Stile a T</b><small>Nasconde il tratto superiore</small></span><Toggle active={settings.tShape} label="Stile a T" onChange={() => update("tShape", !settings.tShape)} /></div>
                </div>
              </div>
            ) : activeTab === "presets" ? (
              <div className="preset-list controls-scroll">
                <div className="preset-intro">
                  <Sparkles size={17} /> <span>Configurazioni pronte per iniziare</span>
                </div>
                {presets.map((preset) => (
                  <button key={preset.name} className="preset-card" onClick={() => { setSettings(preset.settings); setActiveTab("editor"); notify(`${preset.name} applicato`); }}>
                    <div className="mini-preview"><CrosshairPreview settings={preset.settings} scale={0.7} /></div>
                    <span><b>{preset.name}</b><small>{preset.tag}</small></span>
                    <ChevronDown size={16} style={{ transform: "rotate(-90deg)" }} />
                  </button>
                ))}
              </div>
            ) : (
              <DisplayPanel display={display} update={setDisplay} page={displayPage} onPage={setDisplayPage} notify={notify} onFullscreen={toggleFullscreen} />
            )}
          </div>

          <div className="preview-column">
            <div className="preview-toolbar panel">
              <div className="format-selector">
                <span>FORMATO</span>
                {(["16:9", "4:3", "5:4"] as Format[]).map((ratio) => (
                  <button key={ratio} className={gameRatio === ratio ? "active" : ""} onClick={() => setFormat(ratio)}>{ratio}</button>
                ))}
                {!["16:9", "4:3", "5:4"].includes(gameRatio) && <button className="active" disabled title="Formato personalizzato">{gameRatio}</button>}
              </div>
              <div className="toolbar-divider" />
              <div className="stretch-control">
                <Monitor size={17} />
                <span>Simula stretching</span>
                <Toggle active={stretchOn} label="Simula stretching" onChange={toggleStretch} />
              </div>
              <div className="scene-select">
                <button onClick={() => setSceneMenu((value) => !value)}><Layers3 size={16} /> {scene}<ChevronDown size={14} /></button>
                {sceneMenu && (
                  <div className="scene-menu">
                    {SCENES.map((item) => <button key={item} onClick={() => { setScene(item); setSceneMenu(false); }}>{item}{scene === item && <Check size={14} />}</button>)}
                  </div>
                )}
              </div>
            </div>

            <div className="stage" ref={stageRef} style={{ "--mon-ar": String(display.monitor.w / display.monitor.h) } as CSSProperties}>
              <div className="game-preview panel" style={{ aspectRatio: `${display.monitor.w} / ${display.monitor.h}` }}>
                <ColorFilter id={colorId} params={colorParams} />
                <div className="display-output" style={{ filter: colorParams && !compare ? `url(#${colorId})` : undefined }}>
                  <div
                    className="game-rect"
                    style={{ left: `${layout.x * 100}%`, top: `${layout.y * 100}%`, width: `${layout.w * 100}%`, height: `${layout.h * 100}%` }}
                  >
                    <div className="game-content" style={{ width: `${100 / layout.sx}%`, transform: `translateX(-50%) scaleX(${layout.sx})` }}>
                      <div className="scene-image" style={{ filter: sceneStyle.filter }} />
                      <div className={`scene-overlay ${sceneStyle.overlay}`} />
                      <div className="preview-vignette" />
                      <CrosshairPreview settings={settings} scale={crosshairScale} />
                    </div>
                    <div className="top-hud"><span>TRAINING_01</span><span>60 FPS</span></div>
                    <div className="preview-guide left-guide" />
                    <div className="preview-guide right-guide" />
                    <div className="hud-corner"><span>100</span><small>HP</small></div>
                    <div className="hud-ammo"><span>24</span><small>/ 90</small></div>
                  </div>
                </div>
                <div className="resolution-badge"><span className="live-pulse" /> {display.game.w} × {display.game.h} <b>{badgeLabel(display, layout)}</b></div>
                {hasColorFx && (
                  <button
                    type="button"
                    className={`compare-btn${compare ? " is-on" : ""}`}
                    aria-label="Tieni premuto per vedere l’immagine originale"
                    title="Tieni premuto per vedere l’immagine originale"
                    onPointerDown={() => setCompare(true)}
                    onPointerUp={() => setCompare(false)}
                    onPointerLeave={() => setCompare(false)}
                    onPointerCancel={() => setCompare(false)}
                    onBlur={() => setCompare(false)}
                    onKeyDown={(event) => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); setCompare(true); } }}
                    onKeyUp={(event) => { if (event.key === " " || event.key === "Enter") setCompare(false); }}
                    onContextMenu={(event) => event.preventDefault()}
                  >
                    <Eye size={14} /> {compare ? "Originale" : "Confronta"}
                  </button>
                )}
                <div className="preview-footer">
                  <div className="preview-actions">
                    <button onClick={copyCommand}><Copy size={15} /> Copia codice</button>
                    <button aria-label="Altre opzioni" onClick={() => setShareOpen(true)}><MoreHorizontal size={18} /></button>
                  </div>
                </div>
              </div>
            </div>

            <div className="bottom-grid">
              <div className="stat-card panel">
                <div className="stat-icon"><CircleDot size={18} /></div>
                <div><span>Visibilità stimata</span><b>{settings.outline ? "Ottima" : settings.opacity > 70 ? "Buona" : "Media"}</b></div>
                <div className="score-ring"><span>{Math.min(99, 76 + (settings.outline ? 12 : 0) + (settings.opacity > 75 ? 5 : 0))}</span></div>
              </div>
              <div className="tip-card panel">
                <div className="tip-title"><Zap size={16} /><b>PRO TIP</b></div>
                <p>I colori ciano e lime restano più visibili sulle mappe luminose.</p>
              </div>
              <button className="export-card panel" onClick={exportFile}>
                <Download size={18} />
                <span><b>Esporta setup</b><small>File .json universale</small></span>
                <ChevronDown size={16} style={{ transform: "rotate(-90deg)" }} />
              </button>
            </div>
          </div>
        </section>
      </main>

      {libraryOpen && (
        <div className="modal-backdrop" onMouseDown={() => setLibraryOpen(false)}>
          <div className="modal library-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <div><span className="eyebrow"><span /> RACCOLTA</span><h2>I tuoi mirini</h2></div>
              <button className="icon-button" onClick={() => setLibraryOpen(false)}><X size={20} /></button>
            </div>
            <div className="search-field"><Search size={16} /><input placeholder="Cerca nella raccolta..." /></div>
            {saved.length === 0 ? (
              <div className="empty-state"><Bookmark size={27} /><h3>Nessun mirino salvato</h3><p>Crea il tuo primo setup dall’editor.</p><button className="button primary" onClick={() => setLibraryOpen(false)}>Torna all’editor</button></div>
            ) : (
              <div className="saved-grid">
                {saved.map((item) => (
                  <div className="saved-card" key={item.id}>
                    <button className="saved-preview" onClick={() => { const { id: _id, name: _name, ...rest } = item; setSettings(rest); setLibraryOpen(false); notify(`${item.name} caricato`); }}>
                      <CrosshairPreview settings={item} scale={1.2} />
                    </button>
                    <div><span><b>{item.name}</b><small>{item.color} · {item.size}px</small></span><button onClick={() => deleteSaved(item.id)} aria-label="Elimina"><Trash2 size={15} /></button></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {shareOpen && (
        <div className="modal-backdrop" onMouseDown={() => setShareOpen(false)}>
          <div className="modal share-modal" onMouseDown={(event) => event.stopPropagation()}>
            <button className="icon-button close-modal" onClick={() => setShareOpen(false)}><X size={19} /></button>
            <div className="modal-symbol"><Share2 size={23} /></div>
            <span className="eyebrow"><span /> CONDIVIDI SETUP</span>
            <h2>Pronto per il match.</h2>
            <p>Copia il comando e incollalo nella console di gioco.</p>
            <div className="command-box"><code>{command}</code></div>
            <button className="button primary full-button" onClick={() => { copyCommand(); setShareOpen(false); }}><Copy size={16} /> Copia comando</button>
          </div>
        </div>
      )}

      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => <div className="toast" key={toast.id}><Check size={16} />{toast.message}</div>)}
      </div>
    </div>
  );
}
