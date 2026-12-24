import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import { createStandardFeed } from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());

  assets.preload([
    ['survivors', 'bomber'],
    ['survivors', 'doctor'],
    ['survivors', 'magician'],
    ['hunters', 'heather'],
  ]);

  const imgs = [
    () => assets.getSurvivor('bomber'),
    () => assets.getSurvivor('doctor'),
    () => assets.getSurvivor('magician'),
  ];

  const factory = createStandardFeed({
    title: '惊魂夜救场小队',
    tagline: '💣 24只逃生者出击 · 飞身克制追捕者',
    cta: '派蛋救场',
    bgTop: '#140c2b',
    bgBottom: '#2b1349',
    accent: '#FFD43B',
    getHeroImg: (taps) => imgs[taps % imgs.length](),
    getSubImg: () => assets.getHunter('heather'),
    audio,
  });

  return factory(progress, bridge);
}
