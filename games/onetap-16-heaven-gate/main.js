import { bootCanvasGame } from '../../shared/dy-runtime.js';
import { createFeed } from './scenes/feed.js?v=20261230p';

// Native DOM <img> & <video> render at full device HD while the FX canvas runs at crisp Retina DPR 2.0
// (with an automatic adaptiveDpr -> 1.5 safety net only if a weak device sustains <33fps!).
bootCanvasGame({
  createFeed,
  loadDetail: () => import('./scenes/detail.js?v=20261230p'),
  defaultBrowserScene: 'detail',
  maxDpr: 2.0,
  adaptiveDpr: true,
  minDpr: 1.25,
});
