import { bootThreeGame } from '../../shared/dy-three-runtime.js';
import { createFeed } from './scenes/feed.js';

bootThreeGame({
  createFeed,
  loadDetail: () => import('./scenes/detail.js'),
  defaultBrowserScene: 'detail',
});
