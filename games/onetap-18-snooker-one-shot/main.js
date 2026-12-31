import { bootCanvasGame } from '../../shared/dy-runtime.js';
import { createFeed } from './scenes/feed.js?v=20261231s2';

bootCanvasGame({
  createFeed,
  loadDetail: () => import('./scenes/detail.js?v=20261231s2'),
  defaultBrowserScene: 'detail',
  maxDpr: 3.0,
  adaptiveDpr: true,
  minDpr: 2.0,
});
