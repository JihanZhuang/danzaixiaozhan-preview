import { bootCanvasGame } from '../../shared/dy-runtime.js';
import { createFeed } from './scenes/feed.js';

bootCanvasGame({
  createFeed,
  loadDetail: () => import('./scenes/detail.js'),
  defaultBrowserScene: 'detail',
});
