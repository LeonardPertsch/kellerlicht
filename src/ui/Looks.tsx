import type { CSSProperties } from 'react';
import { PRESETS, PRESETS_PER_PAGE } from '../engine/presets';
import type { Scene } from '../engine/types';
import { loadPreset, setPage, setSaveName, tapOwn, toggleSaveMode } from '../state/actions';
import { useStore } from '../state/store';
import { tint, useShow } from './colors';

function LookButton(props: { scene: Scene | null; label: string; active: boolean; dirty: boolean; armed: boolean; onTap(): void }) {
  const { scene, active, dirty, armed } = props;
  const show = useShow();
  const colors = scene ? [...new Set(scene.layers.map((l) => tint(show(l.params.color))))].slice(0, 4) : [];
  return (
    <button
      className={`look ${scene ? '' : 'empty'} ${active ? 'on' : ''} ${armed ? 'armed' : ''}`}
      style={{ '--c': colors[0] ?? '#ff2a2a' } as CSSProperties}
      onClick={props.onTap}
    >
      <span className="look-name">{scene ? scene.name : props.label}</span>
      {active && dirty && <span className="look-dirty">geändert</span>}
      <span className="look-bar">
        {colors.map((c) => (
          <i key={c} style={{ background: c }} />
        ))}
      </span>
    </button>
  );
}

export function Looks() {
  const page = useStore((s) => s.page);
  const own = useStore((s) => s.own);
  const active = useStore((s) => s.active);
  const dirty = useStore((s) => s.dirty);
  const saveMode = useStore((s) => s.saveMode);
  const saveName = useStore((s) => s.saveName);

  return (
    <section className="looks">
      <div className="section-head">
        <div className="tabs">
          <button className={page === 'club' ? 'on' : ''} onClick={() => setPage('club')}>
            CLUB
          </button>
          <button className={page === 'calm' ? 'on' : ''} onClick={() => setPage('calm')}>
            RUHIG
          </button>
          <button className={page === 'party' ? 'on' : ''} onClick={() => setPage('party')}>
            PARTY
          </button>
          <button className={page === 'beauty' ? 'on' : ''} onClick={() => setPage('beauty')}>
            BEAUTY
          </button>
          <button className={page === 'tracks' ? 'on' : ''} onClick={() => setPage('tracks')}>
            TRACKS
          </button>
          <button className={page === 'own' ? 'on' : ''} onClick={() => setPage('own')}>
            EIGENE
          </button>
        </div>
        {saveMode ? (
          <>
            <input
              className="save-name"
              value={saveName}
              placeholder="Name"
              maxLength={20}
              onChange={(e) => setSaveName(e.target.value)}
            />
            <span className="hint">→ Platz antippen</span>
          </>
        ) : (
          <span className="hint">
            {page === 'own' ? 'deine gespeicherten Looks' : page === 'tracks' ? 'an der passenden Stelle im Lied drücken' : 'Presets · laden durch Antippen'}
          </span>
        )}
        <button className={`btn head-btn ${saveMode ? 'on' : ''}`} onClick={toggleSaveMode}>
          {saveMode ? 'ABBRECHEN' : 'SPEICHERN'}
        </button>
      </div>
      <div className="look-grid">
        {page !== 'own'
          ? PRESETS.slice(0, PRESETS_PER_PAGE).map((_, j) => {
              const block = { calm: 0, party: 1, beauty: 2, club: 3, tracks: 4 }[page];
              const i = block * PRESETS_PER_PAGE + j;
              if (!PRESETS[i]) return null;
              return (
                <LookButton
                  key={i}
                  scene={PRESETS[i]}
                  label=""
                  active={active?.kind === 'presets' && active.idx === i}
                  dirty={dirty}
                  armed={false}
                  onTap={() => loadPreset(i)}
                />
              );
            })
          : own.map((scene, i) => (
              <LookButton
                key={i}
                scene={scene}
                label={`${i + 1} · leer`}
                active={active?.kind === 'own' && active.idx === i}
                dirty={dirty}
                armed={saveMode}
                onTap={() => tapOwn(i)}
              />
            ))}
      </div>
    </section>
  );
}
