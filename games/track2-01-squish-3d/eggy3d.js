/**
 * Adorable glossy 3D Eggy with per-vertex silicone spring-damper physics,
 * continuous real-time growth from palm-sized baby (0.56x) to giant king (1.40x),
 * 6 distinct 3D evolution forms (Sprout, Sunglasses, Neon Cyan-Pink Headphones,
 * Chubby White-Gold Mini Wings + Rainbow Rim, Jeweled Golden King Crown + Stars),
 * 3 hilarious 3D body-proportion morphs (Pancake, Tall Mochi Bean, Super Round Ball),
 * 3D crackable rock-candy shell shards, and 3D salted fish slap prop.
 */
import * as THREE from 'three';

export const EGGY_SKINS = {
  yellow: {
    id: 'yellow', name: '蛋小黄',
    body: '#FFD43B', belly: '#FFE066', accent: '#FF922B', shoe: '#FF922B',
    bgTop: '#FFF3BF', bgBot: '#FFD8A8', rim: '#FFE8A3',
    eyeStyle: 'yellow',
  },
  pink: {
    id: 'pink', name: '蛋小粉',
    body: '#FF85B8', belly: '#FFAAD0', accent: '#FF5C9E', shoe: '#FF4D94',
    bgTop: '#FFE3F1', bgBot: '#FBCFE8', rim: '#FFD6EB',
    eyeStyle: 'pink',
  },
  blue: {
    id: 'blue', name: '蛋小蓝',
    body: '#4CC9F0', belly: '#7EDCF7', accent: '#0096C7', shoe: '#0284C7',
    bgTop: '#DFF6FF', bgBot: '#BAE6FD', rim: '#B8F2FF',
    eyeStyle: 'blue',
  },
  green: {
    id: 'green', name: '蛋小绿',
    body: '#8CE99A', belly: '#B2F2BB', accent: '#40C057', shoe: '#2F9E44',
    bgTop: '#EBFBEE', bgBot: '#C3FAE8', rim: '#D3F9D8',
    eyeStyle: 'green',
  },
  red: {
    id: 'red', name: '蛋小红',
    body: '#FF595E', belly: '#FF7B80', accent: '#E03131', shoe: '#C92A2A',
    bgTop: '#FFE3E3', bgBot: '#FFC9C9', rim: '#FFB8B8',
    eyeStyle: 'red',
  },
  black: {
    id: 'black', name: '蛋小黑',
    body: '#333B48', belly: '#434D5E', accent: '#6C5CE7', shoe: '#1E242E',
    bgTop: '#2B2D42', bgBot: '#1A1C2C', rim: '#A29BFE',
    eyeStyle: 'black',
  },
};

export const SKIN_ORDER = ['yellow', 'pink', 'blue', 'green', 'red', 'black'];

export const EVO_FORMS = [
  {
    stage: 1,
    xp: 0,
    scale: 0.56,
    icon: '🥚',
    name: '迷你糯米小蛋',
    short: 'Lv.1 迷你糯米小蛋',
    pitch: 1.42,
    accent: '#FF85B8',
  },
  {
    stage: 2,
    xp: 10,
    scale: 0.74,
    icon: '🌱',
    name: '发芽元气胖墩',
    short: 'Lv.2 发芽元气胖墩',
    pitch: 1.28,
    accent: '#51CF66',
  },
  {
    stage: 3,
    xp: 24,
    scale: 0.92,
    icon: '🕶️',
    name: '墨镜潮酷大佬',
    short: 'Lv.3 墨镜潮酷大佬',
    pitch: 1.14,
    accent: '#38BDF8',
  },
  {
    stage: 4,
    xp: 42,
    scale: 1.08,
    icon: '🎧',
    name: '电音果冻派对王',
    short: 'Lv.4 电音果冻派对王',
    pitch: 1.02,
    accent: '#22D3EE',
  },
  {
    stage: 5,
    xp: 64,
    scale: 1.24,
    icon: '🪽',
    name: '天使小翅膀彩虹蛋',
    short: 'Lv.5 天使小翅膀彩虹蛋',
    pitch: 0.92,
    accent: '#E879F9',
  },
  {
    stage: 6,
    xp: 90,
    scale: 1.40,
    icon: '👑',
    name: '满屏皇冠黄金巨无霸',
    short: 'Lv.6 满屏皇冠黄金巨无霸',
    pitch: 0.82,
    accent: '#FFD43B',
  },
];

export const MAX_EVO_XP = EVO_FORMS[EVO_FORMS.length - 1].xp; // 90
export const OVERCHARGE_XP = 108;

export const MORPH_MODES = [
  { id: 'normal', icon: '🥞', btnLabel: '捏扁/拉长', name: '标准Q弹蛋', sx: 1.0, sy: 1.0, sz: 1.0, roundness: 0 },
  { id: 'flat', icon: '🥞', btnLabel: '压扁大饼', name: '压扁大饼蛋', sx: 1.32, sy: 0.58, sz: 1.28, roundness: 0.08 },
  { id: 'tall', icon: '🥖', btnLabel: '拉长年糕', name: '拉长年糕条蛋', sx: 0.74, sy: 1.30, sz: 0.76, roundness: -0.06 },
  { id: 'ball', icon: '⚽', btnLabel: '超圆滚滚', name: '超级圆滚滚蛋', sx: 1.15, sy: 0.95, sz: 1.17, roundness: 0.22 },
];

function drawStar(ctx, cx, cy, r, innerR, pts, color) {
  ctx.save();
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
  ctx.restore();
}

