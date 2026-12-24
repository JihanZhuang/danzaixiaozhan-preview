import * as THREE from 'three';

export const EGGY_3D_PALETTE = [
  { id: 'yellow', name: '财神蛋小黄', body: '#FFD43B', cheek: '#FF758F', eye: '#1A1A2E', belly: '#FFF3BF' },
  { id: 'red', name: '鸿运蛋小红', body: '#FF595E', cheek: '#FFD43B', eye: '#1A1A2E', belly: '#FFC9C9' },
  { id: 'pink', name: '桃花蛋小粉', body: '#FF85B3', cheek: '#FF477E', eye: '#1A1A2E', belly: '#FFE3EE' },
  { id: 'blue', name: '锦鲤蛋小蓝', body: '#4CC9F0', cheek: '#FF85B3', eye: '#102A43', belly: '#D0F4FF' },
  { id: 'green', name: '平安蛋小绿', body: '#8CE99A', cheek: '#FF85B3', eye: '#14331B', belly: '#E2FCE6' },
  { id: 'black', name: '黑金蛋小黑', body: '#373F4D', cheek: '#FFD43B', eye: '#FFFFFF', belly: '#64748B', darkFace: true },
];

export const FORTUNE_SLIPS = [
  { rank: '上上签', pun: '暴富不蛋疼', sub: '2027 财运滚滚 · 红包拿到手软' },
  { rank: '大吉签', pun: '万事都圆蛋', sub: '顺风顺水顺财神 · 烦恼全退散' },
  { rank: '锦鲤签', pun: '蛋愿人长久', sub: '欧气爆棚一整年 · 十连必出金' },
  { rank: '好运签', pun: '排位连胜不掉星', sub: '巅峰凤凰蛋附体 · 局局拿MVP' },
  { rank: '财神签', pun: '金蛋滚滚来', sub: '压岁钱翻倍涨 · 暴富就在今年' },
  { rank: '鸿运签', pun: '逢考必过蛋', sub: '思路丝滑开挂 · 学业事业双丰收' },
];

export const PRISMATIC_FORTUNE_SLIP = {
  rank: '特等欧皇签',
  pun: '天选暴富锦鲤蛋',
  sub: '2027 隐藏七彩欧气加身 · 万事暴富翻三倍!',
};

export const SHELL_RARITIES = {
  gold: {
    id: 'gold',
    name: '赤金招财蛋',
    badge: '🪙 赤金招财蛋',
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
    name: '翡翠玉福蛋',
    badge: '💚 稀有·翡翠玉福蛋 ×2金币',
    mult: 2,
    pitchBoost: 0.18,
    borderColor: '#34D399',
    bgColor: 'rgba(6, 58, 42, 0.88)',
    textColor: '#6EE7B7',
    barStart: '#059669',
    barEnd: '#6EE7B7',
    fx2D: ['#10B981', '#6EE7B7', '#D1FAE5', '#FFD43B'],
    fx3D: [0x10b981, 0x6ee7b7, 0xa7f3d0, 0xffd43b],
  },
  prismatic: {
    id: 'prismatic',
    name: '七彩欧皇蛋',
    badge: '🌈 隐藏·七彩欧皇蛋 ×3金币!',
    mult: 3,
    pitchBoost: 0.28,
    borderColor: '#F472B6',
    bgColor: 'rgba(68, 12, 74, 0.90)',
    textColor: '#FDE047',
    barStart: '#F472B6',
    barEnd: '#38BDF8',
    fx2D: ['#F472B6', '#38BDF8', '#FDE047', '#C084FC', '#FFFFFF'],
    fx3D: [0xf472b6, 0x38bdf8, 0xfde047, 0xc084fc],
  },
};

