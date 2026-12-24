import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, EGGY_IDS } from '../../../shared/assets.js';
import { createStandardFeed } from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ['eggies', 'yellow_pose'],
    ['eggies', 'pink_pose'],
    ['eggies', 'blue_pose'],
    ['props', 'prop_fish'],
  ]);

  const factory = createStandardFeed({
    title: '蛋仔涂鸦往上跳',
    tagline: '🚀 踩弹簧 · 吃咸鱼喷射冲天!',
    cta: '起飞开跳!',
    bgTop: '#38BDF8',
    bgBottom: '#1D4ED8',
    accent: '#FFD43B',
    audio,
    getHeroImg: (taps) => assets.getEggy(EGGY_IDS[taps % EGGY_IDS.length], 'pose'),
    getSubImg: () => assets.getProp('prop_fish'),
  });
  return factory(progress, bridge);
}
