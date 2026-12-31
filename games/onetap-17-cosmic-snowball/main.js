import { bootCanvasGame } from '../../shared/dy-runtime.js';
import { createFeed } from './scenes/feed.js?v=20261231b';

bootCanvasGame({
  createFeed,
  loadDetail: () => import('./scenes/detail.js?v=20261231b'),
  defaultBrowserScene: 'detail',
  maxDpr: 3.0,
  adaptiveDpr: true,
  minDpr: 2.0,
});
