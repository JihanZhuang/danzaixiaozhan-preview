import { drawPillButton, roundRectPath, hitRect } from '../../shared/canvas-ui.js';

const COLLECTION_STORAGE_KEY = 'onetap_heaven_gate_blessings_v1';

export const TIER_META = {
  common: {
    key: 'common',
    label: '常驻款 · 青云签',
    shortLabel: '常驻款',
    cardBg: 'rgba(8, 16, 30, 0.88)',
    innerBg: 'rgba(15, 29, 48, 0.55)',
    borderOuter: 'rgba(125, 211, 252, 0.62)',
    borderInner: 'rgba(94, 234, 212, 0.28)',
    badgeBg: 'rgba(14, 116, 144, 0.55)',
    badgeBorder: 'rgba(103, 232, 249, 0.72)',
    badgeText: '#CFFAFE',
    titleColor: '#E0F2FE',
    quoteColor: '#CBD5E1',
    accentColor: '#5EEAD4',
    sealBg: 'rgba(185, 28, 28, 0.88)',
    sealBorder: '#FCA5A5',
    shimmer: false,
    weight: 46,
  },
  epic: {
    key: 'epic',
    label: '典藏款 · 紫微签',
    shortLabel: '典藏款',
    cardBg: 'rgba(18, 12, 36, 0.90)',
    innerBg: 'rgba(38, 22, 68, 0.48)',
    borderOuter: 'rgba(196, 181, 253, 0.76)',
    borderInner: 'rgba(245, 158, 11, 0.36)',
    badgeBg: 'rgba(109, 40, 217, 0.65)',
    badgeBorder: 'rgba(216, 180, 254, 0.85)',
    badgeText: '#F3E8FF',
    titleColor: '#FDE68A',
    quoteColor: '#E9D5FF',
    accentColor: '#C4B5FD',
    sealBg: 'rgba(190, 18, 60, 0.92)',
    sealBorder: '#FDA4AF',
    shimmer: true,
    weight: 32,
  },
  collector: {
    key: 'collector',
    label: '✦ 珍藏款 · 鎏金天谕',
    shortLabel: '珍藏款',
    cardBg: 'rgba(22, 16, 8, 0.92)',
    innerBg: 'rgba(58, 38, 12, 0.42)',
    borderOuter: 'rgba(251, 191, 36, 0.92)',
    borderInner: 'rgba(254, 240, 138, 0.46)',
    badgeBg: 'rgba(180, 83, 9, 0.82)',
    badgeBorder: 'rgba(254, 240, 138, 0.95)',
    badgeText: '#FFFBEB',
    titleColor: '#FEF08A',
    quoteColor: '#FEF3C7',
    accentColor: '#FBBF24',
    sealBg: 'rgba(185, 28, 28, 0.95)',
    sealBorder: '#FDE047',
    shimmer: true,
    weight: 16,
  },
  hidden: {
    key: 'hidden',
    label: '👑 隐藏款 · 绝世奇签',
    shortLabel: '隐藏款',
    cardBg: 'rgba(12, 8, 18, 0.94)',
    innerBg: 'rgba(54, 18, 24, 0.46)',
    borderOuter: 'rgba(253, 224, 71, 0.98)',
    borderInner: 'rgba(244, 63, 94, 0.62)',
    badgeBg: 'rgba(159, 18, 57, 0.92)',
    badgeBorder: 'rgba(253, 224, 71, 0.98)',
    badgeText: '#FEF08A',
    titleColor: '#FEF08A',
    quoteColor: '#FFF1F2',
    accentColor: '#FB7185',
    sealBg: 'rgba(153, 27, 27, 0.98)',
    sealBorder: '#FDE047',
    shimmer: true,
    weight: 6,
  },
};

