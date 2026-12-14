/**
 * Einstieg für engine-es5.js: dieselbe Licht-Engine wie in der App, für die schlichte Fernbedienung
 * auf alten iPads (einfach.html). Wird von scripts/build-engine-es5.mjs nach ES5 übersetzt und als
 * window.KLEngine bereitgestellt.
 */
import './es5-polyfills';
import { DISCS, STRIP } from '../config/basement';
import { LightEngine } from './engine';
import { applyMasterHex, masterById } from './masterColor';

export { LightEngine, masterById, applyMasterHex };
export const LAYOUT = { strip: STRIP.ledCount, discs: DISCS.centers.length, perDisc: DISCS.ledsPerDisc };
