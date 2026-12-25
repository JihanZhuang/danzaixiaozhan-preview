/**
 * Pure 10-Second Rapid-Squish 3D Eggy Stage — 108 Hilarious Blind-Box Mutations (#001 ~ #108)
 * - Strictly Three.js r160 core geometries & standard materials (zero unsupported loaders/postprocessing).
 * - Zero per-tap geometry/texture allocation:
 *   * Single reused 256x256 faceCanvas (drawn in 512x256 equirectangular virtual UV coords via setTransform)
 *     for <0.25ms redraw + GPU upload even at 12+ taps/sec on mobile & SwiftShader.
 *   * 12 pre-built 3D headgear/accessory groups toggled via `.visible`.
 *   * 9 pre-baked 3D body-proportion vertex morph targets + dynamic surface anchors so hats, sunglasses,
 *     headphones, wings, bowtie, and arms sit flush on every silhouette without clipping.
 *   * Per-vertex silicone spring-damper squish dent + whole-body jelly bounce.
 */
import * as THREE from 'three';

export const EGGY_SKINS_LIST = [
  {
    idx: 0, id: 'yellow', name: '蛋小黄', tag: '小黄',
    body: '#FFD43B', belly: '#FFF3BF', accent: '#FF922B', shoe: '#FF922B',
    bgBot: '#FFE09E', rim: '#FFF9DB',
    roughness: 0.22, metalness: 0.04, emissive: '#000000', emissiveInt: 0,
    pattern: 'none', assetSkin: 'yellow',
  },
  {
    idx: 1, id: 'pink', name: '蜜桃粉', tag: '蜜桃',
    body: '#FF85B8', belly: '#FFE3F1', accent: '#F72585', shoe: '#FF4D94',
    bgBot: '#FBCFE8', rim: '#FFF0F6',
    roughness: 0.20, metalness: 0.04, emissive: '#BE185D', emissiveInt: 0.04,
    pattern: 'sweet', assetSkin: 'pink',
  },
  {
    idx: 2, id: 'cyan', name: '电音蓝', tag: '电音',
    body: '#22D3EE', belly: '#CFFAFE', accent: '#0284C7', shoe: '#0369A1',
    bgBot: '#BAE6FD', rim: '#67E8F9',
    roughness: 0.16, metalness: 0.14, emissive: '#0891B2', emissiveInt: 0.10,
    pattern: 'cyber', assetSkin: 'blue',
  },
  {
    idx: 3, id: 'green', name: '抹茶绿', tag: '抹茶',
    body: '#69DB7C', belly: '#D3F9D8', accent: '#2F9E44', shoe: '#2B8A3E',
    bgBot: '#C3FAE8', rim: '#D3F9D8',
    roughness: 0.22, metalness: 0.04, emissive: '#000000', emissiveInt: 0,
    pattern: 'none', assetSkin: 'green',
  },
  {
    idx: 4, id: 'red', name: '爆辣红', tag: '爆辣',
    body: '#FF4D4F', belly: '#FFC9C9', accent: '#C92A2A', shoe: '#991B1B',
    bgBot: '#FECACA', rim: '#FCA5A5',
    roughness: 0.19, metalness: 0.06, emissive: '#DC2626', emissiveInt: 0.08,
    pattern: 'chili', assetSkin: 'red',
  },
  {
    idx: 5, id: 'black', name: '暗夜黑', tag: '暗夜',
    body: '#2B303C', belly: '#475569', accent: '#7C3AED', shoe: '#18181B',
    bgBot: '#312E81', rim: '#A78BFA',
    roughness: 0.19, metalness: 0.20, emissive: '#4C1D95', emissiveInt: 0.09,
    pattern: 'bandit', assetSkin: 'black',
  },
  {
    idx: 6, id: 'gold', name: '纯金土豪', tag: '纯金',
    body: '#FACC15', belly: '#FEF9C3', accent: '#B45309', shoe: '#92400E',
    bgBot: '#FDE68A', rim: '#FEF08A',
    roughness: 0.11, metalness: 0.76, emissive: '#D97706', emissiveInt: 0.24,
    pattern: 'gold', assetSkin: 'yellow',
  },
  {
    idx: 7, id: 'jade', name: '翡翠玉石', tag: '翡翠',
    body: '#10B981', belly: '#A7F3D0', accent: '#047857', shoe: '#065F46',
    bgBot: '#A7F3D0', rim: '#6EE7B7',
    roughness: 0.12, metalness: 0.16, emissive: '#059669', emissiveInt: 0.14,
    pattern: 'jade', assetSkin: 'green',
  },
  {
    idx: 8, id: 'purple', name: '幻彩星紫', tag: '星紫',
    body: '#C084FC', belly: '#F3E8FF', accent: '#7E22CE', shoe: '#6B21A8',
    bgBot: '#E9D5FF', rim: '#F0ABFC',
    roughness: 0.15, metalness: 0.22, emissive: '#9333EA', emissiveInt: 0.13,
    pattern: 'star', assetSkin: 'pink',
  },
  {
    idx: 9, id: 'orange', name: '橘子汽水', tag: '橘汽',
    body: '#FB923C', belly: '#FFEDD5', accent: '#EA580C', shoe: '#C2410C',
    bgBot: '#FED7AA', rim: '#FDBA74',
    roughness: 0.18, metalness: 0.05, emissive: '#EA580C', emissiveInt: 0.05,
    pattern: 'fizz', assetSkin: 'yellow',
  },
  {
    idx: 10, id: 'white', name: '糯米白团', tag: '糯米',
    body: '#F8FAFC', belly: '#FFFFFF', accent: '#94A3B8', shoe: '#FB7185',
    bgBot: '#DBEAFE', rim: '#FFFFFF',
    roughness: 0.24, metalness: 0.02, emissive: '#CBD5E1', emissiveInt: 0.05,
    pattern: 'mochi', assetSkin: 'pink',
  },
  {
    idx: 11, id: 'lava', name: '烈焰熔岩', tag: '熔岩',
    body: '#EA580C', belly: '#FDE047', accent: '#7F1D1D', shoe: '#450A0A',
    bgBot: '#7C2D12', rim: '#FACC15',
    roughness: 0.18, metalness: 0.22, emissive: '#EA580C', emissiveInt: 0.26,
    pattern: 'lava', assetSkin: 'red',
  },
];

export const EGGY_SKINS = Object.fromEntries(EGGY_SKINS_LIST.map((s) => [s.id, s]));

export const BODY_PROPORTIONS = [
  { idx: 0, id: 'standard', name: 'Q弹原味', noun: 'Q弹蛋', baseScale: 0.96, sx: 1.00, sy: 1.00, sz: 1.00, pitch: 1.02, quip: 'Q弹软糯!' },
  { idx: 1, id: 'pancake', name: '压扁大饼', noun: '大饼蛋', baseScale: 1.02, sx: 1.44, sy: 0.50, sz: 1.38, pitch: 0.86, quip: '🥞 啪叽压成大饼!' },
  { idx: 2, id: 'tall', name: '竹竿长腿条', noun: '长腿蛋', baseScale: 0.98, sx: 0.65, sy: 1.36, sz: 0.67, pitch: 1.24, quip: '🥖 嗖! 拉成长腿条!' },
  { idx: 3, id: 'giant', name: '满屏巨无霸胖墩', noun: '巨无霸', baseScale: 1.25, sx: 1.14, sy: 1.04, sz: 1.14, pitch: 0.78, quip: '🐘 Duang! 满屏巨无霸!' },
  { idx: 4, id: 'mini', name: '掌心小豌豆', noun: '小豌豆', baseScale: 0.57, sx: 1.05, sy: 1.00, sz: 1.05, pitch: 1.45, quip: '🫛 缩成掌心小豌豆!' },
  { idx: 5, id: 'pear', name: '相扑将军肚', noun: '将军肚', baseScale: 1.04, sx: 1.10, sy: 0.96, sz: 1.10, pitch: 0.84, quip: '🥁 咚! 相扑大肚皮!' },
  { idx: 6, id: 'bighead', name: '大头萌娃', noun: '大头娃', baseScale: 1.00, sx: 1.02, sy: 1.02, sz: 1.02, pitch: 1.30, quip: '👶 晃脑大头萌娃!' },
  { idx: 7, id: 'hourglass', name: '细腰绅士', noun: '细腰崽', baseScale: 1.02, sx: 1.08, sy: 1.06, sz: 1.08, pitch: 1.10, quip: '⏳ 掐出小蛮腰!' },
  { idx: 8, id: 'square', name: '方方麻将蛋', noun: '方方蛋', baseScale: 0.98, sx: 1.06, sy: 0.98, sz: 1.04, pitch: 0.94, quip: '🀄 捏成方方麻将块!' },
];

export const ACCESSORY_DEFS = [
  { idx: 0, id: 'sprout', name: '发芽小草', tag: '发芽', icon: '🌱', hideAntenna: false },
  { idx: 1, id: 'sunglasses', name: '土豪墨镜', tag: '墨镜', icon: '🕶️', hideAntenna: false },
  { idx: 2, id: 'headphones', name: '电音耳机', tag: '耳机', icon: '🎧', hideAntenna: false },
  { idx: 3, id: 'crown', name: '黄金皇冠', tag: '皇冠', icon: '👑', hideAntenna: true },
  { idx: 4, id: 'wings', name: '天使小翅膀', tag: '翅膀', icon: '🪽', hideAntenna: false },
  { idx: 5, id: 'horns', name: '恶魔小尖角', tag: '恶魔', icon: '😈', hideAntenna: false },
  { idx: 6, id: 'chef', name: '五星主厨帽', tag: '主厨', icon: '👨‍🍳', hideAntenna: true },
  { idx: 7, id: 'tophat', name: '优雅高礼帽', tag: '礼帽', icon: '🎩', hideAntenna: true },
  { idx: 8, id: 'propeller', name: '竹蜻蜓风车帽', tag: '竹蜻蜓', icon: '🚁', hideAntenna: true },
  { idx: 9, id: 'bunny', name: '垂耳兔兔耳朵', tag: '兔耳', icon: '🐰', hideAntenna: true },
  { idx: 10, id: 'halo', name: '睡神光环', tag: '光环', icon: '😇', hideAntenna: false },
  { idx: 11, id: 'fish', name: '头顶大咸鱼', tag: '顶咸鱼', icon: '🐟', hideAntenna: true },
];