function paintEggyFace(ctx, w, h, skin, expr, evoStage = 1) {
  // Base body gradient (slight lighter warm sheen at front belly)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, skin.body);
  bg.addColorStop(0.65, skin.body);
  bg.addColorStop(1, skin.accent);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft lighter belly oval on front (u=0.5 => x=w*0.5)
  const cx = w * 0.5;
  const faceY = h * 0.45;
  ctx.save();
  const bellyGrad = ctx.createRadialGradient(cx, h * 0.64, 10, cx, h * 0.64, w * 0.17);
  bellyGrad.addColorStop(0, skin.belly);
  bellyGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = bellyGrad;
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.65, w * 0.16, h * 0.21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Iconic Black Eggy bandit/thief mask!
  if (skin.eyeStyle === 'black') {
    ctx.save();
    ctx.fillStyle = '#12151C';
    ctx.beginPath();
    ctx.moveTo(cx - 106, faceY - 22);
    ctx.quadraticCurveTo(cx, faceY - 38, cx + 106, faceY - 22);
    ctx.quadraticCurveTo(cx + 114, faceY + 8, cx + 88, faceY + 26);
    ctx.quadraticCurveTo(cx + 38, faceY + 34, cx, faceY + 14);
    ctx.quadraticCurveTo(cx - 38, faceY + 34, cx - 88, faceY + 26);
    ctx.quadraticCurveTo(cx - 114, faceY + 8, cx - 106, faceY - 22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6C5CE7';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Cheeks blush (extra rosy & cute on Lv.1 baby & Lv.2 sprout!)
  const extraRosy = evoStage === 2 ? 0.24 : evoStage === 1 ? 0.12 : 0.06;
  const blushAlpha = Math.min(0.88, (expr === 'surprised' || expr === 'squished' || expr === 'dizzy' ? 0.72 : 0.48) + extraRosy);
  const blushColor = skin.id === 'red' ? '#FFE066' : skin.id === 'black' ? '#FF7EB6' : '#FF5C8A';
  const blushRx = evoStage === 2 ? 27 : 24;
  const blushRy = evoStage === 2 ? 17 : 15;
  for (const dir of [-1, 1]) {
    const bx = cx + dir * 68;
    const by = faceY + 28;
    ctx.save();
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, blushRx);
    g.addColorStop(0, blushColor);
    g.addColorStop(1, 'rgba(255,92,138,0)');
    ctx.globalAlpha = blushAlpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(bx, by, blushRx, blushRy, 0, 0, Math.PI * 2);
    ctx.fill();
    if (evoStage === 2) {
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(bx - dir * 5, by - 3, 4.2, 2.4, -0.25 * dir, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const eyeOffX = 44;
  const eyeY = faceY - 2;

  function drawSingleEye(ex, ey, side) {
    ctx.save();
    if (expr === 'blink') {
      ctx.strokeStyle = skin.eyeStyle === 'black' ? '#FFE066' : '#1E1B2E';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey + 6, 17, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (expr === 'squished') {
      ctx.strokeStyle = skin.eyeStyle === 'black' ? '#FFE066' : '#1E1B2E';
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (side < 0) {
        ctx.moveTo(ex - 15, ey - 12);
        ctx.lineTo(ex + 11, ey);
        ctx.lineTo(ex - 15, ey + 12);
      } else {
        ctx.moveTo(ex + 15, ey - 12);
        ctx.lineTo(ex - 11, ey);
        ctx.lineTo(ex + 15, ey + 12);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (expr === 'dizzy') {
      ctx.strokeStyle = skin.eyeStyle === 'black' ? '#FFFFFF' : '#1E1B2E';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 5.2; a += 0.25) {
        const rr = 2 + a * 1.35;
        const px = ex + Math.cos(a * side) * rr;
        const py = ey + Math.sin(a * side) * rr;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (expr === 'wink' && side > 0) {
      ctx.strokeStyle = skin.eyeStyle === 'black' ? '#FFE066' : '#1E1B2E';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey + 6, 17, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const rScale = expr === 'surprised' ? 1.16 : (evoStage === 1 ? 1.07 : 1.0);

    if (skin.eyeStyle === 'pink') {
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 19 * rScale, 24 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 2, 14 * rScale, 18 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#065F46';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 8 * rScale, 11 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      drawStar(ctx, ex - 4, ey - 7, 7.5 * rScale, 3.4 * rScale, 4, '#FFFFFF');
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + 6, ey + 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (skin.eyeStyle === 'blue') {
      ctx.fillStyle = '#171C2E';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 2, 19 * rScale, 22 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 5, ey - 3, 6.5, 0, Math.PI * 2);
      ctx.arc(ex + 6, ey + 7, 3, 0, Math.PI * 2);
      ctx.fill();
      if (expr !== 'surprised') {
        ctx.fillStyle = skin.body;
        ctx.fillRect(ex - 24, ey - 26, 48, 20);
        ctx.strokeStyle = '#171C2E';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(ex - 21, ey - 6);
        ctx.lineTo(ex + 21, ey - 6);
        ctx.stroke();
      }
    } else if (skin.eyeStyle === 'black') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 17 * rScale, 19 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.ellipse(ex - side * 2, ey + 1, 9 * rScale, 12 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(ex - 4, ey - 5, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (skin.eyeStyle === 'green') {
      ctx.fillStyle = '#1F2937';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 2, 20 * rScale, 24 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#A7F3D0';
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.ellipse(ex, ey + 10, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 6, ey - 7, 7.5 * rScale, 0, Math.PI * 2);
      ctx.arc(ex + 6, ey + 6, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (skin.eyeStyle === 'red') {
      ctx.fillStyle = '#1F1622';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 2, 18 * rScale, 22 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 5, ey - 6, 7 * rScale, 0, Math.PI * 2);
      ctx.arc(ex + 5, ey + 7, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * 18, ey - 18);
      ctx.lineTo(ex + side * 16, ey - 28);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#1C1917';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 18 * rScale, 24 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 5, ey - 8, 7.5 * rScale, 0, Math.PI * 2);
      ctx.arc(ex + 5, ey + 8, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (expr === 'angry' && skin.eyeStyle !== 'red') {
      ctx.strokeStyle = skin.eyeStyle === 'black' ? '#FFE066' : '#1E1B2E';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * 16, ey - 20);
      ctx.lineTo(ex + side * 15, ey - 30);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawSingleEye(cx - eyeOffX, eyeY, -1);
  drawSingleEye(cx + eyeOffX, eyeY, 1);

  // Mouth
  const my = faceY + 26;
  ctx.save();
  ctx.strokeStyle = skin.eyeStyle === 'black' ? '#F8FAFC' : '#2D1B2E';
  ctx.fillStyle = '#FF6B8B';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expr === 'surprised') {
    ctx.beginPath();
    ctx.ellipse(cx, my + 4, 12, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'squished') {
    ctx.beginPath();
    ctx.moveTo(cx - 18, my + 4);
    ctx.quadraticCurveTo(cx - 9, my - 5, cx, my + 4);
    ctx.quadraticCurveTo(cx + 9, my + 12, cx + 18, my + 4);
    ctx.stroke();
  } else if (expr === 'dizzy') {
    ctx.beginPath();
    ctx.moveTo(cx - 16, my + 6);
    ctx.bezierCurveTo(cx - 6, my - 8, cx + 6, my + 16, cx + 16, my + 2);
    ctx.stroke();
  } else if (expr === 'angry') {
    ctx.beginPath();
    ctx.arc(cx, my + 14, 13, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (expr === 'wink') {
    ctx.beginPath();
    ctx.arc(cx, my - 2, 17, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (evoStage === 3) {
    // Cool swaggy boss smirk at Lv.3 Sunglasses!
    ctx.beginPath();
    ctx.moveTo(cx - 15, my + 5);
    ctx.quadraticCurveTo(cx + 4, my + 12, cx + 18, my - 3);
    ctx.stroke();
  } else if (skin.eyeStyle === 'blue') {
    ctx.beginPath();
    ctx.moveTo(cx - 14, my + 4);
    ctx.quadraticCurveTo(cx + 2, my + 10, cx + 16, my - 2);
    ctx.stroke();
  } else if (skin.eyeStyle === 'black') {
    ctx.beginPath();
    ctx.moveTo(cx - 18, my + 1);
    ctx.quadraticCurveTo(cx, my + 15, cx + 18, my + 1);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 16, my);
    ctx.quadraticCurveTo(cx - 8, my + 11, cx, my + 2);
    ctx.quadraticCurveTo(cx + 8, my + 11, cx + 16, my);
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
  g.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  g.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function computeContinuousScale(xp) {
  const clamped = Math.max(0, xp);
  for (let i = 0; i < EVO_FORMS.length - 1; i++) {
    const a = EVO_FORMS[i];
    const b = EVO_FORMS[i + 1];
    if (clamped < b.xp) {
      const f = (clamped - a.xp) / Math.max(1, b.xp - a.xp);
      return a.scale + (b.scale - a.scale) * f;
    }
  }
  // Overcharge puff beyond Lv.6 (90..108 => 1.40..1.46)
  const over = Math.min(1, (clamped - MAX_EVO_XP) / Math.max(1, OVERCHARGE_XP - MAX_EVO_XP));
  return 1.40 + over * 0.06;
}

export function stageFromXP(xp) {
  let st = 1;
  for (const f of EVO_FORMS) {
    if (xp >= f.xp) st = f.stage;
  }
  return st;
}

export function createEggyStage(initialSkin = 'yellow') {
  const FLOOR_Y = -1.66;
  const SHOE_BOTTOM_LOCAL = 1.46;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 390 / 844, 0.1, 60);
  camera.position.set(0, 0.56, 11.2);
  camera.lookAt(0, 0.34, 0);

  const bgColor = new THREE.Color(EGGY_SKINS[initialSkin]?.bgBot || '#FFD8A8');
  scene.background = bgColor;

  // Studio Lighting
  const hemi = new THREE.HemisphereLight('#FFFFFF', '#94A3B8', 1.38);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#FFFBF0', 1.65);
  keyLight.position.set(3.2, 5.4, 4.8);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight('#FFE8A3', 2.4, 18);
  rimLight.position.set(-3.4, 2.6, -2.5);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight('#E0F2FE', 1.15, 14);
  fillLight.position.set(3.0, -1.8, 3.5);
  scene.add(fillLight);

  // Party accent lights (active at Lv.4 Neon Party & Lv.5 Rainbow Angel)
  const discoLights = [
    new THREE.PointLight('#FF4D94', 0, 16),
    new THREE.PointLight('#22D3EE', 0, 16),
    new THREE.PointLight('#FFD43B', 0, 16),
  ];
  for (const l of discoLights) scene.add(l);

  // Studio floor podium + soft radial shadow
  const floorGroup = new THREE.Group();
  floorGroup.position.set(0, FLOOR_Y, 0);
  scene.add(floorGroup);

  const podiumGeo = new THREE.CylinderGeometry(2.15, 2.38, 0.24, 48);
  const podiumMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.40,
    metalness: 0.04,
    transparent: true,
    opacity: 0.56,
  });
  const podium = new THREE.Mesh(podiumGeo, podiumMat);
  podium.position.y = -0.13;
  floorGroup.add(podium);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: makeSoftShadowTex(),
    transparent: true,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.01;
  floorGroup.add(shadowPlane);

  // Main Eggy Root (position, bounce, fling, spin)
  const eggyRoot = new THREE.Group();
  scene.add(eggyRoot);

  // Inner Squash Group (continuous growth scale * morph proportions * squash-stretch!)
  const squashGroup = new THREE.Group();
  eggyRoot.add(squashGroup);

  // Offscreen face canvas texture (1024x512 HD supersampled)
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 1024;
  faceCanvas.height = 512;
  const faceCtx = faceCanvas.getContext('2d');
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 4;

  // High-subdivision deformable ovoid Eggy body
  const bodyGeo = new THREE.SphereGeometry(1.16, 36, 28, -Math.PI / 2, Math.PI * 2);
  const posAttr = bodyGeo.attributes.position;
  const vertCount = posAttr.count;
  const basePos = new Float32Array(vertCount * 3);
  const vertDir = new Float32Array(vertCount * 3);
  const bellyMask = new Float32Array(vertCount);
  const disp = new Float32Array(vertCount * 3);
  const vel = new Float32Array(vertCount * 3);

  for (let i = 0; i < vertCount; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);
    const yn = y / 1.16;
    const lowerBulge = yn < 0 ? 1 + 0.1 * Math.sin(-yn * Math.PI) : 1 - 0.065 * yn * yn;
    x *= lowerBulge;
    z *= lowerBulge;
    y *= 1.11;
    if (y < -1.08) y = -1.08 + (y + 1.08) * 0.48;
    posAttr.setXYZ(i, x, y, z);
    basePos[i * 3] = x;
    basePos[i * 3 + 1] = y;
    basePos[i * 3 + 2] = z;

    const len = Math.max(0.001, Math.hypot(x, y, z));
    vertDir[i * 3] = x / len;
    vertDir[i * 3 + 1] = (y / len) * 0.35;
    vertDir[i * 3 + 2] = z / len;
    // Stronger puff around cheeks & tummy (-0.65..+0.45)
    bellyMask[i] = Math.max(0.15, Math.cos(Math.min(1, Math.abs(yn - 0.05) * 1.15) * (Math.PI * 0.5)));
  }
  bodyGeo.computeVertexNormals();
  bodyGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2.1);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: faceTex,
    roughness: 0.26,
    metalness: 0.02,
    clearcoat: 0.86,
    clearcoatRoughness: 0.14,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  squashGroup.add(bodyMesh);

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: EGGY_SKINS[initialSkin].body,
    roughness: 0.26,
    metalness: 0.02,
    clearcoat: 0.82,
    clearcoatRoughness: 0.15,
  });
  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: EGGY_SKINS[initialSkin].shoe,
    roughness: 0.34,
    metalness: 0.05,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
  });

  // Top cute antenna with bobbing ball
  const antennaPivot = new THREE.Group();
  antennaPivot.position.set(0, 1.24, 0.02);
  squashGroup.add(antennaPivot);

  const stemMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.34, 12), skinMat);
  stemMesh.position.y = 0.15;
  antennaPivot.add(stemMesh);

  const tipBall = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 14), skinMat);
  tipBall.position.set(0.04, 0.36, 0.04);
  antennaPivot.add(tipBall);

  // Stubby cute arms
  const armGeo = new THREE.CapsuleGeometry(0.18, 0.22, 8, 14);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-1.12, -0.1, 0.12);
  const leftArm = new THREE.Mesh(armGeo, skinMat);
  leftArm.position.set(-0.08, -0.06, 0);
  leftArm.rotation.z = 0.55;
  leftArmPivot.add(leftArm);
  squashGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(1.12, -0.1, 0.12);
  const rightArm = new THREE.Mesh(armGeo, skinMat);
  rightArm.position.set(0.08, -0.06, 0);
  rightArm.rotation.z = -0.55;
  rightArmPivot.add(rightArm);
  squashGroup.add(rightArmPivot);

  // Stubby cute shoes
  const shoeGeo = new THREE.CapsuleGeometry(0.22, 0.22, 8, 14);
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.rotation.x = Math.PI / 2;
  leftShoe.position.set(-0.44, -1.24, 0.14);
  squashGroup.add(leftShoe);

  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.rotation.x = Math.PI / 2;
  rightShoe.position.set(0.44, -1.24, 0.14);
  squashGroup.add(rightShoe);

  // =========================================================================
  // 3D EVOLUTION ACCESSORY 1 (Lv.2): Twin-Leaf Green Sprout (🌱) on Antenna!
  // =========================================================================
  const sproutGroup = new THREE.Group();
  sproutGroup.position.set(0.04, 0.50, 0.04);
  sproutGroup.visible = false;
  antennaPivot.add(sproutGroup);

  const sproutStemMat = new THREE.MeshPhysicalMaterial({
    color: '#37B24D', roughness: 0.28, clearcoat: 0.7,
  });
  const sproutLeafMat = new THREE.MeshPhysicalMaterial({
    color: '#51CF66', emissive: '#2B8A3E', emissiveIntensity: 0.1,
    roughness: 0.22, clearcoat: 0.85, clearcoatRoughness: 0.12,
  });
  const sproutShoot = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.042, 0.22, 10), sproutStemMat);
  sproutShoot.position.y = 0.09;
  sproutGroup.add(sproutShoot);

  const sproutLeafPivots = [];
  for (const side of [-1, 1]) {
    const lp = new THREE.Group();
    lp.position.set(side * 0.02, 0.18, 0.01);
    const leafGeo = new THREE.SphereGeometry(0.165, 14, 10);
    const leaf = new THREE.Mesh(leafGeo, sproutLeafMat);
    leaf.scale.set(1.28, 0.26, 0.68);
    leaf.position.set(side * 0.17, 0.05, 0.02);
    leaf.rotation.z = side * 0.36;
    leaf.rotation.y = -side * 0.16;
    lp.add(leaf);
    sproutGroup.add(lp);
    sproutLeafPivots.push({ pivot: lp, side });
  }

  // =========================================================================
  // 3D EVOLUTION ACCESSORY 2 (Lv.3): Glossy Cool Sunglasses (🕶️)
  // =========================================================================
  const sunglassesGroup = new THREE.Group();
  sunglassesGroup.visible = false;
  squashGroup.add(sunglassesGroup);

  const sgFrameMat = new THREE.MeshPhysicalMaterial({
    color: '#111827', roughness: 0.18, metalness: 0.3, clearcoat: 0.95,
  });
  const sgLensMat = new THREE.MeshPhysicalMaterial({
    color: '#060913', emissive: '#0EA5E9', emissiveIntensity: 0.08,
    roughness: 0.06, metalness: 0.55, clearcoat: 1.0, clearcoatRoughness: 0.04,
  });
  const sgGoldMat = new THREE.MeshStandardMaterial({
    color: '#FFD43B', emissive: '#D97706', emissiveIntensity: 0.2,
    roughness: 0.2, metalness: 0.75,
  });
  const sgGlintMat = new THREE.MeshBasicMaterial({
    color: '#E0F2FE', transparent: true, opacity: 0.75,
  });

  // Curved nose bridge arcing cleanly across Eggy's front
  const sgBridge = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.036, 10, 18, Math.PI * 0.75), sgGoldMat);
  sgBridge.position.set(0, 0.24, 1.15);
  sgBridge.rotation.z = Math.PI * 0.125;
  sunglassesGroup.add(sgBridge);

  for (const side of [-1, 1]) {
    const lensUnit = new THREE.Group();
    lensUnit.position.set(side * 0.51, 0.235, 1.04);
    lensUnit.rotation.y = side * 0.43;

    // Bold cool wayfarer outer rim
    const frameRim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.08), sgFrameMat);
    // Top brow bar accent
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.075, 0.10), sgFrameMat);
    topBar.position.set(0, 0.15, 0.01);
    // Glossy dark mirrored lens protruding slightly forward
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.25, 0.095), sgLensMat);
    lens.position.z = 0.01;
    // Crisp diagonal specular highlight strip
    const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.22), sgGlintMat);
    glint.position.set(-0.09, 0.01, 0.062);
    glint.rotation.z = -0.45;
    // Gold corner rivet
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), sgGoldMat);
    rivet.position.set(side * 0.24, 0.13, 0.055);

    lensUnit.add(frameRim, topBar, lens, glint, rivet);
    sunglassesGroup.add(lensUnit);

    // Side temple arm wrapping back toward ear
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 0.72), sgFrameMat);
    temple.position.set(side * 0.96, 0.24, 0.62);
    temple.rotation.y = side * 0.36;
    sunglassesGroup.add(temple);
  }

  // =========================================================================
  // 3D EVOLUTION ACCESSORY 3 (Lv.4): Neon Cyan-Pink Headphones (🎧)
  // =========================================================================
  const headphonesGroup = new THREE.Group();
  headphonesGroup.visible = false;
  squashGroup.add(headphonesGroup);

  const bandMat = new THREE.MeshPhysicalMaterial({ color: '#1E293B', roughness: 0.22, metalness: 0.38, clearcoat: 0.85 });
  const neonCyanMat = new THREE.MeshStandardMaterial({ color: '#22D3EE', emissive: '#06B6D4', emissiveIntensity: 1.05, roughness: 0.16 });
  const neonPinkMat = new THREE.MeshStandardMaterial({ color: '#FF4D94', emissive: '#EC4899', emissiveIntensity: 1.0, roughness: 0.18 });
  const padMat = new THREE.MeshStandardMaterial({ color: '#FFF0F6', roughness: 0.55 });

  const headband = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.095, 14, 32, Math.PI), bandMat);
  headband.position.set(0, 0.15, 0.02);
  headphonesGroup.add(headband);

  const headbandNeonTrim = new THREE.Mesh(new THREE.TorusGeometry(1.29, 0.036, 10, 32, Math.PI * 0.84), neonPinkMat);
  headbandNeonTrim.position.set(0, 0.15, 0.02);
  headbandNeonTrim.rotation.z = Math.PI * 0.08;
  headphonesGroup.add(headbandNeonTrim);

  for (const side of [-1, 1]) {
    const cup = new THREE.Group();
    cup.position.set(side * 1.24, 0.16, 0.02);
    cup.rotation.z = side * Math.PI / 2;
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.41, 0.24, 20), bandMat);
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.12, 20), padMat);
    cushion.position.y = -0.14;
    const cyanRing = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.048, 10, 22), neonCyanMat);
    cyanRing.rotation.x = Math.PI / 2;
    cyanRing.position.y = 0.13;
    const pinkCore = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 16), neonPinkMat);
    pinkCore.position.y = 0.125;
    cup.add(outer, cushion, cyanRing, pinkCore);
    headphonesGroup.add(cup);
  }

  // =========================================================================
  // 3D EVOLUTION ACCESSORY 4 (Lv.5): Cute Chubby White-Gold Mini Wings (🪽)
  // =========================================================================
  const wingsGroup = new THREE.Group();
  wingsGroup.visible = false;
  squashGroup.add(wingsGroup);

  const wingPearlMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF', emissive: '#FCE7F3', emissiveIntensity: 0.14,
    roughness: 0.2, metalness: 0.04, clearcoat: 0.9, clearcoatRoughness: 0.1,
  });
  const wingGoldMat = new THREE.MeshPhysicalMaterial({
    color: '#FFD43B', emissive: '#F59E0B', emissiveIntensity: 0.22,
    roughness: 0.2, metalness: 0.55, clearcoat: 0.85,
  });

  const wingPivots = [];
  for (const side of [-1, 1]) {
    const wp = new THREE.Group();
    wp.position.set(side * 1.05, 0.22, -0.06);
    wp.rotation.y = -side * 0.22;

    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), wingGoldMat);
    wp.add(joint);

    const featherSpecs = [
      { dy: 0.20, dx: 0.36, len: 0.44, r: 0.135, ang: 0.34 },
      { dy: 0.02, dx: 0.42, len: 0.50, r: 0.13, ang: 0.04 },
      { dy: -0.15, dx: 0.33, len: 0.38, r: 0.115, ang: -0.26 },
    ];
    for (const fs of featherSpecs) {
      const fMesh = new THREE.Mesh(new THREE.SphereGeometry(fs.r, 14, 10), wingPearlMat);
      fMesh.scale.set(fs.len / fs.r, 1.0, 0.58);
      fMesh.position.set(side * fs.dx, fs.dy, -0.02);
      fMesh.rotation.z = side * fs.ang;
      wp.add(fMesh);

      const tip = new THREE.Mesh(new THREE.SphereGeometry(fs.r * 0.48, 10, 8), wingGoldMat);
      tip.position.set(side * (fs.dx + fs.len * 0.78 * Math.cos(fs.ang)), fs.dy + fs.len * 0.78 * Math.sin(fs.ang), -0.01);
      wp.add(tip);
    }

    wingsGroup.add(wp);
    wingPivots.push({ pivot: wp, side });
  }

  // =========================================================================
  // 3D EVOLUTION ACCESSORY 5 (Lv.6): Jeweled Golden King Crown (👑)
  // =========================================================================
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 1.16, 0.04);
  crownGroup.rotation.x = 0.09;
  crownGroup.visible = false;
  squashGroup.add(crownGroup);

  const crownGoldMat = new THREE.MeshPhysicalMaterial({
    color: '#FFD43B', emissive: '#D97706', emissiveIntensity: 0.24,
    roughness: 0.16, metalness: 0.64, clearcoat: 0.95, clearcoatRoughness: 0.08,
    side: THREE.DoubleSide,
  });
  const crownVelvetMat = new THREE.MeshPhysicalMaterial({
    color: '#E11D48', emissive: '#881337', emissiveIntensity: 0.14,
    roughness: 0.55, clearcoat: 0.3,
  });
  const crownPearlMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFBEB', emissive: '#FEF08A', emissiveIntensity: 0.2,
    roughness: 0.15, clearcoat: 1.0,
  });
  const jewelColors = ['#FF2A55', '#38BDF8', '#34D399', '#A855F7', '#34D399', '#38BDF8'];

  const baseRim = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.058, 12, 28), crownGoldMat);
  baseRim.rotation.x = Math.PI / 2;
  crownGroup.add(baseRim);

  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.48, 0.26, 24), crownGoldMat);
  crownBand.position.y = 0.13;
  crownGroup.add(crownBand);

  const velvetDome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 12), crownVelvetMat);
  velvetDome.scale.set(1, 0.66, 1);
  velvetDome.position.y = 0.14;
  crownGroup.add(velvetDome);

  const spikeCount = 6;
  for (let i = 0; i < spikeCount; i++) {
    const ang = (i / spikeCount) * Math.PI * 2 + Math.PI * 0.5;
    const sr = 0.53;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.30, 10), crownGoldMat);
    spike.position.set(Math.cos(ang) * sr, 0.38, Math.sin(ang) * sr);
    spike.rotation.z = -Math.cos(ang) * 0.15;
    spike.rotation.x = Math.sin(ang) * 0.15;
    crownGroup.add(spike);

    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), crownPearlMat);
    pearl.position.set(Math.cos(ang) * (sr * 1.05), 0.54, Math.sin(ang) * (sr * 1.05));
    crownGroup.add(pearl);

    const jMat = new THREE.MeshPhysicalMaterial({
      color: jewelColors[i % jewelColors.length],
      emissive: jewelColors[i % jewelColors.length],
      emissiveIntensity: 0.36,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), jMat);
    jewel.position.set(Math.cos(ang) * 0.55, 0.13, Math.sin(ang) * 0.55);
    crownGroup.add(jewel);
  }

  // =========================================================================
  // FLOATING / ORBITING 3D STAR PARTICLES (Lv.5 Pastel Stars & Lv.6 Gold Stars)
  // =========================================================================
  const evoStarsGroup = new THREE.Group();
  evoStarsGroup.visible = false;
  eggyRoot.add(evoStarsGroup);

  const pastelStarPalette = ['#FF85B8', '#4CC9F0', '#FFD43B', '#8CE99A', '#E879F9', '#FDE047', '#38BDF8', '#FFD43B'];
  const evoStarItems = [];
  for (let i = 0; i < 8; i++) {
    const smat = new THREE.MeshStandardMaterial({
      color: pastelStarPalette[i],
      emissive: pastelStarPalette[i],
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.3,
    });
    const smesh = new THREE.Mesh(new THREE.OctahedronGeometry(i % 2 === 0 ? 0.12 : 0.09, 0), smat);
    evoStarsGroup.add(smesh);
    evoStarItems.push({
      mesh: smesh,
      mat: smat,
      baseColor: pastelStarPalette[i],
      phase: (i / 8) * Math.PI * 2,
      yOff: -0.45 + (i % 4) * 0.52,
      rad: 1.52 + (i % 3) * 0.18,
    });
  }

  // =========================================================================
  // 3D TOY: Crispy Rock-Candy Shell Shards
  // =========================================================================
  const shellGroup = new THREE.Group();
  squashGroup.add(shellGroup);
  const flyingShardsGroup = new THREE.Group();
  scene.add(flyingShardsGroup);

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: '#F59E0B',
    emissive: '#B45309',
    emissiveIntensity: 0.12,
    roughness: 0.10,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.70,
    side: THREE.DoubleSide,
  });

  const shellShards = [];
  const flyingShards = [];

  function buildCrispyShell() {
    clearShell();
    const ico = new THREE.IcosahedronGeometry(1, 0);
    const nonIdx = ico.toNonIndexed();
    const posA = nonIdx.attributes.position;
    const faceCount = Math.floor(posA.count / 3);
    const shellScale = 1.06;

    const toEggy = (v) => {
      const len = Math.max(0.0001, v.length());
      const nx = v.x / len;
      const ny = v.y / len;
      const nz = v.z / len;
      const lowerBulge = ny < 0 ? 1 + 0.1 * Math.sin(-ny * Math.PI) : 1 - 0.065 * ny * ny;
      let ex = nx * 1.16 * lowerBulge * shellScale;
      let ey = ny * 1.16 * 1.11 * shellScale;
      let ez = nz * 1.16 * lowerBulge * shellScale;
      if (ey < -1.08 * shellScale) ey = -1.08 * shellScale + (ey + 1.08 * shellScale) * 0.48;
      return new THREE.Vector3(ex, ey, ez);
    };

    for (let f = 0; f < faceCount; f++) {
      const a = new THREE.Vector3().fromBufferAttribute(posA, f * 3);
      const b = new THREE.Vector3().fromBufferAttribute(posA, f * 3 + 1);
      const c = new THREE.Vector3().fromBufferAttribute(posA, f * 3 + 2);
      const ab = a.clone().add(b).multiplyScalar(0.5);
      const bc = b.clone().add(c).multiplyScalar(0.5);
      const ca = c.clone().add(a).multiplyScalar(0.5);
      const centerDir = a.clone().add(b).add(c).normalize();
      if (centerDir.y < -0.78) continue;

      const subTris = [
        [a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca],
      ];
      const verts = [];
      const centroid = new THREE.Vector3();
      let vCount = 0;
      const mapped = [];
      for (const tri of subTris) {
        const mt = tri.map((pt) => toEggy(pt.clone().lerp(centerDir, 0.03)));
        mapped.push(mt);
        for (const p of mt) { centroid.add(p); vCount++; }
      }
      centroid.divideScalar(Math.max(1, vCount));
      for (const [p0, p1, p2] of mapped) {
        for (const p of [p0, p1, p2]) {
          verts.push(p.x - centroid.x, p.y - centroid.y, p.z - centroid.z);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.computeVertexNormals();
      const mat = shellMat.clone();
      mat.opacity = 0.72 + (f % 3) * 0.04;
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.copy(centroid);
      shellGroup.add(mesh);
      shellShards.push({ mesh, dir: centerDir, intact: true, pop: 0.01 });
    }
    ico.dispose();
    nonIdx.dispose();
  }

  function clearShell() {
    for (const s of shellShards) {
      shellGroup.remove(s.mesh);
      s.mesh.geometry.dispose();
      s.mesh.material.dispose();
    }
    shellShards.length = 0;
  }

  function crackShell(hitLocalVec, count = 6) {
    const alive = shellShards.filter((s) => s.intact);
    if (!alive.length) return { cracked: 0, remaining: 0 };
    if (hitLocalVec) {
      alive.sort((a, b) => a.mesh.position.distanceToSquared(hitLocalVec) - b.mesh.position.distanceToSquared(hitLocalVec));
    }
    const toBreak = alive.slice(0, Math.min(count, alive.length));
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    const worldScale = new THREE.Vector3();
    for (const s of toBreak) {
      s.intact = false;
      s.mesh.getWorldPosition(worldPos);
      s.mesh.getWorldQuaternion(worldQuat);
      s.mesh.getWorldScale(worldScale);
      shellGroup.remove(s.mesh);
      s.mesh.position.copy(worldPos);
      s.mesh.quaternion.copy(worldQuat);
      s.mesh.scale.copy(worldScale);
      flyingShardsGroup.add(s.mesh);
      const out = s.dir.clone().multiplyScalar(3.6 + Math.random() * 2.4);
      out.y += 1.8 + Math.random() * 1.5;
      flyingShards.push({
        mesh: s.mesh,
        vel: out,
        spin: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14),
        life: 0.95,
      });
    }
    const remaining = shellShards.filter((s) => s.intact).length;
    return { cracked: toBreak.length, remaining };
  }

  // =========================================================================
  // 3D TOY: Stylized 3D Salted Fish Slap Prop
  // =========================================================================
  const fishGroup = new THREE.Group();
  fishGroup.visible = false;
  scene.add(fishGroup);

  const fishBodyMat = new THREE.MeshPhysicalMaterial({ color: '#94A3B8', roughness: 0.3, metalness: 0.25, clearcoat: 0.6 });
  const fishBellyMat = new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.4 });
  const fishBody = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), fishBodyMat);
  fishBody.scale.set(2.1, 0.68, 0.38);
  const fishTail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.55, 6), fishBodyMat);
  fishTail.rotation.z = -Math.PI / 2;
  fishTail.position.set(1.05, 0, 0);
  fishTail.scale.set(1, 1, 0.35);
  const fishEye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), fishBellyMat);
  fishEye.position.set(-0.55, 0.08, 0.14);
  const fishPupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: '#0F172A' }));
  fishPupil.position.set(-0.58, 0.08, 0.21);
  fishGroup.add(fishBody, fishTail, fishEye, fishPupil);

  // Orbiting 3D dizzy stars halo!
  const dizzyHalo = new THREE.Group();
  dizzyHalo.position.set(0, 1.55, 0);
  dizzyHalo.visible = false;
  eggyRoot.add(dizzyHalo);
  const starMat = new THREE.MeshBasicMaterial({ color: '#FFD43B' });
  const starMeshes = [];
  for (let i = 0; i < 4; i++) {
    const sm = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), starMat);
    dizzyHalo.add(sm);
    starMeshes.push(sm);
  }

  // =========================================================================
  // Runtime Evolution, Morph & Physics State
  // =========================================================================
  let currentSkin = EGGY_SKINS[initialSkin] || EGGY_SKINS.yellow;
  let currentExpr = 'happy';
  let exprTimer = 0;
  let blinkTimer = 2.4;
  let dizzyTimer = 0;
  let fishAnim = 0;
  let fishHitDone = false;
  let onFishImpact = null;

  // 6-Stage Evolution state (starts as Lv.1 palm-sized baby 0.56x!)
  let growthXP = 0;
  let evoStage = 1;
  let continuousBaseScale = EVO_FORMS[0].scale; // 0.56
  let accessoryPop = 1;

  // 3D Body-Proportion Morph state
  let morphIdx = 0;
  let morphSX = 1, morphSY = 1, morphSZ = 1;
  let morphRoundness = 0;
  let pumpPuffTimer = 0;
  let lastAppliedPuff = 0;

  // Camera framing parameters
  let viewW = 390;
  let viewH = 844;
  let hudTopFrac = 0.11;
  let hudBotFrac = 0.16;
  let targetCamZ = 11.4;
  let targetLookY = 0.36;
  let curCamZ = 11.4;
  let curLookY = 0.36;

  // Whole-body spring physics
  const pos = new THREE.Vector3(0, 0, 0);
  const linVel = new THREE.Vector3(0, 0, 0);
  const targetPos = new THREE.Vector3(0, 0, 0);
  let rotY = 0;
  let rotVelY = 0;
  let rotZ = 0;
  let scaleX = 0.56, scaleY = 0.56, scaleZ = 0.56;
  let scaleVelX = 0, scaleVelY = 0, scaleVelZ = 0;
  let targetScaleX = 1, targetScaleY = 1, targetScaleZ = 1;
  let antennaTiltX = 0, antennaTiltZ = 0;
  let isHolding = false;
  let isDragging = false;
  let holdTime = 0;
  let vertEnergy = 0;
  let beatTime = 0;
  let wingFlutterBoost = 0;
  let t = 0;

  function applyFaceTexture() {
    faceCtx.setTransform(2, 0, 0, 2, 0, 0);
    paintEggyFace(faceCtx, 512, 256, currentSkin, currentExpr, evoStage);
    faceTex.needsUpdate = true;
  }

  function syncEvoVisuals(pop = false) {
    sproutGroup.visible = (evoStage === 2);
    sunglassesGroup.visible = (evoStage === 3);
    headphonesGroup.visible = (evoStage === 4);
    wingsGroup.visible = (evoStage === 5);
    crownGroup.visible = (evoStage === 6);
    antennaPivot.visible = (evoStage < 6);
    evoStarsGroup.visible = (evoStage >= 5);

    if (pop) accessoryPop = 0.05;

    // Reset disco lights unless Lv.4 or Lv.5
    if (evoStage !== 4) {
      for (const l of discoLights) l.intensity = 0;
    }

    // Material & studio sheen per evolution form
    if (evoStage === 6) {
      // Lv.6 Golden Behemoth: warm golden jelly sheen!
      bodyMat.emissive.set('#F59E0B');
      bodyMat.emissiveIntensity = 0.24;
      bodyMat.roughness = 0.13;
      bodyMat.metalness = 0.16;
      bodyMat.clearcoat = 1.0;
      bodyMat.clearcoatRoughness = 0.05;
      skinMat.emissive.set('#F59E0B');
      skinMat.emissiveIntensity = 0.20;
      skinMat.roughness = 0.14;
      skinMat.metalness = 0.15;
      rimLight.color.set('#FDE047');
      rimLight.intensity = 3.8;
      bgColor.set(currentSkin.bgBot);
      for (let i = 0; i < evoStarItems.length; i++) {
        const col = i % 2 === 0 ? '#FFD43B' : '#FEF08A';
        evoStarItems[i].mat.color.set(col);
        evoStarItems[i].mat.emissive.set('#F59E0B');
        evoStarItems[i].mesh.visible = true;
      }
    } else if (evoStage === 5) {
      // Lv.5 Angel Rainbow Eggy: shimmering pastel emissive rim + pastel stars!
      bodyMat.emissive.set('#F472B6');
      bodyMat.emissiveIntensity = 0.13;
      bodyMat.roughness = 0.16;
      bodyMat.metalness = 0.05;
      bodyMat.clearcoat = 1.0;
      bodyMat.clearcoatRoughness = 0.06;
      skinMat.emissive.set('#C084FC');
      skinMat.emissiveIntensity = 0.11;
      skinMat.roughness = 0.18;
      skinMat.metalness = 0.04;
      rimLight.intensity = 3.4;
      bgColor.set(currentSkin.bgBot);
      for (let i = 0; i < evoStarItems.length; i++) {
        const col = evoStarItems[i].baseColor;
        evoStarItems[i].mat.color.set(col);
        evoStarItems[i].mat.emissive.set(col);
        evoStarItems[i].mesh.visible = i < 6;
      }
    } else if (evoStage === 4) {
      // Lv.4 Electro Jelly Party King: candy-glossy specular jelly coat!
      bodyMat.emissive.set('#0EA5E9');
      bodyMat.emissiveIntensity = 0.08;
      bodyMat.roughness = 0.14;
      bodyMat.metalness = 0.06;
      bodyMat.clearcoat = 1.0;
      bodyMat.clearcoatRoughness = 0.04;
      skinMat.emissive.set('#0EA5E9');
      skinMat.emissiveIntensity = 0.06;
      skinMat.roughness = 0.16;
      skinMat.metalness = 0.05;
      rimLight.color.set('#38BDF8');
      rimLight.intensity = 3.2;
      bgColor.set(currentSkin.bgBot);
    } else {
      bodyMat.emissive.set('#000000');
      bodyMat.emissiveIntensity = 0;
      bodyMat.roughness = 0.25;
      bodyMat.metalness = 0.02;
      bodyMat.clearcoat = 0.88;
      bodyMat.clearcoatRoughness = 0.13;
      skinMat.emissive.set('#000000');
      skinMat.emissiveIntensity = 0;
      skinMat.roughness = 0.26;
      skinMat.metalness = 0.02;
      rimLight.color.set(currentSkin.rim);
      rimLight.intensity = 2.5;
      bgColor.set(currentSkin.bgBot);
    }
    applyFaceTexture();
    recomputeCameraTargets();
  }

  function setGrowthXP(nextXP, opts = {}) {
    const prevStage = evoStage;
    growthXP = Math.max(0, nextXP);
    continuousBaseScale = computeContinuousScale(growthXP);
    const computedStage = stageFromXP(growthXP);

    if (opts.pulse !== false) {
      scaleVelX += 1.65;
      scaleVelY += 1.95;
      scaleVelZ += 1.65;
    }

    if (computedStage !== prevStage) {
      evoStage = computedStage;
      syncEvoVisuals(true);
      if (computedStage > prevStage) {
        scaleVelX += 3.2;
        scaleVelY += 4.0;
        scaleVelZ += 3.2;
        linVel.y = Math.max(linVel.y, 3.2);
        wingFlutterBoost = 1.0;
        setExpression('wink', 1.1);
      }
      return { evolved: computedStage > prevStage, prevStage, stage: evoStage };
    }
    recomputeCameraTargets();
    return { evolved: false, prevStage, stage: evoStage };
  }

  function setEvoStage(stage, snapScale = false) {
    const idx = Math.max(0, Math.min(EVO_FORMS.length - 1, stage - 1));
    const spec = EVO_FORMS[idx];
    growthXP = spec.xp;
    evoStage = spec.stage;
    continuousBaseScale = spec.scale;
    syncEvoVisuals(true);
    if (snapScale) {
      scaleX = continuousBaseScale * morphSX;
      scaleY = continuousBaseScale * morphSY;
      scaleZ = continuousBaseScale * morphSZ;
      scaleVelX = scaleVelY = scaleVelZ = 0;
      curCamZ = targetCamZ;
      curLookY = targetLookY;
      camera.position.set(0, curLookY + 0.22, curCamZ);
      camera.lookAt(0, curLookY, 0);
    } else {
      scaleVelX += 2.6;
      scaleVelY += 3.0;
      scaleVelZ += 2.6;
      linVel.y = Math.max(linVel.y, 2.4);
    }
    return spec;
  }

  function cycleMorphMode() {
    morphIdx = (morphIdx + 1) % MORPH_MODES.length;
    const m = MORPH_MODES[morphIdx];
    // Give energetic spring kick toward the new body shape!
    if (m.id === 'flat') {
      scaleVelX += 4.2;
      scaleVelY -= 4.4;
      scaleVelZ += 4.2;
      setExpression('squished', 0.75);
    } else if (m.id === 'tall') {
      scaleVelX -= 3.2;
      scaleVelY += 4.8;
      scaleVelZ -= 3.2;
      linVel.y = Math.max(linVel.y, 2.8);
      setExpression('surprised', 0.75);
    } else if (m.id === 'ball') {
      scaleVelX += 3.8;
      scaleVelY += 1.8;
      scaleVelZ += 3.8;
      pumpPuffTimer = 0.65;
      setExpression('wink', 0.8);
    } else {
      scaleVelX += 2.4;
      scaleVelY += 2.4;
      scaleVelZ += 2.4;
      setExpression('happy', 0.5);
    }
    vertEnergy = Math.max(vertEnergy, 0.25);
    recomputeCameraTargets();
    return m;
  }

  function resetMorphMode() {
    morphIdx = 0;
    morphSX = 1;
    morphSY = 1;
    morphSZ = 1;
    morphRoundness = 0;
    pumpPuffTimer = 0;
    recomputeCameraTargets();
  }

  function triggerPumpInflate() {
    pumpPuffTimer = 0.78;
    vertEnergy = Math.max(vertEnergy, 0.5);
    scaleVelX += 3.6;
    scaleVelY += 3.2;
    scaleVelZ += 3.6;
    linVel.y = Math.max(linVel.y, 2.7);
    wingFlutterBoost = 1.0;
    setExpression('surprised', 0.72);
  }

  function setSkin(skinId) {
    currentSkin = EGGY_SKINS[skinId] || EGGY_SKINS.yellow;
    skinMat.color.set(currentSkin.body);
    shoeMat.color.set(currentSkin.shoe);
    syncEvoVisuals(false);
    scaleVelX += 2.2 * continuousBaseScale;
    scaleVelY -= 1.8 * continuousBaseScale;
    scaleVelZ += 2.2 * continuousBaseScale;
  }

  function setExpression(expr, duration = 0.7) {
    if (currentExpr !== expr) {
      currentExpr = expr;
      applyFaceTexture();
    }
    exprTimer = duration;
  }

  function pokeAt(hitLocalPos, strength = 0.42, opts = {}) {
    const isMicro = Boolean(opts.micro);
    const hx = hitLocalPos.x;
    const hy = hitLocalPos.y;
    const hz = hitLocalPos.z;
    const invLen = 1 / Math.max(0.001, Math.hypot(hx, hy, hz));
    const nx = hx * invLen;
    const ny = hy * invLen;
    const nz = hz * invLen;

    const radiusSq = isMicro ? 0.56 : 0.86;
    const coreWidth = isMicro ? 0.09 : 0.14;
    const rimRadius = isMicro ? 0.42 : 0.56;

    for (let i = 0; i < vertCount; i++) {
      const i3 = i * 3;
      const dx = basePos[i3] - hx;
      const dy = basePos[i3 + 1] - hy;
      const dz = basePos[i3 + 2] - hz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < radiusSq) {
        const core = Math.exp(-d2 / coreWidth);
        const rim = Math.exp(-Math.pow(Math.sqrt(d2) - rimRadius, 2) / 0.045) * (isMicro ? 0.3 : 0.22);
        const impulse = (-core * strength + rim * strength) * 18;
        vel[i3] += nx * impulse;
        vel[i3 + 1] += ny * impulse;
        vel[i3 + 2] += nz * impulse;
      }
    }
    vertEnergy = 1.0;
    wingFlutterBoost = Math.max(wingFlutterBoost, isMicro ? 0.45 : 0.9);

    const mId = MORPH_MODES[morphIdx].id;
    const morphBounce = mId === 'normal' ? 1.0 : 1.35;

    if (isMicro) {
      scaleVelX += 0.55 * morphBounce;
      scaleVelY -= 0.46 * morphBounce;
      scaleVelZ += 0.55 * morphBounce;
      rotVelY += hx * 0.44;
      if (dizzyTimer <= 0) setExpression('wink', 0.32);
    } else {
      scaleVelX += 1.85 * morphBounce;
      scaleVelY -= 1.65 * morphBounce;
      scaleVelZ += 1.85 * morphBounce;
      rotVelY += hx * (mId === 'tall' ? 3.0 : 2.2);
      setExpression('surprised', 0.65);
    }
  }

  function triggerFishSlap(impactCb) {
    fishAnim = 0.60;
    fishHitDone = false;
    onFishImpact = impactCb || null;
    fishGroup.visible = true;
  }

  function setHoldSquash(active, hTime = 0) {
    isHolding = active;
    holdTime = hTime;
    if (active) {
      const p = Math.min(1, hTime / 0.65);
      targetScaleY = 1 - p * 0.56;
      const bulge = 1 + p * 0.46;
      targetScaleX = bulge;
      targetScaleZ = bulge;
      if (p > 0.15) setExpression('squished', 0.25);
    } else {
      targetScaleX = 1;
      targetScaleY = 1;
      targetScaleZ = 1;
    }
  }

  function releaseBounce(hTime) {
    const p = Math.min(1, hTime / 0.65);
    isHolding = false;
    targetScaleX = 1;
    targetScaleY = 1;
    targetScaleZ = 1;
    linVel.y = 4.4 + p * 4.0;
    scaleVelY += 4.8 + p * 3.5;
    scaleVelX -= 3.0;
    scaleVelZ -= 3.0;
    wingFlutterBoost = 1.0;
    setExpression('wink', 0.75);
  }

  function setDragPull(dxWorld, dyWorld) {
    isDragging = true;
    targetPos.set(
      Math.max(-1.65, Math.min(1.65, dxWorld)),
      Math.max(-0.9, Math.min(1.45, dyWorld)),
      0
    );
    const stretch = Math.min(0.42, Math.hypot(dxWorld, dyWorld) * 0.22);
    const ang = Math.atan2(dyWorld, dxWorld);
    targetScaleX = 1 + Math.abs(Math.cos(ang)) * stretch - Math.abs(Math.sin(ang)) * stretch * 0.35;
    targetScaleY = 1 + Math.abs(Math.sin(ang)) * stretch - Math.abs(Math.cos(ang)) * stretch * 0.35;
    targetScaleZ = 1 - stretch * 0.28;
    setExpression('surprised', 0.25);
  }

  function fling(vxWorld, vyWorld) {
    isDragging = false;
    targetPos.set(0, 0, 0);
    targetScaleX = 1;
    targetScaleY = 1;
    targetScaleZ = 1;
    linVel.set(
      Math.max(-11, Math.min(11, vxWorld)),
      Math.max(-10, Math.min(11, vyWorld)),
      0
    );
    rotVelY += vxWorld * 0.7;
  }

  function raycastBody(ndcX, ndcY) {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
    const bodyHits = raycaster.intersectObject(bodyMesh, false);
    if (bodyHits.length > 0) {
      const localPt = bodyMesh.worldToLocal(bodyHits[0].point.clone());
      return { hit: true, localPt, worldPt: bodyHits[0].point };
    }
    const accHits = raycaster.intersectObject(squashGroup, true);
    if (accHits.length > 0) {
      const localPt = bodyMesh.worldToLocal(accHits[0].point.clone());
      localPt.clampLength(0.2, 1.18);
      return { hit: true, localPt, worldPt: accHits[0].point };
    }
    return { hit: false, localPt: null, worldPt: null };
  }

  function projectEggyScreen(w = viewW, h = viewH) {
    const center = new THREE.Vector3(
      eggyRoot.position.x,
      eggyRoot.position.y + 0.12 * scaleY,
      eggyRoot.position.z
    );
    const topPt = new THREE.Vector3(
      eggyRoot.position.x,
      eggyRoot.position.y + 1.32 * scaleY,
      eggyRoot.position.z
    );
    center.project(camera);
    topPt.project(camera);
    const sx = (center.x * 0.5 + 0.5) * w;
    const sy = (-center.y * 0.5 + 0.5) * h;
    const topSy = (-topPt.y * 0.5 + 0.5) * h;
    const radiusPx = Math.max(46, Math.abs(sy - topSy));
    return { x: sx, y: sy, topY: topSy, r: radiusPx };
  }

  function recomputeCameraTargets() {
    const aspect = viewW / Math.max(1, viewH);
    const clearFrac = Math.max(0.46, 1 - hudTopFrac - hudBotFrac);
    const m = MORPH_MODES[morphIdx];

    // Frame up to Lv.6 (1.40x) + 3D Golden Crown (+2.98 world Y) and podium (-1.92 world Y)
    // Plus extra headroom if Tall Bean morph is active at large stages!
    const worldMinY = -1.92;
    const extraTall = m.id === 'tall' ? Math.max(0, continuousBaseScale - 0.95) * 1.85 : 0;
    const worldMaxY = 3.06 + extraTall;
    const spanY = worldMaxY - worldMinY;

    const extraWide = m.id === 'flat' ? Math.max(0, continuousBaseScale - 0.95) * 0.55 : 0;
    const worldHalfW = 1.98 + extraWide;

    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const zForHeight = (spanY / clearFrac) / (2 * tanHalf);
    const zForWidth = worldHalfW / (tanHalf * Math.max(0.36, aspect));
    const fullCamZ = Math.max(zForHeight, zForWidth);

    // Smoothly interpolate vertical framing by continuousBaseScale (0.56 -> 1.40)
    // so Lv.1 (0.56x) Eggy + podium sit comfortably near visual center (~52%–54% height)
    // while Lv.6 (1.40x) Golden Crown still never touches top HUD or bottom palette!
    const scaleFrac = Math.max(0, Math.min(1, (continuousBaseScale - 0.56) / (1.40 - 0.56)));
    targetCamZ = fullCamZ * (0.91 + 0.09 * scaleFrac);

    const totalVisH = 2 * tanHalf * targetCamZ;
    const clearMidNdcY = hudBotFrac - hudTopFrac;
    const lv6MidY = (worldMinY + worldMaxY) * 0.5;
    const lv1MorphShift = m.id === 'tall' ? 0.14 : m.id === 'flat' ? -0.08 : 0;
    const lv1MidY = -0.44 + lv1MorphShift;
    const midWorldY = lv1MidY + (lv6MidY - lv1MidY) * scaleFrac;
    targetLookY = midWorldY - clearMidNdcY * (totalVisH * 0.5);
  }

  function resize(w, h, margins) {
    viewW = Math.max(1, w);
    viewH = Math.max(1, h);
    if (margins) {
      if (margins.topPx != null) hudTopFrac = Math.min(0.30, Math.max(0.06, margins.topPx / viewH));
      if (margins.bottomPx != null) hudBotFrac = Math.min(0.34, Math.max(0.10, margins.bottomPx / viewH));
    }
    camera.aspect = viewW / viewH;
    recomputeCameraTargets();
    curCamZ = targetCamZ;
    curLookY = targetLookY;
    camera.position.set(0, curLookY + 0.22, curCamZ);
    camera.lookAt(0, curLookY, 0);
    camera.updateProjectionMatrix();
  }

  function update(dt, wallCb) {
    t += dt;
    if (wingFlutterBoost > 0) wingFlutterBoost = Math.max(0, wingFlutterBoost - dt * 1.8);

    // Smooth camera framing interpolation when morphing tall/flat
    if (Math.abs(curCamZ - targetCamZ) > 0.002 || Math.abs(curLookY - targetLookY) > 0.002) {
      curCamZ += (targetCamZ - curCamZ) * Math.min(1, dt * 8);
      curLookY += (targetLookY - curLookY) * Math.min(1, dt * 8);
      camera.position.set(0, curLookY + 0.22, curCamZ);
      camera.lookAt(0, curLookY, 0);
    }

    // Pop-in animation for newly unlocked 3D evolution accessories
    if (accessoryPop < 1) {
      accessoryPop = Math.min(1, accessoryPop + dt * 5.2);
      const ease = 1 + Math.sin(accessoryPop * Math.PI) * 0.24 * (1 - accessoryPop * 0.5);
      const sc = Math.max(0.08, accessoryPop * ease);
      if (sproutGroup.visible) sproutGroup.scale.setScalar(sc);
      if (sunglassesGroup.visible) sunglassesGroup.scale.setScalar(sc);
      if (headphonesGroup.visible) headphonesGroup.scale.setScalar(sc);
      if (wingsGroup.visible) wingsGroup.scale.setScalar(sc);
      if (crownGroup.visible) crownGroup.scale.setScalar(sc);
    } else {
      sproutGroup.scale.setScalar(1);
      sunglassesGroup.scale.setScalar(1);
      headphonesGroup.scale.setScalar(1);
      wingsGroup.scale.setScalar(1);
      crownGroup.scale.setScalar(1);
    }

    // Lv.2 Sprout twin-leaf gentle breeze sway
    if (sproutGroup.visible) {
      for (const lp of sproutLeafPivots) {
        lp.pivot.rotation.z = lp.side * (Math.sin(t * 5.4 + lp.side) * 0.14);
      }
    }

    // Lv.5 Angel Wings flapping + pastel rainbow rim shimmer
    if (evoStage === 5) {
      const flapFreq = 7.2 + wingFlutterBoost * 11.0;
      const flapAmp = 0.28 + wingFlutterBoost * 0.25;
      for (const wp of wingPivots) {
        wp.pivot.rotation.y = -wp.side * (0.24 + Math.sin(t * flapFreq) * flapAmp);
        wp.pivot.rotation.z = wp.side * (Math.cos(t * flapFreq) * 0.12);
      }
      rimLight.color.setHSL((t * 0.22) % 1, 0.85, 0.72);
    }

    // Lv.6 Golden sheen pulse & crown subtle gleam
    if (evoStage === 6) {
      const pulse = 0.22 + Math.sin(t * 5.5) * 0.05;
      bodyMat.emissiveIntensity = pulse;
      skinMat.emissiveIntensity = pulse * 0.82;
    }

    // Lv.5 & Lv.6 Orbiting 3D Stars around Eggy
    if (evoStarsGroup.visible) {
      const starScale = continuousBaseScale;
      const orbitSpeed = evoStage === 6 ? 1.55 : 1.05;
      for (let i = 0; i < evoStarItems.length; i++) {
        const st = evoStarItems[i];
        if (!st.mesh.visible) continue;
        const a = st.phase + t * orbitSpeed;
        const r = st.rad * starScale;
        const y = (st.yOff + 0.18 + Math.sin(t * 3.4 + i) * 0.18) * starScale;
        st.mesh.position.set(Math.cos(a) * r, y, Math.sin(a) * r * 0.72);
        st.mesh.rotation.y += dt * 3.2;
        st.mesh.rotation.x += dt * 2.1;
        const sPulse = (0.78 + Math.sin(t * 5 + i) * 0.2) * (0.72 + starScale * 0.28);
        st.mesh.scale.setScalar(sPulse);
      }
    }

    // Expression & natural blinking
    if (dizzyTimer > 0) {
      dizzyTimer -= dt;
      dizzyHalo.visible = true;
      dizzyHalo.position.y = (evoStage === 6 ? 1.82 : 1.56) * scaleY;
      dizzyHalo.rotation.y += dt * 5.4;
      for (let i = 0; i < starMeshes.length; i++) {
        const a = (i / starMeshes.length) * Math.PI * 2;
        const hr = 0.85 * Math.max(0.75, scaleX);
        starMeshes[i].position.set(Math.cos(a) * hr, Math.sin(t * 7 + i) * 0.1, Math.sin(a) * hr);
        starMeshes[i].rotation.y += dt * 4;
      }
      if (dizzyTimer <= 0) {
        dizzyHalo.visible = false;
        setExpression('happy', 0);
      }
    } else if (exprTimer > 0) {
      exprTimer -= dt;
      if (exprTimer <= 0) {
        currentExpr = evoStage === 4 ? 'wink' : 'happy';
        applyFaceTexture();
      }
    } else {
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        if (currentExpr === 'happy') {
          currentExpr = 'blink';
          applyFaceTexture();
          blinkTimer = 0.13;
        } else {
          currentExpr = 'happy';
          applyFaceTexture();
          blinkTimer = 2.4 + Math.random() * 2.2;
        }
      }
    }

    // Whole-body spring + viewport wall-bounce physics
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const visHalfW = tanHalf * curCamZ * camera.aspect;
    const wallX = Math.max(0.38, visHalfW - 1.18 * continuousBaseScale * morphSX);
    const wallTop = Math.max(0.45, 2.05 - continuousBaseScale * 0.85);
    const wallBot = -0.24;

    if (isDragging) {
      pos.lerp(targetPos, Math.min(1, dt * 18));
      linVel.multiplyScalar(0.5);
    } else {
      if (pos.y > 0.02 || linVel.y > 0) {
        linVel.y -= 17.5 * dt;
      }
      linVel.x += -pos.x * 16.0 * dt;
      linVel.y += -pos.y * 10.5 * dt;
      linVel.multiplyScalar(Math.exp(-dt * 2.4));
      pos.addScaledVector(linVel, dt);

      if (pos.x < -wallX) {
        pos.x = -wallX;
        const speed = Math.abs(linVel.x);
        linVel.x = speed * 0.72;
        if (speed > 2.2) {
          scaleVelX -= 3.6;
          scaleVelY += 2.8;
          pokeAt(new THREE.Vector3(-1.1, 0, 0.2), 0.36);
          if (speed > 5.5) { dizzyTimer = 1.4; setExpression('dizzy', 1.4); }
          wallCb?.('left', speed);
        }
      } else if (pos.x > wallX) {
        pos.x = wallX;
        const speed = Math.abs(linVel.x);
        linVel.x = -speed * 0.72;
        if (speed > 2.2) {
          scaleVelX -= 3.6;
          scaleVelY += 2.8;
          pokeAt(new THREE.Vector3(1.1, 0, 0.2), 0.36);
          if (speed > 5.5) { dizzyTimer = 1.4; setExpression('dizzy', 1.4); }
          wallCb?.('right', speed);
        }
      }
      if (pos.y > wallTop) {
        pos.y = wallTop;
        const speed = Math.abs(linVel.y);
        linVel.y = -speed * 0.62;
        if (speed > 2.2) {
          scaleVelY -= 3.6;
          scaleVelX += 2.8;
          scaleVelZ += 2.8;
          wallCb?.('top', speed);
        }
      } else if (pos.y < wallBot) {
        pos.y = wallBot;
        const speed = Math.abs(linVel.y);
        linVel.y = speed * 0.56;
        if (speed > 2.2) {
          scaleVelY -= Math.min(4.8, speed * 0.65);
          scaleVelX += Math.min(3.8, speed * 0.48);
          scaleVelZ += Math.min(3.8, speed * 0.48);
          wallCb?.('bottom', speed);
        }
      }
    }

    // Rotation return spring
    rotY += rotVelY * dt;
    rotVelY *= Math.exp(-dt * 4.2);
    if (Math.abs(rotVelY) < 1.2) {
      const grooveTwist = evoStage === 3 ? Math.sin(t * 5.2) * 0.14 : evoStage === 4 ? Math.sin(t * 6.7) * 0.18 : 0;
      const nearest = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2 + grooveTwist;
      rotY += (nearest - rotY) * Math.min(1, dt * 6.5);
    }

    // Form-specific rhythmic idle motion
    let formLiftY = 0;
    let formTiltZ = 0;
    if (evoStage === 3) {
      // Lv.3 Sunglasses Boss: swaggy rhythmic bounce & cool shoulder sway!
      const sb = t * 5.2;
      formLiftY = Math.abs(Math.sin(sb)) * 0.09;
      formTiltZ = Math.sin(sb) * 0.08;
    } else if (evoStage === 4) {
      // Lv.4 Electro Party King: 128 BPM neon dance bounce!
      beatTime += dt * (128 / 60) * Math.PI * 2;
      const beat = Math.abs(Math.sin(beatTime * 0.5));
      formLiftY = beat * 0.16;
      formTiltZ = Math.sin(beatTime * 0.5) * 0.11;
      for (let i = 0; i < discoLights.length; i++) {
        const a = t * 2.4 + i * ((Math.PI * 2) / 3);
        discoLights[i].position.set(Math.cos(a) * 3.8, 1.8 + Math.sin(t * 3 + i) * 0.9, Math.sin(a) * 3.2 + 1.5);
        discoLights[i].intensity = 2.6 + Math.sin(beatTime + i) * 1.1;
      }
    } else if (evoStage === 5) {
      // Lv.5 Angel Wings: buoyant floaty hover!
      formLiftY = 0.08 + Math.sin(t * 3.8) * 0.07;
      formTiltZ = Math.sin(t * 2.8) * 0.05;
    } else if (evoStage === 6) {
      // Lv.6 Golden Behemoth: royal bouncy presence!
      formLiftY = Math.abs(Math.sin(t * 3.6)) * 0.08;
      formTiltZ = Math.sin(t * 2.6) * 0.04;
    }

    // Smoothly interpolate body-proportion morph multipliers
    const curMorph = MORPH_MODES[morphIdx];
    const effMorphSY = (curMorph.id === 'tall' && continuousBaseScale > 1.25) ? 1.24 : curMorph.sy;
    morphSX += (curMorph.sx - morphSX) * Math.min(1, dt * 11);
    morphSY += (effMorphSY - morphSY) * Math.min(1, dt * 11);
    morphSZ += (curMorph.sz - morphSZ) * Math.min(1, dt * 11);
    morphRoundness += (curMorph.roundness - morphRoundness) * Math.min(1, dt * 9);

    // Squash & stretch spring-damper around (continuousBaseScale * morphScale)
    const kS = curMorph.id === 'normal' ? 140 : 118;
    const cS = curMorph.id === 'normal' ? 10.5 : 8.4;
    let tx = targetScaleX * continuousBaseScale * morphSX;
    let ty = targetScaleY * continuousBaseScale * morphSY;
    let tz = targetScaleZ * continuousBaseScale * morphSZ;

    if (growthXP > MAX_EVO_XP) {
      // Overcharge trembling excitement near burst!
      const overFrac = Math.min(1, (growthXP - MAX_EVO_XP) / (OVERCHARGE_XP - MAX_EVO_XP));
      const ovWob = Math.sin(t * 32) * 0.03 * overFrac;
      tx += ovWob;
      ty -= ovWob * 0.7;
      tz += ovWob;
    }

    if (isHolding && holdTime > 0.2) {
      const wob = Math.sin(t * 48) * 0.025 * Math.min(1, holdTime) * continuousBaseScale;
      tx += wob;
      ty -= wob * 0.6;
      tz += wob;
    } else if (!isDragging) {
      const breathAmp = curMorph.id === 'normal' ? 0.022 : 0.034;
      const breath = Math.sin(t * 3.1) * breathAmp * continuousBaseScale;
      ty += breath;
      tx -= breath * 0.5;
      tz -= breath * 0.5;
    }

    scaleVelX += ((tx - scaleX) * kS - scaleVelX * cS) * dt;
    scaleVelY += ((ty - scaleY) * kS - scaleVelY * cS) * dt;
    scaleVelZ += ((tz - scaleZ) * kS - scaleVelZ * cS) * dt;
    scaleX = Math.max(0.24, Math.min(2.35, scaleX + scaleVelX * dt));
    scaleY = Math.max(0.24, Math.min(2.35, scaleY + scaleVelY * dt));
    scaleZ = Math.max(0.24, Math.min(2.35, scaleZ + scaleVelZ * dt));

    // Anchor Eggy's shoes squarely on the podium surface at EVERY scale from 0.56x to 1.40x+!
    const groundOffset = FLOOR_Y + SHOE_BOTTOM_LOCAL * scaleY;
    eggyRoot.position.set(pos.x, pos.y + groundOffset + formLiftY, pos.z);
    eggyRoot.rotation.y = rotY;
    const tallSway = curMorph.id === 'tall' ? Math.sin(t * 6.2) * 0.055 : 0;
    rotZ += (formTiltZ + tallSway - linVel.x * 0.045 - rotZ) * Math.min(1, dt * 10);
    eggyRoot.rotation.z = rotZ;
    squashGroup.scale.set(scaleX, scaleY, scaleZ);

    // Secondary motion: floppy antenna & cheerful arm waves
    antennaTiltZ += ((-linVel.x * 0.14 - rotZ * 1.8 + Math.sin(t * 3.6) * 0.09) - antennaTiltZ) * Math.min(1, dt * 12);
    antennaTiltX += ((scaleVelY * 0.07 + Math.cos(t * 2.8) * 0.06) - antennaTiltX) * Math.min(1, dt * 12);
    antennaPivot.rotation.set(antennaTiltX, 0, antennaTiltZ);

    let armWave = Math.sin(t * 2.8) * 0.14 + Math.max(0, linVel.y * 0.1);
    if (evoStage === 4) {
      // Lv.4 Electro Jelly Party King dancing arm wave!
      armWave = 0.28 + Math.sin(beatTime) * 0.58;
      leftArmPivot.rotation.set(Math.cos(beatTime * 0.5) * 0.25, 0, -armWave);
      rightArmPivot.rotation.set(-Math.cos(beatTime * 0.5) * 0.25, 0, 0.28 + Math.sin(beatTime + 0.8) * 0.58);
    } else if (evoStage === 6) {
      armWave = 0.26 + Math.sin(t * 4.5) * 0.22;
      leftArmPivot.rotation.set(0, 0, -armWave);
      rightArmPivot.rotation.set(0, 0, armWave);
    } else {
      leftArmPivot.rotation.set(0, 0, -armWave);
      rightArmPivot.rotation.set(0, 0, armWave);
    }

    // Ground shadow tracks Eggy X, current growth scale, and elevation
    const lift = Math.max(0, pos.y + formLiftY);
    const shScale = Math.max(0.32, 1.0 - lift * 0.22) * Math.min(1.65, scaleX * 1.02);
    shadowPlane.position.x = pos.x;
    shadowPlane.scale.set(shScale, shScale, 1);
    shadowMat.opacity = Math.max(0.18, 0.86 - lift * 0.22);

    // Pump air-inflation puff wave + spherical morph roundness + per-vertex silicone deformation!
    let pumpWave = 0;
    if (pumpPuffTimer > 0) {
      pumpPuffTimer = Math.max(0, pumpPuffTimer - dt);
      const p = 1 - pumpPuffTimer / 0.78;
      pumpWave = Math.sin(p * Math.PI) * (0.22 + 0.05 * Math.sin(p * 20));
    }
    const desiredPuff = morphRoundness + pumpWave;
    const puffDirty = Math.abs(desiredPuff - lastAppliedPuff) > 0.0015;

    if (vertEnergy > 0.0005 || puffDirty) {
      const kV = 210;
      const cV = 11.2;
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
        const pf = desiredPuff * bellyMask[i];
        posAttr.setXYZ(
          i,
          basePos[i3] + vertDir[i3] * pf + disp[i3],
          basePos[i3 + 1] + vertDir[i3 + 1] * pf + disp[i3 + 1],
          basePos[i3 + 2] + vertDir[i3 + 2] * pf + disp[i3 + 2]
        );
      }
      posAttr.needsUpdate = true;
      bodyGeo.computeVertexNormals();
      vertEnergy = maxE;
      lastAppliedPuff = desiredPuff;
    }

    // Pop-in animation for crispy shell shards
    for (const s of shellShards) {
      if (s.intact && s.pop < 1) {
        s.pop = Math.min(1, s.pop + dt * 6.5);
        const sc = 0.2 + s.pop * 0.8;
        s.mesh.scale.setScalar(sc);
      }
    }

    // Flying shattered shell pieces physics
    for (let i = flyingShards.length - 1; i >= 0; i--) {
      const f = flyingShards[i];
      f.life -= dt;
      if (f.life <= 0) {
        flyingShardsGroup.remove(f.mesh);
        f.mesh.geometry.dispose();
        f.mesh.material.dispose();
        flyingShards.splice(i, 1);
        continue;
      }
      f.vel.y -= 14 * dt;
      f.mesh.position.addScaledVector(f.vel, dt);
      f.mesh.rotation.x += f.spin.x * dt;
      f.mesh.rotation.y += f.spin.y * dt;
      f.mesh.rotation.z += f.spin.z * dt;
      f.mesh.material.opacity = Math.min(0.68, f.life * 0.9);
    }

    // 3D Fish Slap swing animation (adapts to Eggy's current world height & scale!)
    if (fishAnim > 0) {
      fishAnim -= dt;
      const p = 1 - fishAnim / 0.60;
      const cheekY = eggyRoot.position.y + 0.16 * scaleY;
      const cheekX = 0.85 * scaleX;
      const fScale = Math.max(0.75, Math.min(1.25, 0.68 + continuousBaseScale * 0.38));
      fishGroup.scale.setScalar(fScale);

      if (p < 0.28) {
        const wp = p / 0.28;
        fishGroup.position.set(cheekX + 1.8 + wp * 0.5, cheekY + 0.32 + wp * 0.18, 1.45);
        fishGroup.rotation.set(0.1, -0.35 - wp * 0.4, -0.25 + wp * 0.5);
      } else if (p < 0.46) {
        const sp = (p - 0.28) / 0.18;
        fishGroup.position.set(cheekX + 2.3 - sp * 2.35, cheekY + 0.5 - sp * 0.48, 1.45 - sp * 0.25);
        fishGroup.rotation.set(0.2, -0.75 + sp * 1.9, 0.25 - sp * 0.8);
        if (!fishHitDone && sp > 0.65) {
          fishHitDone = true;
          pokeAt(new THREE.Vector3(0.95, 0.12, 0.55), 0.55);
          rotVelY = -22;
          linVel.x -= 4.2;
          dizzyTimer = 1.9;
          setExpression('dizzy', 1.9);
          onFishImpact?.();
        }
      } else {
        const fp = (p - 0.46) / 0.54;
        fishGroup.position.set(cheekX - 0.05 - fp * 3.8, cheekY + 0.02 + fp * 1.1, 1.2 + fp * 1.2);
        fishGroup.rotation.z -= dt * 9;
      }
      if (fishAnim <= 0) fishGroup.visible = false;
    }
  }

  function render(renderer) {
    renderer.render(scene, camera);
  }

  // Initialize as adorable palm-sized Lv.1 迷你糯米小蛋 (0.56x)
  syncEvoVisuals(false);
  scaleX = scaleY = scaleZ = continuousBaseScale;

  return {
    scene, camera, eggyRoot, bodyMesh,
    setSkin, setExpression, pokeAt,
    setGrowthXP, setEvoStage,
    cycleMorphMode, resetMorphMode, triggerPumpInflate,
    get growthXP() { return growthXP; },
    get evoStage() { return evoStage; },
    get currentForm() { return EVO_FORMS[evoStage - 1]; },
    get continuousBaseScale() { return continuousBaseScale; },
    get currentMorph() { return MORPH_MODES[morphIdx]; },
    get voicePitch() {
      // Smooth voice pitch from squeaky baby 1.42x at 0.56x down to deep bouncy 0.82x at 1.40x!
      const tNorm = Math.max(0, Math.min(1, (continuousBaseScale - 0.56) / (1.40 - 0.56)));
      return 1.42 - tNorm * (1.42 - 0.82);
    },
    buildCrispyShell, crackShell, clearShell,
    get shellRemaining() { return shellShards.filter((s) => s.intact).length; },
    get currentSkin() { return currentSkin; },
    triggerFishSlap,
    setHoldSquash, releaseBounce, setDragPull, fling,
    raycastBody, projectEggyScreen, update, resize, render,
  };
}
