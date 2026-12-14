/**
 * Lite-Variante für die Website (`npm run build:web`): ohne 3D-Keller und ohne Geräte-Anbindung,
 * nur mit der 2D-Ansicht von Kette und Tellern. Der Wert steht beim Bauen fest, so dass der
 * 3D-Code (Three.js) in der Lite-Variante gar nicht erst mitgebaut wird.
 */
export const LITE = import.meta.env.VITE_LITE === '1';