export const BLESSINGS = [
  // ---- 6 款 常驻款 · 青云签 ----
  {
    id: 'c1_clear_mist',
    tier: 'common',
    title: '《破雾见青天》',
    lines: ['一剑斩断内耗雾，', '往后所行皆坦途。'],
    seal: '心明',
    tag: '通透顺遂',
    hint: '开天门即有机会获赐',
  },
  {
    id: 'c2_soar_wind',
    tier: 'common',
    title: '《御风扶摇签》',
    lines: ['不借东风自破局，', '今朝扶摇上九霄。'],
    seal: '扶摇',
    tag: '逆风翻盘',
    hint: '开天门即有机会获赐',
  },
  {
    id: 'c3_new_chapter',
    tier: 'common',
    title: '《斩棘开新篇》',
    lines: ['凡所过往皆剑鞘，', '此去山海尽荣光。'],
    seal: '开篇',
    tag: '万象更新',
    hint: '开天门即有机会获赐',
  },
  {
    id: 'c4_star_pouch',
    tier: 'common',
    title: '《星河入剑囊》',
    lines: ['万千琐碎皆退散，', '满目星河为你开。'],
    seal: '顺遂',
    tag: '诸事安好',
    hint: '开天门即有机会获赐',
  },
  {
    id: 'c5_ward_luck',
    tier: 'common',
    title: '《青锋辟退散》',
    lines: ['水逆霉运一剑清，', '好运从此不请自来。'],
    seal: '辟邪',
    tag: '退散水逆',
    hint: '开天门即有机会获赐',
  },
  {
    id: 'c6_summit_peak',
    tier: 'common',
    title: '《凌绝顶上签》',
    lines: ['今日剑落云涛散，', '他日登峰见真我。'],
    seal: '凌绝',
    tag: '步步高升',
    hint: '开天门即有机会获赐',
  },

  // ---- 4 款 典藏款 · 紫微签 ----
  {
    id: 'e1_wealth_blade',
    tier: 'epic',
    title: '《暴富剑意签》',
    lines: ['天门既开财路通，', '八方来财不讲理！'],
    seal: '暴富',
    tag: '财源广进',
    hint: '典藏款 · 开天门随机掉落',
  },
  {
    id: 'e2_exam_pass',
    tier: 'epic',
    title: '《上岸必胜签》',
    lines: ['一剑劈开独木桥，', '所考所愿皆一击必中！'],
    seal: '上岸',
    tag: '逢考必过',
    hint: '典藏款 · 开天门随机掉落',
  },
  {
    id: 'e3_noble_help',
    tier: 'epic',
    title: '《贵人逢剑签》',
    lines: ['拔剑四顾皆贵人，', '难关处处有人扶。'],
    seal: '贵人',
    tag: '贵人相助',
    hint: '典藏款 · 开天门随机掉落',
  },
  {
    id: 'e4_joy_forever',
    tier: 'epic',
    title: '《长乐无忧签》',
    lines: ['愿你手里有青锋，心中无琐事，', '岁岁年年皆欢喜。'],
    seal: '长乐',
    tag: '岁岁无忧',
    hint: '典藏款 · 开天门随机掉落',
  },

  // ---- 3 款 珍藏款 · 鎏金天谕 ----
  {
    id: 'r1_god_edict',
    tier: 'collector',
    title: '《太虚封神诏》',
    lines: ['苍穹唯此一寸心，你以凡躯开天门，', '此生自带主角光环！'],
    seal: '封神',
    tag: '珍藏天谕',
    hint: '3剑内破门概率翻倍',
  },
  {
    id: 'r2_all_obey',
    tier: 'collector',
    title: '《万象归心令》',
    lines: ['山海为你让道，星穹为你低眉，', '所求皆如愿，所行化坦途。'],
    seal: '天命',
    tag: '珍藏天谕',
    hint: '偏离≤0.3寸概率翻倍',
  },
  {
    id: 'r3_grand_fortune',
    tier: 'collector',
    title: '《九霄鸿运玺》',
    lines: ['三千劫云一剑平，今年最大那波好运', '已在天门外候你多时！'],
    seal: '鸿运',
    tag: '珍藏天谕',
    hint: '开天门稀有掉落',
  },

  // ---- 3 款 隐藏款 · 绝世奇签 ----
  {
    id: 'h1_zero_inch_god',
    tier: 'hidden',
    title: '《一剑封神 · 零寸天道》',
    lines: ['首剑直贯天心，天道连夜改难度——', '你不用卷，老天直接喂饭！'],
    seal: '天选',
    tag: '隐藏款 · 极速神迹',
    hint: '第1剑破门或0.0寸命中',
  },
  {
    id: 'h2_vip_blackcard',
    tier: 'hidden',
    title: '《天门VIP · 终身免签》',
    lines: ['喜提【天门终身黑金卡】！往后遇糟心事', '亮出此签，九霄天门自动为你放行！'],
    seal: '免签',
    tag: '隐藏款 · 欧皇黑卡',
    hint: '欧皇极稀 / 累计3次加速',
  },
  {
    id: 'h3_unyielding_ancestor',
    tier: 'hidden',
    title: '《太初剑祖 · 万界来朝》',
    lines: ['前几剑都在给天门做心理建设——', '百折不弯者，终得宇宙偏爱，大器惊天！'],
    seal: '剑祖',
    tag: '隐藏款 · 百折成神',
    hint: '坚持≥10剑终开天门',
  },
];

