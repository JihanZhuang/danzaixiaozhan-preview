import { bootCanvasGame } from '../../shared/dy-runtime.js';
import { createFeed } from './scenes/feed.js?v=20261230q';

// Native DOM <img> & <video> render at full device HD while the FX canvas runs at native Retina DPR up to 3.0
// (with an automatic adaptiveDpr -> 1.5 safety net only if a weak device sustains <33fps!).
bootCanvasGame({
  createFeed,
  loadDetail: () => import('./scenes/detail.js?v=20261230q'),
  defaultBrowserScene: 'detail',
  maxDpr: 3.0,
  adaptiveDpr: true,
  minDpr: 1.5,
});