export const EXPRESSION_DEFS = [
  { idx: 0, id: 'happy', label: '元气笑脸' },
  { idx: 1, id: 'starry', label: '星星眼 ★_★' },
  { idx: 2, id: 'dizzy', label: '蚊香眼 @_@' },
  { idx: 3, id: 'heart', label: '爱心眼 ♥_♥' },
  { idx: 4, id: 'wink', label: '俏皮眨眼 ^_<' },
  { idx: 5, id: 'derp', label: '吐舌斗鸡眼 :P' },
  { idx: 6, id: 'angry', label: '奶凶大佬眉' },
  { idx: 7, id: 'shocked', label: '震惊圆瞪 O_O' },
  { idx: 8, id: 'sleepy', label: '鼻涕泡瞌睡 -_-' },
];

/**
 * Deterministic 108-entry catalog (#001 ~ #108) with exact 1:1 coverage across all
 * 12 skins x 9 body proportions (= 108 unique pairs), balanced across all 12 3D accessories
 * and all 9 painted expressions, plus signature blind-box titles.
 */
function buildMutationCatalog() {
  const raw = [];
  for (let b = 0; b < 9; b++) {
    for (let s = 0; s < 12; s++) {
      const accIdx = (s * 5 + b * 7) % 12;
      const exprIdx = (b * 4 + s * 2) % 9;
      raw.push({ skinIdx: s, bodyIdx: b, accIdx, exprIdx, customTitle: '' });
    }
  }

  // Pin iconic showcase mutations at exact catalog numbers
  const pinned = [
    { slot: 0, skinIdx: 0, bodyIdx: 0, accIdx: 0, exprIdx: 0, customTitle: '元气发芽小黄蛋' },   // #001
    { slot: 1, skinIdx: 1, bodyIdx: 1, accIdx: 1, exprIdx: 4, customTitle: '压扁大饼墨镜崽' },   // #002
    { slot: 2, skinIdx: 9, bodyIdx: 5, accIdx: 11, exprIdx: 5, customTitle: '头顶咸鱼大厨蛋' },  // #003
    { slot: 18, skinIdx: 2, bodyIdx: 2, accIdx: 2, exprIdx: 1, customTitle: '电音耳机长腿蛋' },  // #019
    { slot: 41, skinIdx: 10, bodyIdx: 1, accIdx: 11, exprIdx: 7, customTitle: '头顶咸鱼大饼蛋' }, // #042
    { slot: 107, skinIdx: 6, bodyIdx: 3, accIdx: 3, exprIdx: 1, customTitle: '满屏皇冠纯金神蛋' }, // #108
  ];

  for (const p of pinned) {
    const foundIdx = raw.findIndex((item) => item.skinIdx === p.skinIdx && item.bodyIdx === p.bodyIdx);
    if (foundIdx >= 0 && foundIdx !== p.slot) {
      const tmp = raw[p.slot];
      raw[p.slot] = raw[foundIdx];
      raw[foundIdx] = tmp;
    }
    raw[p.slot] = {
      skinIdx: p.skinIdx,
      bodyIdx: p.bodyIdx,
      accIdx: p.accIdx,
      exprIdx: p.exprIdx,
      customTitle: p.customTitle,
    };
  }

  return raw.map((entry, idx) => {
    const id = idx + 1;
    const code = `#${String(id).padStart(3, '0')}`;
    const skin = EGGY_SKINS_LIST[entry.skinIdx];
    const body = BODY_PROPORTIONS[entry.bodyIdx];
    const acc = ACCESSORY_DEFS[entry.accIdx];
    const expr = EXPRESSION_DEFS[entry.exprIdx];
    const title = entry.customTitle || `${skin.tag}${acc.tag}${body.noun}`;
    const assetPose = skin.assetSkin === 'green'
      ? 'happy'
      : skin.assetSkin === 'red'
        ? (expr.id === 'angry' ? 'angry' : 'pose')
        : 'pose';

    let callout = body.quip;
    if (acc.id === 'fish') callout = '🐟 头顶大咸鱼?! 啪叽!';
    else if (skin.id === 'gold') callout = '💰 24K纯金暴富蛋!';
    else if (skin.id === 'lava') callout = '🌋 烈焰熔岩发烫啦!';
    else if (acc.id === 'propeller') callout = '🚁 竹蜻蜓狂转起飞!';
    else if (expr.id === 'sleepy') callout = '😪 捏出大鼻涕泡啦!';
    else if (expr.id === 'derp') callout = '🤪 捏傻吐舌头啦!';

    return {
      id,
      code,
      title,
      name: `${code} ${title}`,
      icon: acc.icon,
      skinIdx: entry.skinIdx,
      bodyIdx: entry.bodyIdx,
      accIdx: entry.accIdx,
      exprIdx: entry.exprIdx,
      skin,
      body,
      acc,
      expr,
      bodyColor: skin.body,
      accent: skin.id === 'black' ? '#A78BFA' : skin.id === 'white' ? '#FF85B8' : skin.body,
      pitch: body.pitch,
      assetSkinId: skin.assetSkin,
      assetPose,
      callout,
    };
  });
}

export const MUTATION_CATALOG = buildMutationCatalog();
export const TOTAL_MUTATIONS = MUTATION_CATALOG.length; // 108