const BLESSING_MAP = new Map(BLESSINGS.map((b) => [b.id, b]));

export function loadCollection() {
  try {
    const raw = JSON.parse(localStorage.getItem(COLLECTION_STORAGE_KEY) || '{}');
    const unlocked = Array.isArray(raw.unlocked) ? raw.unlocked.filter((id) => BLESSING_MAP.has(id)) : [];
    return {
      unlocked: Array.from(new Set(unlocked)),
      drawCount: Number.isFinite(raw.drawCount) ? raw.drawCount : 0,
    };
  } catch (_) {
    return { unlocked: [], drawCount: 0 };
  }
}

export function saveCollection(col) {
  try {
    localStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify({
      unlocked: col.unlocked,
      drawCount: col.drawCount,
    }));
  } catch (_) {}
}

export function getBlessingById(id) {
  return BLESSING_MAP.get(id) || BLESSINGS[0];
}

export function computeBeatPercent(attempts, missCun) {
  let pct = 99.9;
  if (attempts === 1) {
    pct = Math.max(98.2, 99.9 - missCun * 1.4);
  } else if (attempts <= 3) {
    pct = Math.max(91.5, 97.8 - (attempts - 1) * 2.1 - missCun * 1.2);
  } else if (attempts <= 6) {
    pct = Math.max(82.0, 91.0 - (attempts - 3) * 2.6 - missCun * 1.0);
  } else if (attempts <= 10) {
    pct = Math.max(70.5, 81.5 - (attempts - 6) * 2.4);
  } else {
    pct = Math.max(61.8, 70.0 - Math.min(8, (attempts - 10) * 0.7));
  }
  return pct.toFixed(1);
}

export function formatSerial(drawCount, blessing) {
  const prefix = blessing.tier === 'hidden'
    ? '天字绝版'
    : blessing.tier === 'collector'
      ? '鎏金天谕'
      : blessing.tier === 'epic'
        ? '紫微星录'
        : '青云玉签';
  const seed = ((drawCount * 137 + blessing.id.charCodeAt(0) * 31 + blessing.id.charCodeAt(1) * 17) % 8999) + 1000;
  return `${prefix} · NO.${seed}`;
}

/**
 * Draw a collectible Heaven-Gate blessing with deterministic skill/Easter-egg guarantees
 * + anti-duplicate weighting so players constantly discover fresh collectibles!
 */
export function drawBlessing({ attempts = 1, missCun = 0.0, totalOpens = 1, collection }) {
  const unlockedSet = new Set(collection.unlocked);
  let chosen = null;

  // 1. Skill & Easter-egg deterministic hidden triggers!
  if ((attempts === 1 || missCun <= 0.05) && (!unlockedSet.has('h1_zero_inch_god') || Math.random() < 0.55)) {
    chosen = getBlessingById('h1_zero_inch_god');
  } else if (attempts >= 10 && (!unlockedSet.has('h3_unyielding_ancestor') || Math.random() < 0.65)) {
    chosen = getBlessingById('h3_unyielding_ancestor');
  } else if (totalOpens >= 3 && !unlockedSet.has('h2_vip_blackcard') && Math.random() < 0.42) {
    chosen = getBlessingById('h2_vip_blackcard');
  }

  // 2. Weighted rarity pool with strong novelty boost for uncollected items
  if (!chosen) {
    const pool = BLESSINGS.map((b) => {
      let w = TIER_META[b.tier].weight;
      // Bonus odds for Collector tier on skilled runs (<=3 swords or <=0.3 cun)
      if (b.tier === 'collector' && (attempts <= 3 || missCun <= 0.3)) w *= 1.85;
      // Hidden VIP black card can drop on ANY clear as a lucky surprise!
      if (b.id === 'h2_vip_blackcard') w = totalOpens >= 3 ? 11 : 5;
      if (b.id === 'h1_zero_inch_god') w = attempts <= 2 ? 9 : 2;
      if (b.id === 'h3_unyielding_ancestor') w = attempts >= 7 ? 10 : 2;
      // Anti-duplicate novelty boost (3.2x weight for uncollected cards!)
      if (!unlockedSet.has(b.id)) w *= 3.2;
      return { b, w };
    });
    const sum = pool.reduce((acc, it) => acc + it.w, 0);
    let roll = Math.random() * sum;
    for (let i = 0; i < pool.length; i++) {
      roll -= pool[i].w;
      if (roll <= 0) {
        chosen = pool[i].b;
        break;
      }
    }
    if (!chosen) chosen = pool[pool.length - 1].b;
  }

  const isNew = !unlockedSet.has(chosen.id);
  collection.drawCount += 1;
  if (isNew) collection.unlocked.push(chosen.id);
  saveCollection(collection);

  return {
    blessing: chosen,
    isNew,
    serial: formatSerial(collection.drawCount, chosen),
    beatPct: computeBeatPercent(attempts, missCun),
  };
}

