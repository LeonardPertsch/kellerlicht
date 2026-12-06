import { useState, type CSSProperties, type ReactNode } from 'react';
import { EFFECTS } from '../engine/effects';
import { DIVISIONS, divisionLabel } from '../engine/layers';
import type { Direction, Layer } from '../engine/types';
import { applyMasterHex, MASTER_COLORS } from '../engine/masterColor';
import { DISC_MODES } from '../engine/discs';
import { DISCS_ID, removeLayer, selectLayer, setDiscs, setMasterColor, toggleEnabled, updateParams } from '../state/actions';
import { useStore } from '../state/store';
import { SWATCHES, tint, useShow } from './colors';
import { Segmented, Slider } from './controls';

const DIRECTIONS: { value: Direction; label: string }[] = [
  { value: 'fwd', label: '→' },
  { value: 'rev', label: '←' },
  { value: 'out', label: '← →' },
  { value: 'in', label: '→ ←' },
];

const SHORT_DIV: Record<number, string> = { 16: '4T', 8: '2T', 4: '1T', 2: '1/2', 1: '1/4', 0.5: '1/8', 0.25: '1/16' };

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="row">
      <span className="row-label">{label}</span>
      {children}
    </div>
  );
}

/** Einstellungen der 4 Teller an der DJ-Wand. */
function DiscSettingsView() {
  const discs = useStore((s) => s.discs);
  const show = useShow();
  const mode = DISC_MODES.find((m) => m.id === discs.mode)!;
  const timed = discs.mode === 'pulse' || discs.mode === 'alternate' || discs.mode === 'rotate';
  const colored = discs.mode !== 'off' && discs.mode !== 'follow';
  return (
    <div className="settings">
      <div className="settings-head">
        <h2>Teller</h2>
        <span className="settings-hint">{mode.hint}</span>
      </div>
      <div className="disc-modes">
        {DISC_MODES.map((m) => (
          <button key={m.id} className={m.id === discs.mode ? 'on' : ''} onClick={() => setDiscs({ mode: m.id })}>
            {m.name}
          </button>
        ))}
      </div>
      {colored && (
        <div className="swatches">
          {SWATCHES.map((sw) => (
            <button
              key={sw.hex}
              className={`swatch ${discs.color.toLowerCase() === sw.hex ? 'on' : ''}`}
              style={{ background: show(sw.hex) }}
              title={sw.name}
              aria-label={sw.name}
              onClick={() => setDiscs({ color: sw.hex })}
            />
          ))}
        </div>
      )}
      {timed && (
        <Row label="TEMPO">
          <Segmented<number>
            value={discs.division}
            onChange={(division) => setDiscs({ division })}
            options={DIVISIONS.map((d) => ({ value: d.beats, label: SHORT_DIV[d.beats] ?? d.label }))}
          />
        </Row>
      )}
      <Row label="STÄRKE">
        <Slider value={discs.intensity} onChange={(intensity) => setDiscs({ intensity })} format={(v) => `${Math.round(v * 100)}`} />
      </Row>
    </div>
  );
}

function Colors({ layer }: { layer: Layer }) {
  const def = EFFECTS[layer.effect];
  const two = def.controls.includes('color2');
  const [label1, label2] = def.colorLabels ?? ['FARBE 1', 'FARBE 2'];
  const [which, setWhich] = useState<'color' | 'color2'>('color');
  const key = two ? which : 'color';
  const current = layer.params[key].toLowerCase();
  const show = useShow();
  return (
    <div className="colors">
      {two && (
        <Segmented<'color' | 'color2'>
          value={which}
          onChange={setWhich}
          options={[
            { value: 'color', label: <><i className="dot" style={{ background: show(layer.params.color) }} />{label1}</> },
            { value: 'color2', label: <><i className="dot" style={{ background: show(layer.params.color2) }} />{label2}</> },
          ]}
        />
      )}
      <div className="swatches">
        {SWATCHES.map((s) => (
          <button
            key={s.hex}
            className={`swatch ${current === s.hex ? 'on' : ''}`}
            style={{ background: show(s.hex) }}
            title={s.name}
            aria-label={s.name}
            onClick={() => updateParams(layer.id, { [key]: s.hex })}
          />
        ))}
      </div>
    </div>
  );
}

