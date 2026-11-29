import { useRef, type CSSProperties, type ReactNode } from 'react';

/** Großer Touch-Slider: Ziehen irgendwo auf der Fläche setzt den Wert. */
export function Slider(props: {
  value: number;
  onChange(v: number): void;
  min?: number;
  max?: number;
  format?(v: number): string;
  className?: string;
  style?: CSSProperties;
}) {
  const { value, onChange, min = 0, max = 1, format, className, style } = props;
  const track = useRef<HTMLDivElement>(null);
  const t = (value - min) / (max - min);
  const setFrom = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    onChange(min + f * (max - min));
  };
  return (
    <div
      className={`slider ${className ?? ''}`}
      style={{ ...style, ['--t' as string]: t }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setFrom(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) setFrom(e.clientX);
      }}
    >
      <div className="slider-track" ref={track}>
        <div className="slider-fill" />
        <div className="slider-thumb" />
      </div>
      {format && <span className="slider-value">{format(value)}</span>}
    </div>
  );
}

export function Segmented<T extends string | number>(props: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange(v: T): void;
  className?: string;
}) {
  return (
    <div className={`segmented ${props.className ?? ''}`}>
      {props.options.map((o) => (
        <button
          key={String(o.value)}
          className={o.value === props.value ? 'on' : ''}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Löst sofort aus und wiederholt beim Gedrückthalten (immer schneller). */
export function RepeatButton(props: { onStep(): void; children: ReactNode; className?: string; title?: string }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => clearTimeout(timer.current);
  const run = (delay: number) => {
    timer.current = setTimeout(() => {
      props.onStep();
      run(Math.max(45, delay * 0.85));
    }, delay);
  };
  return (
    <button
      className={props.className}
      title={props.title}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        props.onStep();
        stop();
        timer.current = setTimeout(() => run(110), 380);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
    >
      {props.children}
    </button>
  );
}

/** Wirkt nur, solange gedrückt. */
export function HoldButton(props: {
  active: boolean;
  onChange(down: boolean): void;
  children: ReactNode;
  className?: string;
}) {
  const up = () => props.onChange(false);
  return (
    <button
      className={`${props.className ?? ''} ${props.active ? 'on' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        props.onChange(true);
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
    >
      {props.children}
    </button>
  );
}
