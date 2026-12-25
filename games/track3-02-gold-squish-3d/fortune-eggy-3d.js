import * as THREE from 'three';

export const EGGY_3D_PALETTE = [
  { id: 'yellow', name: '财神蛋小黄', body: '#FFD43B', cheek: '#FF758F', eye: '#1A1A2E', belly: '#FFF3BF' },
  { id: 'red', name: '鸿运蛋小红', body: '#FF595E', cheek: '#FFD43B', eye: '#1A1A2E', belly: '#FFC9C9' },
  { id: 'pink', name: '桃花蛋小粉', body: '#FF85B3', cheek: '#FF477E', eye: '#1A1A2E', belly: '#FFE3EE' },
  { id: 'blue', name: '锦鲤蛋小蓝', body: '#4CC9F0', cheek: '#FF85B3', eye: '#102A43', belly: '#D0F4FF' },
  { id: 'green', name: '平安蛋小绿', body: '#8CE99A', cheek: '#FF85B3', eye: '#14331B', belly: '#E2FCE6' },
  { id: 'black', name: '黑金蛋小黑', body: '#373F4D', cheek: '#FFD43B', eye: '#FFFFFF', belly: '#64748B', darkFace: true },
];

export const AURA_CRIT_STEPS = [100, 168, 238, 288, 388, 518, 688, 888];
export const AURA_MAX_TAPS = 8;

export const FORTUNE_SLIPS = [
  { rank: '上上吉签', pun: '鸿运滚滚来', sub: '福星高照 · 新春福气满满当当' },
  { rank: '八方鸿运签', pun: '金蛋送福来', sub: '心想事成双开花 · 欧气节节涨' },
  { rank: '天选锦鲤签', pun: '十连必出金', sub: '欧气爆棚一整年 · 水逆全退散' },
  { rank: '上上吉签', pun: '逢考必过蛋', sub: '文昌附体思路开挂 · 榜上有名' },
  { rank: '八方鸿运签', pun: '万事都圆蛋', sub: '顺风顺水顺心意 · 贵人常相伴' },
  { rank: '天选锦鲤签', pun: '桃花朵朵开', sub: '人见人爱好运来 · 喜事接连不断' },
];

export const SSR_FORTUNE_SLIP = {
  rank: 'SSR欧皇神签·万事胜意',
  pun: '天选福星附体',
  sub: '888%满丹欧气暴击 · 全年好运翻倍!',
  ssr: true,
};

export const SHELL_RARITIES = {
  gold: {
    id: 'gold',
    name: '赤金招财神蛋',
    shortTag: '🪙 赤金招财蛋',
    mult: 1,
    pitchBoost: 0,
    borderColor: '#FFD43B',
    bgColor: 'rgba(66, 5, 13, 0.82)',
    textColor: '#FFD43B',
    barStart: '#FF922B',
    barEnd: '#FFD43B',
    fx2D: ['#FFD43B', '#FFF3BF', '#F59E0B'],
    fx3D: [0xffd43b, 0xfff3bf, 0xff922b],
  },
  jade: {
    id: 'jade',
    name: '翡翠龙纹神蛋',
    shortTag: '💚 翡翠龙纹蛋',
    mult: 1.35,
    pitchBoost: 0.12,
    borderColor: '#34D399',
    bgColor: 'rgba(6, 58, 42, 0.88)',
    textColor: '#6EE7B7',
    barStart: '#059669',
    barEnd: '#6EE7B7',
    fx2D: ['#10B981', '#6EE7B7', '#D1FAE5', '#FFD43B'],
    fx3D: [0x10b981, 0x6ee7b7, 0xa7f3d0, 0xffd43b],
  },
  amethyst: {
    id: 'amethyst',
    name: '紫金星河神蛋',
    shortTag: '🌌 紫金星河蛋',
    mult: 1.75,
    pitchBoost: 0.19,
    borderColor: '#C084FC',
    bgColor: 'rgba(59, 7, 100, 0.88)',
    textColor: '#E9D5FF',
    barStart: '#7E22CE',
    barEnd: '#FDE047',
    fx2D: ['#C084FC', '#FDE047', '#38BDF8', '#FFFBEB'],
    fx3D: [0xc084fc, 0xfde047, 0x38bdf8, 0xfffbeb],
  },
  prismatic: {
    id: 'prismatic',
    name: '九彩鸿蒙皇蛋',
    shortTag: '🌈 九彩鸿蒙蛋',
    mult: 2.2,
    pitchBoost: 0.25,
    borderColor: '#F472B6',
    bgColor: 'rgba(68, 12, 74, 0.90)',
    textColor: '#FDE047',
    barStart: '#F472B6',
    barEnd: '#38BDF8',
    fx2D: ['#F472B6', '#38BDF8', '#FDE047', '#C084FC', '#FFFFFF'],
    fx3D: [0xf472b6, 0x38bdf8, 0xfde047, 0xc084fc],
  },
  celestial: {
    id: 'celestial',
    name: '太极鸿蒙至尊蛋',
    shortTag: '👑 鸿蒙至尊蛋',
    mult: 2.6,
    pitchBoost: 0.30,
    borderColor: '#FDE047',
    bgColor: 'rgba(88, 12, 28, 0.92)',
    textColor: '#FFFBEB',
    barStart: '#EF233C',
    barEnd: '#FEF08A',
    fx2D: ['#FFFBEB', '#FFD43B', '#FB7185', '#38BDF8', '#FDE047'],
    fx3D: [0xfffbeb, 0xffd43b, 0xfb7185, 0x38bdf8],
  },
};

function shapeEggVertex(v, scale = 1.0) {
  const ny = v.y;
  const bellyBoost = 1.0 + 0.14 * Math.sin((0.35 - ny) * Math.PI * 0.55);
  const topTaper = ny > 0 ? 1.0 - 0.12 * ny * ny : 1.0 - 0.06 * ny * ny;
  const rx = v.x * bellyBoost * topTaper * 1.15 * scale;
  const ry = v.y * 1.28 * scale;
  const rz = v.z * bellyBoost * topTaper * 1.12 * scale;
  return new THREE.Vector3(rx, ry, rz);
}

function makeBackdropTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2B0409';
  ctx.fillRect(0, 0, 512, 512);
  const g = ctx.createRadialGradient(256, 232, 28, 256, 256, 360);
  g.addColorStop(0, '#C91D22');
  g.addColorStop(0.46, '#7A0A17');
  g.addColorStop(1, '#2B0409');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  ctx.save();
  ctx.translate(256, 236);
  for (let i = 0; i < 16; i++) {
    ctx.rotate((Math.PI * 2) / 16);
    ctx.fillStyle = 'rgba(255,212,59,0.065)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-18, -360);
    ctx.lineTo(18, -360);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  return tex;
}

function makeEggyFaceTexture(palette, expression = 'happy') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);

  ctx.fillStyle = palette.body;
  ctx.fillRect(0, 0, 512, 256);
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, palette.belly);
  bg.addColorStop(0.22, palette.body);
  bg.addColorStop(0.85, palette.body);
  bg.addColorStop(1, palette.body);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = 'rgba(220, 38, 38, 0.92)';
  ctx.fillRect(0, 178, 512, 24);
  ctx.fillStyle = '#FFD43B';
  ctx.fillRect(0, 176, 512, 4);
  ctx.fillRect(0, 200, 512, 4);

  const fx = 128;
  const fy = 108;

  ctx.fillStyle = '#FFD43B';
  ctx.beginPath();
  ctx.arc(fx, 190, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#B91C1C';
  ctx.font = '900 15px "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', fx, 191);

  ctx.fillStyle = palette.cheek;
  ctx.globalAlpha = 0.58;
  ctx.beginPath();
  ctx.ellipse(fx - 46, fy + 20, 16, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(fx + 46, fy + 20, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const eyeColor = palette.eye;
  if (expression === 'ecstatic') {
    ctx.strokeStyle = eyeColor;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(fx - 28, fy + 4, 13, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fx + 28, fy + 4, 13, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  } else if (expression === 'dizzy') {
    ctx.strokeStyle = eyeColor;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const dx of [-28, 28]) {
      ctx.beginPath();
      ctx.moveTo(fx + dx - 10, fy - 8);
      ctx.lineTo(fx + dx + 10, fy + 10);
      ctx.moveTo(fx + dx + 10, fy - 8);
      ctx.lineTo(fx + dx - 10, fy + 10);
      ctx.stroke();
    }
  } else {
    const rY = expression === 'surprised' ? 16 : 14;
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.ellipse(fx - 28, fy, 11, rY, 0, 0, Math.PI * 2);
    ctx.ellipse(fx + 28, fy, 11, rY, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.darkFace ? '#1A1A2E' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(fx - 31, fy - 5, 4.5, 0, Math.PI * 2);
    ctx.arc(fx + 25, fy - 5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fx - 24, fy + 5, 2.2, 0, Math.PI * 2);
    ctx.arc(fx + 32, fy + 5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = eyeColor;
  ctx.fillStyle = '#EF4444';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  if (expression === 'surprised') {
    ctx.beginPath();
    ctx.ellipse(fx, fy + 24, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'ecstatic') {
    ctx.beginPath();
    ctx.arc(fx, fy + 16, 17, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'dizzy') {
    ctx.beginPath();
    ctx.moveTo(fx - 14, fy + 25);
    ctx.quadraticCurveTo(fx - 7, fy + 18, fx, fy + 25);
    ctx.quadraticCurveTo(fx + 7, fy + 32, fx + 14, fy + 25);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(fx - 7, fy + 18, 7, 0.1 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fx + 7, fy + 18, 7, 0.08 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  return tex;
}

function buildCaishenHat() {
  const hat = new THREE.Group();

  const redVelvet = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.42,
    metalness: 0.12,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd43b,
    roughness: 0.22,
    metalness: 0.85,
    emissive: 0x5c3600,
    emissiveIntensity: 0.25,
  });

  const crownGeo = new THREE.SphereGeometry(0.62, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const crown = new THREE.Mesh(crownGeo, redVelvet);
  crown.scale.set(1.05, 0.92, 1.0);
  hat.add(crown);

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.075, 12, 32), goldMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.06;
  hat.add(band);

  for (const side of [-1, 1]) {
    const wingGroup = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.08), goldMat);
    stem.position.set(side * 0.72, 0.18, -0.02);
    wingGroup.add(stem);

    const leaf = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.06, 16), redVelvet);
    leaf.rotation.x = Math.PI / 2;
    leaf.scale.set(1.35, 1.0, 0.85);
    leaf.position.set(side * 1.02, 0.2, -0.02);
    wingGroup.add(leaf);

    const leafRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 10, 22), goldMat);
    leafRim.scale.set(1.35, 0.85, 1.0);
    leafRim.position.set(side * 1.02, 0.2, -0.02);
    wingGroup.add(leafRim);

    hat.add(wingGroup);
  }

  const ingot = new THREE.Group();
  const boat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.16, 0.14, 14), goldMat);
  boat.scale.set(1.45, 1.0, 0.75);
  ingot.add(boat);
  const bump = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), goldMat);
  bump.position.y = 0.09;
  bump.scale.set(1.15, 0.8, 0.85);
  ingot.add(bump);
  ingot.position.set(0, 0.22, 0.56);
  ingot.rotation.x = -0.18;
  hat.add(ingot);

  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), goldMat);
  pom.position.y = 0.58;
  hat.add(pom);

  return hat;
}