export function Panel() {
  const layers = useStore((s) => s.layers);
  const selectedId = useStore((s) => s.selectedId);
  const layer = layers.find((l) => l.id === selectedId);
  const def = layer && EFFECTS[layer.effect];
  const has = (c: string) => !!def?.controls.includes(c as never);
  const masterColor = useStore((s) => s.masterColor);
  const discs = useStore((s) => s.discs);
  const show = useShow();
  const discMode = DISC_MODES.find((m) => m.id === discs.mode)!;

  return (
    <aside className="panel">
      <div className="panel-head">MASTERFARBE</div>
      <div className="master-colors">
        {MASTER_COLORS.map((m) => (
          <button
            key={m.id}
            className={`master-color ${m.id === masterColor ? 'on' : ''}`}
            style={{ background: applyMasterHex('#ff0000', m) }}
            title={m.name}
            aria-label={m.name}
            onClick={() => setMasterColor(m.id)}
          />
        ))}
      </div>
      <div className="panel-head">AKTIV</div>
      <div className="layer-list">
        <div
          className={`layer discs-row ${selectedId === DISCS_ID ? 'sel' : ''} ${discs.mode === 'off' ? 'off' : ''}`}
          style={{ '--c': discs.mode === 'follow' ? '#8b8b95' : tint(show(discs.color)) } as CSSProperties}
          onClick={() => selectLayer(DISCS_ID)}
        >
          <i className="layer-color disc-icon" />
          <span className="layer-name">Teller</span>
          <span className="layer-info">
            {discMode.name}
            {discs.mode === 'pulse' || discs.mode === 'alternate' || discs.mode === 'rotate' ? ` · ${divisionLabel(discs.division)}` : ''}
          </span>
        </div>
        {layers.length === 0 && <p className="empty">Keine Effekte. Tippe ein Preset oder einen Effekt.</p>}
        {[...layers].reverse().map((l) => (
          <div
            key={l.id}
            className={`layer ${l.id === selectedId ? 'sel' : ''} ${l.enabled ? '' : 'off'}`}
            style={{ '--c': tint(show(l.params.color)) } as CSSProperties}
            onClick={() => selectLayer(l.id)}
          >
            <i className="layer-color" />
            <span className="layer-name">{EFFECTS[l.effect].name}</span>
            <span className="layer-info">{l.enabled ? divisionLabel(l.params.division) : 'aus'}</span>
            <button
              className="layer-x"
              aria-label="Entfernen"
              onClick={(e) => {
                e.stopPropagation();
                removeLayer(l.id);
              }}
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {selectedId === DISCS_ID && <DiscSettingsView />}
      {layer && def && (
        <div className="settings">
          <div className="settings-head">
            <h2>{def.name}</h2>
            <button className={`btn toggle ${layer.enabled ? 'on' : ''}`} onClick={() => toggleEnabled(layer.id)}>
              {layer.enabled ? 'AN' : 'AUS'}
            </button>
          </div>
          {has('color') && <Colors key={layer.id} layer={layer} />}
          {has('division') && (
            <Row label="TEMPO">
              <Segmented<number>
                value={layer.params.division}
                onChange={(division) => updateParams(layer.id, { division })}
                options={DIVISIONS.map((d) => ({ value: d.beats, label: SHORT_DIV[d.beats] ?? d.label }))}
              />
            </Row>
          )}
          <Row label="STÄRKE">
            <Slider
              value={layer.params.intensity}
              onChange={(intensity) => updateParams(layer.id, { intensity })}
              format={(v) => `${Math.round(v * 100)}`}
            />
          </Row>
          {has('size') && (
            <Row label={(def.sizeLabel ?? 'Länge').toUpperCase()}>
              <Slider
                value={layer.params.size}
                onChange={(size) => updateParams(layer.id, { size })}
                format={(v) => `${Math.round(v * 100)}`}
              />
            </Row>
          )}
          {has('direction') && (
            <Row label="RICHTUNG">
              <Segmented<Direction>
                value={layer.params.direction}
                onChange={(direction) => updateParams(layer.id, { direction })}
                options={DIRECTIONS}
              />
            </Row>
          )}
        </div>
      )}
    </aside>
  );
}
