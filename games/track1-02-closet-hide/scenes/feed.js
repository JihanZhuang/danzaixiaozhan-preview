import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import { createStandardFeed } from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());

  assets.preload([
    ['eggies', 'yellow_look'],
    ['eggies', 'pink_look'],
    ['hunters', 'eileen'],
    ['hunters', 'stella'],
  ]);

  const imgs = [
    () => assets.getEggy('yellow', 'look'),
    () => assets.getEggy('pink', 'look'),
  ];

  const factory = createStandardFeed({
    title: '躲进衣柜：屏息求生',
    tagline: '🚪 选躲藏点 · 按住屏息躲追捕',
    cta: '马上躲藏',
    bgTop: '#070b18',
    bgBottom: '#1a1538',
    accent: '#38BDF8',
    getHeroImg: (taps) => imgs[taps % imgs.length](),
    getSubImg: () => assets.getHunter('stella'),
    audio,
  });

  return factory(progress, bridge);
}
