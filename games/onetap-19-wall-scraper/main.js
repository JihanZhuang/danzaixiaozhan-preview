import { bootCanvasGame } from '../../shared/dy-runtime.js';
import { createFeed } from './scenes/feed.js?v=20261231w1';

bootCanvasGame({
  createFeed,
  loadDetail: () => import('./scenes/detail.js?v=20261231w1'),
  defaultBrowserScene: 'detail',
  maxDpr: 2.0,
  adaptiveDpr: true,
  minDpr: 1.5,
});
