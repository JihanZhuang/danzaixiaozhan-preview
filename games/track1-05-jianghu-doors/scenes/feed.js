import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import { createStandardFeed } from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());

  assets.preload([
    ['eggies', 'yellow_walk'],
    ['eggies', 'green_sleep'],
    ['eggies', 'red_angry'],
    ['props', 'prop_fish'],
    ['props', 'prop_headphones'],
  ]);

  const imgs = [
    () => assets.getEggy('yellow', 'walk'),
    () => assets.getEggy('green', 'sleep'),
    () => assets.getEggy('red', 'angry'),
  ];

  const factory = createStandardFeed({
    title: '蛋仔江湖：左右选门',
    tagline: '⛩️ 5道江湖奇遇门 · 30秒爆笑大结局',
    cta: '闯荡江湖',
    bgTop: '#24140d',
    bgBottom: '#4a2515',
    accent: '#FFD43B',
    getHeroImg: (taps) => imgs[taps % imgs.length](),
    getSubImg: () => assets.getProp('prop_fish'),
    audio,
  });

  return factory(progress, bridge);
}