// -------------------------------------------------------
// Zero-ShadowBlur, Zero-Gradient Collectible Card & Seal Renderer
// -------------------------------------------------------
function drawCornerOrnaments(ctx, x, y, w, h, color, size = 11) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x + 6, y + 6 + size); ctx.lineTo(x + 6, y + 6); ctx.lineTo(x + 6 + size, y + 6);
  // Top-right
  ctx.moveTo(x + w - 6 - size, y + 6); ctx.lineTo(x + w - 6, y + 6); ctx.lineTo(x + w - 6, y + 6 + size);
  // Bottom-left
  ctx.moveTo(x + 6, y + h - 6 - size); ctx.lineTo(x + 6, y + h - 6); ctx.lineTo(x + 6 + size, y + h - 6);
  // Bottom-right
  ctx.moveTo(x + w - 6 - size, y + h - 6); ctx.lineTo(x + w - 6, y + h - 6); ctx.lineTo(x + w - 6, y + h - 6 - size);
  ctx.stroke();
}

function drawCinnabarSeal(ctx, cx, cy, size, text, meta) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.11);
  const half = size * 0.5;

  roundRectPath(ctx, -half, -half, size, size, 5);
  ctx.fillStyle = meta.sealBg;
  ctx.fill();
  ctx.strokeStyle = meta.sealBorder;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  roundRectPath(ctx, -half + 3, -half + 3, size - 6, size - 6, 3);
  ctx.strokeStyle = 'rgba(255, 241, 242, 0.58)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  ctx.fillStyle = '#FFFBEB';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 11.5px "Songti SC", "STSong", "Noto Serif SC", serif';
  if (text.length >= 2) {
    ctx.fillText(text[0], 0, -6.5);
    ctx.fillText(text[1], 0, 7.2);
  } else {
    ctx.fillText(text, 0, 0.5);
  }
  ctx.restore();
}

/**
 * Draws the collectible Destiny Card + bottom action buttons (or clean Poster Share view!).
 * Returns interactive hit rects { galleryBtn, shareBtn, retryBtn }.
 */
