import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import { createStandardFeed } from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());

  assets.preload([
    ['eggies', 'blue_std'],
    ['eggies', 'green_sleep'],
    ['eggies', 'yellow_std'],
    ['hunters', 'belinda'],
    ['props', 'prop_headphones'],
  ]);

  const imgs = [
    () => assets.getEggy('blue', 'std'),
    () => assets.getEggy('green', 'sleep'),
    () => assets.getEggy('yellow', 'std'),
  ];

  const factory = createStandardFeed({
    title: '看图抓“假蛋仔”',
    tagline: '🚨 午夜宿舍门禁 · 揪出伪装内鬼',
    cta: '开始查房',
    bgTop: '#0d1326',
    bgBottom: '#1f2544',
    accent: '#FFD43B',
    getHeroImg: (taps) => imgs[taps % imgs.length](),
    getSubImg: () => assets.getHunter('belinda'),
    audio,
  });

  return factory(progress, bridge);
}
