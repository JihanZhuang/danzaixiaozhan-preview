import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import { createStandardFeed } from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());

  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'red_cheer'],
    ['eggies', 'pink_pose'],
    ['props', 'prop_fish'],
    ['hunters', 'clown'],
  ]);

  const poses = [
    () => assets.getEggy('yellow', 'pose'),
    () => assets.getEggy('red', 'pose'),
    () => assets.getEggy('pink', 'pose'),
  ];

  const factory = createStandardFeed({
    title: '3秒选道具反杀',
    tagline: '🐟 撞见追捕者 · 秒拍道具神反转',
    cta: '马上反杀',
    bgTop: '#160d2e',
    bgBottom: '#2d1447',
    accent: '#FFD43B',
    getHeroImg: (taps) => poses[taps % poses.length](),
    getSubImg: () => assets.getProp('prop_fish'),
    audio,
  });

  return factory(progress, bridge);
}