export function drawBlessingOutcome(ctx, layout, state) {
  const {
    blessing, isNew, serial, beatPct,
    attempts, missCun, bestAttempts,
    unlockedCount, totalCount,
    fade, time, posterMode,
  } = state;
  const meta = TIER_META[blessing.tier] || TIER_META.common;
  const { w, botSafe } = layout;

  const cardW = Math.min(w - 22, 356);
  const cardH = posterMode ? 196 : 186;
  const cardX = Math.round((w - cardW) * 0.5);
  const actionsH = posterMode ? 28 : 44;
  const gapY = posterMode ? 10 : 10;
  const totalBlockH = cardH + gapY + actionsH;
  const cardY = Math.round(botSafe - totalBlockH - 6 + (1 - fade) * 22);

  ctx.save();
  ctx.globalAlpha = fade;

  // 1. Card Outer Body + Rich Gilded/Tier Double Frame (Zero shadowBlur!)
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = meta.cardBg;
  ctx.fill();

  // Soft outer rim glow line (2-pass stroke, zero shadowBlur!)
  if (blessing.tier === 'hidden' || blessing.tier === 'collector') {
    ctx.strokeStyle = blessing.tier === 'hidden' ? 'rgba(244, 63, 94, 0.36)' : 'rgba(251, 191, 36, 0.34)';
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
  ctx.strokeStyle = meta.borderOuter;
  ctx.lineWidth = blessing.tier === 'hidden' ? 1.85 : 1.4;
  ctx.stroke();

  // Inner parchment/obsidian inset
  roundRectPath(ctx, cardX + 5, cardY + 5, cardW - 10, cardH - 10, 12);
  ctx.fillStyle = meta.innerBg;
  ctx.fill();
  ctx.strokeStyle = meta.borderInner;
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Classical xianxia corner brackets
  drawCornerOrnaments(ctx, cardX + 2, cardY + 2, cardW - 4, cardH - 4, meta.borderOuter, blessing.tier === 'hidden' ? 13 : 10);

  // Subtle foil shimmer bar across card interior for Epic/Collector/Hidden (zero ctx.clip()!)
  if (meta.shimmer) {
    const cycle = (time * 0.42) % 2.4;
    if (cycle <= 1.0) {
      const innerL = cardX + 14;
      const innerR = cardX + cardW - 14;
      const sx = innerL - 20 + cycle * (innerR - innerL + 40);
      const x0Top = Math.max(innerL, Math.min(innerR, sx - 16));
      const x1Top = Math.max(innerL, Math.min(innerR, sx + 18));
      const x1Bot = Math.max(innerL, Math.min(innerR, sx - 14));
      const x0Bot = Math.max(innerL, Math.min(innerR, sx - 48));
      if (x1Top - x0Top > 2 || x1Bot - x0Bot > 2) {
        ctx.fillStyle = blessing.tier === 'hidden'
          ? 'rgba(254, 240, 138, 0.11)'
          : 'rgba(255, 251, 235, 0.08)';
        ctx.beginPath();
        ctx.moveTo(x0Top, cardY + 6);
        ctx.lineTo(x1Top, cardY + 6);
        ctx.lineTo(x1Bot, cardY + cardH - 6);
        ctx.lineTo(x0Bot, cardY + cardH - 6);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // 2. Top Header Row: Rarity Foil Pill + NEW Tag + Serial Number
  const pillY = cardY + 14;
  const pillH = 22;
  ctx.font = '800 11px "PingFang SC", "Microsoft YaHei", sans-serif';
  const badgeTxt = meta.label;
  const badgeW = Math.min(148, ctx.measureText(badgeTxt).width + 20);
  const badgeX = cardX + 14;

  roundRectPath(ctx, badgeX, pillY, badgeW, pillH, 999);
  ctx.fillStyle = meta.badgeBg;
  ctx.fill();
  ctx.strokeStyle = meta.badgeBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = meta.badgeText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeTxt, badgeX + badgeW * 0.5, pillY + pillH * 0.5 + 0.5);

  if (isNew) {
    const nx = badgeX + badgeW + 6;
    roundRectPath(ctx, nx, pillY + 2, 34, 18, 999);
    ctx.fillStyle = '#E11D48';
    ctx.fill();
    ctx.fillStyle = '#FFFBEB';
    ctx.font = '900 9.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('NEW', nx + 17, pillY + 11.5);
  }

  ctx.textAlign = 'right';
  ctx.font = '700 10px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.76)';
  ctx.fillText(serial, cardX + cardW - 14, pillY + pillH * 0.5 + 0.5);

  // 3. Calligraphy Title + Authentic Cinnabar Seal on Right
  const sealSize = 36;
  const sealCx = cardX + cardW - 34;
  const sealCy = cardY + 84;
  drawCinnabarSeal(ctx, sealCx, sealCy, sealSize, blessing.seal, meta);

  const textLeft = cardX + 16;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 19px "Songti SC", "STSong", "Noto Serif SC", "PingFang SC", serif';
  // Crisp contour behind title for high contrast
  ctx.strokeStyle = 'rgba(6, 10, 20, 0.85)';
  ctx.lineWidth = 2.6;
  ctx.strokeText(blessing.title, textLeft, cardY + 58);
  ctx.fillStyle = meta.titleColor;
  ctx.fillText(blessing.title, textLeft, cardY + 58);

  // 4. Two-Line Poetic / Creative Blessing Quote
  ctx.font = '700 13.5px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = meta.quoteColor;
  const qY0 = cardY + 87;
  ctx.fillText(blessing.lines[0] || '', textLeft, qY0);
  if (blessing.lines[1]) {
    ctx.fillText(blessing.lines[1], textLeft, qY0 + 20);
  }

  // 5. Hairline Divider + Brag Stats Strip
  const divY = cardY + 125;
  ctx.strokeStyle = meta.borderInner;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardX + 14, divY);
  ctx.lineTo(cardX + cardW - 14, divY);
  ctx.stroke();

  const bestTxt = bestAttempts !== null ? `最快 ${bestAttempts} 剑` : `第 ${attempts} 剑`;
  ctx.textAlign = 'left';
  ctx.font = '700 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = meta.accentColor;
  ctx.fillText(`⚔️ 第 ${attempts} 剑开天门 · 偏离 ${missCun.toFixed(1)} 寸 · 击败 ${beatPct}% 剑修`, textLeft, divY + 18);

  ctx.font = '600 10.5px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
  const footerLine = posterMode
    ? `✨ 个人战绩：${bestTxt} · 已集天门签 ${unlockedCount}/${totalCount} · 截图晒出画卷留字`
    : `🏷️ ${blessing.tag}  ·  ${bestTxt}  ·  轻点画卷可收起签卡`;
  ctx.fillText(footerLine, textLeft, divY + 38);

  // 6. Bottom Action Row OR Clean Screenshot Footer
  if (posterMode) {
    const tipY = cardY + cardH + 17;
    ctx.textAlign = 'center';
    ctx.font = '700 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = 'rgba(20, 24, 30, 0.78)';
    ctx.fillText('📸 已进入晒签截图态 · 手机截屏即可分享 · 轻点任意处返回', w * 0.5, tipY);
    ctx.restore();
    return { galleryBtn: null, shareBtn: null, retryBtn: null, cardRect: { x: cardX, y: cardY, w: cardW, h: cardH } };
  }

  const btnY = cardY + cardH + gapY;
  const btnH = 40;
  const gapX = 8;
  const galleryW = Math.round(cardW * 0.29);
  const shareW = Math.round(cardW * 0.32);
  const retryW = cardW - galleryW - shareW - gapX * 2;

  const galleryBtn = { x: cardX, y: btnY, w: galleryW, h: btnH };
  const shareBtn = { x: cardX + galleryW + gapX, y: btnY, w: shareW, h: btnH };
  const retryBtn = { x: cardX + galleryW + shareW + gapX * 2, y: btnY, w: retryW, h: btnH };

  drawPillButton(ctx, galleryBtn, `📜 签谱 ${unlockedCount}/${totalCount}`, {
    bg: 'rgba(15, 23, 42, 0.86)',
    bgBottom: 'rgba(8, 13, 24, 0.92)',
    text: '#E2E8F0',
    border: 'rgba(148, 163, 184, 0.58)',
    fontSize: 12.5,
    radius: 20,
  });

  drawPillButton(ctx, shareBtn, '📸 晒签截图', {
    bg: '#1E293B',
    bgBottom: '#0F172A',
    text: '#FEF08A',
    border: 'rgba(253, 224, 71, 0.72)',
    fontSize: 13,
    radius: 20,
  });

  drawPillButton(ctx, retryBtn, '⚔️ 再斩天门', {
    bg: '#D97706',
    bgBottom: '#92400E',
    text: '#FFFBEB',
    border: 'rgba(254, 240, 138, 0.92)',
    fontSize: 13.5,
    radius: 20,
    shimmer: time,
  });

  ctx.restore();
  return {
    galleryBtn,
    shareBtn,
    retryBtn,
    cardRect: { x: cardX, y: cardY, w: cardW, h: cardH },
  };
}

/**
 * Draws a sleek single-line collapsed fortune ribbon (~34px tall) right above the compact bottom dock,
 * keeping 85%+ of the vertical screen unobstructed for the ink-wash cloud scroll & colossal calligraphy!
 * Tapping anywhere on the ribbon expands the full detailed blessing card & gallery.
 */
export function drawCollapsedFortuneRibbon(ctx, layout, state) {
  const { w, botSafe } = layout;
  const { blessing, isNew, unlockedCount, totalCount, fade } = state;
  if (!blessing || fade <= 0.01) return null;

  const meta = TIER_META[blessing.tier] || TIER_META.common;
  const ribW = Math.min(w - 22, 356);
  const ribH = 34;
  const ribX = Math.round((w - ribW) * 0.5);
  const ribY = Math.round(botSafe - 38 - 4 - 8 - ribH);

  ctx.save();
  ctx.globalAlpha = fade;

  roundRectPath(ctx, ribX, ribY, ribW, ribH, 999);
  ctx.fillStyle = 'rgba(15, 18, 24, 0.78)';
  ctx.fill();
  ctx.strokeStyle = meta.borderOuter;
  ctx.lineWidth = 1.05;
  ctx.stroke();

  const midY = ribY + ribH * 0.5 + 0.5;
  // Left rarity tag pill
  const tierTxt = blessing.tier === 'hidden' ? '👑 隐藏' : (blessing.tier === 'collector' ? '✦ 珍藏' : (blessing.tier === 'epic' ? '◈ 典藏' : '◇ 吉签'));
  ctx.font = '800 10.5px "PingFang SC", "Microsoft YaHei", sans-serif';
  const tagW = Math.round(ctx.measureText(tierTxt).width + 14);
  const tagX = ribX + 7;
  roundRectPath(ctx, tagX, ribY + 6, tagW, ribH - 12, 999);
  ctx.fillStyle = meta.badgeBg;
  ctx.fill();
  ctx.strokeStyle = meta.badgeBorder;
  ctx.lineWidth = 0.85;
  ctx.stroke();

  ctx.fillStyle = meta.badgeText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tierTxt, tagX + tagW * 0.5, midY);

  // Blessing title
  const titleX = tagX + tagW + 8;
  ctx.textAlign = 'left';
  ctx.font = '800 12.5px "Songti SC", "STSong", "PingFang SC", serif';
  ctx.fillStyle = meta.titleColor;
  ctx.fillText(blessing.title, titleX, midY);

  if (isNew) {
    const tw = ctx.measureText(blessing.title).width;
    const dotX = Math.min(ribX + ribW - 86, titleX + tw + 7);
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(dotX, midY - 0.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Right expand affordance
  ctx.textAlign = 'right';
  ctx.font = '700 11px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(232, 224, 206, 0.88)';
  ctx.fillText(`签文 ${unlockedCount}/${totalCount} ▴`, ribX + ribW - 12, midY);

  ctx.restore();
  return { ribbonRect: { x: ribX, y: ribY, w: ribW, h: ribH } };
}

/**
 * Draws the sleek 16-item Collectible Blessing Gallery overlay (zero shadowBlur!).
 * Allows tapping any unlocked blessing to preview/screenshot it directly!
 * Returns { closeBtn, itemRects: [{ rect, blessing, unlocked }] }.
 */
export function drawBlessingGalleryModal(ctx, layout, collection, activeBlessingId) {
  const { w, h, topSafe, botSafe } = layout;
  const unlockedSet = new Set(collection.unlocked);

  ctx.save();
  ctx.fillStyle = 'rgba(4, 7, 15, 0.84)';
  ctx.fillRect(0, 0, w, h);

  const panelW = Math.min(w - 22, 358);
  const availH = Math.max(460, botSafe - topSafe - 16);
  const panelH = Math.min(availH, 620);
  const panelX = Math.round((w - panelW) * 0.5);
  const panelY = Math.round(topSafe + (botSafe - topSafe - panelH) * 0.5);

  roundRectPath(ctx, panelX, panelY, panelW, panelH, 20);
  ctx.fillStyle = '#0A1020';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.62)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 17px "Songti SC", "STSong", "PingFang SC", serif';
  ctx.fillStyle = '#FEF08A';
  ctx.fillText('📜 天门吉签图鉴', panelX + 16, panelY + 28);

  ctx.font = '700 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText(`已收集 ${collection.unlocked.length} / ${BLESSINGS.length}  ·  点击已解锁吉签可切换展示`, panelX + 16, panelY + 49);

  const closeBtn = { x: panelX + panelW - 44, y: panelY + 14, w: 30, h: 30 };
  roundRectPath(ctx, closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h, 15);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '800 14px sans-serif';
  ctx.fillStyle = '#E2E8F0';
  ctx.fillText('✕', closeBtn.x + 15, closeBtn.y + 15.5);

  // Ordered display: Hidden (3) -> Collector (3) -> Epic (4) -> Common (6) in clean 2-col grid (8 rows)
  const ordered = [
    ...BLESSINGS.filter((b) => b.tier === 'hidden'),
    ...BLESSINGS.filter((b) => b.tier === 'collector'),
    ...BLESSINGS.filter((b) => b.tier === 'epic'),
    ...BLESSINGS.filter((b) => b.tier === 'common'),
  ];

  const padX = 14;
  const gridTop = panelY + 66;
  const gridBottom = panelY + panelH - 14;
  const cols = 2;
  const rows = Math.ceil(ordered.length / cols);
  const gapX = 8;
  const gapY = 7;
  const cellW = Math.floor((panelW - padX * 2 - gapX) / cols);
  const cellH = Math.floor((gridBottom - gridTop - gapY * (rows - 1)) / rows);

  const itemRects = [];
  for (let i = 0; i < ordered.length; i++) {
    const b = ordered[i];
    const meta = TIER_META[b.tier];
    const unlocked = unlockedSet.has(b.id);
    const active = b.id === activeBlessingId;
    const col = i % cols;
    const row = Math.floor(i / cols);
    const rx = panelX + padX + col * (cellW + gapX);
    const ry = gridTop + row * (cellH + gapY);
    const rect = { x: rx, y: ry, w: cellW, h: cellH };
    itemRects.push({ rect, blessing: b, unlocked });

    roundRectPath(ctx, rx, ry, cellW, cellH, 10);
    ctx.fillStyle = unlocked
      ? (active ? 'rgba(217, 119, 6, 0.24)' : 'rgba(20, 30, 52, 0.88)')
      : 'rgba(13, 18, 30, 0.72)';
    ctx.fill();
    ctx.strokeStyle = active
      ? '#FDE047'
      : (unlocked ? meta.borderOuter : 'rgba(71, 85, 105, 0.36)');
    ctx.lineWidth = active ? 1.8 : 1;
    ctx.stroke();

    // Small tier dot/tag
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 9.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = unlocked ? meta.accentColor : (b.tier === 'hidden' ? 'rgba(251, 113, 133, 0.72)' : 'rgba(148, 163, 184, 0.58)');
    const tagPrefix = b.tier === 'hidden' ? '👑 隐藏款' : (b.tier === 'collector' ? '✦ 珍藏款' : meta.shortLabel);
    ctx.fillText(tagPrefix, rx + 9, ry + 14);

    if (unlocked) {
      // Mini seal badge right corner
      roundRectPath(ctx, rx + cellW - 28, ry + 6, 20, 16, 4);
      ctx.fillStyle = meta.sealBg;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = '800 8.5px "Songti SC", serif';
      ctx.fillStyle = '#FFFBEB';
      ctx.fillText(b.seal, rx + cellW - 18, ry + 14.5);

      ctx.textAlign = 'left';
      ctx.font = '800 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = meta.titleColor;
      const shortTitle = b.title.replace(/^《|》$/g, '').replace(/\s*·\s*/g, '·');
      ctx.fillText(shortTitle, rx + 9, ry + cellH * 0.56);

      ctx.font = '600 9.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.fillText(active ? '● 当前展示' : b.tag, rx + 9, ry + cellH - 11);
    } else {
      ctx.textAlign = 'left';
      ctx.font = '800 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.fillText(b.tier === 'hidden' ? '？？？神秘隐藏签' : '？？？未解锁吉签', rx + 9, ry + cellH * 0.56);

      ctx.font = '600 9.2px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.50)';
      ctx.fillText(b.hint, rx + 9, ry + cellH - 11);
    }
  }

  ctx.restore();
  return { closeBtn, itemRects };
}

export function hitTestGalleryModal(pt, modalRects) {
  if (!modalRects) return { action: 'none' };
  if (modalRects.closeBtn && hitRect(pt, modalRects.closeBtn)) return { action: 'close' };
  for (let i = 0; i < modalRects.itemRects.length; i++) {
    const it = modalRects.itemRects[i];
    if (hitRect(pt, it.rect)) {
      return it.unlocked
        ? { action: 'select', blessing: it.blessing }
        : { action: 'locked', blessing: it.blessing };
    }
  }
  return { action: 'close' };
}