function shapeEggVertex(v, scale = 1.0) {
  // Plump iconic Eggy Party silhouette: slightly narrower dome crown, chubby lower belly
  const ny = v.y; // -1..1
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
  const g = ctx.createRadialGradient(256, 220, 30, 256, 256, 360);
  g.addColorStop(0, '#B91C1C');
  g.addColorStop(0.45, '#7A0A17');
  g.addColorStop(1, '#2B0409');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Festive radiating golden rays
  ctx.save();
  ctx.translate(256, 230);
  for (let i = 0; i < 16; i++) {
    ctx.rotate((Math.PI * 2) / 16);
    ctx.fillStyle = 'rgba(255,212,59,0.06)';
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
  return tex;
}

function makeEggyFaceTexture(palette, expression = 'happy') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);

  // Base smooth glossy color gradient
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, palette.belly);
  bg.addColorStop(0.22, palette.body);
  bg.addColorStop(0.85, palette.body);
  bg.addColorStop(1, palette.body);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Soft golden festive collar ribbon around bottom belly
  ctx.fillStyle = 'rgba(220, 38, 38, 0.92)';
  ctx.fillRect(0, 178, 512, 24);
  ctx.fillStyle = '#FFD43B';
  ctx.fillRect(0, 176, 512, 4);
  ctx.fillRect(0, 200, 512, 4);

  // Face center is at u = 0.25 -> x = 128, equator y = 114
  const fx = 128;
  const fy = 108;

  // Golden fortune medallion on scarf front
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

  // Rosy cheeks
  ctx.fillStyle = palette.cheek;
  ctx.globalAlpha = 0.58;
  ctx.beginPath();
  ctx.ellipse(fx - 46, fy + 20, 16, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(fx + 46, fy + 20, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Eyes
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

    // Cute white glossy eye catchlights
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

  // Mouth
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
    // Classic cute Eggy W-smile
    ctx.beginPath();
    ctx.arc(fx - 7, fy + 18, 7, 0.1 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fx + 7, fy + 18, 7, 0.08 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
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

  // Crimson rounded Caishen cap crown
  const crownGeo = new THREE.SphereGeometry(0.62, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const crown = new THREE.Mesh(crownGeo, redVelvet);
  crown.scale.set(1.05, 0.92, 1.0);
  hat.add(crown);

  // Golden headband trim
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.075, 12, 32), goldMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.06;
  hat.add(band);

  // Caishen hat side wing flaps (帽翅)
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

  // Sculpted Golden Ingot (金元宝) on front center of hat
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

  // Cute top red silk pom-pom
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), goldMat);
  pom.position.y = 0.58;
  hat.add(pom);

  return hat;
}