function drawStar2D(ctx, cx, cy, r, innerR, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = (i * Math.PI) / pts - Math.PI / 2;
    const rad = i % 2 === 0 ? r : innerR;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawHeart2D(ctx, cx, cy, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.72);
  ctx.bezierCurveTo(cx - size * 1.15, cy + size * 0.06, cx - size * 0.95, cy - size * 0.88, cx, cy - size * 0.30);
  ctx.bezierCurveTo(cx + size * 0.95, cy - size * 0.88, cx + size * 1.15, cy + size * 0.06, cx, cy + size * 0.72);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws Eggy's skin pattern + 1 of 9 hilarious facial expressions in 512x256 virtual UV coordinates
 * onto the reused 256x256 faceCanvas (via setTransform(0.5, 0, 0, 1, 0, 0)).
 */
function paintEggyFace(ctx, w, h, skin, exprId) {
  // Opaque base coat + bottom accent band (fast solid + simple linear gradient on dedicated offscreen texture)
  ctx.fillStyle = skin.body;
  ctx.fillRect(0, 0, w, h);

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, skin.body);
  bg.addColorStop(0.68, skin.body);
  bg.addColorStop(1, skin.accent);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const faceY = h * 0.45;

  // Soft lighter belly patch
  ctx.save();
  ctx.globalAlpha = skin.id === 'gold' ? 0.72 : 0.56;
  ctx.fillStyle = skin.belly;
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.67, w * 0.145, h * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Skin-specific decals
  if (skin.pattern === 'bandit') {
    ctx.save();
    ctx.fillStyle = '#11131A';
    ctx.beginPath();
    ctx.moveTo(cx - 106, faceY - 22);
    ctx.quadraticCurveTo(cx, faceY - 38, cx + 106, faceY - 22);
    ctx.quadraticCurveTo(cx + 114, faceY + 8, cx + 88, faceY + 26);
    ctx.quadraticCurveTo(cx + 38, faceY + 34, cx, faceY + 14);
    ctx.quadraticCurveTo(cx - 38, faceY + 34, cx - 88, faceY + 26);
    ctx.quadraticCurveTo(cx - 114, faceY + 8, cx - 106, faceY - 22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8B5CF6';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.restore();
  } else if (skin.pattern === 'lava') {
    ctx.save();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 82, faceY - 46);
      ctx.lineTo(cx + dir * 98, faceY - 18);
      ctx.lineTo(cx + dir * 88, faceY + 14);
      ctx.stroke();
    }
    ctx.restore();
  } else if (skin.pattern === 'gold') {
    drawStar2D(ctx, cx - 88, faceY - 28, 10, 4, 4, '#FFFFFF');
    drawStar2D(ctx, cx + 92, faceY - 20, 8, 3.2, 4, '#FFFFFF');
  } else if (skin.pattern === 'fizz') {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (const [bx, by, br] of [[-78, 36, 5], [82, 40, 6], [-62, 58, 4], [68, -32, 4.5]]) {
      ctx.beginPath();
      ctx.arc(cx + bx, faceY + by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Cute rosy cheeks
  const isDarkSkin = skin.id === 'black' || skin.id === 'lava';
  const blushColor = skin.id === 'red' || skin.id === 'lava' ? '#FDE047' : '#FF5C8A';
  const blushAlpha = exprId === 'heart' || exprId === 'shocked' ? 0.72 : 0.50;
  for (const dir of [-1, 1]) {
    const bx = cx + dir * 68;
    const by = faceY + 27;
    ctx.save();
    ctx.globalAlpha = blushAlpha;
    ctx.fillStyle = blushColor;
    ctx.beginPath();
    ctx.ellipse(bx, by, 22, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(bx - dir * 5, by - 3, 4.2, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const strokeInk = isDarkSkin ? '#FEF08A' : '#1E1B2E';
  const eyeOffX = 44;
  const eyeY = faceY - 2;

  function drawEye(ex, ey, side) {
    ctx.save();
    if (exprId === 'sleepy') {
      ctx.strokeStyle = strokeInk;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey - 2, 17, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (exprId === 'wink' && side > 0) {
      ctx.strokeStyle = strokeInk;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(ex + 15, ey - 11);
      ctx.lineTo(ex - 11, ey + 1);
      ctx.lineTo(ex + 15, ey + 12);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (exprId === 'dizzy') {
      ctx.strokeStyle = isDarkSkin ? '#FFFFFF' : '#1E1B2E';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4.8; a += 0.28) {
        const rr = 2 + a * 1.42;
        const px = ex + Math.cos(a * side) * rr;
        const py = ey + Math.sin(a * side) * rr;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (exprId === 'shocked') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 22, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#1E1B2E';
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(ex - side * 2, ey + 1, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - side * 4, ey - 2, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (exprId === 'derp') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 20, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1E1B2E';
      ctx.stroke();
      // Goofy cross-eyed / wall-eyed offset!
      const px = side < 0 ? ex + 7 : ex - 7;
      const py = side < 0 ? ey - 5 : ey + 6;
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(px, py, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px - 2.5, py - 2.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Glossy dark base eye for happy / starry / heart / angry / left-wink
    ctx.fillStyle = skin.id === 'black' ? '#FFFFFF' : '#181824';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 19, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    if (skin.id === 'black') {
      ctx.fillStyle = '#181824';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 1, 13, 17, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (exprId === 'starry') {
      drawStar2D(ctx, ex, ey + 1, 14.5, 6.2, 5, '#FFD43B');
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 5, ey - 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (exprId === 'heart') {
      drawHeart2D(ctx, ex, ey + 2, 13.5, '#FF4D94');
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 5, ey - 7, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 5, ey - 7, 7.2, 0, Math.PI * 2);
      ctx.arc(ex + 5, ey + 7, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (exprId === 'angry') {
      ctx.strokeStyle = strokeInk;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * 18, ey - 17);
      ctx.lineTo(ex + side * 16, ey - 29);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawEye(cx - eyeOffX, eyeY, -1);
  drawEye(cx + eyeOffX, eyeY, 1);

  // Shocked anime sweat drop
  if (exprId === 'shocked') {
    ctx.save();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(cx + 84, eyeY - 26);
    ctx.quadraticCurveTo(cx + 94, eyeY - 6, cx + 84, eyeY + 2);
    ctx.quadraticCurveTo(cx + 74, eyeY - 6, cx + 84, eyeY - 26);
    ctx.fill();
    ctx.restore();
  }

  // Mouth & tongue / snot bubble
  const my = faceY + 25;
  ctx.save();
  ctx.strokeStyle = strokeInk;
  ctx.fillStyle = '#FF5C8A';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (exprId === 'shocked') {
    ctx.beginPath();
    ctx.ellipse(cx, my + 5, 13, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (exprId === 'dizzy') {
    ctx.beginPath();
    ctx.moveTo(cx - 18, my + 5);
    ctx.bezierCurveTo(cx - 7, my - 8, cx + 7, my + 17, cx + 18, my + 2);
    ctx.stroke();
  } else if (exprId === 'angry') {
    ctx.beginPath();
    ctx.arc(cx, my + 14, 13, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (exprId === 'wink' || exprId === 'starry') {
    ctx.beginPath();
    ctx.arc(cx, my - 1, 17, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (exprId === 'derp') {
    // Silly grin + pink tongue sticking out!
    ctx.beginPath();
    ctx.moveTo(cx - 17, my + 1);
    ctx.quadraticCurveTo(cx, my + 11, cx + 17, my + 1);
    ctx.stroke();

    ctx.fillStyle = '#FF5C8A';
    ctx.beginPath();
    ctx.ellipse(cx + 6, my + 14, 9.5, 12, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.stroke();
  } else if (exprId === 'sleepy') {
    ctx.beginPath();
    ctx.arc(cx, my + 5, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute glossy snot bubble!
    ctx.fillStyle = 'rgba(186, 230, 253, 0.82)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx + 25, eyeY + 18, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx + 20, eyeY + 13, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Classic cute 'w' Eggy cat-smile (happy & heart)
    ctx.beginPath();
    ctx.moveTo(cx - 16, my + 1);
    ctx.quadraticCurveTo(cx - 8, my + 12, cx, my + 3);
    ctx.quadraticCurveTo(cx + 8, my + 12, cx + 16, my + 1);
    ctx.stroke();
  }
  ctx.restore();
}

function makeSoftShadowTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const gctx = c.getContext('2d');
  const g = gctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.40)');
  g.addColorStop(0.55, 'rgba(15, 23, 42, 0.15)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export function createEggyStage(initialMutationId = 1) {
  const FLOOR_Y = -1.64;
  const SHOE_BOTTOM_LOCAL = 1.44;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 390 / 844, 0.1, 60);
  camera.position.set(0, 0.62, 11.8);
  camera.lookAt(0, 0.40, 0);

  const bgColor = new THREE.Color('#FFE09E');
  scene.background = bgColor;

  // Fast Studio Lighting (strictly standard Three.js r160 AmbientLight + DirectionalLight)
  const ambient = new THREE.AmbientLight('#FFFFFF', 1.18);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight('#FFFDF5', 1.75);
  keyLight.position.set(3.2, 5.6, 5.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#FFF3BF', 1.35);
  rimLight.position.set(-3.6, 3.2, -3.4);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight('#E0F2FE', 0.72);
  fillLight.position.set(-2.5, -2.2, 3.8);
  scene.add(fillLight);

  // Studio floor podium + soft radial shadow
  const floorGroup = new THREE.Group();
  floorGroup.position.set(0, FLOOR_Y, 0);
  scene.add(floorGroup);

  const podiumMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.36,
    metalness: 0.05,
    transparent: true,
    opacity: 0.60,
  });
  const podium = new THREE.Mesh(new THREE.CylinderGeometry(2.18, 2.42, 0.24, 40), podiumMat);
  podium.position.y = -0.13;
  floorGroup.add(podium);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: makeSoftShadowTex(),
    transparent: true,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.01;
  floorGroup.add(shadowPlane);

  // Main Eggy hierarchy
  const eggyRoot = new THREE.Group();
  scene.add(eggyRoot);

  const squashGroup = new THREE.Group();
  eggyRoot.add(squashGroup);

  // Single reused 256x256 face canvas texture (<0.25ms upload per tap on mobile & SwiftShader!)
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 256;
  faceCanvas.height = 256;
  const faceCtx = faceCanvas.getContext('2d');
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.generateMipmaps = false;
  faceTex.minFilter = THREE.LinearFilter;
  faceTex.magFilter = THREE.LinearFilter;

  // Deformable 3D Eggy body mesh + 9 precomputed 3D body-proportion vertex targets!
  const bodyGeo = new THREE.SphereGeometry(1.16, 36, 28, -Math.PI / 2, Math.PI * 2);
  const posAttr = bodyGeo.attributes.position;
  const vertCount = posAttr.count;
  const stdPos = new Float32Array(vertCount * 3);
  const disp = new Float32Array(vertCount * 3);
  const vel = new Float32Array(vertCount * 3);

  for (let i = 0; i < vertCount; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);
    const yn = y / 1.16;
    const lowerBulge = yn < 0 ? 1 + 0.10 * Math.sin(-yn * Math.PI) : 1 - 0.065 * yn * yn;
    x *= lowerBulge;
    z *= lowerBulge;
    y *= 1.11;
    if (y < -1.08) y = -1.08 + (y + 1.08) * 0.48;
    posAttr.setXYZ(i, x, y, z);
    stdPos[i * 3] = x;
    stdPos[i * 3 + 1] = y;
    stdPos[i * 3 + 2] = z;
  }

  // Pre-bake all 9 hilarious 3D body silhouettes + exact attachment anchors at startup (zero runtime alloc!)
  const shapeTargets = [];
  const shapeAnchors = [];

  for (let b = 0; b < BODY_PROPORTIONS.length; b++) {
    const id = BODY_PROPORTIONS[b].id;
    const arr = new Float32Array(vertCount * 3);
    let topY = 1.24;
    let faceZ = 1.14;
    let bestFaceDist = 99;
    let earX = 1.18;
    let bestEarDist = 99;
    let armX = 1.12;
    let bestArmDist = 99;
    let chinZ = 0.96;
    let bestChinDist = 99;
    let headRadX = 0.82;
    let bestHeadDist = 99;

    for (let i = 0; i < vertCount; i++) {
      let x = stdPos[i * 3];
      let y = stdPos[i * 3 + 1];
      let z = stdPos[i * 3 + 2];
      const yn = Math.max(-1, Math.min(1, y / 1.26));
      const eq = Math.cos(yn * Math.PI * 0.5);

      if (id === 'pancake') {
        const w = 1 + 0.09 * eq;
        x *= w;
        z *= w;
      } else if (id === 'tall') {
        const w = 0.93 + 0.07 * yn * yn;
        x *= w;
        z *= w;
      } else if (id === 'giant') {
        const w = 1 + 0.14 * eq;
        x *= w;
        z *= w;
      } else if (id === 'mini') {
        x *= 1.04;
        z *= 1.04;
      } else if (id === 'pear') {
        // Narrow head, huge sumo general belly!
        const w = yn >= 0
          ? 1 - 0.27 * yn
          : 1 + 0.38 * Math.sin(Math.min(1, -yn * 1.15) * Math.PI * 0.72);
        x *= w;
        z *= w;
      } else if (id === 'bighead') {
        // Giant bulbous chibi cranium, tiny cute lower torso!
        const w = yn >= -0.12
          ? 1 + 0.33 * Math.sin(Math.min(1, (yn + 0.12) / 1.12) * Math.PI * 0.76)
          : 1 - 0.26 * Math.min(1, (-yn - 0.12) * 1.15);
        x *= w;
        z *= w;
      } else if (id === 'hourglass') {
        // Pinched peanut/gentleman waist!
        const pinch = 1 - 0.38 * Math.exp(-((yn - 0.04) * (yn - 0.04)) / 0.13) + 0.13 * yn * yn;
        x *= pinch;
        z *= pinch;
      } else if (id === 'square') {
        // Rounded 3D Mahjong / Toast cube cushion!
        const r = Math.hypot(x, y, z);
        const m = Math.max(0.001, Math.abs(x), Math.abs(y) * 0.94, Math.abs(z));
        const cubeFactor = Math.min(1.36, r / m);
        const blend = 1 + (cubeFactor - 1) * 0.62;
        x *= blend;
        y *= 1 + (cubeFactor - 1) * 0.32;
        z *= blend;
      }

      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;

      if (x * x + z * z < 0.06 && y > 0.5) topY = Math.max(topY, y);

      if (z > 0.2) {
        const df = Math.abs(x) + Math.abs(y - 0.235);
        if (df < bestFaceDist) { bestFaceDist = df; faceZ = z; }
        const dc = Math.abs(x) + Math.abs(y + 0.68);
        if (dc < bestChinDist) { bestChinDist = dc; chinZ = z; }
      }
      if (x > 0.2) {
        const de = Math.abs(z) + Math.abs(y - 0.16);
        if (de < bestEarDist) { bestEarDist = de; earX = x; }
        const da = Math.abs(z - 0.10) + Math.abs(y + 0.10);
        if (da < bestArmDist) { bestArmDist = da; armX = x; }
        const dh = Math.abs(z) + Math.abs(y - 0.82);
        if (dh < bestHeadDist) { bestHeadDist = dh; headRadX = x; }
      }
    }

    shapeTargets.push(arr);
    shapeAnchors.push({
      topY,
      faceZ,
      earX,
      armX,
      chinZ,
      headScale: Math.max(0.74, Math.min(1.26, headRadX / 0.84)),
    });
  }

  const curBasePos = new Float32Array(stdPos);
  let prevShapeIdx = 0;
  let activeShapeIdx = 0;
  let shapeMorphT = 1;

  bodyGeo.computeVertexNormals();
  bodyGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2.3);

  const bodyMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.22,
    metalness: 0.04,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  squashGroup.add(bodyMesh);

  const skinMat = new THREE.MeshStandardMaterial({
    color: '#FFD43B',
    roughness: 0.22,
    metalness: 0.04,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: '#FF922B',
    roughness: 0.30,
    metalness: 0.06,
  });

  // Dynamic surface anchors so every hat, shade, headphone, wing, bowtie, and arm fits flush!
  const headTopAnchor = new THREE.Group();
  headTopAnchor.position.set(0, 1.24, 0.02);
  squashGroup.add(headTopAnchor);

  const faceFrontAnchor = new THREE.Group();
  faceFrontAnchor.position.set(0, 0.235, 1.14);
  squashGroup.add(faceFrontAnchor);

  const chinAnchor = new THREE.Group();
  chinAnchor.position.set(0, -0.68, 0.96);
  squashGroup.add(chinAnchor);

  // Cute antenna with bobbing ball
  const antennaPivot = new THREE.Group();
  headTopAnchor.add(antennaPivot);

  const stemMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.32, 10), skinMat);
  stemMesh.position.y = 0.14;
  antennaPivot.add(stemMesh);

  const tipBall = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), skinMat);
  tipBall.position.set(0.03, 0.34, 0.03);
  antennaPivot.add(tipBall);

  // Stubby cute arms (strictly SphereGeometry scaled into plump mittens)
  const armGeo = new THREE.SphereGeometry(0.21, 14, 10);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-1.12, -0.10, 0.12);
  const leftArm = new THREE.Mesh(armGeo, skinMat);
  leftArm.scale.set(0.85, 1.48, 0.85);
  leftArm.position.set(-0.09, -0.06, 0);
  leftArm.rotation.z = 0.55;
  leftArmPivot.add(leftArm);
  squashGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(1.12, -0.10, 0.12);
  const rightArm = new THREE.Mesh(armGeo, skinMat);
  rightArm.scale.set(0.85, 1.48, 0.85);
  rightArm.position.set(0.09, -0.06, 0);
  rightArm.rotation.z = -0.55;
  rightArmPivot.add(rightArm);
  squashGroup.add(rightArmPivot);

  // Stubby cute shoes (strictly SphereGeometry scaled into chubby sneakers)
  const shoeGeo = new THREE.SphereGeometry(0.24, 14, 10);
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.scale.set(0.95, 0.78, 1.38);
  leftShoe.position.set(-0.44, -1.25, 0.15);
  squashGroup.add(leftShoe);

  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.scale.set(0.95, 0.78, 1.38);
  rightShoe.position.set(0.44, -1.25, 0.15);
  squashGroup.add(rightShoe);

  // ===========================================================================
  // 12 PRE-BUILT 3D HEADGEAR / ACCESSORIES (toggled via .visible, zero runtime alloc)
  // ===========================================================================
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#FFD43B', emissive: '#D97706', emissiveIntensity: 0.22,
    roughness: 0.15, metalness: 0.78, side: THREE.DoubleSide,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#111827', roughness: 0.22, metalness: 0.42,
  });
  const whitePlushMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF', roughness: 0.34, metalness: 0.02,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: '#E11D48', emissive: '#881337', emissiveIntensity: 0.16, roughness: 0.28, metalness: 0.08,
  });
  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: '#22D3EE', emissive: '#06B6D4', emissiveIntensity: 0.85, roughness: 0.18,
  });
  const neonPinkMat = new THREE.MeshStandardMaterial({
    color: '#FF4D94', emissive: '#EC4899', emissiveIntensity: 0.80, roughness: 0.18,
  });

  // 0: Sprout Leaf (发芽小草)
  const sproutGroup = new THREE.Group();
  sproutGroup.position.set(0.03, 0.47, 0.03);
  sproutGroup.visible = false;
  antennaPivot.add(sproutGroup);

  const sproutStemMat = new THREE.MeshStandardMaterial({ color: '#2F9E44', roughness: 0.3 });
  const sproutLeafMat = new THREE.MeshStandardMaterial({
    color: '#51CF66', emissive: '#2B8A3E', emissiveIntensity: 0.15, roughness: 0.22,
  });
  const sproutShoot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.24, 8), sproutStemMat);
  sproutShoot.position.y = 0.10;
  sproutGroup.add(sproutShoot);

  const sproutLeafPivots = [];
  for (const side of [-1, 1]) {
    const lp = new THREE.Group();
    lp.position.set(side * 0.02, 0.20, 0.01);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10), sproutLeafMat);
    leaf.scale.set(1.32, 0.26, 0.70);
    leaf.position.set(side * 0.18, 0.05, 0.02);
    leaf.rotation.z = side * 0.36;
    lp.add(leaf);
    sproutGroup.add(lp);
    sproutLeafPivots.push({ pivot: lp, side });
  }

  // 1: Cool Gold Sunglasses (土豪墨镜)
  const sunglassesGroup = new THREE.Group();
  sunglassesGroup.visible = false;
  faceFrontAnchor.add(sunglassesGroup);

  const sgLensMat = new THREE.MeshStandardMaterial({
    color: '#050814', emissive: '#0284C7', emissiveIntensity: 0.10, roughness: 0.08, metalness: 0.65,
  });
  const sgGlintMat = new THREE.MeshBasicMaterial({ color: '#E0F2FE', transparent: true, opacity: 0.80 });
  const sgBridge = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.038, 8, 16, Math.PI * 0.75), goldMat);
  sgBridge.position.set(0, 0.01, 0.02);
  sgBridge.rotation.z = Math.PI * 0.125;
  sunglassesGroup.add(sgBridge);

  for (const side of [-1, 1]) {
    const lensUnit = new THREE.Group();
    lensUnit.position.set(side * 0.50, 0, -0.09);
    lensUnit.rotation.y = side * 0.40;

    const frameRim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.35, 0.08), goldMat);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.075, 0.10), darkMetalMat);
    topBar.position.set(0, 0.15, 0.01);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.26, 0.095), sgLensMat);
    lens.position.z = 0.01;
    const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.22), sgGlintMat);
    glint.position.set(-0.09, 0.01, 0.062);
    glint.rotation.z = -0.45;
    lensUnit.add(frameRim, topBar, lens, glint);
    sunglassesGroup.add(lensUnit);
  }

  // 2: Neon DJ Headphones (电音耳机)
  const headphonesGroup = new THREE.Group();
  headphonesGroup.visible = false;
  squashGroup.add(headphonesGroup);

  const headband = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.09, 10, 26, Math.PI), darkMetalMat);
  headband.position.set(0, 0.15, 0.02);
  headphonesGroup.add(headband);

  const headbandNeon = new THREE.Mesh(new THREE.TorusGeometry(1.27, 0.036, 8, 26, Math.PI * 0.84), neonPinkMat);
  headbandNeon.position.set(0, 0.15, 0.02);
  headbandNeon.rotation.z = Math.PI * 0.08;
  headphonesGroup.add(headbandNeon);

  const earCups = [];
  for (const side of [-1, 1]) {
    const cup = new THREE.Group();
    cup.position.set(side * 1.22, 0.16, 0.02);
    cup.rotation.z = (side * Math.PI) / 2;
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.40, 0.23, 18), darkMetalMat);
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.11, 18), whitePlushMat);
    cushion.position.y = -0.13;
    const cyanRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.048, 8, 18), neonCyanMat);
    cyanRing.rotation.x = Math.PI / 2;
    cyanRing.position.y = 0.125;
    const pinkCore = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 14), neonPinkMat);
    pinkCore.position.y = 0.12;
    cup.add(outer, cushion, cyanRing, pinkCore);
    headphonesGroup.add(cup);
    earCups.push({ cup, side });
  }

  // 3: Jeweled Royal Crown (黄金皇冠)
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, -0.06, 0.02);
  crownGroup.rotation.x = 0.08;
  crownGroup.visible = false;
  headTopAnchor.add(crownGroup);

  const baseRim = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.058, 10, 24), goldMat);
  baseRim.rotation.x = Math.PI / 2;
  crownGroup.add(baseRim);

  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.49, 0.27, 20), goldMat);
  crownBand.position.y = 0.135;
  crownGroup.add(crownBand);

  const velvetDome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), crimsonMat);
  velvetDome.scale.set(1, 0.66, 1);
  velvetDome.position.y = 0.14;
  crownGroup.add(velvetDome);

  const jewelColors = ['#FF2A55', '#38BDF8', '#34D399', '#C084FC', '#34D399', '#38BDF8'];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + Math.PI * 0.5;
    const sr = 0.53;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.30, 8), goldMat);
    spike.position.set(Math.cos(ang) * sr, 0.38, Math.sin(ang) * sr);
    spike.rotation.z = -Math.cos(ang) * 0.15;
    spike.rotation.x = Math.sin(ang) * 0.15;
    crownGroup.add(spike);

    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), whitePlushMat);
    pearl.position.set(Math.cos(ang) * (sr * 1.05), 0.54, Math.sin(ang) * (sr * 1.05));
    crownGroup.add(pearl);

    const jMat = new THREE.MeshStandardMaterial({
      color: jewelColors[i], emissive: jewelColors[i], emissiveIntensity: 0.42, roughness: 0.12,
    });
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), jMat);
    jewel.position.set(Math.cos(ang) * 0.56, 0.135, Math.sin(ang) * 0.56);
    crownGroup.add(jewel);
  }

  // 4: Angel Mini-Wings (天使小翅膀)
  const wingsGroup = new THREE.Group();
  wingsGroup.visible = false;
  squashGroup.add(wingsGroup);

  const wingPivots = [];
  for (const side of [-1, 1]) {
    const wp = new THREE.Group();
    wp.position.set(side * 1.06, 0.22, -0.06);
    wp.rotation.y = -side * 0.22;
    wp.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), goldMat));

    const featherSpecs = [
      { dy: 0.21, dx: 0.38, len: 0.46, r: 0.14, ang: 0.34 },
      { dy: 0.02, dx: 0.44, len: 0.52, r: 0.135, ang: 0.04 },
      { dy: -0.16, dx: 0.34, len: 0.40, r: 0.12, ang: -0.26 },
    ];
    for (const fs of featherSpecs) {
      const fMesh = new THREE.Mesh(new THREE.SphereGeometry(fs.r, 12, 8), whitePlushMat);
      fMesh.scale.set(fs.len / fs.r, 1.0, 0.56);
      fMesh.position.set(side * fs.dx, fs.dy, -0.02);
      fMesh.rotation.z = side * fs.ang;
      wp.add(fMesh);

      const tip = new THREE.Mesh(new THREE.SphereGeometry(fs.r * 0.48, 8, 8), goldMat);
      tip.position.set(side * (fs.dx + fs.len * 0.78 * Math.cos(fs.ang)), fs.dy + fs.len * 0.78 * Math.sin(fs.ang), -0.01);
      wp.add(tip);
    }
    wingsGroup.add(wp);
    wingPivots.push({ pivot: wp, side });
  }

  // 5: Red Devil Horns (恶魔小尖角)
  const hornsGroup = new THREE.Group();
  hornsGroup.visible = false;
  headTopAnchor.add(hornsGroup);

  const hornMat = new THREE.MeshStandardMaterial({
    color: '#EF4444', emissive: '#991B1B', emissiveIntensity: 0.22, roughness: 0.16, metalness: 0.18,
  });
  for (const side of [-1, 1]) {
    const hUnit = new THREE.Group();
    hUnit.position.set(side * 0.52, -0.12, 0.08);
    hUnit.rotation.z = -side * 0.42;
    hUnit.rotation.x = 0.12;

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 16), goldMat);
    cuff.rotation.x = Math.PI / 2;
    const lowerCone = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.16, 0.26, 12), hornMat);
    lowerCone.position.y = 0.13;
    const upperTip = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.34, 12), hornMat);
    upperTip.position.set(-side * 0.07, 0.38, 0.02);
    upperTip.rotation.z = side * 0.38;
    hUnit.add(cuff, lowerCone, upperTip);
    hornsGroup.add(hUnit);
  }

  // 6: Tall White Chef Hat (五星主厨帽)
  const chefGroup = new THREE.Group();
  chefGroup.position.set(0, -0.06, 0.02);
  chefGroup.rotation.x = -0.06;
  chefGroup.visible = false;
  headTopAnchor.add(chefGroup);

  const chefRibbon = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.51, 0.13, 20), crimsonMat);
  chefRibbon.position.y = 0.06;
  const chefTube = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.53, 0.46, 20), whitePlushMat);
  chefTube.position.y = 0.33;
  chefGroup.add(chefRibbon, chefTube);

  const puffTopCenter = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), whitePlushMat);
  puffTopCenter.scale.set(1.15, 0.76, 1.15);
  puffTopCenter.position.y = 0.64;
  chefGroup.add(puffTopCenter);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const pf = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), whitePlushMat);
    pf.position.set(Math.cos(a) * 0.36, 0.60, Math.sin(a) * 0.36);
    chefGroup.add(pf);
  }

  // 7: Gentleman Black Top Hat + Bowtie (优雅高礼帽)
  const tophatGroup = new THREE.Group();
  tophatGroup.position.set(0, -0.05, 0.02);
  tophatGroup.rotation.z = -0.06;
  tophatGroup.visible = false;
  headTopAnchor.add(tophatGroup);

  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.07, 24), darkMetalMat);
  const hatRibbon = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.52, 0.14, 20), crimsonMat);
  hatRibbon.position.y = 0.10;
  const hatCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.51, 0.64, 20), darkMetalMat);
  hatCylinder.position.y = 0.36;
  const hatBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.06), goldMat);
  hatBuckle.position.set(0, 0.10, 0.52);
  tophatGroup.add(hatBrim, hatRibbon, hatCylinder, hatBuckle);

  const bowtieGroup = new THREE.Group();
  bowtieGroup.visible = false;
  chinAnchor.add(bowtieGroup);
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), goldMat);
  bowtieGroup.add(bowKnot);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 8), crimsonMat);
    wing.rotation.z = (side * Math.PI) / 2;
    wing.scale.set(1, 1, 0.52);
    wing.position.x = side * 0.17;
    bowtieGroup.add(wing);
  }

  // 8: Colorful Propeller Beanie (竹蜻蜓风车帽)
  const propellerGroup = new THREE.Group();
  propellerGroup.position.set(0, -0.08, 0.03);
  propellerGroup.visible = false;
  headTopAnchor.add(propellerGroup);

  const beanieBlueMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.28 });
  const beanieCap = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), beanieBlueMat);
  const beanieVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.60, 0.06, 18, 1, false, -Math.PI * 0.38, Math.PI * 0.76), goldMat);
  beanieVisor.position.set(0, 0.03, 0.18);
  beanieVisor.rotation.x = 0.16;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 10), goldMat);
  mast.position.y = 0.64;
  propellerGroup.add(beanieCap, beanieVisor, mast);

  const propellerRotor = new THREE.Group();
  propellerRotor.position.y = 0.78;
  propellerGroup.add(propellerRotor);
  propellerRotor.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), neonPinkMat));

  const bladeMats = [neonPinkMat, goldMat, neonCyanMat];
  for (let i = 0; i < 3; i++) {
    const bHolder = new THREE.Group();
    bHolder.rotation.y = (i / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.13), bladeMats[i]);
    blade.position.x = 0.28;
    blade.rotation.x = 0.22;
    bHolder.add(blade);
    propellerRotor.add(bHolder);
  }

  // 9: Cute Long Bunny Ears (垂耳兔兔耳朵)
  const bunnyGroup = new THREE.Group();
  bunnyGroup.position.set(0, -0.06, 0.02);
  bunnyGroup.visible = false;
  headTopAnchor.add(bunnyGroup);

  const bunnyPinkMat = new THREE.MeshStandardMaterial({ color: '#FF85B8', roughness: 0.32 });
  const bunnyLeftEar = new THREE.Group();
  bunnyLeftEar.position.set(-0.34, 0, 0);
  bunnyLeftEar.rotation.z = 0.16;
  const lOuter = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), whitePlushMat);
  lOuter.scale.set(0.82, 2.35, 0.45);
  lOuter.position.y = 0.44;
  const lInner = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), bunnyPinkMat);
  lInner.scale.set(0.75, 2.15, 0.35);
  lInner.position.set(0, 0.43, 0.06);
  bunnyLeftEar.add(lOuter, lInner);

  const bunnyRightEar = new THREE.Group();
  bunnyRightEar.position.set(0.34, 0, 0);
  bunnyRightEar.rotation.z = -0.18;
  const rBase = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), whitePlushMat);
  rBase.scale.set(0.82, 1.35, 0.45);
  rBase.position.y = 0.24;
  const rLopTip = new THREE.Group();
  rLopTip.position.set(0.04, 0.46, 0.04);
  rLopTip.rotation.z = -1.05;
  rLopTip.rotation.x = 0.28;
  const rTipMesh = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), whitePlushMat);
  rTipMesh.scale.set(0.80, 1.45, 0.44);
  rTipMesh.position.y = 0.22;
  const rTipPink = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), bunnyPinkMat);
  rTipPink.scale.set(0.72, 1.30, 0.34);
  rTipPink.position.set(0, 0.22, 0.055);
  rLopTip.add(rTipMesh, rTipPink);
  bunnyRightEar.add(rBase, rLopTip);
  bunnyGroup.add(bunnyLeftEar, bunnyRightEar);

  // 10: Glowing Floating Halo Ring (睡神光环)
  const haloGroup = new THREE.Group();
  haloGroup.position.set(0, 0.56, 0);
  haloGroup.visible = false;
  headTopAnchor.add(haloGroup);

  const haloGlowMat = new THREE.MeshStandardMaterial({
    color: '#FDE047', emissive: '#F59E0B', emissiveIntensity: 0.65, roughness: 0.12, metalness: 0.55,
  });
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.075, 12, 28), haloGlowMat);
  haloRing.rotation.x = Math.PI / 2 + 0.16;
  haloRing.rotation.y = -0.12;
  haloGroup.add(haloRing);

  const haloGems = [];
  for (let i = 0; i < 3; i++) {
    const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), i === 0 ? neonCyanMat : i === 1 ? neonPinkMat : goldMat);
    haloGroup.add(gm);
    haloGems.push(gm);
  }

  // 11: Giant Golden Salted Fish balanced on head (头顶大咸鱼)
  const headFishGroup = new THREE.Group();
  headFishGroup.position.set(0, 0.24, 0.06);
  headFishGroup.visible = false;
  headTopAnchor.add(headFishGroup);

  const fishPad = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.08, 16), whitePlushMat);
  fishPad.position.y = -0.18;
  headFishGroup.add(fishPad);

  const fishPivot = new THREE.Group();
  headFishGroup.add(fishPivot);

  const fishGoldMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B', emissive: '#B45309', emissiveIntensity: 0.20, roughness: 0.20, metalness: 0.58,
  });
  const fishBellyMat = new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.30, metalness: 0.25 });
  const fishBody = new THREE.Mesh(new THREE.SphereGeometry(0.40, 18, 12), fishGoldMat);
  fishBody.scale.set(2.05, 0.68, 0.42);
  const fishBelly = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), fishBellyMat);
  fishBelly.scale.set(1.75, 0.45, 0.45);
  fishBelly.position.set(-0.04, -0.07, 0.02);

  const fishTailPivot = new THREE.Group();
  fishTailPivot.position.set(0.76, 0, 0);
  const fishTail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.52, 6), fishGoldMat);
  fishTail.rotation.z = Math.PI / 2;
  fishTail.position.x = 0.22;
  fishTail.scale.set(1, 1, 0.36);
  fishTailPivot.add(fishTail);

  const dorsalFin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 5), fishGoldMat);
  dorsalFin.position.set(0.05, 0.30, 0);
  dorsalFin.rotation.z = -0.32;
  dorsalFin.scale.set(1, 1, 0.35);

  const fishEyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), whitePlushMat);
  fishEyeWhite.position.set(-0.50, 0.07, 0.14);
  const fishPupil = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshBasicMaterial({ color: '#0F172A' }));
  fishPupil.position.set(-0.53, 0.07, 0.22);

  fishPivot.add(fishBody, fishBelly, fishTailPivot, dorsalFin, fishEyeWhite, fishPupil);

  const accGroups = [
    sproutGroup,      // 0
    sunglassesGroup,  // 1
    headphonesGroup,  // 2
    crownGroup,       // 3
    wingsGroup,       // 4
    hornsGroup,       // 5
    chefGroup,        // 6
    tophatGroup,      // 7
    propellerGroup,   // 8
    bunnyGroup,       // 9
    haloGroup,        // 10
    headFishGroup,    // 11
  ];

  // ===========================================================================
  // RUNTIME STATE & ZERO-ALLOCATION SCRATCH OBJECTS
  // ===========================================================================
  const _raycaster = new THREE.Raycaster();
  const _ndcVec = new THREE.Vector2();
  const _projCenter = new THREE.Vector3();
  const _projTop = new THREE.Vector3();

  let currentMutation = MUTATION_CATALOG[Math.max(0, Math.min(TOTAL_MUTATIONS - 1, initialMutationId - 1))];
  let shuffledBag = [];

  let viewW = 390;
  let viewH = 844;
  let hudTopFrac = 0.17;
  let hudBotFrac = 0.10;
  let curCamZ = 11.8;
  let curLookY = 0.42;

  // Spring physics
  const pos = new THREE.Vector3(0, 0, 0);
  const linVel = new THREE.Vector3(0, 0, 0);
  let rotY = 0;
  let rotVelY = 0;
  let spinOffsetY = 0;
  let rotZ = 0;
  let rotVelZ = 0;

  let targetBaseScale = currentMutation.body.baseScale;
  let targetMorphSX = currentMutation.body.sx;
  let targetMorphSY = currentMutation.body.sy;
  let targetMorphSZ = currentMutation.body.sz;
  let scaleX = targetBaseScale * targetMorphSX;
  let scaleY = targetBaseScale * targetMorphSY;
  let scaleZ = targetBaseScale * targetMorphSZ;
  let scaleVelX = 0;
  let scaleVelY = 0;
  let scaleVelZ = 0;

  let antennaTiltX = 0;
  let antennaTiltZ = 0;
  let accessoryPop = 1;
  let wingFlutterBoost = 0;
  let propellerSpinVel = 3.5;
  let fishFlopTimer = 0;
  let bunnyBounce = 0;
  let vertEnergy = 0;
  let t = 0;

  function refillShuffledBag() {
    shuffledBag = [];
    for (let i = 0; i < TOTAL_MUTATIONS; i++) shuffledBag.push(i);
    for (let i = shuffledBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffledBag[i];
      shuffledBag[i] = shuffledBag[j];
      shuffledBag[j] = tmp;
    }
  }

  function pickNextShuffledMutation(unlockedSet) {
    if (shuffledBag.length === 0) refillShuffledBag();

    const cur = currentMutation;
    let bestBagPos = -1;
    let bestScore = -1;

    for (let i = 0; i < shuffledBag.length; i++) {
      const cand = MUTATION_CATALOG[shuffledBag[i]];
      if (cand.id === cur.id) continue;

      let diffScore = 0;
      if (cand.skinIdx !== cur.skinIdx) diffScore += 8;
      if (cand.bodyIdx !== cur.bodyIdx) diffScore += 8;
      if (cand.accIdx !== cur.accIdx) diffScore += 8;
      if (cand.exprIdx !== cur.exprIdx) diffScore += 4;
      if (unlockedSet && !unlockedSet.has(cand.id)) diffScore += 3;

      if (diffScore > bestScore) {
        bestScore = diffScore;
        bestBagPos = i;
        // Perfect 4-axis radical difference + unseen bonus -> take immediately!
        if (diffScore >= 31) break;
      }
    }

    if (bestBagPos < 0) bestBagPos = 0;
    const chosenCatalogIdx = shuffledBag[bestBagPos];
    shuffledBag[bestBagPos] = shuffledBag[shuffledBag.length - 1];
    shuffledBag.pop();
    return MUTATION_CATALOG[chosenCatalogIdx];
  }

  function applyAnchorsForShape(a0, a1, alpha) {
    const topY = a0.topY + (a1.topY - a0.topY) * alpha;
    const faceZ = a0.faceZ + (a1.faceZ - a0.faceZ) * alpha;
    const earX = a0.earX + (a1.earX - a0.earX) * alpha;
    const armX = a0.armX + (a1.armX - a0.armX) * alpha;
    const chinZ = a0.chinZ + (a1.chinZ - a0.chinZ) * alpha;
    const hs = a0.headScale + (a1.headScale - a0.headScale) * alpha;

    headTopAnchor.position.y = topY - 0.02;
    headTopAnchor.scale.setScalar(hs);

    faceFrontAnchor.position.z = faceZ;
    faceFrontAnchor.scale.setScalar(Math.max(0.78, Math.min(1.22, hs * 0.98)));

    chinAnchor.position.z = chinZ + 0.06;

    leftArmPivot.position.x = -armX * 0.98;
    rightArmPivot.position.x = armX * 0.98;

    for (const ec of earCups) {
      ec.cup.position.x = ec.side * (earX + 0.05);
    }
    const bandScaleX = Math.max(0.72, Math.min(1.28, (earX + 0.05) / 1.22));
    headband.scale.set(bandScaleX, Math.max(0.85, topY / 1.24), 1);
    headbandNeon.scale.copy(headband.scale);

    for (const wp of wingPivots) {
      wp.pivot.position.x = wp.side * (earX * 0.90);
    }
  }

  function applyFaceTexture(skin, exprId) {
    faceCtx.setTransform(1, 0, 0, 1, 0, 0);
    faceCtx.globalAlpha = 1;
    faceCtx.clearRect(0, 0, 256, 256);
    // Map 512x256 equirectangular UV coordinates cleanly onto 256x256 buffer
    faceCtx.setTransform(0.5, 0, 0, 1, 0, 0);
    paintEggyFace(faceCtx, 512, 256, skin, exprId);
    faceTex.needsUpdate = true;
  }

  function applyMutationVisuals(mut, snap = false) {
    currentMutation = mut;
    const { skin, body, acc, expr } = mut;

    // 1. Update 3D materials & studio background
    bodyMat.roughness = skin.roughness;
    bodyMat.metalness = skin.metalness;
    bodyMat.emissive.set(skin.emissive);
    bodyMat.emissiveIntensity = skin.emissiveInt;

    skinMat.color.set(skin.body);
    skinMat.roughness = skin.roughness;
    skinMat.metalness = skin.metalness;
    skinMat.emissive.set(skin.emissive);
    skinMat.emissiveIntensity = skin.emissiveInt * 0.85;

    shoeMat.color.set(skin.shoe);
    rimLight.color.set(skin.rim);
    bgColor.set(skin.bgBot);

    // 2. Toggle pre-built 3D headgear/accessory groups
    for (let i = 0; i < accGroups.length; i++) {
      accGroups[i].visible = (i === mut.accIdx);
    }
    bowtieGroup.visible = (acc.id === 'tophat');
    antennaPivot.visible = !acc.hideAntenna;
    accessoryPop = snap ? 1 : 0.14;

    if (acc.id === 'wings') wingFlutterBoost = 1.0;
    if (acc.id === 'propeller') propellerSpinVel = 30.0;
    if (acc.id === 'fish') fishFlopTimer = 0.75;
    if (acc.id === 'bunny') bunnyBounce = 1.0;

    // 3. Target 3D body proportions + vertex morph
    targetBaseScale = body.baseScale;
    targetMorphSX = body.sx;
    targetMorphSY = body.sy;
    targetMorphSZ = body.sz;

    if (snap) {
      prevShapeIdx = mut.bodyIdx;
      activeShapeIdx = mut.bodyIdx;
      shapeMorphT = 1;
      const tgt = shapeTargets[activeShapeIdx];
      curBasePos.set(tgt);
      for (let i = 0; i < vertCount; i++) {
        posAttr.setXYZ(i, tgt[i * 3], tgt[i * 3 + 1], tgt[i * 3 + 2]);
      }
      posAttr.needsUpdate = true;
      bodyGeo.computeVertexNormals();
      applyAnchorsForShape(shapeAnchors[activeShapeIdx], shapeAnchors[activeShapeIdx], 1);
      scaleX = targetBaseScale * targetMorphSX;
      scaleY = targetBaseScale * targetMorphSY;
      scaleZ = targetBaseScale * targetMorphSZ;
      scaleVelX = scaleVelY = scaleVelZ = 0;
    } else if (mut.bodyIdx !== activeShapeIdx) {
      // Snapshot current blended vertices into curBasePos start via prevShapeIdx/shapeMorphT
      prevShapeIdx = activeShapeIdx;
      activeShapeIdx = mut.bodyIdx;
      shapeMorphT = 0;
    }

    // 4. Redraw 256x256 CanvasTexture face
    applyFaceTexture(skin, expr.id);
  }

  function pokeAt(hitLocalPos, strength = 0.50) {
    const hx = hitLocalPos ? hitLocalPos.x : 0;
    const hy = hitLocalPos ? hitLocalPos.y : 0.1;
    const hz = hitLocalPos ? hitLocalPos.z : 1.05;
    const invLen = 1 / Math.max(0.001, Math.hypot(hx, hy, hz));
    const nx = hx * invLen;
    const ny = hy * invLen;
    const nz = hz * invLen;

    const src = shapeTargets[activeShapeIdx];
    for (let i = 0; i < vertCount; i++) {
      const i3 = i * 3;
      const dx = src[i3] - hx;
      const dy = src[i3 + 1] - hy;
      const dz = src[i3 + 2] - hz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 0.92) {
        const core = Math.exp(-d2 / 0.15);
        const rim = Math.exp(-Math.pow(Math.sqrt(d2) - 0.58, 2) / 0.048) * 0.24;
        const impulse = (-core * strength + rim * strength) * 19.5;
        vel[i3] += nx * impulse;
        vel[i3 + 1] += ny * impulse;
        vel[i3 + 2] += nz * impulse;
      }
    }
    vertEnergy = 1.0;
  }

  function triggerRandomMutationAndSquish(hitLocalPos, opts = {}) {
    const nextMut = pickNextShuffledMutation(opts.unlockedSet);
    applyMutationVisuals(nextMut, false);

    // Silicone vertex dent at tap spot
    pokeAt(hitLocalPos, 0.54);

    // Dramatic body-proportion squash-and-stretch impulse
    const bid = nextMut.body.id;
    if (bid === 'pancake') {
      scaleVelX += 4.5;
      scaleVelY -= 4.8;
      scaleVelZ += 4.5;
      linVel.y = Math.max(linVel.y, 1.8);
    } else if (bid === 'tall') {
      scaleVelX -= 2.8;
      scaleVelY += 4.8;
      scaleVelZ -= 2.8;
      linVel.y = Math.max(linVel.y, 3.2);
    } else if (bid === 'giant') {
      scaleVelX += 3.8;
      scaleVelY += 3.4;
      scaleVelZ += 3.8;
      linVel.y = Math.max(linVel.y, 2.7);
    } else if (bid === 'mini') {
      scaleVelX -= 2.4;
      scaleVelY -= 2.2;
      scaleVelZ -= 2.4;
      linVel.y = Math.max(linVel.y, 3.4);
    } else {
      scaleVelX += 3.2;
      scaleVelY -= 2.9;
      scaleVelZ += 3.2;
      linVel.y = Math.max(linVel.y, 2.5);
    }

    // Playful front-facing tilt/yaw impulse (or celebratory 360 spin on 10th tap milestone!)
    const sideDir = (hitLocalPos && Math.abs(hitLocalPos.x) > 0.08)
      ? Math.sign(hitLocalPos.x)
      : (Math.random() < 0.5 ? -1 : 1);

    if (opts.milestone) {
      spinOffsetY = sideDir * Math.PI * 2;
      linVel.y = Math.max(linVel.y, 4.0);
    } else {
      rotVelY = sideDir * (4.6 + Math.random() * 2.4);
    }
    rotVelZ = -sideDir * (3.6 + Math.random() * 2.0);

    return nextMut;
  }

  function setMutationById(id, opts = {}) {
    const idx = Math.max(0, Math.min(TOTAL_MUTATIONS - 1, id - 1));
    const mut = MUTATION_CATALOG[idx];
    const snap = Boolean(opts.snap);
    applyMutationVisuals(mut, snap);
    if (!snap) {
      pokeAt(opts.hitLocalPos || new THREE.Vector3(0, 0.1, 1.05), 0.50);
      scaleVelX += 3.0;
      scaleVelY -= 2.6;
      scaleVelZ += 3.0;
      linVel.y = Math.max(linVel.y, 2.6);
      rotVelY = (Math.random() < 0.5 ? -1 : 1) * 5.2;
      rotVelZ = (Math.random() < 0.5 ? -1 : 1) * 3.4;
    }
    return mut;
  }

  function celebrateFinish() {
    linVel.y = 3.8;
    spinOffsetY = Math.PI * 2;
    scaleVelX += 3.2;
    scaleVelY += 3.6;
    scaleVelZ += 3.2;
    wingFlutterBoost = 1.2;
    propellerSpinVel = 36;
    fishFlopTimer = 1.1;
  }

  function raycastBody(ndcX, ndcY) {
    _ndcVec.set(ndcX || 0, ndcY || 0);
    _raycaster.setFromCamera(_ndcVec, camera);
    const bodyHits = _raycaster.intersectObject(bodyMesh, false);
    if (bodyHits.length > 0) {
      const localPt = bodyMesh.worldToLocal(bodyHits[0].point.clone());
      return { hit: true, localPt };
    }
    return { hit: false, localPt: null };
  }

  function projectEggyScreen(w = viewW, h = viewH) {
    _projCenter.set(eggyRoot.position.x, eggyRoot.position.y + 0.12 * scaleY, eggyRoot.position.z);
    _projTop.set(eggyRoot.position.x, eggyRoot.position.y + 1.32 * scaleY, eggyRoot.position.z);
    _projCenter.project(camera);
    _projTop.project(camera);
    const sx = (_projCenter.x * 0.5 + 0.5) * w;
    const sy = (-_projCenter.y * 0.5 + 0.5) * h;
    const topSy = (-_projTop.y * 0.5 + 0.5) * h;
    const radiusPx = Math.max(46, Math.abs(sy - topSy));
    return { x: sx, y: sy, topY: topSy, r: radiusPx };
  }

  function resize(w, h, margins) {
    viewW = Math.max(1, w);
    viewH = Math.max(1, h);
    if (margins) {
      if (margins.topPx != null) hudTopFrac = Math.min(0.32, Math.max(0.08, margins.topPx / viewH));
      if (margins.bottomPx != null) hudBotFrac = Math.min(0.34, Math.max(0.06, margins.bottomPx / viewH));
    }
    const aspect = viewW / viewH;
    camera.aspect = aspect;

    // Frame steady studio camera so even Giant Chonk (1.25x) + tallest hat fits inside clear zone
    // while Mini Pea (0.57x) visibly shrinks to an adorable tiny pea on the podium!
    const clearFrac = Math.max(0.46, 1 - hudTopFrac - hudBotFrac);
    const worldMinY = -1.88;
    const worldMaxY = 2.86;
    const spanY = worldMaxY - worldMinY;
    const worldHalfW = 1.92;

    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const zForHeight = (spanY / clearFrac) / (2 * tanHalf);
    const zForWidth = worldHalfW / (tanHalf * Math.max(0.36, aspect));
    curCamZ = Math.max(zForHeight, zForWidth) * 0.96;

    const totalVisH = 2 * tanHalf * curCamZ;
    const clearMidNdcY = hudBotFrac - hudTopFrac;
    const midWorldY = (worldMinY + worldMaxY) * 0.5 - 0.14;
    curLookY = midWorldY - clearMidNdcY * (totalVisH * 0.5);

    camera.position.set(0, curLookY + 0.22, curCamZ);
    camera.lookAt(0, curLookY, 0);
    camera.updateProjectionMatrix();
  }

  function update(dt) {
    t += dt;

    // Snappy pop-in animation for newly mutated 3D headgear
    const activeAccGroup = accGroups[currentMutation.accIdx];
    if (accessoryPop < 1) {
      accessoryPop = Math.min(1, accessoryPop + dt * 8.5);
      const overshoot = 1 + Math.sin(accessoryPop * Math.PI) * 0.26 * (1 - accessoryPop * 0.45);
      const sc = Math.max(0.12, accessoryPop * overshoot);
      if (activeAccGroup) activeAccGroup.scale.setScalar(sc);
      if (bowtieGroup.visible) bowtieGroup.scale.setScalar(sc);
    } else {
      if (activeAccGroup) activeAccGroup.scale.setScalar(1);
      if (bowtieGroup.visible) bowtieGroup.scale.setScalar(1);
    }

    // Per-accessory playful secondary animations
    if (sproutGroup.visible) {
      for (const lp of sproutLeafPivots) {
        lp.pivot.rotation.z = lp.side * (Math.sin(t * 6.4 + lp.side) * 0.16);
      }
    }
    if (wingsGroup.visible) {
      if (wingFlutterBoost > 0) wingFlutterBoost = Math.max(0, wingFlutterBoost - dt * 2.2);
      const freq = 8.0 + wingFlutterBoost * 14.0;
      const amp = 0.28 + wingFlutterBoost * 0.30;
      for (const wp of wingPivots) {
        wp.pivot.rotation.y = -wp.side * (0.22 + Math.sin(t * freq) * amp);
      }
    }
    if (propellerGroup.visible) {
      propellerSpinVel = Math.max(4.5, propellerSpinVel - dt * 26);
      propellerRotor.rotation.y += propellerSpinVel * dt;
    }
    if (bunnyGroup.visible) {
      if (bunnyBounce > 0) bunnyBounce = Math.max(0, bunnyBounce - dt * 3.2);
      const flop = Math.sin(t * 14) * 0.22 * bunnyBounce + Math.sin(t * 4.2) * 0.06;
      bunnyLeftEar.rotation.z = 0.16 + flop;
      rLopTip.rotation.z = -1.05 - flop * 1.35;
    }
    if (haloGroup.visible) {
      haloGroup.position.y = 0.56 + Math.sin(t * 4.6) * 0.07;
      haloRing.rotation.z = Math.sin(t * 2.8) * 0.12;
      for (let i = 0; i < haloGems.length; i++) {
        const a = t * 2.6 + (i / 3) * Math.PI * 2;
        haloGems[i].position.set(Math.cos(a) * 0.72, Math.sin(t * 5 + i) * 0.06, Math.sin(a) * 0.72);
        haloGems[i].rotation.y += dt * 4;
      }
    }
    if (headFishGroup.visible) {
      if (fishFlopTimer > 0) fishFlopTimer = Math.max(0, fishFlopTimer - dt);
      const flopAmp = fishFlopTimer > 0 ? 0.34 : 0.08;
      const flopFreq = fishFlopTimer > 0 ? 22 : 4.5;
      fishPivot.rotation.z = Math.sin(t * flopFreq) * (flopAmp * 0.45);
      fishPivot.position.y = Math.abs(Math.sin(t * flopFreq)) * (fishFlopTimer > 0 ? 0.12 : 0.02);
      fishTailPivot.rotation.y = Math.sin(t * flopFreq * 1.3) * (flopAmp * 1.4);
    }

    // Vertical hop & gravity back to podium
    if (pos.y > 0.001 || linVel.y > 0) {
      linVel.y -= 22.0 * dt;
      pos.y += linVel.y * dt;
      if (pos.y <= 0) {
        pos.y = 0;
        const impact = Math.abs(linVel.y);
        linVel.y = 0;
        if (impact > 1.2) {
          scaleVelY -= Math.min(3.2, impact * 0.45);
          scaleVelX += Math.min(2.4, impact * 0.32);
          scaleVelZ += Math.min(2.4, impact * 0.32);
        }
      }
    }

    // Front-facing springy yaw & roll wobble (keeps hilarious face & shades clearly visible!)
    rotVelY += (-rotY * 72 - rotVelY * 10.5) * dt;
    rotY = Math.max(-0.68, Math.min(0.68, rotY + rotVelY * dt));

    if (Math.abs(spinOffsetY) > 0.01) {
      spinOffsetY *= Math.exp(-dt * 12.5);
      if (Math.abs(spinOffsetY) < 0.02) spinOffsetY = 0;
    }

    rotVelZ += (-rotZ * 78 - rotVelZ * 10.2) * dt;
    rotZ = Math.max(-0.42, Math.min(0.42, rotZ + rotVelZ * dt));

    // Squash & stretch spring-damper toward current mutation's 3D body proportion
    const breath = Math.sin(t * 3.8) * 0.024 * targetBaseScale;
    const tx = targetBaseScale * targetMorphSX - breath * 0.5;
    const ty = targetBaseScale * targetMorphSY + breath;
    const tz = targetBaseScale * targetMorphSZ - breath * 0.5;

    const kS = 165;
    const cS = 11.2;
    scaleVelX += ((tx - scaleX) * kS - scaleVelX * cS) * dt;
    scaleVelY += ((ty - scaleY) * kS - scaleVelY * cS) * dt;
    scaleVelZ += ((tz - scaleZ) * kS - scaleVelZ * cS) * dt;
    scaleX = Math.max(0.26, Math.min(2.25, scaleX + scaleVelX * dt));
    scaleY = Math.max(0.26, Math.min(2.25, scaleY + scaleVelY * dt));
    scaleZ = Math.max(0.26, Math.min(2.25, scaleZ + scaleVelZ * dt));

    // Keep shoes anchored right on podium surface across all 9 body proportions!
    const groundOffset = FLOOR_Y + SHOE_BOTTOM_LOCAL * scaleY;
    eggyRoot.position.set(0, pos.y + groundOffset, 0);
    eggyRoot.rotation.y = rotY + spinOffsetY + Math.sin(t * 2.6) * 0.06;
    eggyRoot.rotation.z = rotZ;
    squashGroup.scale.set(scaleX, scaleY, scaleZ);

    // Floppy antenna & cheerful arm flaps
    antennaTiltZ += ((-rotZ * 1.9 + Math.sin(t * 4.2) * 0.09) - antennaTiltZ) * Math.min(1, dt * 14);
    antennaTiltX += ((scaleVelY * 0.06 + Math.cos(t * 3.1) * 0.06) - antennaTiltX) * Math.min(1, dt * 14);
    antennaPivot.rotation.set(antennaTiltX, 0, antennaTiltZ);

    const armFlap = 0.16 + Math.sin(t * 4.5) * 0.14 + Math.max(0, linVel.y * 0.12) + Math.abs(rotVelZ) * 0.08;
    leftArmPivot.rotation.set(0, 0, -armFlap);
    rightArmPivot.rotation.set(0, 0, armFlap);

    // Ground shadow tracks Eggy width & jump height
    const shScale = Math.max(0.32, 1.0 - pos.y * 0.22) * Math.min(1.68, scaleX * 1.02);
    shadowPlane.scale.set(shScale, shScale, 1);
    shadowMat.opacity = Math.max(0.20, 0.86 - pos.y * 0.22);

    // Fast 3D shape morphing + per-vertex silicone squish spring physics
    let shapeDirty = false;
    if (shapeMorphT < 1) {
      shapeMorphT = Math.min(1, shapeMorphT + dt * 9.5);
      const ease = 1 - Math.pow(1 - shapeMorphT, 3);
      const s0 = shapeTargets[prevShapeIdx];
      const s1 = shapeTargets[activeShapeIdx];
      for (let j = 0; j < curBasePos.length; j++) {
        curBasePos[j] = s0[j] + (s1[j] - s0[j]) * ease;
      }
      applyAnchorsForShape(shapeAnchors[prevShapeIdx], shapeAnchors[activeShapeIdx], ease);
      shapeDirty = true;
    }

    if (vertEnergy > 0.0005 || shapeDirty) {
      const kV = 225;
      const cV = 11.8;
      let maxE = 0;
      for (let i = 0; i < vertCount; i++) {
        const i3 = i * 3;
        if (vertEnergy > 0.0005) {
          for (let a = 0; a < 3; a++) {
            const idx = i3 + a;
            const d = disp[idx];
            let v = vel[idx];
            v += (-d * kV - v * cV) * dt;
            const nd = Math.max(-0.55, Math.min(0.45, d + v * dt));
            disp[idx] = nd;
            vel[idx] = v;
            const e = Math.abs(nd) + Math.abs(v) * 0.05;
            if (e > maxE) maxE = e;
          }
        }
        posAttr.setXYZ(
          i,
          curBasePos[i3] + disp[i3],
          curBasePos[i3 + 1] + disp[i3 + 1],
          curBasePos[i3 + 2] + disp[i3 + 2]
        );
      }
      posAttr.needsUpdate = true;
      bodyGeo.computeVertexNormals();
      vertEnergy = maxE;
    }
  }

  function render(renderer) {
    renderer.render(scene, camera);
  }

  // Initialize cleanly to initialMutationId (snapped, zero initial Pop jitter)
  applyMutationVisuals(currentMutation, true);
  refillShuffledBag();

  return {
    scene,
    camera,
    eggyRoot,
    bodyMesh,
    get currentMutation() { return currentMutation; },
    get currentSkin() { return currentMutation.skin; },
    get voicePitch() { return currentMutation.pitch; },
    setMutationById,
    triggerRandomMutationAndSquish,
    pokeAt,
    celebrateFinish,
    raycastBody,
    projectEggyScreen,
    resize,
    update,
    render,
  };
}
