import { createAudio } from '../../../shared/audio.js';
import { createAssetBank, HUNTERS } from '../../../shared/assets.js';
import {
  roundRectPath,
  hitRect,
  drawSprite,
  drawBadge,
  drawSoundButton,
  createJuice,
  drawResultCard,
} from '../../../shared/canvas-ui.js';

// 6 Hunters × 2 distinct telegraphed attack stances = 12 tactical scenarios!
// Every scenario has 1 Perfect Counter ('crit'), 1 Narrow Scrape ('scrape'), and 1 Hilarious Backfire ('fail').
// Different props fail in different scenarios — players MUST read the Hunter's stance cue!
const HUNTER_SCENARIOS = {
  clown: [
    {
      hunterId: 'clown',
      eggyId: 'yellow',
      bgTint: '#2b1038',
      stanceBadge: '🪚 电锯直线冲锋!',
      stanceHint: '正面冲刺 · 忌原地躲箱',
      stanceAnim: 'saw_charge',
      choices: [
        { id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼', outcome: 'crit', style: 'fish', gag: '咸鱼拍飞电锯!' },
        { id: 'balloon', icon: '🎈', label: '气球', outcome: 'scrape', style: 'scrape_float', gag: '削掉呆毛飘走!' },
        { id: 'box', icon: '📦', label: '纸箱', outcome: 'fail', style: 'fail_saw_box', gag: '连箱带蛋锯两半!' },
      ],
    },
    {
      hunterId: 'clown',
      eggyId: 'pink',
      bgTint: '#331230',
      stanceBadge: '🎁 飞天礼盒炸弹!',
      stanceHint: '高空抛投 · 忌升空迎炸',
      stanceAnim: 'gift_bomb',
      choices: [
        { id: 'box', icon: '📦', label: '铁皮箱', outcome: 'crit', style: 'box_reflect', gag: '铁箱扣头原路炸回!' },
        { id: 'roll', icon: '💨', label: '滚走', outcome: 'scrape', style: 'scrape_singed', gag: '屁股着火溜了!' },
        { id: 'balloon', icon: '🎈', label: '气球', outcome: 'fail', style: 'fail_pop', gag: '升空撞炸弹变烟花!' },
      ],
    },
  ],
  catgirl: [
    {
      hunterId: 'catgirl',
      eggyId: 'pink',
      bgTint: '#2e1026',
      stanceBadge: '🐾 高空飞扑!',
      stanceHint: '天降猛猫 · 忌贴地慢滚',
      stanceAnim: 'high_pounce',
      choices: [
        { id: 'balloon', icon: '🎈', label: '气球', outcome: 'crit', style: 'balloon', gag: '绑猫升天扑个空!' },
        { id: 'box', icon: '📦', label: '纸箱', outcome: 'scrape', style: 'scrape_decoy', gag: '猫钻空箱金蝉脱壳!' },
        { id: 'roll', icon: '💨', label: '滚走', outcome: 'fail', style: 'fail_pounced', gag: '当毛线球被按住!' },
      ],
    },
    {
      hunterId: 'catgirl',
      eggyId: 'yellow',
      bgTint: '#31132c',
      stanceBadge: '🧶 满地猫爪阵!',
      stanceHint: '遍地捕兽夹 · 忌蹲箱不动',
      stanceAnim: 'floor_traps',
      choices: [
        { id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼', outcome: 'crit', style: 'fish', gag: '馋猫扑鱼踩自己夹!' },
        { id: 'headphones', icon: '🎧', sprite: 'prop_headphones', label: '耳机', outcome: 'scrape', style: 'scrape_hop', gag: '踩电音节拍踮脚溜!' },
        { id: 'box', icon: '📦', label: '纸箱', outcome: 'fail', style: 'fail_cat_box', gag: '猫见纸箱疯狂抓烂!' },
      ],
    },
  ],
  stella: [
    {
      hunterId: 'stella',
      eggyId: 'black',
      bgTint: '#0f1f3a',
      stanceBadge: '🔦 强光石化眼!',
      stanceHint: '石化射线 · 需镜面反光',
      stanceAnim: 'petrify_beam',
      choices: [
        { id: 'box', icon: '📦', label: '反光箱', outcome: 'crit', style: 'box_mirror', gag: '镜面纸箱反弹石化!' },
        { id: 'flash', icon: '⚡', label: '闪光', outcome: 'scrape', style: 'scrape_blind', gag: '互闪瞎眼撞墙溜!' },
        { id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼', outcome: 'fail', style: 'fail_stone_fish', gag: '举着咸鱼变石雕!' },
      ],
    },
    {
      hunterId: 'stella',
      eggyId: 'blue',
      bgTint: '#112442',
      stanceBadge: '🎭 瞬移背刺!',
      stanceHint: '背后黑影 · 忌堵耳不听',
      stanceAnim: 'teleport_back',
      choices: [
        { id: 'flash', icon: '⚡', label: '闪光', outcome: 'crit', style: 'flash', gag: '360度闪出原形!' },
        { id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼', outcome: 'scrape', style: 'scrape_spin', gag: '闭眼乱抡擦边溜!' },
        { id: 'headphones', icon: '🎧', sprite: 'prop_headphones', label: '耳机', outcome: 'fail', style: 'fail_deaf', gag: '戴耳机听不见背刺!' },
      ],
    },
  ],
  heather: [
    {
      hunterId: 'heather',
      eggyId: 'red',
      bgTint: '#32122b',
      stanceBadge: '💉 巨针突刺!',
      stanceHint: '中路直刺 · 宜低身滑铲',
      stanceAnim: 'syringe_thrust',
      choices: [
        { id: 'roll', icon: '💨', label: '滚走', outcome: 'crit', style: 'roll', gag: '保龄球滑铲撞飞!' },
        { id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼', outcome: 'scrape', style: 'scrape_spin', gag: '咸鱼格挡手麻溜了!' },
        { id: 'box', icon: '📦', label: '纸箱', outcome: 'fail', style: 'fail_pierce', gag: '一针扎穿串糖葫芦!' },
      ],
    },
    {
      hunterId: 'heather',
      eggyId: 'pink',
      bgTint: '#2b1033',
      stanceBadge: '🧪 迷魂粉雾!',
      stanceHint: '贴地毒雾 · 忌贴地翻滚',
      stanceAnim: 'pink_gas',
      choices: [
        { id: 'headphones', icon: '🎧', sprite: 'prop_headphones', label: '耳机', outcome: 'crit', style: 'vibe', gag: '重低音吹散毒雾!' },
        { id: 'balloon', icon: '🎈', label: '气球', outcome: 'scrape', style: 'scrape_float', gag: '憋气飘过呛两口!' },
        { id: 'roll', icon: '💨', label: '滚走', outcome: 'fail', style: 'fail_dizzy', gag: '滚进毒雾秒打呼噜!' },
      ],
    },
  ],
  elephant: [
    {
      hunterId: 'elephant',
      eggyId: 'yellow',
      bgTint: '#1e1c33',
      stanceBadge: '🐘 泰山压顶!',
      stanceHint: '巨影坠落 · 忌硬刚接招',
      stanceAnim: 'body_slam',
      choices: [
        { id: 'roll', icon: '💨', label: '滚走', outcome: 'crit', style: 'roll', gag: '闪避反撞疯象砸地!' },
        { id: 'balloon', icon: '🎈', label: '气球', outcome: 'scrape', style: 'scrape_float', gag: '被气浪掀翻滚十米!' },
        { id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼', outcome: 'fail', style: 'fail_pancake', gag: '咸鱼配蛋压成蛋饼!' },
      ],
    },
    {
      hunterId: 'elephant',
      eggyId: 'red',
      bgTint: '#241e38',
      stanceBadge: '🎪 巨球碾压!',
      stanceHint: '马戏巨球 · 需尖刺戳爆',
      stanceAnim: 'circus_ball',
      choices: [
        { id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼', outcome: 'crit', style: 'fish', gag: '咸鱼戳爆巨球反杀!' },
        { id: 'box', icon: '📦', label: '弹簧箱', outcome: 'scrape', style: 'scrape_bounce', gag: '箱子压扁弹飞苟活!' },
        { id: 'flash', icon: '⚡', label: '闪光', outcome: 'fail', style: 'fail_pancake', gag: '巨球根本不长眼!' },
      ],
    },
  ],
  eileen: [
    {
      hunterId: 'eileen',
      eggyId: 'red',
      bgTint: '#111c3d',
      stanceBadge: '⚡ 高压电鞭!',
      stanceHint: '强电传导 · 忌戴金属物',
      stanceAnim: 'electric_whip',
      choices: [
        { id: 'fish', icon: '🐟', sprite: 'prop_fish', label: '咸鱼', outcome: 'crit', style: 'fish', gag: '老咸鱼抽回电鞭!' },
        { id: 'box', icon: '📦', label: '纸箱', outcome: 'scrape', style: 'scrape_singed', gag: '纸箱挡电冒烟溜了!' },
        { id: 'headphones', icon: '🎧', sprite: 'prop_headphones', label: '耳机', outcome: 'fail', style: 'fail_shock', gag: '耳机导电炸爆炸头!' },
      ],
    },
    {
      hunterId: 'eileen',
      eggyId: 'yellow',
      bgTint: '#132246',
      stanceBadge: '🚨 封路铁网!',
      stanceHint: '前路封死 · 忌莽撞冲滚',
      stanceAnim: 'iron_net',
      choices: [
        { id: 'headphones', icon: '🎧', sprite: 'prop_headphones', label: '耳机', outcome: 'crit', style: 'vibe', gag: '电音共振震碎铁网!' },
        { id: 'flash', icon: '⚡', label: '闪光', outcome: 'scrape', style: 'scrape_blind', gag: '闪晕魔警钻缝溜走!' },
        { id: 'roll', icon: '💨', label: '滚走', outcome: 'fail', style: 'fail_net', gag: '一头滚进网兜被擒!' },
      ],
    },
  ],
};

const POOL_HUNTER_IDS = ['clown', 'catgirl', 'stella', 'heather', 'elephant', 'eileen'];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function hunterById(id) {
  return HUNTERS.find((h) => h.id === id) || HUNTERS[0];
}

export function createDetail(progress, bridge) {
  const audio = progress._audio || (progress._audio = createAudio());
  const assets = progress._assets || (progress._assets = createAssetBank());
  const juice = createJuice();

  assets.preload([
    ['eggies', 'yellow_std'], ['eggies', 'yellow_walk'], ['eggies', 'yellow_pose'], ['eggies', 'yellow_sit'], ['eggies', 'yellow_look'],
    ['eggies', 'pink_std'], ['eggies', 'pink_walk'], ['eggies', 'pink_pose'], ['eggies', 'pink_sit'], ['eggies', 'pink_look'],
    ['eggies', 'black_std'], ['eggies', 'black_walk'], ['eggies', 'black_pose'], ['eggies', 'black_sit'],
    ['eggies', 'blue_std'], ['eggies', 'blue_walk'], ['eggies', 'blue_pose'], ['eggies', 'blue_sit'], ['eggies', 'blue_look'],
    ['eggies', 'red_std'], ['eggies', 'red_run1'], ['eggies', 'red_cheer'], ['eggies', 'red_sit'], ['eggies', 'red_angry'],
    ['eggies', 'green_sleep'],
    ['hunters', 'stella'], ['hunters', 'clown'], ['hunters', 'catgirl'],
    ['hunters', 'heather'], ['hunters', 'elephant'], ['hunters', 'eileen'],
    ['props', 'prop_fish'], ['props', 'prop_headphones'],
  ]);

  let W = 390;
  let H = 844;
  let t = 0;

  let stages = [];
  let stageIdx = 0;
  let phase = 'intro'; // 'intro' | 'choose' | 'act' | 'result'
  let phaseTimer = 0;
  let chooseTimeLeft = 4.2;
  const CHOOSE_DURATION = 4.2;
  const INTRO_DURATION = 0.65;
  const ACT_DURATION = 1.85;

  let hearts = 2;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let activeChoice = null;
  let impactPlayed = false;
  let flashAlpha = 0;
  let freezeTimer = 0;
  let pressedBtnIdx = -1;

  // Multi-branch ending trackers
  let critCount = 0;
  let scrapeCount = 0;
  let fishCrits = 0;
  let failGags = [];
  let caughtByHunterId = 'clown';

  // UI hitboxes
  let soundRect = null;
  let choiceRects = [];
  let resultBtnRect = null;

  function buildRun() {
    // Pick 4 distinct hunters per run, randomly picking 1 of each hunter's 2 stances!
    const pickedHunters = shuffle(POOL_HUNTER_IDS).slice(0, 4);
    stages = pickedHunters.map((hid) => {
      const variants = HUNTER_SCENARIOS[hid];
      const st = variants[Math.floor(Math.random() * variants.length)];
      return {
        ...st,
        choices: shuffle(st.choices),
      };
    });

    stageIdx = 0;
    hearts = 2;
    score = 0;
    combo = 0;
    maxCombo = 0;
    critCount = 0;
    scrapeCount = 0;
    fishCrits = 0;
    failGags = [];
    caughtByHunterId = stages[0].hunterId;
    activeChoice = null;
    pressedBtnIdx = -1;
    flashAlpha = 0;
    freezeTimer = 0;
    juice.clear();
    startStage();
  }

  function startStage() {
    phase = 'intro';
    phaseTimer = 0;
    chooseTimeLeft = stageIdx === 0 ? CHOOSE_DURATION + 1.4 : CHOOSE_DURATION;
    activeChoice = null;
    impactPlayed = false;
    pressedBtnIdx = -1;
    audio.play('alarm', 0.52, 1.04 + stageIdx * 0.04);
    juice.addShake(7);
  }

  function triggerChoice(choice) {
    if (phase !== 'choose') return;
    const st = stages[stageIdx];
    activeChoice = choice || {
      id: 'timeout',
      icon: '⏰',
      label: '超时',
      outcome: 'fail',
      style: 'fail_dizzy',
      gag: '发呆被拎走!',
    };
    phase = 'act';
    phaseTimer = 0;
    impactPlayed = false;
    pressedBtnIdx = -1;

    if (activeChoice.outcome === 'crit') {
      combo++;
      maxCombo = Math.max(maxCombo, combo);
      critCount++;
      if (activeChoice.id === 'fish') fishCrits++;
      const speedBonus = Math.round(Math.max(0, chooseTimeLeft) * 45);
      const comboBonus = (combo - 1) * 60;
      score += 350 + speedBonus + comboBonus;
      audio.play('click', 0.68, 1.2);
    } else if (activeChoice.outcome === 'scrape') {
      combo = 0;
      scrapeCount++;
      score += 110;
      audio.play('click', 0.62, 1.0);
    } else {
      combo = 0;
      failGags.push(activeChoice.gag);
      caughtByHunterId = st.hunterId;
      audio.play('click', 0.6, 0.78);
    }
  }

  function computeEnding() {
    if (hearts <= 0) {
      const hInfo = hunterById(caughtByHunterId);
      const gagSummary = failGags.slice(0, 2).join(' · ') || '花式翻车';
      return {
        title: '🧸 奇葩翻车图鉴家',
        badge: `被 ${hInfo.short} 打包 · 收集 ${failGags.length} 种翻车`,
        subtitle: gagSummary,
        img: assets.getHunter(caughtByHunterId),
        accent: '#FF595E',
      };
    }
    if (critCount === 4 && hearts === 2) {
      return {
        title: '👑 零失误完美反杀神',
        badge: `🔥 4连完美破招 · 最高 ${maxCombo} 连击`,
        subtitle: '一眼看穿全部起手式 · 追捕者集体辞职!',
        img: assets.getEggy('black', 'pose'),
        accent: '#FFD43B',
      };
    }
    if (fishCrits >= 2) {
      return {
        title: '🐟 咸鱼物理超度王',
        badge: `🐟 咸鱼完美反杀 ${fishCrits} 次`,
        subtitle: `反杀 ${critCount} 次 · 苟活 ${scrapeCount} 次 · 一鱼破万法!`,
        img: assets.getEggy('yellow', 'pose'),
        accent: '#FFD43B',
      };
    }
    if (scrapeCount >= 2) {
      return {
        title: '🤣 狼狈苟活影帝',
        badge: `💨 擦边苟活 ${scrapeCount} 次 · 命硬得很`,
        subtitle: '虽然屁股冒烟，但一滴血没掉就溜啦!',
        img: assets.getEggy('green', 'sleep'),
        accent: '#4CC9F0',
      };
    }
    if (failGags.length >= 1) {
      return {
        title: '💓 丝血反杀奇才',
        badge: `反杀 ${critCount} 次 · 翻车「${failGags[0]}」`,
        subtitle: '吃一堑长一智 · 残血极限翻盘!',
        img: assets.getEggy('pink', 'pose'),
        accent: '#FF7EB6',
      };
    }
    return {
      title: '⚡ 惊魂夜破招大师',
      badge: `🏆 完美反杀 ${critCount} · 苟活 ${scrapeCount}`,
      subtitle: '见招拆招 · 满血通关惊魂走廊!',
      img: assets.getEggy('red', 'pose'),
      accent: '#8CE99A',
    };
  }

  function layout(w, h) {
    W = w;
    H = h;
    const safe = bridge.getSafeRect();
    const availW = safe.width;
    const gap = availW >= 340 ? 12 : 8;
    const btnW = Math.max(92, Math.min(118, Math.floor((availW - gap * 2) / 3)));
    const btnH = Math.max(92, Math.min(110, Math.floor(h * 0.132)));
    const totalW = btnW * 3 + gap * 2;
    const startX = (w - totalW) / 2;
    const btnY = safe.bottom - btnH - 12;

    choiceRects = [0, 1, 2].map((i) => ({
      x: startX + i * (btnW + gap),
      y: btnY,
      w: btnW,
      h: btnH,
    }));
  }

  function update(dt) {
    t += dt;
    flashAlpha = Math.max(0, flashAlpha - dt * 2.5);
    juice.update(dt);

    if (freezeTimer > 0) {
      freezeTimer -= dt;
      return;
    }

    if (phase === 'intro') {
      phaseTimer += dt;
      if (phaseTimer >= INTRO_DURATION) {
        phase = 'choose';
        phaseTimer = 0;
        chooseTimeLeft = stageIdx === 0 ? CHOOSE_DURATION + 1.4 : CHOOSE_DURATION;
      }
    } else if (phase === 'choose') {
      phaseTimer += dt;
      chooseTimeLeft -= dt;
      if (chooseTimeLeft <= 0) {
        chooseTimeLeft = 0;
        triggerChoice(null);
      }
    } else if (phase === 'act') {
      phaseTimer += dt;
      const p = Math.min(1, phaseTimer / ACT_DURATION);

      if (!impactPlayed && p >= 0.32) {
        impactPlayed = true;
        const style = activeChoice.style;
        const out = activeChoice.outcome;
        const cx = W * 0.62;
        const cy = H * 0.46;

        if (out === 'crit') {
          freezeTimer = 0.07;
          juice.addShake(20);
          if (style === 'fish') {
            audio.play('fish_slap', 0.9, 1.02);
            audio.play('combo', 0.72, 1.08 + combo * 0.06);
          } else if (style === 'roll' || style === 'box_reflect') {
            audio.play('slam', 0.88, 1.05);
            audio.play('rocket', 0.75, 1.05);
          } else if (style === 'flash' || style === 'box_mirror') {
            audio.play('pop', 0.85, 1.4);
            audio.play('combo', 0.78, 1.18);
            flashAlpha = 0.88;
          } else if (style === 'balloon') {
            audio.play('rocket', 0.82, 1.15);
            audio.play('giggle', 0.72, 1.1);
          } else {
            audio.play('slam', 0.82, 1.12);
            audio.play('giggle', 0.72, 1.08);
          }
          juice.burst(cx, cy, 30, ['#FFD43B', '#4CC9F0', '#FFFFFF', '#FF7EB6'], 360, 8);
          juice.ring(cx, cy, 138, '#FFD43B');
          juice.floatText(W * 0.5, cy - 64, `💥 完美反杀 · ${activeChoice.gag}`, '#FFD43B', 24);
          if (combo >= 2) {
            juice.floatText(W * 0.5, cy - 102, `🔥 ${combo}连破招!`, '#38BDF8', 22);
          }
        } else if (out === 'scrape') {
          audio.play('boing', 0.85, 1.18);
          audio.play('squish', 0.78, 1.05);
          juice.addShake(11);
          juice.burst(W * 0.30, cy, 20, ['#38BDF8', '#FEF08A', '#FFFFFF'], 260, 7);
          juice.ring(W * 0.30, cy, 96, '#38BDF8');
          juice.floatText(W * 0.5, cy - 62, `😅 狼狈苟活! ${activeChoice.gag}`, '#4CC9F0', 23);
        } else {
          hearts = Math.max(0, hearts - 1);
          freezeTimer = 0.065;
          juice.addShake(22);
          if (style === 'fail_saw_box' || style === 'fail_cat_box' || style === 'fail_pierce') {
            audio.play('slice', 0.85, 1.0);
            audio.play('fail', 0.78, 0.98);
          } else if (style === 'fail_stone_fish' || style === 'fail_shock') {
            audio.play('crack', 0.85, 1.05);
            audio.play('fail', 0.78, 0.95);
          } else if (style === 'fail_pancake') {
            audio.play('slam', 0.88, 0.85);
            audio.play('squish', 0.85, 0.78);
          } else {
            audio.play('boing', 0.85, 0.76);
            audio.play('fail', 0.78, 0.98);
          }
          juice.burst(W * 0.32, cy, 26, ['#FF595E', '#FFA94D', '#FFFFFF'], 320, 8);
          juice.ring(W * 0.32, cy, 112, '#FF595E');
          juice.floatText(W * 0.5, cy - 62, `💔 ${activeChoice.gag}`, '#FF595E', 24);
        }
      }

      if (phaseTimer >= ACT_DURATION) {
        if (hearts <= 0 || stageIdx >= stages.length - 1) {
          phase = 'result';
          phaseTimer = 0;
          if (hearts > 0) {
            audio.play('win', 0.82);
            audio.play('firework', 0.72);
            juice.burst(W * 0.5, H * 0.3, 36, ['#FFD43B', '#FF7EB6', '#4CC9F0', '#8CE99A'], 350, 8);
          } else {
            audio.play('fail', 0.85, 0.9);
          }
        } else {
          stageIdx++;
          startStage();
        }
      }
    }
  }

  function pointer(type, pt) {
    if (type === 'pointerdown') {
      audio.unlock();
      if (soundRect && hitRect(pt, soundRect)) {
        audio.toggleMute();
        if (!audio.muted) audio.play('click', 0.6);
        return;
      }
      if (phase === 'result') {
        if (resultBtnRect && hitRect(pt, resultBtnRect)) {
          audio.play('click', 0.7, 1.1);
          restart();
        }
        return;
      }
      if (phase === 'choose') {
        for (let i = 0; i < choiceRects.length; i++) {
          if (hitRect(pt, choiceRects[i])) {
            pressedBtnIdx = i;
            triggerChoice(stages[stageIdx].choices[i]);
            return;
          }
        }
      }
    } else if (type === 'pointerup' || type === 'pointercancel') {
      pressedBtnIdx = -1;
    }
  }

  function drawCorridor(ctx, w, h, st) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0a0718');
    grad.addColorStop(0.55, st.bgTint);
    grad.addColorStop(1, '#120a24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const vpX = w * 0.5;
    const vpY = h * 0.35;
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const k = 0.25 + i * 0.24;
      const aw = w * k * 1.12;
      const ah = h * k * 0.54;
      ctx.strokeStyle = `rgba(168, 85, 247, ${0.09 + i * 0.05})`;
      ctx.lineWidth = 4;
      roundRectPath(ctx, vpX - aw / 2, vpY - ah * 0.52, aw, ah, aw * 0.45);
      ctx.stroke();
    }

    const floorY = h * 0.575;
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
    floorGrad.addColorStop(0, '#1a1130');
    floorGrad.addColorStop(1, '#090612');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, w, h - floorY);

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(vpX + i * 18, floorY);
      ctx.lineTo(vpX + i * 115, h);
      ctx.stroke();
    }
    for (let r = 0; r < 5; r++) {
      const y = floorY + (h - floorY) * (r * r) / 22;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Disco beams during sonic bass crit
    if (phase === 'act' && activeChoice?.style === 'vibe' && phaseTimer > ACT_DURATION * 0.3) {
      const colors = ['rgba(76,201,240,0.24)', 'rgba(255,126,182,0.24)', 'rgba(255,212,59,0.24)'];
      for (let i = 0; i < 3; i++) {
        const ang = Math.sin(t * 7 + i * 2.1) * 0.52;
        ctx.save();
        ctx.translate(w * (0.2 + i * 0.3), 0);
        ctx.rotate(ang);
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(12, 0);
        ctx.lineTo(95, h * 0.72);
        ctx.lineTo(-95, h * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    if (phase === 'choose' && chooseTimeLeft < 1.6) {
      const pulse = 0.25 + 0.22 * Math.sin(t * 18);
      const vg = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, h * 0.65);
      vg.addColorStop(0, 'rgba(239,68,68,0)');
      vg.addColorStop(1, `rgba(239,68,68,${pulse})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  function drawStanceTelegraphFX(ctx, w, floorY, st, eggyX, eggyY, hunterX, hunterY) {
    if (phase !== 'intro' && phase !== 'choose') return;
    const anim = st.stanceAnim;
    ctx.save();

    if (anim === 'saw_charge') {
      // Flashing red ground charge chevrons + spinning buzzsaw
      const pulse = 0.55 + 0.4 * Math.sin(t * 14);
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse * 0.35})`;
      ctx.fillRect(eggyX + 20, floorY - 14, hunterX - eggyX - 40, 16);
      ctx.fillStyle = '#FCA5A5';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < 3; i++) {
        const ax = hunterX - 55 - ((t * 110 + i * 48) % 140);
        ctx.fillText('«', ax, floorY - 4);
      }
      ctx.save();
      ctx.translate(hunterX - 58, hunterY + 18);
      ctx.rotate(-t * 16);
      ctx.font = '900 42px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('🪚', 0, 0);
      ctx.restore();
    } else if (anim === 'gift_bomb') {
      // High parabolic bomb arc + bouncing gift bomb overhead
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.75)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.moveTo(hunterX - 30, hunterY - 30);
      ctx.quadraticCurveTo((hunterX + eggyX) * 0.5, hunterY - 155, eggyX, eggyY - 40);
      ctx.stroke();
      ctx.setLineDash([]);
      const arcP = (t * 1.3) % 1;
      const bx = (1 - arcP) * (1 - arcP) * (hunterX - 30) + 2 * (1 - arcP) * arcP * ((hunterX + eggyX) * 0.5) + arcP * arcP * eggyX;
      const by = (1 - arcP) * (1 - arcP) * (hunterY - 30) + 2 * (1 - arcP) * arcP * (hunterY - 155) + arcP * arcP * (eggyY - 40);
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎁', bx, by);
    } else if (anim === 'high_pounce') {
      // Dive crosshair over Eggy + claw dive line
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.8)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(hunterX - 30, hunterY + 10);
      ctx.lineTo(eggyX, eggyY - 10);
      ctx.stroke();
      ctx.setLineDash([]);
      const r = 34 + Math.sin(t * 12) * 5;
      ctx.beginPath();
      ctx.arc(eggyX, eggyY - 8, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (anim === 'floor_traps') {
      // Glowing yarn & claw traps across the floor
      ctx.font = '900 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < 3; i++) {
        const tx = eggyX + 54 + i * 44;
        const ty = floorY - 8 + Math.sin(t * 8 + i) * 3;
        ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
        ctx.beginPath();
        ctx.ellipse(tx, floorY - 2, 20, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText(i % 2 === 0 ? '🧶' : '🐾', tx, ty);
      }
    } else if (anim === 'petrify_beam') {
      // Sweeping cyan-white petrifying eye cone from Stella
      const beamAlpha = 0.26 + 0.14 * Math.sin(t * 12);
      const grad = ctx.createLinearGradient(hunterX - 25, hunterY - 28, eggyX, eggyY);
      grad.addColorStop(0, `rgba(125, 211, 252, ${beamAlpha + 0.25})`);
      grad.addColorStop(1, 'rgba(224, 242, 254, 0.04)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(hunterX - 25, hunterY - 30);
      ctx.lineTo(eggyX - 24, eggyY - 56);
      ctx.lineTo(eggyX - 18, floorY + 6);
      ctx.closePath();
      ctx.fill();
    } else if (anim === 'teleport_back') {
      // Flickering shadow clone of Stella blinking right behind Eggy!
      const blink = 0.28 + 0.28 * Math.abs(Math.sin(t * 9));
      drawSprite(ctx, assets.getHunter('stella'), eggyX - 42, eggyY - 14, 130, 145, {
        alpha: blink,
        flipX: true,
      });
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🎭', eggyX - 42, eggyY - 82);
    } else if (anim === 'syringe_thrust') {
      // Giant syringe poised horizontally at mid-height
      const jab = Math.sin(t * 14) * 10;
      ctx.font = '900 42px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💉', hunterX - 64 + jab, hunterY + 4);
      ctx.strokeStyle = 'rgba(236, 72, 153, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hunterX - 95 + jab, hunterY + 4);
      ctx.lineTo(eggyX + 36, hunterY + 4);
      ctx.stroke();
    } else if (anim === 'pink_gas') {
      // Swirling pink sleep-gas clouds hugging the floor
      for (let i = 0; i < 6; i++) {
        const gx = eggyX + 20 + ((i * 42 - t * 48) % 200 + 200) % 200;
        const gy = floorY - 14 - Math.abs(Math.sin(t * 3 + i)) * 18;
        ctx.fillStyle = 'rgba(244, 114, 182, 0.36)';
        ctx.beginPath();
        ctx.arc(gx, gy, 20 + (i % 3) * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (anim === 'body_slam') {
      // Expanding red target shadow under Eggy/center floor
      const pulseR = 52 + Math.sin(t * 12) * 10;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
      ctx.beginPath();
      ctx.ellipse(eggyX + 30, floorY - 4, pulseR, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (anim === 'circus_ball') {
      // Giant striped circus ball rolling in front of Elephant
      const bx = hunterX - 68;
      const by = floorY - 34;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(-t * 8);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 34, 0, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 34, Math.PI, Math.PI * 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (anim === 'electric_whip') {
      // Crackling blue lightning whip across the floor
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(hunterX - 42, hunterY + 8);
      for (let s = 1; s <= 5; s++) {
        const lx = hunterX - 42 - ((hunterX - eggyX - 50) * s) / 5;
        const ly = hunterY + 8 + (floorY - hunterY - 14) * (s / 5) + (Math.sin(t * 38 + s * 2.7) * 12);
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    } else if (anim === 'iron_net') {
      // Police barricade iron grid blocking the middle of the corridor
      const nx = (eggyX + hunterX) * 0.5;
      const ny = floorY - 78;
      ctx.fillStyle = 'rgba(30, 64, 175, 0.28)';
      roundRectPath(ctx, nx - 22, ny, 44, 78, 6);
      ctx.fill();
      ctx.strokeStyle = Math.sin(t * 16) > 0 ? '#EF4444' : '#38BDF8';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
      ctx.lineWidth = 2;
      for (let k = -14; k <= 14; k += 14) {
        ctx.beginPath();
        ctx.moveTo(nx + k, ny + 4);
        ctx.lineTo(nx + k, ny + 74);
        ctx.stroke();
      }
      for (let gy = ny + 18; gy < ny + 74; gy += 18) {
        ctx.beginPath();
        ctx.moveTo(nx - 20, gy);
        ctx.lineTo(nx + 20, gy);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function drawStageCharacters(ctx, w, h, st) {
    const safe = bridge.getSafeRect();
    const floorY = h * 0.575;
    let eggyX = w * 0.26;
    let eggyY = floorY - 46;
    let eggyRot = 0;
    let eggyScaleX = 1;
    let eggyScaleY = 1;
    let eggyPose = 'look';

    let hunterX = w * 0.74;
    let hunterY = floorY - 68;
    let hunterRot = 0;
    let hunterScaleX = 1;
    let hunterScaleY = 1;
    let hunterAlpha = 1;

    const hInfo = hunterById(st.hunterId);

    if (phase === 'intro') {
      const p = Math.min(1, phaseTimer / INTRO_DURATION);
      const ease = 1 - Math.pow(1 - p, 3);
      eggyX = -60 + (w * 0.26 + 60) * ease;
      eggyY = floorY - 46 - Math.abs(Math.sin(p * Math.PI * 3)) * 18;
      eggyPose = 'walk';
      hunterX = w + 110 - (w * 0.26 + 110) * ease;
      hunterY = floorY - 68 - Math.sin(p * Math.PI) * 26;
      if (st.stanceAnim === 'high_pounce' || st.stanceAnim === 'body_slam') {
        hunterY -= 42 * ease;
      }
    } else if (phase === 'choose') {
      const roundMax = stageIdx === 0 ? CHOOSE_DURATION + 1.4 : CHOOSE_DURATION;
      const urgency = Math.max(0, Math.min(1, 1 - chooseTimeLeft / roundMax));
      eggyX = w * 0.25 + Math.sin(t * 26) * (2 + urgency * 3.5);
      eggyY = floorY - 46 + Math.sin(t * 14) * 3;
      eggyScaleX = 1 + Math.sin(t * 12) * 0.04;
      eggyScaleY = 1 - Math.sin(t * 12) * 0.04;
      eggyPose = urgency > 0.68 ? 'sit' : 'look';

      hunterX = w * 0.75 - urgency * (w * 0.11);
      hunterY = floorY - 72 + Math.sin(t * 5) * 8;
      if (st.stanceAnim === 'high_pounce' || st.stanceAnim === 'body_slam') {
        hunterY -= 42 + Math.abs(Math.sin(t * 6)) * 14;
      }
      hunterRot = Math.sin(t * 4) * 0.06;
      hunterScaleX = 1 + urgency * 0.12;
      hunterScaleY = 1 + urgency * 0.12;
    } else if (phase === 'act' && activeChoice) {
      const p = Math.min(1, phaseTimer / ACT_DURATION);
      const style = activeChoice.style;
      const out = activeChoice.outcome;
      const hitP = Math.max(0, (p - 0.32) / 0.68);

      if (out === 'crit') {
        eggyPose = 'pose';
        if (style === 'roll') {
          const dashP = Math.min(1, p / 0.52);
          eggyX = w * 0.25 + dashP * w * 0.48;
          eggyRot = dashP * 18;
          eggyScaleX = 1.14;
          eggyScaleY = 0.88;
        } else if (style === 'vibe') {
          eggyY = floorY - 46 - Math.abs(Math.sin(t * 14)) * 22;
          eggyScaleX = 1 + Math.sin(t * 14) * 0.14;
          eggyScaleY = 1 - Math.sin(t * 14) * 0.12;
        } else {
          eggyX = w * 0.27 + Math.sin(Math.min(1, p * 3) * Math.PI) * 26;
        }

        if (hitP > 0) {
          if (style === 'balloon') {
            hunterX = w * 0.72 + Math.sin(hitP * 10) * 24;
            hunterY = floorY - 72 - hitP * (h * 0.75);
            hunterRot = Math.sin(hitP * 12) * 0.28;
          } else if (style === 'box_mirror' || style === 'flash') {
            hunterX = w * 0.74 + Math.sin(hitP * 30) * 12 + hitP * w * 0.42;
            hunterRot = 0.35;
            hunterAlpha = Math.max(0.2, 1 - hitP * 0.8);
          } else {
            hunterX = w * 0.72 + hitP * w * 0.82;
            hunterY = floorY - 72 - Math.sin(hitP * Math.PI) * 190 - hitP * 120;
            hunterRot = hitP * 14;
            hunterScaleX = Math.max(0.25, 1 - hitP * 0.65);
            hunterScaleY = Math.max(0.25, 1 - hitP * 0.65);
          }
        }
      } else if (out === 'scrape') {
        // Comical close-call escape! Eggy bounces/scoots away safely while Hunter lunges and misses!
        eggyPose = hitP > 0 ? 'walk' : 'look';
        if (hitP > 0) {
          hunterX = w * 0.48 + Math.sin(hitP * 8) * 10;
          if (style === 'scrape_float' || style === 'scrape_bounce') {
            eggyX = w * 0.25 - hitP * 42;
            eggyY = floorY - 56 - Math.sin(hitP * Math.PI) * 135;
            eggyRot = -hitP * 6.2;
          } else {
            eggyX = w * 0.25 - hitP * 54 + Math.sin(t * 36) * 4;
            eggyY = floorY - 46 - Math.abs(Math.sin(hitP * Math.PI * 4)) * 26;
            eggyScaleX = -1; // scurry away comically!
          }
        } else {
          hunterX = w * 0.74 - (p / 0.32) * (w * 0.24);
        }
      } else {
        // Hilarious Backfire Fails!
        eggyPose = st.eggyId === 'red' ? 'angry' : 'sit';
        if (hitP > 0) {
          hunterX = w * 0.56;
          if (style === 'fail_pancake') {
            eggyScaleX = 1.65;
            eggyScaleY = 0.32;
            eggyY = floorY - 14;
          } else if (style === 'fail_stone_fish') {
            eggyScaleX = 1.02;
            eggyScaleY = 1.02;
          } else if (style === 'fail_shock') {
            eggyX = w * 0.26 + Math.sin(t * 60) * 8;
            eggyScaleX = 1.12;
            eggyScaleY = 1.12;
          } else if (style === 'fail_pop') {
            eggyX = w * 0.26 - hitP * 110;
            eggyY = floorY - 140 + hitP * 110;
            eggyRot = -hitP * 16;
          } else if (style === 'fail_net' || style === 'fail_pounced' || style === 'fail_dizzy') {
            eggyX = w * 0.38;
            eggyY = floorY - 38;
            eggyRot = Math.sin(hitP * 18) * 0.35;
          } else {
            eggyX = w * 0.26 - hitP * w * 0.58;
            eggyY = floorY - 46 - Math.sin(hitP * Math.PI) * 150;
            eggyRot = -hitP * 13;
          }
        } else {
          hunterX = w * 0.74 - (p / 0.32) * (w * 0.2);
        }
      }
    }

    // Hunter menacing aura
    ctx.save();
    const aura = ctx.createRadialGradient(hunterX, hunterY, 16, hunterX, hunterY, 128);
    aura.addColorStop(0, `${hInfo.color}48`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(hunterX, hunterY, 128, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw Hunter
    drawSprite(ctx, assets.getHunter(st.hunterId), hunterX, hunterY, 205, 225, {
      rot: hunterRot,
      scaleX: hunterScaleX,
      scaleY: hunterScaleY,
      alpha: hunterAlpha,
      shadow: true,
    });

    // Draw Stance Telegraph FX in arena
    drawStanceTelegraphFX(ctx, w, floorY, st, eggyX, eggyY, hunterX, hunterY);

    // Bold, crystal-clear Stance Cue Banner during intro & choose!
    if (phase === 'intro' || phase === 'choose') {
      const bannerY = safe.top + 84;
      const pulse = 1 + Math.sin(t * 9) * 0.025;
      ctx.save();
      ctx.translate(w * 0.5, bannerY);
      ctx.scale(pulse, pulse);
      const bw = Math.min(w - 28, 336);
      const bh = 62;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      roundRectPath(ctx, -bw / 2, -bh / 2, bw, bh, 18);
      ctx.fill();
      ctx.strokeStyle = hInfo.color;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FEF08A';
      ctx.font = '900 19px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.fillText(`${hInfo.short}：${st.stanceBadge}`, 0, -10);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '700 13px "PingFang SC", system-ui, sans-serif';
      ctx.fillText(`💡 ${st.stanceHint}`, 0, 15);
      ctx.restore();
    }

    // Draw Eggy (or cardboard/mirror box when active)
    const isBoxCover = phase === 'act' && activeChoice && (
      (activeChoice.id === 'box' && phaseTimer < ACT_DURATION * 0.34) ||
      activeChoice.style === 'box_mirror' ||
      activeChoice.style === 'box_reflect'
    );

    if (!isBoxCover) {
      drawSprite(ctx, assets.getEggy(st.eggyId, eggyPose), eggyX, eggyY, 134, 134, {
        rot: eggyRot,
        scaleX: eggyScaleX,
        scaleY: eggyScaleY,
        shadow: true,
      });
    } else {
      const isMirror = activeChoice.style === 'box_mirror' || activeChoice.style === 'box_reflect';
      ctx.save();
      ctx.translate(eggyX + Math.sin(t * 36) * 3, eggyY + 10);
      ctx.fillStyle = isMirror ? '#38BDF8' : '#D97706';
      roundRectPath(ctx, -46, -42, 92, 82, 10);
      ctx.fill();
      ctx.strokeStyle = isMirror ? '#E0F2FE' : '#78350F';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isMirror ? '🪞📦' : '📦', 0, 2);
      ctx.restore();
    }

    // Prop & Slapstick Overlays during 'act'
    if (phase === 'act' && activeChoice) {
      const p = Math.min(1, phaseTimer / ACT_DURATION);
      const style = activeChoice.style;
      if (style === 'fish') {
        const flyP = Math.min(1, p / 0.34);
        const fx = w * 0.28 + (w * 0.68 - w * 0.28) * flyP + (p > 0.34 ? (p - 0.34) * 260 : 0);
        const fy = floorY - 58 - Math.sin(flyP * Math.PI) * 125 + (p > 0.34 ? (p - 0.34) * 180 : 0);
        drawSprite(ctx, assets.getProp('prop_fish'), fx, fy, 116, 116, { rot: p * 22 });
      } else if (style === 'vibe') {
        drawSprite(ctx, assets.getProp('prop_headphones'), eggyX, eggyY - 46, 94, 94, { rot: Math.sin(t * 14) * 0.2 });
        ctx.save();
        ctx.font = '900 28px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🎵', eggyX - 48, eggyY - 62 - Math.sin(t * 9) * 14);
        ctx.fillText('🎶', eggyX + 48, eggyY - 72 - Math.cos(t * 9) * 14);
        ctx.restore();
      } else if (style === 'balloon' && p > 0.2) {
        const bColors = ['#FF595E', '#FFD43B', '#4CC9F0', '#FF7EB6'];
        ctx.save();
        for (let i = 0; i < 4; i++) {
          const bx = hunterX + (i - 1.5) * 24;
          const by = hunterY - 104 - (i % 2) * 16;
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(hunterX, hunterY - 36);
          ctx.lineTo(bx, by + 18);
          ctx.stroke();
          ctx.fillStyle = bColors[i];
          ctx.beginPath();
          ctx.ellipse(bx, by, 17, 21, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (style === 'box_mirror' && p > 0.28) {
        // Reflected petrify laser beam blasting Stella!
        ctx.save();
        ctx.strokeStyle = '#7DD3FC';
        ctx.lineWidth = 10 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.moveTo(eggyX + 40, eggyY);
        ctx.lineTo(hunterX, hunterY);
        ctx.stroke();
        ctx.restore();
      } else if (style === 'scrape_singed' && p > 0.32) {
        // Funny smoking singed tail puffs behind fleeing Eggy!
        ctx.save();
        ctx.font = '900 26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔥💨', eggyX + 42, eggyY + 10);
        ctx.restore();
      } else if (style === 'scrape_decoy' && p > 0.32) {
        // Decoy cardboard box left behind with confused Hunter!
        ctx.save();
        ctx.fillStyle = '#D97706';
        roundRectPath(ctx, w * 0.34 - 30, floorY - 54, 60, 50, 8);
        ctx.fill();
        ctx.fillStyle = '#FFD43B';
        ctx.font = '900 26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('???', hunterX, hunterY - 96);
        ctx.restore();
      } else if (style === 'fail_stone_fish' && p > 0.32) {
        // Petrified stone overlay + frozen fish!
        drawSprite(ctx, assets.getProp('prop_fish'), eggyX + 42, eggyY - 26, 72, 72, { rot: -0.4 });
        ctx.save();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.62)';
        ctx.beginPath();
        ctx.arc(eggyX + 6, eggyY, 68, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '900 28px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🪨', eggyX, eggyY - 64);
        ctx.restore();
      } else if (style === 'fail_shock' && p > 0.32) {
        // Shocked afro smoke & sparks!
        drawSprite(ctx, assets.getProp('prop_headphones'), eggyX, eggyY - 46, 90, 90);
        ctx.save();
        ctx.fillStyle = '#1F2937';
        ctx.beginPath();
        ctx.arc(eggyX - 18, eggyY - 56, 22, 0, Math.PI * 2);
        ctx.arc(eggyX + 18, eggyY - 56, 22, 0, Math.PI * 2);
        ctx.arc(eggyX, eggyY - 68, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '900 28px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚡⚡', eggyX, eggyY - 92);
        ctx.restore();
      } else if ((style === 'fail_saw_box' || style === 'fail_cat_box' || style === 'fail_pierce') && p >= 0.34) {
        // Two split halves of the cardboard box flying apart!
        const fp = (p - 0.34) / 0.66;
        ctx.save();
        ctx.fillStyle = '#D97706';
        roundRectPath(ctx, w * 0.24 - fp * 70, floorY - 76 - fp * 90, 38, 46, 6);
        ctx.fill();
        roundRectPath(ctx, w * 0.30 + fp * 80, floorY - 76 - fp * 95, 38, 46, 6);
        ctx.fill();
        ctx.restore();
      } else if (style === 'fail_net' && p >= 0.32) {
        // Iron net wrapped over Eggy!
        ctx.save();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 3;
        roundRectPath(ctx, eggyX - 46, eggyY - 46, 92, 92, 16);
        ctx.stroke();
        for (let k = -24; k <= 24; k += 24) {
          ctx.beginPath();
          ctx.moveTo(eggyX + k, eggyY - 44);
          ctx.lineTo(eggyX + k, eggyY + 44);
          ctx.moveTo(eggyX - 44, eggyY + k);
          ctx.lineTo(eggyX + 44, eggyY + k);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  function drawChoiceCards(ctx, w, h, st) {
    if (phase === 'result') return;
    const isInteractive = phase === 'choose';
    const topY = choiceRects[0].y;

    const barW = Math.min(w - 36, 338);
    const barH = 16;
    const barX = (w - barW) / 2;
    const barY = topY - 42;
    const roundMax = stageIdx === 0 ? CHOOSE_DURATION + 1.4 : CHOOSE_DURATION;
    const ratio = phase === 'intro' ? 1 : (phase === 'choose' ? Math.max(0, Math.min(1, chooseTimeLeft / roundMax)) : 0);

    ctx.save();
    let cueText = '⚠️ 看清起手式选道具!';
    let cueColor = '#FFD43B';
    if (phase === 'choose') {
      cueText = `⚡ 看招选克制道具!  ${chooseTimeLeft.toFixed(1)}s`;
      cueColor = chooseTimeLeft < 1.5 ? '#FF595E' : '#FFD43B';
    } else if (phase === 'act' && activeChoice) {
      if (activeChoice.outcome === 'crit') {
        cueText = `💥 完美反杀! +350`;
        cueColor = '#FFD43B';
      } else if (activeChoice.outcome === 'scrape') {
        cueText = `😅 狼狈苟活 (不扣血) +110`;
        cueColor = '#38BDF8';
      } else {
        cueText = `💔 选错翻车! -1❤️`;
        cueColor = '#FF595E';
      }
    }

    drawBadge(ctx, w / 2, barY - 21, cueText, {
      bg: 'rgba(15,23,42,0.88)',
      color: cueColor,
      border: cueColor,
      fontSize: 16,
      h: 32,
    });

    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    roundRectPath(ctx, barX, barY, barW, barH, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (ratio > 0.01) {
      const fillColor = ratio > 0.45 ? '#22C55E' : (ratio > 0.25 ? '#FACC15' : '#EF4444');
      ctx.fillStyle = fillColor;
      roundRectPath(ctx, barX + 2, barY + 2, Math.max(12, (barW - 4) * ratio), barH - 4, 6);
      ctx.fill();
    }
    ctx.restore();

    // 3 Tactical Prop Cards
    st.choices.forEach((ch, idx) => {
      const rect = choiceRects[idx];
      const isSelected = activeChoice && activeChoice.id === ch.id;
      const isPressed = pressedBtnIdx === idx;
      const dy = isPressed ? 4 : 0;
      const pulse = isInteractive ? Math.sin(t * 7 + idx * 1.4) * 2.5 : 0;

      ctx.save();
      // During 'act', softly reveal which card was crit/scrape/fail so player learns the matchup!
      ctx.globalAlpha = isInteractive || isSelected ? 1 : 0.72;

      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      roundRectPath(ctx, rect.x, rect.y + 7 + pulse, rect.w, rect.h, 22);
      ctx.fill();

      const bgGrad = ctx.createLinearGradient(rect.x, rect.y + dy + pulse, rect.x, rect.y + rect.h + dy + pulse);
      if (isSelected) {
        if (ch.outcome === 'crit') {
          bgGrad.addColorStop(0, '#FFD43B');
          bgGrad.addColorStop(1, '#F59E0B');
        } else if (ch.outcome === 'scrape') {
          bgGrad.addColorStop(0, '#38BDF8');
          bgGrad.addColorStop(1, '#0284C7');
        } else {
          bgGrad.addColorStop(0, '#EF4444');
          bgGrad.addColorStop(1, '#B91C1C');
        }
      } else {
        bgGrad.addColorStop(0, '#2E2252');
        bgGrad.addColorStop(1, '#1A1333');
      }
      ctx.fillStyle = bgGrad;
      roundRectPath(ctx, rect.x, rect.y + dy + pulse, rect.w, rect.h, 22);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      roundRectPath(ctx, rect.x + 8, rect.y + dy + pulse + 5, rect.w - 16, rect.h * 0.34, 14);
      ctx.fill();

      let borderCol = '#FFD43B';
      if (!isInteractive && phase === 'act') {
        borderCol = ch.outcome === 'crit' ? '#22C55E' : (ch.outcome === 'scrape' ? '#38BDF8' : '#EF4444');
      }
      ctx.strokeStyle = isSelected ? '#FFFFFF' : borderCol;
      ctx.lineWidth = isSelected ? 4 : 2.5;
      roundRectPath(ctx, rect.x, rect.y + dy + pulse, rect.w, rect.h, 22);
      ctx.stroke();

      const cx = rect.x + rect.w / 2;
      const iconY = rect.y + dy + pulse + rect.h * 0.39;
      ctx.fillStyle = '#FFFFFF';
      if (ch.sprite) {
        const drawn = drawSprite(ctx, assets.getProp(ch.sprite), cx, iconY, rect.w * 0.60, rect.h * 0.52);
        if (!drawn) {
          ctx.font = '900 38px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ch.icon, cx, iconY);
        }
      } else {
        ctx.font = '900 38px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ch.icon, cx, iconY);
      }

      ctx.fillStyle = isSelected && ch.outcome === 'crit' ? '#111827' : '#FFFFFF';
      ctx.font = '900 17px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch.label, cx, rect.y + dy + pulse + rect.h * 0.80);

      // Post-choice tactical reveal tag on cards
      if (phase === 'act') {
        const tagTxt = ch.outcome === 'crit' ? '克制' : (ch.outcome === 'scrape' ? '苟活' : '翻车');
        const tagBg = ch.outcome === 'crit' ? '#16A34A' : (ch.outcome === 'scrape' ? '#0284C7' : '#DC2626');
        drawBadge(ctx, cx, rect.y + dy + 6, tagTxt, {
          bg: tagBg,
          color: '#FFFFFF',
          border: '#FFFFFF',
          fontSize: 11,
          h: 20,
          padX: 7,
        });
      }
      ctx.restore();
    });
  }

  function drawHud(ctx, w) {
    const safe = bridge.getSafeRect();
    const y = safe.top + 24;

    drawBadge(ctx, safe.left + 44, y, `第${stageIdx + 1}/4幕`, {
      bg: 'rgba(15,23,42,0.78)',
      color: '#FFD43B',
      border: 'rgba(255,212,59,0.5)',
      fontSize: 15,
      h: 34,
      padX: 12,
    });

    const heartsStr = '❤️'.repeat(hearts) + '🖤'.repeat(2 - hearts);
    const comboTxt = combo >= 2 ? ` 🔥${combo}连` : '';
    drawBadge(ctx, w * 0.5, y, `${heartsStr}  ${score}分${comboTxt}`, {
      bg: 'rgba(15,23,42,0.78)',
      color: '#FFFFFF',
      border: 'rgba(255,255,255,0.22)',
      fontSize: 15,
      h: 34,
      padX: 13,
    });

    soundRect = drawSoundButton(ctx, safe.right - 26, y, audio.muted);
  }

  function draw(ctx, w, h) {
    const st = stages[stageIdx] || HUNTER_SCENARIOS.clown[0];
    ctx.save();
    juice.applyShake(ctx);
    drawCorridor(ctx, w, h, st);
    drawStageCharacters(ctx, w, h, st);
    juice.draw(ctx);
    ctx.restore();

    if (flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${flashAlpha})`;
      ctx.fillRect(0, 0, w, h);
    }

    drawChoiceCards(ctx, w, h, st);
    drawHud(ctx, w);

    if (phase === 'result') {
      const end = computeEnding();
      const res = drawResultCard(ctx, w, h, {
        title: end.title,
        scoreText: `${score} 分`,
        badge: end.badge,
        subtitle: end.subtitle,
        img: end.img,
        accent: end.accent,
        btnLabel: '再来一局',
      });
      resultBtnRect = res.btnRect;
    } else {
      resultBtnRect = null;
    }
  }

  function restart() {
    buildRun();
  }

  function cancel() {
    pressedBtnIdx = -1;
  }

  buildRun();

  return {
    playable() { return true; },
    layout,
    update,
    pointer,
    draw,
    restart,
    cancel,
  };
}
