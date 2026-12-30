import { bootCanvasGame } from '../../shared/dy-runtime.js';
import { createFeed } from './scenes/feed.js?v=20261230r';

// Native DOM <img> & <video> render at full device HD while the FX canvas runs at native Retina DPR up to 3.0
// (with an automatic adaptiveDpr -> 2.0 safety net only if a weak device sustains low fps).
bootCanvasGame({
  createFeed,
  loadDetail: () => import('./scenes/detail.js?v=20261230r'),
  defaultBrowserScene: 'detail',
  maxDpr: 3.0,
  adaptiveDpr: true,
  minDpr: 2.0,
});
