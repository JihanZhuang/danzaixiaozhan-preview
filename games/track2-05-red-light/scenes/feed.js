import { createAudio } from '../../../shared/audio.js';
import { createAssetBank } from '../../../shared/assets.js';
import { createStandardFeed } from '../../../shared/canvas-ui.js';

export function createFeed(progress, bridge) {
  const audio = progress.audio || (progress.audio = createAudio('../../shared/sfx/'));
  const assets = progress.assets || (progress.assets = createAssetBank('../../shared/assets/'));
  assets.preload([
    ['hunters', 'stella'],
    ['hunters', 'catgirl'],
    ['hunters', 'heather'],
    ['eggies', 'yellow_walk'],
  ]);

  const hunterSeq = ['stella', 'catgirl', 'heather'];
  const factory = createStandardFeed({
    title: '123 木头人',
    tagline: '🚦 按住狂奔 · 追捕者回头瞬间松手装睡!',
    cta: '30秒冲线!',
    bgTop: '#3B0764',
    bgBottom: '#0F172A',
    accent: '#FFD43B',
    audio,
    getHeroImg: (taps) => assets.getHunter(hunterSeq[taps % hunterSeq.length]),
    getSubImg: () => assets.getEggy('yellow', 'walk'),
  });
  return factory(progress, bridge);
}