function buildShellChunks(shellRadius = 1.055) {
  // Create 12 evenly distributed Voronoi directions via Fibonacci lattice
  const count = 12;
  const dirs = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    dirs.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r).normalize());
  }

  // High-facet icosahedron partitioned cleanly into 12 crispy faceted gold plates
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

    // Compute local pivot center so shattering tumbles naturally
    const pivot = new THREE.Vector3();
    for (const v of verts) pivot.add(v);
    pivot.divideScalar(verts.length);

    const arr = new Float32Array(verts.length * 3);
    for (let i = 0; i < verts.length; i++) {
      // Slightly shrink toward pivot by 1.5% to create crisp golden foil seam lines!
      const lx = (verts[i].x - pivot.x) * 0.985;
      const ly = (verts[i].y - pivot.y) * 0.985;
      const lz = (verts[i].z - pivot.z) * 0.985;
      arr[i * 3] = lx;
      arr[i * 3 + 1] = ly;
      arr[i * 3 + 2] = lz;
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

export function createFortuneEggyStage(initialEggyIndex = 0) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 390 / 844, 0.1, 100);
  camera.position.set(0, 0.25, 5.5);
  camera.lookAt(0, 0.05, 0);

  // Festive crimson-gold backdrop plane behind everything
  const bgTex = makeBackdropTexture();
  const bgPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 22),
    new THREE.MeshBasicMaterial({ map: bgTex, depthWrite: false })
  );
  bgPlane.position.set(0, 0, -6.5);
  scene.add(bgPlane);

  // Warm three-point festive studio lighting
  scene.add(new THREE.HemisphereLight(0xfff6d6, 0x6b0b18, 1.25));

  const keyLight = new THREE.DirectionalLight(0xfff1c1, 2.2);
  keyLight.position.set(3.2, 4.8, 5.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xff595e, 1.5);
  rimLight.position.set(-4.2, 1.8, -2.5);
  scene.add(rimLight);

  const goldPoint = new THREE.PointLight(0xffd43b, 2.2, 14);
  goldPoint.position.set(0.2, 1.2, 3.2);
  scene.add(goldPoint);

  // Ambient floating golden bokeh lanterns in background
  const lanternOrbs = [];
  const orbGeo = new THREE.SphereGeometry(0.11, 12, 10);
  for (let i = 0; i < 18; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xffd43b : (i % 3 === 1 ? 0xff922b : 0xfff3bf),
      transparent: true,
      opacity: 0.35 + (i % 4) * 0.12,
    });
    const m = new THREE.Mesh(orbGeo, mat);
    const x = (Math.random() - 0.5) * 6.4;
    const y = (Math.random() - 0.5) * 8.0;
    const z = -2.2 - Math.random() * 3.0;
    m.position.set(x, y, z);
    const s = 0.55 + Math.random() * 1.15;
    m.scale.setScalar(s);
    scene.add(m);
    lanternOrbs.push({ mesh: m, speed: 0.25 + Math.random() * 0.35, phase: Math.random() * Math.PI * 2, baseX: x });
  }

  // Festive lacquer red & gold pedestal ring
  const pedestal = new THREE.Group();
  pedestal.position.y = -1.62;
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
  eggyRoot.position.y = -0.1;
  scene.add(eggyRoot);

  // Build deformable plump 3D Eggy body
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

  // Pre-build face textures for current Eggy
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

  // Cute nubby 3D arms & stubby feet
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

  // Caishen Red-Gold Ingot Hat on top!
  const hat = buildCaishenHat();
  hat.position.set(0, 1.15, 0.02);
  eggyRoot.add(hat);

  // Multi-piece golden crispy foil shell group
  const shellGroup = new THREE.Group();
  eggyRoot.add(shellGroup);
  const debrisGroup = new THREE.Group();
  scene.add(debrisGroup);

  const shellChunks = buildShellChunks(1.058);
  for (const ch of shellChunks) {
    shellGroup.add(ch.mesh);
  }

  // 3D Flying Gold Coins & 3D Fireworks Particles pools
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
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(coinGeo, coinMat);
      m.position.copy(origin);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      scene.add(m);
      const theta = Math.random() * Math.PI * 2;
      const spread = 0.4 + Math.random() * 0.9;
      coins3D.push({
        mesh: m,
        vx: Math.cos(theta) * speed * spread,
        vy: 2.4 + Math.random() * 3.4,
        vz: Math.sin(theta) * speed * spread + 0.6,
        rx: (Math.random() - 0.5) * 14,
        ry: (Math.random() - 0.5) * 14,
        life: 1.4 + Math.random() * 0.5,
      });
    }
  }

  function spawnFirework3D(origin, count = 26, palette = [0xffd43b, 0xff595e, 0xfff3bf, 0x4cc9f0, 0xff7eb6]) {
    for (let i = 0; i < count; i++) {
      const color = palette[i % palette.length];
      const m = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
      );
      m.position.copy(origin);
      scene.add(m);
      const u = Math.random() * 2 - 1;
      const phi = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const sp = 2.6 + Math.random() * 3.6;
      sparks3D.push({
        mesh: m,
        vx: Math.cos(phi) * s * sp,
        vy: u * sp + 1.2,
        vz: Math.sin(phi) * s * sp,
        life: 0.95 + Math.random() * 0.5,
        maxLife: 1.45,
      });
    }
  }

  // Spring-mass jelly physics state
  const spring = {
    sx: 1, sy: 1, sz: 1,
    vsx: 0, vsy: 0, vsz: 0,
    rotY: 0, vRotY: 0,
    rotX: 0, vRotX: 0,
    jumpY: 0, vJumpY: 0,
    exprTimer: 0,
  };
  const dents = []; // { dir: Vector3, depth, vel }
  let t = 0;
  let intactCount = shellChunks.length;
  let currentRarity = SHELL_RARITIES.gold;

  const PRISMATIC_SHADES = [0xf472b6, 0x38bdf8, 0xfde047, 0xc084fc];
  const JADE_SHADES = [0x10b981, 0x34d399, 0x6ee7b7];
  const GOLD_SHADES = [0xffd740, 0xffc107, 0xffe066];

  function applyShellRarity(rarityId = 'gold') {
    currentRarity = SHELL_RARITIES[rarityId] || SHELL_RARITIES.gold;
    for (let k = 0; k < shellChunks.length; k++) {
      const mat = shellChunks[k].mesh.material;
      if (currentRarity.id === 'jade') {
        mat.color.setHex(JADE_SHADES[k % JADE_SHADES.length]);
        mat.metalness = 0.22;
        mat.roughness = 0.08;
        mat.emissive.setHex(0x065f46);
        mat.emissiveIntensity = 0.34;
        mat.transparent = true;
        mat.opacity = 0.90;
      } else if (currentRarity.id === 'prismatic') {
        mat.color.setHex(PRISMATIC_SHADES[k % PRISMATIC_SHADES.length]);
        mat.metalness = 0.72;
        mat.roughness = 0.14;
        mat.emissive.setHex(PRISMATIC_SHADES[(k + 1) % PRISMATIC_SHADES.length]);
        mat.emissiveIntensity = 0.36;
        mat.transparent = true;
        mat.opacity = 0.95;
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

    // Move chunk from eggyRoot/shellGroup into world debrisGroup cleanly
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    chunk.mesh.getWorldPosition(worldPos);
    chunk.mesh.getWorldQuaternion(worldQuat);
    shellGroup.remove(chunk.mesh);
    debrisGroup.add(chunk.mesh);
    chunk.mesh.position.copy(worldPos);
    chunk.mesh.quaternion.copy(worldQuat);

    const out = chunk.outDir.clone().applyQuaternion(eggyRoot.quaternion).normalize();
    chunk.vel.copy(out).multiplyScalar(3.4 + Math.random() * 2.2);
    chunk.vel.y += 2.2 + Math.random() * 1.4;
    chunk.vel.z += 0.9;
    chunk.angVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    chunk.life = 1.65;

    const fxOrigin = worldHit || worldPos;
    spawnCoins3D(fxOrigin, 4 + currentRarity.mult * 2, 3.8);
    spawnFirework3D(fxOrigin, 11, currentRarity.fx3D);
    return true;
  }

  function hitInteract(ndcX, ndcY, isRub = false) {
    ndcVec.set(ndcX, ndcY);
    raycaster.setFromCamera(ndcVec, camera);

    const targets = intactCount > 0
      ? shellChunks.filter((c) => c.intact).map((c) => c.mesh).concat([bodyMesh])
      : [bodyMesh, hat];
    const hits = raycaster.intersectObjects(targets, true);

    let hitPoint = new THREE.Vector3(ndcX * 1.1, ndcY * 1.1, 1.0);
    let localDir = new THREE.Vector3(ndcX, ndcY, 1.0).normalize();
    let hitEggy = false;

    if (hits.length > 0) {
      hitEggy = true;
      hitPoint = hits[0].point.clone();
      const invMat = new THREE.Matrix4().copy(eggyRoot.matrixWorld).invert();
      localDir = hitPoint.clone().applyMatrix4(invMat).normalize();
    } else if (!isRub && Math.abs(ndcX) < 0.72 && Math.abs(ndcY) < 0.62) {
      // Generous forgiving tap radius around center Eggy
      hitEggy = true;
    }

    if (!hitEggy) return { hit: false };

    // Always visibly dent & squish the plump Eggy underneath!
    addPokeDent(localDir, isRub ? 0.16 : 0.30);
    applySquish(isRub ? 1.8 : 4.2, isRub ? -2.2 : -5.4, ndcX * (isRub ? 2.5 : 5.5), -ndcY * 2.4);

    if (intactCount > 0) {
      // Find nearest intact chunk to localDir and crack it off!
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
        cracked++;
      }
      // On tap (not light rub), if <=2 chunks left or randomly 35%, pop an extra adjacent shard for 8-10 tap pacing!
      if (!isRub && intactCount > 0 && (intactCount === 1 || Math.random() < 0.35)) {
        let second = null;
        let secondDot = -2;
        for (const ch of shellChunks) {
          if (!ch.intact) continue;
          const d = ch.outDir.dot(localDir);
          if (d > secondDot) {
            secondDot = d;
            second = ch;
          }
        }
        if (second) {
          detachChunk(second, hitPoint);
          cracked++;
        }
      }

      // Shake remaining chunks with golden tension
      for (const ch of shellChunks) {
        if (ch.intact) ch.jitter = 1.0;
      }

      setExpression('surprised', 0.42);

      // Did we just shatter 100% of the shell?!
      if (intactCount === 0) {
        spring.vJumpY = 6.8;
        spring.vRotY = 15.5;
        spring.vsx = 4.0;
        spring.vsy = 5.5;
        setExpression('ecstatic', 3.5);
        spawnCoins3D(new THREE.Vector3(0, 0.3, 0.6), 18 + currentRarity.mult * 8, 5.4);
        spawnFirework3D(new THREE.Vector3(-1.3, 1.5, -0.8), 32, currentRarity.fx3D);
        spawnFirework3D(new THREE.Vector3(1.3, 1.3, -0.8), 32, currentRarity.fx3D);
        spawnFirework3D(new THREE.Vector3(0, 1.9, -1.0), 36);
        return { hit: true, cracked, shatteredAll: true, intactCount: 0, totalChunks: shellChunks.length };
      }

      return { hit: true, cracked, shatteredAll: false, intactCount, totalChunks: shellChunks.length };
    } else {
      // Soft post-crack free squishing!
      setExpression(isRub ? 'ecstatic' : 'surprised', 0.55);
      if (!isRub) {
        spring.vJumpY = Math.max(spring.vJumpY, 2.2);
        spawnFirework3D(hitPoint, 7, [0xffd43b, 0xfff3bf, 0xff7eb6]);
      }
      return { hit: true, cracked: 0, shatteredAll: false, freeSquish: true, intactCount: 0, totalChunks: shellChunks.length };
    }
  }

  function slapWithFish() {
    applySquish(7.2, -6.4, 21.0, 3.2);
    spring.vJumpY = 4.6;
    addPokeDent(new THREE.Vector3(0.85, 0.1, 0.52), 0.38);
    setExpression('dizzy', 0.95);
    spawnCoins3D(new THREE.Vector3(0, 0.4, 0.7), 22, 5.0);
    spawnFirework3D(new THREE.Vector3(0, 0.5, 0.8), 22, [0xffd43b, 0xfff3bf, 0x4cc9f0]);
  }

  function wrapNewEgg(nextIndex, rarityId = 'gold') {
    eggyIndex = ((nextIndex ?? (eggyIndex + 1)) % EGGY_3D_PALETTE.length + EGGY_3D_PALETTE.length) % EGGY_3D_PALETTE.length;
    const pal = EGGY_3D_PALETTE[eggyIndex];
    bodyMat.map = getFaceTex(eggyIndex, 'happy');
    bodyMat.needsUpdate = true;
    limbMat.color.set(pal.body);
    currentExpression = 'happy';

    applyShellRarity(rarityId);

    // Reattach all 12 shell chunks cleanly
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
    spring.vJumpY = 4.2;
    spring.vRotY = 9.0;
    spring.vsx = 3.5;
    spring.vsy = -3.5;
    spawnFirework3D(new THREE.Vector3(0, 0.2, 0.8), 26, currentRarity.fx3D);
    return pal;
  }

  function resize(w, h) {
    camera.aspect = w / Math.max(1, h);
    camera.position.z = Math.max(6.0, 4.25 / Math.max(0.42, camera.aspect));
    camera.updateProjectionMatrix();
  }

  function update(dt, autoSpin = false) {
    t += dt;

    // Float background golden orbs
    for (const o of lanternOrbs) {
      o.mesh.position.y += o.speed * dt;
      o.mesh.position.x = o.baseX + Math.sin(t * 1.1 + o.phase) * 0.25;
      if (o.mesh.position.y > 4.2) o.mesh.position.y = -4.2;
    }

    // Expression timer reset
    if (spring.exprTimer > 0) {
      spring.exprTimer -= dt;
      if (spring.exprTimer <= 0 && currentExpression !== 'happy') {
        currentExpression = 'happy';
        bodyMat.map = getFaceTex(eggyIndex, 'happy');
        bodyMat.needsUpdate = true;
      }
    }

    // Spring-mass jelly bounce physics
    const k = 165;
    const damp = 10.5;
    spring.vsx += ((1 - spring.sx) * k - spring.vsx * damp) * dt;
    spring.vsy += ((1 - spring.sy) * k - spring.vsy * damp) * dt;
    spring.vsz += ((1 - spring.sz) * k - spring.vsz * damp) * dt;
    spring.sx = Math.max(0.68, Math.min(1.42, spring.sx + spring.vsx * dt));
    spring.sy = Math.max(0.64, Math.min(1.45, spring.sy + spring.vsy * dt));
    spring.sz = Math.max(0.68, Math.min(1.42, spring.sz + spring.vsz * dt));

    // Jump gravity + landing squish
    if (spring.jumpY > 0 || spring.vJumpY > 0) {
      spring.vJumpY -= 19.5 * dt;
      spring.jumpY += spring.vJumpY * dt;
      if (spring.jumpY <= 0) {
        spring.jumpY = 0;
        if (spring.vJumpY < -2.0) {
          spring.vsx += 3.2;
          spring.vsy -= 3.8;
        }
        spring.vJumpY = 0;
      }
    }

    // Rotation damping & gentle idle showcase wobble
    if (autoSpin) {
      spring.rotY += dt * 0.78 + spring.vRotY * dt;
      spring.vRotY *= Math.pow(0.08, dt);
    } else {
      spring.rotY += spring.vRotY * dt;
      spring.vRotY *= Math.pow(0.05, dt);
      // Gently return toward front-facing when near rest so face stays visible!
      if (Math.abs(spring.vRotY) < 0.8) {
        const wrapped = ((spring.rotY + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        spring.rotY = wrapped * Math.pow(0.18, dt);
      }
    }
    spring.vRotX += (-spring.rotX * 42 - spring.vRotX * 8) * dt;
    spring.rotX += spring.vRotX * dt;

    // Apply transforms to root
    const idleBob = Math.sin(t * 2.6) * 0.055;
    eggyRoot.position.y = -0.14 + idleBob + spring.jumpY;
    eggyRoot.rotation.y = spring.rotY + Math.sin(t * 1.4) * 0.14;
    eggyRoot.rotation.x = spring.rotX;
    eggyRoot.scale.set(spring.sx, spring.sy, spring.sz);

    // Cute arm & hat secondary wiggle
    const armSwing = Math.sin(t * 4.2) * 0.14 + Math.abs(spring.vsy) * 0.04;
    leftArm.position.y = -0.05 + armSwing;
    rightArm.position.y = -0.05 - armSwing * 0.8;
    hat.rotation.z = Math.sin(t * 3.1) * 0.05 - spring.vRotY * 0.015;
    hat.position.y = 1.15 + Math.max(0, spring.vsy * 0.014);

    // Update localized vertex dents on 3D Eggy mesh
    let needVertexUpdate = dents.length > 0;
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
        let bx = baseBodyPositions[i * 3];
        let by = baseBodyPositions[i * 3 + 1];
        let bz = baseBodyPositions[i * 3 + 2];
        const nx = baseBodyNormals[i * 3];
        const ny = baseBodyNormals[i * 3 + 1];
        const nz = baseBodyNormals[i * 3 + 2];
        let offset = 0;
        for (let k = 0; k < dents.length; k++) {
          const d = dents[k];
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

    // Update shell chunks (intact shimmer jitter + prismatic iridescence + detached flying physics!)
    const stressGlow = (currentRarity.id === 'gold' ? 0.22 : 0.34) + (1 - intactCount / shellChunks.length) * 0.45;
    for (const ch of shellChunks) {
      if (ch.intact) {
        const idx = ch.mesh.userData.chunkIndex;
        ch.mesh.material.emissiveIntensity = stressGlow + Math.sin(t * 6 + idx) * 0.09;
        if (currentRarity.id === 'prismatic') {
          const hue = ((t * 0.22 + idx * 0.083) % 1 + 1) % 1;
          ch.mesh.material.color.setHSL(hue, 0.88, 0.68);
          ch.mesh.material.emissive.setHSL((hue + 0.33) % 1, 0.85, 0.38);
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

    // Update 3D spinning coins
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

    // Update 3D fireworks sparks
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

    // Warm flickering gold light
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
    getCurrentPalette: () => EGGY_3D_PALETTE[eggyIndex],
    getCurrentRarity: () => currentRarity,
    getEggyIndex: () => eggyIndex,
  };
}
