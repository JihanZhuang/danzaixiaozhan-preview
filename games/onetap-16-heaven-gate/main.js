import { bootCanvasGame } from '../../shared/dy-runtime.js';
import { createFeed } from './scenes/feed.js';

// Native DOM <img> & <video> layers render at full device Retina sharpness while the transparent FX canvas
// caps DPR at 1.25 (~61% fewer pixels filled per frame on DPR=3 phones -> locked 60fps!).
bootCanvasGame({
  createFeed,
  loadDetail: () => import('./scenes/detail.js'),
  defaultBrowserScene: 'detail',
  maxDpr: 1.25,
});
