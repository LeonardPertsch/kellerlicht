import { ROOM, STRIP, STRIP_POINTS, planToWorld } from '../config/basement';
import { buildStrip } from './strip';

/** Die Kette, wie sie in der Vorschau hängt (aus der Konfiguration berechnet). */
export function stripLayout() {
  return buildStrip(STRIP_POINTS.map(planToWorld), STRIP.ledCount, STRIP.fitToLength ? STRIP.length : undefined);
}

export { ROOM };
