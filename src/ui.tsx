import { useId } from "react";
import type { CSSProperties } from "react";

export function Toggle({
  active,
  onChange,
  label,
  disabled = false,
}: {
  active: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={label}
      disabled={disabled}
      className={`toggle ${active ? "is-on" : ""}`}
      onClick={onChange}
    >
      <span />
    </button>
  );
}

export function RangeControl({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "px",
  format,
  defaultValue,
  track,
  disabled = false,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  /** formattazione personalizzata del valore mostrato (sostituisce valore + suffisso) */
  format?: (value: number) => string;
  /** se presente: mostra un segno sul valore neutro e permette il doppio clic per ripristinarlo */
  defaultValue?: number;
  /** sfondo personalizzato della traccia (es. gradiente della tonalità) */
  track?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const span = max - min;
  const progress = ((value - min) / span) * 100;
  const shown = format ? format(value) : `${value}${suffix}`;
  const changed = defaultValue !== undefined && Math.abs(value - defaultValue) > step / 2;
  const style = { "--range-progress": `${progress}%`, ...(track ? { "--track-bg": track } : {}) } as CSSProperties;

  return (
    <div className={`range-block${disabled ? " is-disabled" : ""}`}>
      <div className="range-head">
        <label htmlFor={id}>{label}</label>
        <span className={changed ? "changed" : undefined}>{shown}</span>
      </div>
      <div className="range-wrap">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          className={track ? "has-track" : undefined}
          title={defaultValue !== undefined ? "Doppio clic per ripristinare il valore predefinito" : undefined}
          onChange={(event) => onChange(Number(event.target.value))}
          onDoubleClick={defaultValue !== undefined ? () => onChange(defaultValue) : undefined}
          style={style}
        />
        {defaultValue !== undefined && (
          <i className="range-tick" aria-hidden style={{ left: `calc(6px + (100% - 12px) * ${(defaultValue - min) / span})` }} />
        )}
      </div>
    </div>
  );
}
