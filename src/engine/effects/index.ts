/**
 * Registry aller Effekte. Neuer Effekt: Datei nach dem Muster der anderen anlegen,
 * hier eintragen, in types.ts die EffectId ergänzen – fertig, das Pad erscheint automatisch.
 */
import type { EffectDef, EffectId, Group } from '../types';
import { solid } from './solid';
import { gradient } from './gradient';
import { fire } from './fire';
import { breathe } from './breathe';
import { runner } from './runner';
import { chase } from './chase';
import { comet } from './comet';
import { wave } from './wave';
import { scanner } from './scanner';
import { fill } from './fill';
import { strobe } from './strobe';
import { beatflash } from './beatflash';
import { sparkle } from './sparkle';
import { segments } from './segments';
import { heartbeat } from './heartbeat';
import { aurora } from './aurora';
import { colorwave } from './colorwave';
import { surf } from './surf';
import { shimmer } from './shimmer';
import { blocks } from './blocks';

export const EFFECT_LIST: EffectDef[] = [
  solid, gradient, breathe, fire,
  runner, chase, comet, wave, scanner, fill, blocks,
  beatflash, heartbeat, sparkle, segments, strobe,
  aurora, colorwave, surf, shimmer,
];

export const EFFECTS = Object.fromEntries(EFFECT_LIST.map((e) => [e.id, e])) as Record<EffectId, EffectDef>;

export const effectsIn = (g: Group) => EFFECT_LIST.filter((e) => e.group === g);