function buildShellChunks(shellRadius = 1.058) {
  const count = 12;
  const dirs = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    dirs.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r).normalize());
  }

  const ico = new THREE.IcosahedronGeometry(1.0, 2);
  const nonIndexed = ico.index ? ico.toNonIndexed() : ico;
  const posAttr = nonIndexed.getAttribute('position');
  const buckets = Array.from({ length: count }, () => []);

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const center = new THREE.Vector3();

  for (let i = 0; i < posAttr.count; i += 3) {
    a.fromBufferAttribute(posAttr, i).normalize();
    b.fromBufferAttribute(posAttr, i + 1).normalize();
    c.fromBufferAttribute(posAttr, i + 2).normalize();
    center.copy(a).add(b).add(c).normalize();

    let best = 0;
    let bestDot = -2;
    for (let k = 0; k < count; k++) {
      const d = center.dot(dirs[k]);
      if (d > bestDot) {
        bestDot = d;
        best = k;
      }
    }
    const va = shapeEggVertex(a, shellRadius);
    const vb = shapeEggVertex(b, shellRadius);
    const vc = shapeEggVertex(c, shellRadius);
    buckets[best].push(va, vb, vc);
  }

  ico.dispose();
  if (nonIndexed !== ico) nonIndexed.dispose();

  const chunks = [];
  for (let k = 0; k < count; k++) {
    const verts = buckets[k];
    if (verts.length === 0) continue;

    const pivot = new THREE.Vector3();
    for (const v of verts) pivot.add(v);
    pivot.divideScalar(verts.length);

    const arr = new Float32Array(verts.length * 3);
    for (let i = 0; i < verts.length; i++) {
      arr[i * 3] = (verts[i].x - pivot.x) * 0.985;
      arr[i * 3 + 1] = (verts[i].y - pivot.y) * 0.985;
      arr[i * 3 + 2] = (verts[i].z - pivot.z) * 0.985;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    geo.computeVertexNormals();

    const shade = k % 3 === 0 ? 0xffd740 : (k % 3 === 1 ? 0xffc107 : 0xffe066);
    const mat = new THREE.MeshStandardMaterial({
      color: shade,
      metalness: 0.86,
      roughness: 0.24,
      emissive: 0x7a4100,
      emissiveIntensity: 0.22,
      flatShading: true,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pivot);
    mesh.userData.chunkIndex = k;

    chunks.push({
      mesh,
      restPos: pivot.clone(),
      outDir: pivot.clone().normalize(),
      intact: true,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      life: 0,
      jitter: 0,
    });
  }
  return chunks;
}

export function createFortuneEggyStage(initialEggyIndex = 0, opts = {}) {
  const enableAuraLayer = opts.enableAuraLayer !== false;

  const scene = new THREE.Scene();
  // Camera framed so 3D Caishen Eggy & Winged Hat sit cleanly in center stage (screen y ~ 0.46 * h)
  // leaving top HUD (<= safe.top + 66) and bottom docked Fortune Scroll 100% unobstructed!
  const camera = new THREE.PerspectiveCamera(42, 390 / 720, 0.1, 100);
  camera.position.set(0, 0.08, 7.15);
  camera.lookAt(0, -0.10, 0);

  const bgTex = makeBackdropTexture();
  const bgPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 26),
    new THREE.MeshBasicMaterial({ map: bgTex, depthWrite: false })
  );
  bgPlane.position.set(0, 0, -7.2);
  scene.add(bgPlane);

  scene.add(new THREE.HemisphereLight(0xfff6d6, 0x6b0b18, 1.28));

  const keyLight = new THREE.DirectionalLight(0xfff1c1, 2.2);
  keyLight.position.set(3.2, 4.8, 5.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xff595e, 1.5);
  rimLight.position.set(-4.2, 1.8, -2.5);
  scene.add(rimLight);

  const goldPoint = new THREE.PointLight(0xffd43b, 2.2, 15);
  goldPoint.position.set(0.2, 1.1, 3.4);
  scene.add(goldPoint);

  const lanternOrbs = [];
  const orbGeo = new THREE.SphereGeometry(0.11, 12, 10);
  for (let i = 0; i < 18; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xffd43b : (i % 3 === 1 ? 0xff922b : 0xfff3bf),
      transparent: true,
      opacity: 0.34 + (i % 4) * 0.11,
    });
    const m = new THREE.Mesh(orbGeo, mat);
    const x = (Math.random() - 0.5) * 6.8;
    const y = (Math.random() - 0.5) * 8.4;
    const z = -2.4 - Math.random() * 3.0;
    m.position.set(x, y, z);
    m.scale.setScalar(0.55 + Math.random() * 1.15);
    scene.add(m);
    lanternOrbs.push({ mesh: m, speed: 0.25 + Math.random() * 0.35, phase: Math.random() * Math.PI * 2, baseX: x });
  }

  // Festive lacquer red & gold pedestal ring
  const BASE_EGGY_Y = -0.06;
  const pedestal = new THREE.Group();
  pedestal.position.y = BASE_EGGY_Y - 1.48;
  const pedBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.58, 0.24, 36),
    new THREE.MeshStandardMaterial({ color: 0x8f0d1c, roughness: 0.32, metalness: 0.35 })
  );
  pedestal.add(pedBase);
  const pedRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.42, 0.055, 12, 42),
    new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.2, metalness: 0.88 })
  );
  pedRim.rotation.x = Math.PI / 2;
  pedRim.position.y = 0.12;
  pedestal.add(pedRim);
  scene.add(pedestal);

  // Main Fortune Eggy root group
  const eggyRoot = new THREE.Group();
  eggyRoot.position.y = BASE_EGGY_Y;
  scene.add(eggyRoot);

  const bodyGeo = new THREE.SphereGeometry(1.0, 34, 26);
  const bPos = bodyGeo.getAttribute('position');
  const baseBodyPositions = new Float32Array(bPos.count * 3);
  const baseBodyNormals = new Float32Array(bPos.count * 3);
  const tmpV = new THREE.Vector3();
  for (let i = 0; i < bPos.count; i++) {
    tmpV.fromBufferAttribute(bPos, i).normalize();
    const shaped = shapeEggVertex(tmpV, 1.0);
    bPos.setXYZ(i, shaped.x, shaped.y, shaped.z);
    baseBodyPositions[i * 3] = shaped.x;
    baseBodyPositions[i * 3 + 1] = shaped.y;
    baseBodyPositions[i * 3 + 2] = shaped.z;
    baseBodyNormals[i * 3] = tmpV.x;
    baseBodyNormals[i * 3 + 1] = tmpV.y;
    baseBodyNormals[i * 3 + 2] = tmpV.z;
  }
  bodyGeo.computeVertexNormals();

  let eggyIndex = initialEggyIndex % EGGY_3D_PALETTE.length;
  let currentExpression = 'happy';
  const texCache = new Map();
  function getFaceTex(idx, expr) {
    const key = `${idx}_${expr}`;
    if (!texCache.has(key)) {
      texCache.set(key, makeEggyFaceTexture(EGGY_3D_PALETTE[idx], expr));
    }
    return texCache.get(key);
  }

  const bodyMat = new THREE.MeshStandardMaterial({
    map: getFaceTex(eggyIndex, 'happy'),
    roughness: 0.24,
    metalness: 0.06,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  eggyRoot.add(bodyMesh);

  const limbMat = new THREE.MeshStandardMaterial({
    color: EGGY_3D_PALETTE[eggyIndex].body,
    roughness: 0.28,
    metalness: 0.05,
  });
  const leftArm = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), limbMat);
  leftArm.scale.set(1.2, 0.85, 0.85);
  leftArm.position.set(-1.14, -0.05, 0.16);
  eggyRoot.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), limbMat);
  rightArm.scale.set(1.2, 0.85, 0.85);
  rightArm.position.set(1.14, -0.05, 0.16);
  eggyRoot.add(rightArm);

  const leftFoot = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), limbMat);
  leftFoot.scale.set(0.95, 0.65, 1.35);
  leftFoot.position.set(-0.46, -1.24, 0.22);
  eggyRoot.add(leftFoot);

  const rightFoot = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), limbMat);
  rightFoot.scale.set(0.95, 0.65, 1.35);
  rightFoot.position.set(0.46, -1.24, 0.22);
  eggyRoot.add(rightFoot);

  const hat = buildCaishenHat();
  hat.position.set(0, 1.15, 0.02);
  eggyRoot.add(hat);

  // Layer 1: 12-Piece Faceted Crispy Golden Treasure Shell
  const shellGroup = new THREE.Group();
  eggyRoot.add(shellGroup);
  const debrisGroup = new THREE.Group();
  scene.add(debrisGroup);

  const shellChunks = buildShellChunks(1.058);
  for (const ch of shellChunks) {
    shellGroup.add(ch.mesh);
  }

  // Layer 2: 3D Translucent Golden/Prismatic Energy Aura Sphere (聚气灵丹内罩)
  const auraGroup = new THREE.Group();
  auraGroup.position.set(0, BASE_EGGY_Y + 0.10, 0);
  auraGroup.visible = false;
  scene.add(auraGroup);

  const auraMat = new THREE.MeshStandardMaterial({
    color: 0xffd43b,
    emissive: 0xff922b,
    emissiveIntensity: 0.72,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.30,
    depthWrite: false,
  });
  const auraSphere = new THREE.Mesh(new THREE.SphereGeometry(1.52, 28, 20), auraMat);
  auraGroup.add(auraSphere);

  const auraRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const auraRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.032, 10, 48), auraRingMat);
  auraRing1.rotation.x = 1.12;
  auraGroup.add(auraRing1);

  const auraRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.026, 10, 48), auraRingMat);
  auraRing2.rotation.y = 0.85;
  auraRing2.rotation.x = -0.75;
  auraGroup.add(auraRing2);

  // 3D Flying Gold Coins & 3D Fireworks Particles
  const coinGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.045, 16);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffd43b,
    metalness: 0.92,
    roughness: 0.18,
    emissive: 0x7c4a00,
    emissiveIntensity: 0.35,
  });
  const coins3D = [];

  const sparkGeo = new THREE.OctahedronGeometry(0.085, 0);
  const sparks3D = [];

  function spawnCoins3D(origin, count = 8, speed = 4.2) {
    const allowed = Math.min(count, Math.max(2, 72 - coins3D.length));
    for (let i = 0; i < allowed; i++) {
      const m = new THREE.Mesh(coinGeo, coinMat);
      m.position.set(origin.x, origin.y, origin.z);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      scene.add(m);
      const theta = Math.random() * Math.PI * 2;
      const spread = 0.4 + Math.random() * 0.9;
      coins3D.push({
        mesh: m,
        vx: Math.cos(theta) * speed * spread,
        vy: 2.3 + Math.random() * 3.3,
        vz: Math.sin(theta) * speed * spread + 0.6,
        rx: (Math.random() - 0.5) * 14,
        ry: (Math.random() - 0.5) * 14,
        life: 1.35 + Math.random() * 0.45,
      });
    }
  }

  function spawnFirework3D(origin, count = 24, palette = [0xffd43b, 0xff595e, 0xfff3bf, 0x4cc9f0, 0xff7eb6]) {
    const allowed = Math.min(count, Math.max(4, 110 - sparks3D.length));
    for (let i = 0; i < allowed; i++) {
      const color = palette[i % palette.length];
      const m = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
      );
      m.position.set(origin.x, origin.y, origin.z);
      scene.add(m);
      const u = Math.random() * 2 - 1;
      const phi = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const sp = 2.5 + Math.random() * 3.5;
      sparks3D.push({
        mesh: m,
        vx: Math.cos(phi) * s * sp,
        vy: u * sp + 1.1,
        vz: Math.sin(phi) * s * sp,
        life: 0.9 + Math.random() * 0.45,
        maxLife: 1.35,
      });
    }
  }

  const spring = {
    sx: 1, sy: 1, sz: 1,
    vsx: 0, vsy: 0, vsz: 0,
    rotY: 0, vRotY: 0,
    rotX: 0, vRotX: 0,
    jumpY: 0, vJumpY: 0,
    exprTimer: 0,
    auraPulse: 0,
  };
  const dents = [];
  let t = 0;
  let intactCount = shellChunks.length;
  let layerPhase = 'shell'; // 'shell' | 'aura' | 'opened'
  let auraTaps = 0;
  let currentRarity = SHELL_RARITIES.gold;
  let pendingDropSplash = false;

  const matryoshkaHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.74, 0.036, 10, 48),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );
  matryoshkaHalo.rotation.x = Math.PI * 0.5;
  matryoshkaHalo.position.set(0, BASE_EGGY_Y - 1.32, 0);
  matryoshkaHalo.visible = false;
  scene.add(matryoshkaHalo);

  const PRISMATIC_SHADES = [0xf472b6, 0x38bdf8, 0xfde047, 0xc084fc];
  const AMETHYST_SHADES = [0xa855f7, 0x7e22ce, 0xfde047, 0x38bdf8];
  const CELESTIAL_SHADES = [0xfffbeb, 0xffd43b, 0xfb7185, 0x38bdf8];
  const JADE_SHADES = [0x10b981, 0x34d399, 0x6ee7b7];
  const GOLD_SHADES = [0xffd740, 0xffc107, 0xffe066];

  function applyShellRarity(rarityId = 'gold') {
    currentRarity = SHELL_RARITIES[rarityId] || SHELL_RARITIES.gold;
    for (let k = 0; k < shellChunks.length; k++) {
      const mat = shellChunks[k].mesh.material;
      if (currentRarity.id === 'jade') {
        // Emerald jade with gleaming gold dragon-vein facets!
        const isGoldVein = k % 4 === 0;
        mat.color.setHex(isGoldVein ? 0xffd43b : JADE_SHADES[k % JADE_SHADES.length]);
        mat.metalness = isGoldVein ? 0.88 : 0.24;
        mat.roughness = isGoldVein ? 0.16 : 0.08;
        mat.emissive.setHex(isGoldVein ? 0x7a4100 : 0x065f46);
        mat.emissiveIntensity = 0.34;
        mat.transparent = !isGoldVein;
        mat.opacity = isGoldVein ? 1.0 : 0.91;
      } else if (currentRarity.id === 'amethyst') {
        const isStarGold = k % 3 === 2;
        mat.color.setHex(AMETHYST_SHADES[k % AMETHYST_SHADES.length]);
        mat.metalness = isStarGold ? 0.86 : 0.68;
        mat.roughness = 0.14;
        mat.emissive.setHex(isStarGold ? 0x92400e : 0x581c87);
        mat.emissiveIntensity = 0.38;
        mat.transparent = true;
        mat.opacity = 0.94;
      } else if (currentRarity.id === 'prismatic') {
        mat.color.setHex(PRISMATIC_SHADES[k % PRISMATIC_SHADES.length]);
        mat.metalness = 0.72;
        mat.roughness = 0.14;
        mat.emissive.setHex(PRISMATIC_SHADES[(k + 1) % PRISMATIC_SHADES.length]);
        mat.emissiveIntensity = 0.36;
        mat.transparent = true;
        mat.opacity = 0.95;
      } else if (currentRarity.id === 'celestial') {
        mat.color.setHex(CELESTIAL_SHADES[k % CELESTIAL_SHADES.length]);
        mat.metalness = 0.88;
        mat.roughness = 0.12;
        mat.emissive.setHex(k % 2 === 0 ? 0xb45309 : 0x9f1239);
        mat.emissiveIntensity = 0.42;
        mat.transparent = false;
        mat.opacity = 1.0;
      } else {
        mat.color.setHex(GOLD_SHADES[k % GOLD_SHADES.length]);
        mat.metalness = 0.86;
        mat.roughness = 0.24;
        mat.emissive.setHex(0x7a4100);
        mat.emissiveIntensity = 0.22;
        mat.transparent = false;
        mat.opacity = 1.0;
      }
      mat.needsUpdate = true;
    }
  }

  function setExpression(expr, duration = 0.55) {
    currentExpression = expr;
    spring.exprTimer = duration;
    bodyMat.map = getFaceTex(eggyIndex, expr);
    bodyMat.needsUpdate = true;
  }

  function addPokeDent(localDir, strength = 0.28) {
    const dir = localDir.clone().normalize();
    dents.push({ dir, depth: strength, vel: 0 });
    if (dents.length > 5) dents.shift();
  }

  function applySquish(sxImp, syImp, rotYImp = 0, rotXImp = 0) {
    spring.vsx += sxImp;
    spring.vsy += syImp;
    spring.vsz += sxImp * 0.85;
    spring.vRotY += rotYImp;
    spring.vRotX += rotXImp;
  }

  const raycaster = new THREE.Raycaster();
  const ndcVec = new THREE.Vector2();

  function detachChunk(chunk, worldHit) {
    if (!chunk.intact) return false;
    chunk.intact = false;
    intactCount = Math.max(0, intactCount - 1);

    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    chunk.mesh.getWorldPosition(worldPos);
    chunk.mesh.getWorldQuaternion(worldQuat);
    shellGroup.remove(chunk.mesh);
    debrisGroup.add(chunk.mesh);
    chunk.mesh.position.copy(worldPos);
    chunk.mesh.quaternion.copy(worldQuat);

    const out = chunk.outDir.clone().applyQuaternion(eggyRoot.quaternion).normalize();
    chunk.vel.copy(out).multiplyScalar(3.4 + Math.random() * 2.1);
    chunk.vel.y += 2.2 + Math.random() * 1.3;
    chunk.vel.z += 0.9;
    chunk.angVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    chunk.life = 1.55;

    const fxOrigin = worldHit || worldPos;
    spawnCoins3D(fxOrigin, 3 + currentRarity.mult * 2, 3.8);
    spawnFirework3D(fxOrigin, 10, currentRarity.fx3D);
    return true;
  }

  function activateAuraPhase() {
    layerPhase = 'aura';
    auraTaps = 0;
    auraGroup.visible = true;
    auraGroup.scale.setScalar(0.86);
    spring.auraPulse = 1.0;
    spring.vJumpY = 3.8;
    spring.vRotY = 9.0;
    setExpression('surprised', 0.9);
    spawnFirework3D(new THREE.Vector3(0, 0.3, 0.8), 26, currentRarity.fx3D);
  }

  function burstAuraToOpened() {
    layerPhase = 'opened';
    auraGroup.visible = false;
    spring.vJumpY = 6.6;
    spring.vRotY = 15.5;
    spring.vsx = 4.2;
    spring.vsy = 5.4;
    setExpression('ecstatic', 4.0);
    spawnCoins3D(new THREE.Vector3(0, 0.35, 0.7), 22 + currentRarity.mult * 8, 5.5);
    spawnFirework3D(new THREE.Vector3(-1.3, 1.4, -0.7), 30, [0xffd43b, 0xf472b6, 0x38bdf8, 0xfff3bf]);
    spawnFirework3D(new THREE.Vector3(1.3, 1.3, -0.7), 30, [0xffd43b, 0xff595e, 0x6ee7b7, 0xffffff]);
    spawnFirework3D(new THREE.Vector3(0, 1.8, -0.9), 34, currentRarity.fx3D);
  }

  function getCritPercent() {
    if (auraTaps <= 0) return 100;
    const idx = Math.min(AURA_CRIT_STEPS.length - 1, auraTaps - 1);
    return AURA_CRIT_STEPS[idx];
  }

  function hitInteract(ndcX, ndcY, isRub = false) {
    ndcVec.set(ndcX, ndcY);
    raycaster.setFromCamera(ndcVec, camera);

    const targets = layerPhase === 'shell'
      ? shellChunks.filter((c) => c.intact).map((c) => c.mesh).concat([bodyMesh])
      : (layerPhase === 'aura' ? [auraSphere, bodyMesh, hat] : [bodyMesh, hat]);
    const hits = raycaster.intersectObjects(targets, true);

    let hitPoint = new THREE.Vector3(ndcX * 1.1, ndcY * 1.1, 1.0);
    let localDir = new THREE.Vector3(ndcX, ndcY, 1.0).normalize();
    let hitEggy = false;

    if (hits.length > 0) {
      hitEggy = true;
      hitPoint = hits[0].point.clone();
      const invMat = new THREE.Matrix4().copy(eggyRoot.matrixWorld).invert();
      localDir = hitPoint.clone().applyMatrix4(invMat).normalize();
    } else if (!isRub && Math.abs(ndcX) < 0.72 && Math.abs(ndcY) < 0.60) {
      hitEggy = true;
    }

    if (!hitEggy) return { hit: false };

    addPokeDent(localDir, isRub ? 0.16 : 0.28);
    applySquish(isRub ? 1.8 : 4.0, isRub ? -2.2 : -5.0, ndcX * (isRub ? 2.5 : 5.2), -ndcY * 2.2);

    // LAYER 1: Strictly crack 1 chunk per tap so all 12 chunks give rich lucky ceremony!
    if (layerPhase === 'shell' && intactCount > 0) {
      let best = null;
      let bestDot = -2;
      for (const ch of shellChunks) {
        if (!ch.intact) continue;
        const d = ch.outDir.dot(localDir);
        if (d > bestDot) {
          bestDot = d;
          best = ch;
        }
      }

      let cracked = 0;
      if (best) {
        detachChunk(best, hitPoint);
        cracked = 1;
      }

      for (const ch of shellChunks) {
        if (ch.intact) ch.jitter = 1.0;
      }
      setExpression('surprised', 0.42);

      if (intactCount === 0) {
        if (enableAuraLayer) {
          activateAuraPhase();
          return {
            hit: true,
            phase: 'shell_to_aura',
            cracked,
            intactCount: 0,
            totalChunks: shellChunks.length,
          };
        }
        burstAuraToOpened();
        return {
          hit: true,
          phase: 'aura_burst',
          shatteredAll: true,
          cracked,
          intactCount: 0,
          totalChunks: shellChunks.length,
        };
      }

      return {
        hit: true,
        phase: 'shell',
        cracked,
        shatteredAll: false,
        intactCount,
        totalChunks: shellChunks.length,
      };
    }

    // LAYER 2: 8-Tap Glowing 3D Translucent Energy Aura Charge (聚气灵丹内罩)
    if (layerPhase === 'aura') {
      auraTaps = Math.min(AURA_MAX_TAPS, auraTaps + 1);
      spring.auraPulse = 1.0;
      spring.vJumpY = Math.max(spring.vJumpY, 1.8 + auraTaps * 0.25);
      setExpression(auraTaps >= 6 ? 'ecstatic' : 'surprised', 0.55);

      const critPct = getCritPercent();
      spawnCoins3D(hitPoint, 3 + Math.floor(auraTaps * 0.7), 4.0);
      spawnFirework3D(hitPoint, 10 + auraTaps, [0xffd43b, 0xf472b6, 0x38bdf8, 0xfff3bf]);

      if (auraTaps >= AURA_MAX_TAPS) {
        burstAuraToOpened();
        return {
          hit: true,
          phase: 'aura_burst',
          auraTaps,
          maxAuraTaps: AURA_MAX_TAPS,
          critPct: 888,
        };
      }

      return {
        hit: true,
        phase: 'aura_charge',
        auraTaps,
        maxAuraTaps: AURA_MAX_TAPS,
        critPct,
      };
    }

    // LAYER 3: Post-burst free elastic squishing & rubbing!
    setExpression(isRub ? 'ecstatic' : 'surprised', 0.55);
    if (!isRub) {
      spring.vJumpY = Math.max(spring.vJumpY, 2.2);
      spawnFirework3D(hitPoint, 7, [0xffd43b, 0xfff3bf, 0xff7eb6]);
    }
    return {
      hit: true,
      phase: 'free_squish',
      freeSquish: true,
      cracked: 0,
      intactCount: 0,
      totalChunks: shellChunks.length,
    };
  }

  function slapWithFish() {
    applySquish(7.2, -6.4, 21.0, 3.2);
    spring.vJumpY = 4.6;
    addPokeDent(new THREE.Vector3(0.85, 0.1, 0.52), 0.38);
    setExpression('dizzy', 0.95);
    spawnCoins3D(new THREE.Vector3(0, 0.35, 0.7), 20, 5.0);
    spawnFirework3D(new THREE.Vector3(0, 0.45, 0.8), 22, [0xffd43b, 0xfff3bf, 0x4cc9f0]);

    // Also advance current layer cleanly when slapped with fish!
    if (layerPhase === 'shell' && intactCount > 0) {
      for (const ch of shellChunks) {
        if (ch.intact) {
          detachChunk(ch, new THREE.Vector3(0, 0.3, 0.9));
          break;
        }
      }
      if (intactCount === 0 && enableAuraLayer) {
        activateAuraPhase();
        return { advancedTo: 'aura' };
      }
    } else if (layerPhase === 'aura') {
      auraTaps = Math.min(AURA_MAX_TAPS, auraTaps + 2);
      spring.auraPulse = 1.0;
      if (auraTaps >= AURA_MAX_TAPS) {
        burstAuraToOpened();
        return { advancedTo: 'aura_burst', critPct: 888 };
      }
      return { advancedTo: 'aura_charge', critPct: getCritPercent() };
    }
    return { advancedTo: null };
  }

  function wrapNewEgg(nextIndex, rarityId = 'gold', opts = {}) {
    eggyIndex = ((nextIndex ?? (eggyIndex + 1)) % EGGY_3D_PALETTE.length + EGGY_3D_PALETTE.length) % EGGY_3D_PALETTE.length;
    const pal = EGGY_3D_PALETTE[eggyIndex];
    bodyMat.map = getFaceTex(eggyIndex, 'happy');
    bodyMat.needsUpdate = true;
    limbMat.color.set(pal.body);
    currentExpression = 'happy';

    applyShellRarity(rarityId);

    const eggNum = opts.eggNumber || 1;
    if (eggNum >= 2) {
      matryoshkaHalo.visible = true;
      matryoshkaHalo.material.opacity = Math.min(0.85, 0.38 + (eggNum - 2) * 0.12);
    } else {
      matryoshkaHalo.visible = false;
      matryoshkaHalo.material.opacity = 0;
    }

    for (const ch of shellChunks) {
      debrisGroup.remove(ch.mesh);
      shellGroup.add(ch.mesh);
      ch.mesh.position.copy(ch.restPos);
      ch.mesh.rotation.set(0, 0, 0);
      ch.mesh.scale.setScalar(1);
      ch.mesh.visible = true;
      ch.intact = true;
      ch.jitter = 0.6;
    }
    intactCount = shellChunks.length;
    layerPhase = 'shell';
    auraTaps = 0;
    auraGroup.visible = false;

    if (opts.skyDrop) {
      pendingDropSplash = true;
      spring.jumpY = 2.25;
      spring.vJumpY = -2.4;
      spring.vRotY = 13.5;
      spring.sx = 0.88;
      spring.sy = 1.18;
      spring.sz = 0.88;
      spawnFirework3D(new THREE.Vector3(0, 1.85, 0.7), 24, currentRarity.fx3D);
    } else {
      pendingDropSplash = false;
      spring.vJumpY = 4.2;
      spring.vRotY = 9.0;
      spring.vsx = 3.5;
      spring.vsy = -3.5;
      spawnFirework3D(new THREE.Vector3(0, 0.2, 0.8), 24, currentRarity.fx3D);
    }
    return pal;
  }

  function resize(w, h) {
    camera.aspect = w / Math.max(1, h);
    const camZ = Math.max(7.1, 3.85 / Math.max(0.42, camera.aspect));
    camera.position.set(0, 0.08, camZ);
    camera.lookAt(0, -0.10, 0);
    camera.updateProjectionMatrix();
  }

  function update(dt, autoSpin = false) {
    t += dt;

    for (const o of lanternOrbs) {
      o.mesh.position.y += o.speed * dt;
      o.mesh.position.x = o.baseX + Math.sin(t * 1.1 + o.phase) * 0.25;
      if (o.mesh.position.y > 4.4) o.mesh.position.y = -4.4;
    }

    if (matryoshkaHalo.visible) {
      matryoshkaHalo.rotation.z += dt * 1.8;
      const pulse = 1 + Math.sin(t * 5.2) * 0.055;
      matryoshkaHalo.scale.setScalar(pulse);
    }

    if (spring.exprTimer > 0) {
      spring.exprTimer -= dt;
      if (spring.exprTimer <= 0 && currentExpression !== 'happy') {
        currentExpression = 'happy';
        bodyMat.map = getFaceTex(eggyIndex, 'happy');
        bodyMat.needsUpdate = true;
      }
    }

    const k = 165;
    const damp = 10.5;
    spring.vsx += ((1 - spring.sx) * k - spring.vsx * damp) * dt;
    spring.vsy += ((1 - spring.sy) * k - spring.vsy * damp) * dt;
    spring.vsz += ((1 - spring.sz) * k - spring.vsz * damp) * dt;
    spring.sx = Math.max(0.68, Math.min(1.42, spring.sx + spring.vsx * dt));
    spring.sy = Math.max(0.64, Math.min(1.45, spring.sy + spring.vsy * dt));
    spring.sz = Math.max(0.68, Math.min(1.42, spring.sz + spring.vsz * dt));

    if (spring.jumpY > 0 || spring.vJumpY > 0) {
      spring.vJumpY -= 19.5 * dt;
      spring.jumpY += spring.vJumpY * dt;
      if (spring.jumpY <= 0) {
        spring.jumpY = 0;
        if (spring.vJumpY < -2.0) {
          spring.vsx += pendingDropSplash ? 5.2 : 3.2;
          spring.vsy -= pendingDropSplash ? 6.0 : 3.8;
          if (pendingDropSplash) {
            pendingDropSplash = false;
            spawnCoins3D(new THREE.Vector3(0, -1.0, 0.75), 14, 4.6);
            spawnFirework3D(new THREE.Vector3(0, -0.85, 0.7), 20, currentRarity.fx3D);
          }
        }
        spring.vJumpY = 0;
      }
    }

    if (autoSpin) {
      spring.rotY += dt * 0.78 + spring.vRotY * dt;
      spring.vRotY *= Math.pow(0.08, dt);
    } else {
      spring.rotY += spring.vRotY * dt;
      spring.vRotY *= Math.pow(0.05, dt);
      if (Math.abs(spring.vRotY) < 0.8) {
        const wrapped = ((spring.rotY + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        spring.rotY = wrapped * Math.pow(0.18, dt);
      }
    }
    spring.vRotX += (-spring.rotX * 42 - spring.vRotX * 8) * dt;
    spring.rotX += spring.vRotX * dt;

    const idleBob = Math.sin(t * 2.6) * 0.055;
    eggyRoot.position.y = BASE_EGGY_Y + idleBob + spring.jumpY;
    eggyRoot.rotation.y = spring.rotY + Math.sin(t * 1.4) * 0.14;
    eggyRoot.rotation.x = spring.rotX;
    eggyRoot.scale.set(spring.sx, spring.sy, spring.sz);

    // Update Layer 2 Glowing 3D Energy Aura Sphere!
    if (auraGroup.visible) {
      if (spring.auraPulse > 0) {
        spring.auraPulse = Math.max(0, spring.auraPulse - dt * 3.8);
      }
      const prog = auraTaps / AURA_MAX_TAPS;
      const swell = 1.0 + prog * 0.22 + Math.sin(spring.auraPulse * Math.PI) * 0.11 + Math.sin(t * 7) * 0.025;
      auraGroup.position.set(0, eggyRoot.position.y + 0.12, 0);
      auraGroup.scale.setScalar(swell);

      auraRing1.rotation.z += dt * (2.4 + prog * 4.5);
      auraRing2.rotation.x += dt * (2.0 + prog * 4.0);
      auraRing2.rotation.z -= dt * 1.8;

      // Color shifts from Golden -> Crimson-Gold -> Rainbow Prismatic as 欧气 climbs to 888%!
      if (prog >= 0.6) {
        const hue = ((t * 0.45) % 1 + 1) % 1;
        auraMat.color.setHSL(hue, 0.9, 0.64);
        auraMat.emissive.setHSL((hue + 0.25) % 1, 0.9, 0.52);
        auraRingMat.color.setHSL((hue + 0.5) % 1, 0.95, 0.72);
      } else {
        auraMat.color.setHex(0xffd43b);
        auraMat.emissive.setHex(prog >= 0.3 ? 0xff595e : 0xff922b);
        auraRingMat.color.setHex(0xfde047);
      }
      auraMat.opacity = 0.25 + prog * 0.16 + spring.auraPulse * 0.14;
      auraMat.emissiveIntensity = 0.68 + prog * 0.65 + spring.auraPulse * 0.45;
    }

    const armSwing = Math.sin(t * 4.2) * 0.14 + Math.abs(spring.vsy) * 0.04;
    leftArm.position.y = -0.05 + armSwing;
    rightArm.position.y = -0.05 - armSwing * 0.8;
    hat.rotation.z = Math.sin(t * 3.1) * 0.05 - spring.vRotY * 0.015;
    hat.position.y = 1.15 + Math.max(0, spring.vsy * 0.014);

    const needVertexUpdate = dents.length > 0;
    for (let i = dents.length - 1; i >= 0; i--) {
      const d = dents[i];
      d.vel += (-d.depth * 140 - d.vel * 11) * dt;
      d.depth += d.vel * dt;
      if (Math.abs(d.depth) < 0.003 && Math.abs(d.vel) < 0.03) {
        dents.splice(i, 1);
      }
    }
    if (needVertexUpdate) {
      const pos = bodyGeo.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const bx = baseBodyPositions[i * 3];
        const by = baseBodyPositions[i * 3 + 1];
        const bz = baseBodyPositions[i * 3 + 2];
        const nx = baseBodyNormals[i * 3];
        const ny = baseBodyNormals[i * 3 + 1];
        const nz = baseBodyNormals[i * 3 + 2];
        let offset = 0;
        for (let m = 0; m < dents.length; m++) {
          const d = dents[m];
          const dot = nx * d.dir.x + ny * d.dir.y + nz * d.dir.z;
          if (dot > 0.35) {
            const w = (dot - 0.35) / 0.65;
            offset -= d.depth * w * w;
          }
        }
        pos.setXYZ(i, bx + nx * offset, by + ny * offset, bz + nz * offset);
      }
      pos.needsUpdate = true;
      bodyGeo.computeVertexNormals();
    }

    const stressGlow = (currentRarity.id === 'gold' ? 0.22 : 0.34) + (1 - intactCount / shellChunks.length) * 0.45;
    for (const ch of shellChunks) {
      if (ch.intact) {
        const idx = ch.mesh.userData.chunkIndex;
        ch.mesh.material.emissiveIntensity = stressGlow + Math.sin(t * 6 + idx) * 0.09;
        if (currentRarity.id === 'prismatic') {
          const hue = ((t * 0.22 + idx * 0.083) % 1 + 1) % 1;
          ch.mesh.material.color.setHSL(hue, 0.88, 0.68);
          ch.mesh.material.emissive.setHSL((hue + 0.33) % 1, 0.85, 0.38);
        } else if (currentRarity.id === 'celestial') {
          const pulse = 0.55 + 0.45 * Math.sin(t * 4.2 + idx * 0.7);
          ch.mesh.material.emissiveIntensity = 0.32 + pulse * 0.38;
        }
        if (ch.jitter > 0) {
          ch.jitter = Math.max(0, ch.jitter - dt * 5);
          const j = ch.jitter * 0.045;
          ch.mesh.position.set(
            ch.restPos.x + (Math.random() - 0.5) * j,
            ch.restPos.y + (Math.random() - 0.5) * j,
            ch.restPos.z + (Math.random() - 0.5) * j
          );
        } else {
          ch.mesh.position.copy(ch.restPos);
        }
      } else if (ch.life > 0) {
        ch.life -= dt;
        ch.vel.y -= 13.5 * dt;
        ch.mesh.position.addScaledVector(ch.vel, dt);
        ch.mesh.rotation.x += ch.angVel.x * dt;
        ch.mesh.rotation.y += ch.angVel.y * dt;
        ch.mesh.rotation.z += ch.angVel.z * dt;
        const sc = Math.max(0.01, Math.min(1, ch.life * 1.4));
        ch.mesh.scale.setScalar(sc);
        if (ch.life <= 0) ch.mesh.visible = false;
      }
    }

    for (let i = coins3D.length - 1; i >= 0; i--) {
      const c = coins3D[i];
      c.life -= dt;
      if (c.life <= 0) {
        scene.remove(c.mesh);
        coins3D.splice(i, 1);
        continue;
      }
      c.vy -= 12.0 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.y += c.ry * dt;
      c.mesh.scale.setScalar(Math.min(1, c.life * 2));
    }

    for (let i = sparks3D.length - 1; i >= 0; i--) {
      const s = sparks3D[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh);
        s.mesh.material.dispose();
        sparks3D.splice(i, 1);
        continue;
      }
      s.vy -= 4.8 * dt;
      s.vx *= 0.985;
      s.vz *= 0.985;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.rotation.y += 8 * dt;
      const ratio = Math.max(0, s.life / s.maxLife);
      s.mesh.material.opacity = ratio;
      s.mesh.scale.setScalar(0.4 + ratio * 0.9);
    }

    goldPoint.intensity = 2.1 + Math.sin(t * 5.4) * 0.35;
  }

  return {
    scene,
    camera,
    resize,
    update,
    hitInteract,
    slapWithFish,
    wrapNewEgg,
    spawnCoins3D,
    spawnFirework3D,
    getIntactCount: () => intactCount,
    getTotalChunks: () => shellChunks.length,
    getLayerPhase: () => layerPhase,
    getAuraTaps: () => auraTaps,
    getCritPercent,
    getCurrentPalette: () => EGGY_3D_PALETTE[eggyIndex],
    getCurrentRarity: () => currentRarity,
    getEggyIndex: () => eggyIndex,
  };
}
