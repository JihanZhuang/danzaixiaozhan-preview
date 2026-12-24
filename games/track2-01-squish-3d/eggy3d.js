/**
 * Adorable glossy 3D Eggy with per-vertex silicone spring-damper physics,
 * 6 authentic Eggy skins & dynamic facial expressions, 3D caramel shell shards,
 * 3D salted fish slap prop, and 3D neon headphones + disco lighting.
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

function paintEggyFace(ctx, w, h, skin, expr) {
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

  // Cheeks blush
  const blushAlpha = expr === 'surprised' || expr === 'squished' || expr === 'dizzy' ? 0.72 : 0.48;
  const blushColor = skin.id === 'red' ? '#FFE066' : skin.id === 'black' ? '#FF7EB6' : '#FF5C8A';
  for (const dir of [-1, 1]) {
    const bx = cx + dir * 68;
    const by = faceY + 28;
    ctx.save();
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, 24);
    g.addColorStop(0, blushColor);
    g.addColorStop(1, 'rgba(255,92,138,0)');
    ctx.globalAlpha = blushAlpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(bx, by, 24, 15, 0, 0, Math.PI * 2);
    ctx.fill();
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

    const rScale = expr === 'surprised' ? 1.16 : 1.0;

    if (skin.eyeStyle === 'pink') {
      // Pink Eggy: iconic green starry eyes!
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
      // Blue Eggy: cool half-lidded chill eyes!
      ctx.fillStyle = '#171C2E';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 2, 19 * rScale, 22 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 5, ey - 3, 6.5, 0, Math.PI * 2);
      ctx.arc(ex + 6, ey + 7, 3, 0, Math.PI * 2);
      ctx.fill();
      // Half-lid cover unless surprised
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
      // Black Eggy: mischievous bright cartoon eyes peeking out of bandit mask!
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
      // Green Eggy: soft big adorable glossy eyes!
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
      // Red Eggy: fierce cute determined eyes + angled brows!
      ctx.fillStyle = '#1F1622';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 2, 18 * rScale, 22 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 5, ey - 6, 7 * rScale, 0, Math.PI * 2);
      ctx.arc(ex + 5, ey + 7, 3.2, 0, Math.PI * 2);
      ctx.fill();
      // Cute fierce brow
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * 18, ey - 18);
      ctx.lineTo(ex + side * 16, ey - 28);
      ctx.stroke();
    } else {
      // Yellow Eggy: classic iconic big joyful oval glossy eyes!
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

    // Angry brows overlay when expression is angry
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
  } else if (skin.eyeStyle === 'blue') {
    // Cool smirk
    ctx.beginPath();
    ctx.moveTo(cx - 14, my + 4);
    ctx.quadraticCurveTo(cx + 2, my + 10, cx + 16, my - 2);
    ctx.stroke();
  } else if (skin.eyeStyle === 'black') {
    // Mischievous grin
    ctx.beginPath();
    ctx.moveTo(cx - 18, my + 1);
    ctx.quadraticCurveTo(cx, my + 15, cx + 18, my + 1);
    ctx.stroke();
  } else {
    // Classic cute Eggy cat-like 'w' smile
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

export function createEggyStage(initialSkin = 'yellow') {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 390 / 844, 0.1, 50);
  camera.position.set(0, 0.18, 6.2);
  camera.lookAt(0, -0.05, 0);

  // Soft pastel studio backdrop sphere/plane via scene.background
  const bgColor = new THREE.Color(EGGY_SKINS[initialSkin]?.bgBot || '#FFD8A8');
  scene.background = bgColor;

  // Lighting
  const hemi = new THREE.HemisphereLight('#FFFFFF', '#94A3B8', 1.35);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#FFFBF0', 1.65);
  keyLight.position.set(3.2, 5.2, 4.5);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight('#FFE8A3', 2.4, 15);
  rimLight.position.set(-3.2, 2.4, -2.5);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight('#E0F2FE', 1.1, 12);
  fillLight.position.set(2.8, -1.8, 3.2);
  scene.add(fillLight);

  // Disco lights (active when wearing headphones!)
  const discoLights = [
    new THREE.PointLight('#FF4D94', 0, 14),
    new THREE.PointLight('#38BDF8', 0, 14),
    new THREE.PointLight('#FFD43B', 0, 14),
  ];
  for (const l of discoLights) scene.add(l);

  // Studio floor podium + soft radial shadow
  const floorGroup = new THREE.Group();
  floorGroup.position.set(0, -1.68, 0);
  scene.add(floorGroup);

  const podiumGeo = new THREE.CylinderGeometry(2.15, 2.35, 0.24, 48);
  const podiumMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.42,
    metalness: 0.04,
    transparent: true,
    opacity: 0.52,
  });
  const podium = new THREE.Mesh(podiumGeo, podiumMat);
  podium.position.y = -0.14;
  floorGroup.add(podium);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: makeSoftShadowTex(),
    transparent: true,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.01;
  floorGroup.add(shadowPlane);

  // Main Eggy Root (position, bounce, fling, spin)
  const eggyRoot = new THREE.Group();
  scene.add(eggyRoot);

  // Inner Squash Group (uniform/anisotropic squash & stretch!)
  const squashGroup = new THREE.Group();
  eggyRoot.add(squashGroup);

  // Offscreen face canvas texture (1024x512 HD supersampled for crisp eyes/mouth)
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 1024;
  faceCanvas.height = 512;
  const faceCtx = faceCanvas.getContext('2d');
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 4;

  // High-subdivision deformable ovoid Eggy body!
  // phiStart = -PI/2 puts u=0.5 squarely facing +Z (camera) with seam on back!
  const bodyGeo = new THREE.SphereGeometry(1.16, 36, 28, -Math.PI / 2, Math.PI * 2);
  const posAttr = bodyGeo.attributes.position;
  const vertCount = posAttr.count;
  const basePos = new Float32Array(vertCount * 3);
  const disp = new Float32Array(vertCount * 3);
  const vel = new Float32Array(vertCount * 3);

  for (let i = 0; i < vertCount; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);
    const yn = y / 1.16; // -1..1
    // Iconic plump Eggy silhouette: fuller cute tummy below, slightly tapered round dome above
    const lowerBulge = yn < 0 ? 1 + 0.1 * Math.sin(-yn * Math.PI) : 1 - 0.065 * yn * yn;
    x *= lowerBulge;
    z *= lowerBulge;
    y *= 1.11;
    // Gentle flat base cushion
    if (y < -1.08) y = -1.08 + (y + 1.08) * 0.48;
    posAttr.setXYZ(i, x, y, z);
    basePos[i * 3] = x;
    basePos[i * 3 + 1] = y;
    basePos[i * 3 + 2] = z;
  }
  bodyGeo.computeVertexNormals();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: faceTex,
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  squashGroup.add(bodyMesh);

  // Accessory material shared for arms & antenna
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: EGGY_SKINS[initialSkin].body,
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.8,
    clearcoatRoughness: 0.16,
  });
  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: EGGY_SKINS[initialSkin].shoe,
    roughness: 0.34,
    metalness: 0.05,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
  });

  // Top cute antenna sprout with bobbing ball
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

  // === 3D TOY 1: Sleek Neon Headphones ===
  const headphonesGroup = new THREE.Group();
  headphonesGroup.visible = false;
  squashGroup.add(headphonesGroup);

  const bandMat = new THREE.MeshPhysicalMaterial({ color: '#1E293B', roughness: 0.25, metalness: 0.35, clearcoat: 0.8 });
  const neonMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0EA5E9', emissiveIntensity: 0.9, roughness: 0.2 });
  const padMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.65 });

  const headband = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.11, 14, 32, Math.PI), bandMat);
  headband.position.set(0, 0.15, 0.02);
  headphonesGroup.add(headband);

  for (const side of [-1, 1]) {
    const cup = new THREE.Group();
    cup.position.set(side * 1.24, 0.16, 0.02);
    cup.rotation.z = side * Math.PI / 2;
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.24, 20), bandMat);
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 20), padMat);
    cushion.position.y = -0.14;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.045, 10, 22), neonMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.13;
    cup.add(outer, cushion, ring);
    headphonesGroup.add(cup);
  }

  // === 3D TOY 2: Crispy Caramel Shell Shards (24 faceted shards!) ===
  const shellGroup = new THREE.Group();
  squashGroup.add(shellGroup);
  const flyingShardsGroup = new THREE.Group();
  scene.add(flyingShardsGroup);

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: '#F59E0B',
    emissive: '#B45309',
    emissiveIntensity: 0.12,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
  });

  const shellShards = [];
  const flyingShards = [];

  function buildCrispyShell() {
    clearShell();
    // Build 20 curved glossy caramel-glaze shell plates hugging the exact Eggy silhouette!
    const ico = new THREE.IcosahedronGeometry(1, 0);
    const nonIdx = ico.toNonIndexed();
    const posA = nonIdx.attributes.position;
    const faceCount = Math.floor(posA.count / 3);
    const shellScale = 1.055;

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
      if (centerDir.y < -0.78) continue; // leave shoes clear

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
    const alive = shellShards.filter(s => s.intact);
    if (!alive.length) return { cracked: 0, remaining: 0 };
    // Sort closest to hit point
    if (hitLocalVec) {
      alive.sort((a, b) => a.mesh.position.distanceToSquared(hitLocalVec) - b.mesh.position.distanceToSquared(hitLocalVec));
    }
    const toBreak = alive.slice(0, Math.min(count, alive.length));
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    for (const s of toBreak) {
      s.intact = false;
      s.mesh.getWorldPosition(worldPos);
      s.mesh.getWorldQuaternion(worldQuat);
      shellGroup.remove(s.mesh);
      s.mesh.position.copy(worldPos);
      s.mesh.quaternion.copy(worldQuat);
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
    const remaining = shellShards.filter(s => s.intact).length;
    return { cracked: toBreak.length, remaining };
  }

  // === 3D TOY 3: Stylized 3D Salted Fish Slap Prop ===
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

  // State
  let currentSkin = EGGY_SKINS[initialSkin] || EGGY_SKINS.yellow;
  let currentExpr = 'happy';
  let exprTimer = 0;
  let blinkTimer = 2.6;
  let dizzyTimer = 0;
  let headphonesOn = false;
  let headphoneDrop = 0;
  let fishAnim = 0; // >0 while slapping
  let fishHitDone = false;
  let onFishImpact = null;

  // Overload transformation state (Lv.1 Inflated, Lv.2 Dance Frenzy, Lv.3+ Golden Legend)
  let overloadTier = 0;
  let overloadTimer = 0;

  // Physics state for whole Eggy (position, bounce, fling, squash)
  const pos = new THREE.Vector3(0, 0, 0);
  const linVel = new THREE.Vector3(0, 0, 0);
  const targetPos = new THREE.Vector3(0, 0, 0);
  let rotY = 0;
  let rotVelY = 0;
  let rotZ = 0;
  let scaleX = 1, scaleY = 1, scaleZ = 1;
  let scaleVelX = 0, scaleVelY = 0, scaleVelZ = 0;
  let targetScaleX = 1, targetScaleY = 1, targetScaleZ = 1;
  let antennaTiltX = 0, antennaTiltZ = 0;
  let isHolding = false;
  let isDragging = false;
  let holdTime = 0;
  let vertEnergy = 0;
  let beatTime = 0;
  let t = 0;

  function applyFaceTexture() {
    faceCtx.setTransform(2, 0, 0, 2, 0, 0);
    paintEggyFace(faceCtx, 512, 256, currentSkin, currentExpr);
    faceTex.needsUpdate = true;
  }

  function applyOverloadMaterial(tier) {
    if (tier >= 3) {
      bodyMat.emissive.set('#F59E0B');
      bodyMat.emissiveIntensity = 0.28;
      bodyMat.roughness = 0.14;
      bodyMat.metalness = 0.18;
      skinMat.emissive.set('#F59E0B');
      skinMat.emissiveIntensity = 0.24;
      skinMat.roughness = 0.14;
      skinMat.metalness = 0.18;
      rimLight.color.set('#FDE047');
      rimLight.intensity = 3.6;
    } else {
      bodyMat.emissive.set('#000000');
      bodyMat.emissiveIntensity = 0;
      bodyMat.roughness = 0.28;
      bodyMat.metalness = 0.02;
      skinMat.emissive.set('#000000');
      skinMat.emissiveIntensity = 0;
      skinMat.roughness = 0.28;
      skinMat.metalness = 0.02;
      rimLight.color.set(currentSkin.rim);
      rimLight.intensity = 2.4;
    }
  }

  function resetLimbPose() {
    leftArmPivot.rotation.set(0, 0, 0);
    rightArmPivot.rotation.set(0, 0, 0);
    leftShoe.position.set(-0.44, -1.24, 0.14);
    leftShoe.rotation.set(Math.PI / 2, 0, 0);
    rightShoe.position.set(0.44, -1.24, 0.14);
    rightShoe.rotation.set(Math.PI / 2, 0, 0);
  }

  function triggerOverload(level) {
    overloadTier = level <= 1 ? 1 : level === 2 ? 2 : 3;
    overloadTimer = 6.0;
    applyOverloadMaterial(overloadTier);
    if (overloadTier === 1) {
      scaleVelX += 4.2;
      scaleVelY += 4.6;
      scaleVelZ += 4.2;
      linVel.y = Math.max(linVel.y, 3.4);
      setExpression('surprised', 1.4);
    } else if (overloadTier === 2) {
      scaleVelX += 3.4;
      scaleVelY += 4.0;
      scaleVelZ += 3.4;
      linVel.y = Math.max(linVel.y, 4.2);
      setExpression('wink', 1.6);
    } else {
      scaleVelX += 4.0;
      scaleVelY += 4.8;
      scaleVelZ += 4.0;
      linVel.y = Math.max(linVel.y, 4.5);
      setExpression('wink', 1.8);
    }
  }

  function clearOverload() {
    overloadTier = 0;
    overloadTimer = 0;
    applyOverloadMaterial(0);
    resetLimbPose();
  }

  function setSkin(skinId) {
    currentSkin = EGGY_SKINS[skinId] || EGGY_SKINS.yellow;
    skinMat.color.set(currentSkin.body);
    shoeMat.color.set(currentSkin.shoe);
    rimLight.color.set(overloadTier >= 3 ? '#FDE047' : currentSkin.rim);
    if (!headphonesOn) bgColor.set(currentSkin.bgBot);
    applyFaceTexture();
    // Cute pop bounce on skin change
    scaleVelX += 2.6;
    scaleVelY -= 2.2;
    scaleVelZ += 2.6;
  }

  function setExpression(expr, duration = 0.7) {
    if (currentExpr !== expr) {
      currentExpr = expr;
      applyFaceTexture();
    }
    exprTimer = duration;
  }

  // Local 3D silicone poke dent right at hitLocalPos!
  function pokeAt(hitLocalPos, strength = 0.42, opts = {}) {
    const isMicro = Boolean(opts.micro);
    const hx = hitLocalPos.x;
    const hy = hitLocalPos.y;
    const hz = hitLocalPos.z;
    const invLen = 1 / Math.max(0.001, Math.hypot(hx, hy, hz));
    const nx = hx * invLen;
    const ny = hy * invLen;
    const nz = hz * invLen;

    const radiusSq = isMicro ? 0.56 : 0.85;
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

    if (isMicro) {
      scaleVelX += 0.55;
      scaleVelY -= 0.46;
      scaleVelZ += 0.55;
      rotVelY += hx * 0.42;
      if (dizzyTimer <= 0) setExpression(overloadTier === 1 ? 'surprised' : 'wink', 0.32);
    } else {
      // Gentle whole-body reactive wobble away from poke
      scaleVelX += 1.8;
      scaleVelY -= 1.6;
      scaleVelZ += 1.8;
      rotVelY += hx * 2.2;
      setExpression('surprised', 0.65);
    }
  }

  function triggerFishSlap(impactCb) {
    fishAnim = 0.62;
    fishHitDone = false;
    onFishImpact = impactCb || null;
    fishGroup.visible = true;
  }

  function toggleHeadphones() {
    headphonesOn = !headphonesOn;
    headphonesGroup.visible = headphonesOn;
    if (headphonesOn) {
      headphoneDrop = 1.0;
      beatTime = 0;
      setExpression('wink', 1.4);
      scaleVelY -= 3.2;
      scaleVelX += 2.6;
      scaleVelZ += 2.6;
    } else {
      for (const l of discoLights) l.intensity = 0;
      bgColor.set(currentSkin.bgBot);
      setExpression('happy', 0.4);
    }
    return headphonesOn;
  }

  function setHoldSquash(active, hTime = 0) {
    isHolding = active;
    holdTime = hTime;
    if (active) {
      const p = Math.min(1, hTime / 0.65);
      targetScaleY = 1 - p * 0.58; // down to 0.42!
      const bulge = 1 + p * 0.48;  // up to 1.48!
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
    linVel.y = 4.6 + p * 4.4;
    scaleVelY += 5.5 + p * 4.0;
    scaleVelX -= 3.5;
    scaleVelZ -= 3.5;
    setExpression('wink', 0.75);
  }

  function setDragPull(dxWorld, dyWorld) {
    isDragging = true;
    targetPos.set(
      Math.max(-1.65, Math.min(1.65, dxWorld)),
      Math.max(-1.1, Math.min(1.45, dyWorld)),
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
      Math.max(-10, Math.min(12, vyWorld)),
      0
    );
    rotVelY += vxWorld * 0.7;
  }

  function raycastBody(ndcX, ndcY) {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
    const hits = raycaster.intersectObject(bodyMesh, false);
    if (hits.length > 0) {
      const localPt = bodyMesh.worldToLocal(hits[0].point.clone());
      return { hit: true, localPt, worldPt: hits[0].point };
    }
    return { hit: false, localPt: null, worldPt: null };
  }

  function update(dt, wallCb) {
    t += dt;

    // 6-second Overload Mode countdown
    if (overloadTimer > 0) {
      overloadTimer -= dt;
      if (overloadTimer <= 0) {
        clearOverload();
      } else if (overloadTier >= 3) {
        const pulse = 0.28 + Math.sin(t * 7.5) * 0.05;
        bodyMat.emissiveIntensity = pulse;
        skinMat.emissiveIntensity = pulse * 0.85;
      }
    }

    // Expression & natural blinking
    if (dizzyTimer > 0) {
      dizzyTimer -= dt;
      dizzyHalo.visible = true;
      dizzyHalo.rotation.y += dt * 5.2;
      for (let i = 0; i < starMeshes.length; i++) {
        const a = (i / starMeshes.length) * Math.PI * 2;
        starMeshes[i].position.set(Math.cos(a) * 0.95, Math.sin(t * 7 + i) * 0.12, Math.sin(a) * 0.95);
        starMeshes[i].rotation.y += dt * 4;
      }
      if (dizzyTimer <= 0) {
        dizzyHalo.visible = false;
        setExpression('happy', 0);
      }
    } else if (exprTimer > 0) {
      exprTimer -= dt;
      if (exprTimer <= 0) {
        currentExpr = headphonesOn ? 'wink' : 'happy';
        applyFaceTexture();
      }
    } else if (overloadTimer > 0 && overloadTier === 1) {
      // Lv.1 Inflated Giant Eggy alternates floating surprised / happy expression!
      const wantExpr = Math.sin(t * 3.4) > 0.15 ? 'surprised' : 'happy';
      if (currentExpr !== wantExpr) {
        currentExpr = wantExpr;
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

    // Whole-body spring + fling wall bounce physics
    if (isDragging) {
      pos.lerp(targetPos, Math.min(1, dt * 18));
      linVel.multiplyScalar(0.5);
    } else {
      // Spring softly toward center when slow, or bounce off invisible viewport walls!
      const wallX = 1.62;
      const wallTop = 1.65;
      const wallBot = -0.35;

      // Gravity when elevated above floor
      if (pos.y > 0.02 || linVel.y > 0) {
        linVel.y -= 17.5 * dt;
      }
      // Gentle return spring toward x=0, y=0
      linVel.x += -pos.x * 16.0 * dt;
      linVel.y += -pos.y * 10.5 * dt;
      linVel.multiplyScalar(Math.exp(-dt * 2.4));

      pos.addScaledVector(linVel, dt);

      if (pos.x < -wallX) {
        pos.x = -wallX;
        const speed = Math.abs(linVel.x);
        linVel.x = speed * 0.72;
        if (speed > 2.4) {
          scaleVelX -= 4.2;
          scaleVelY += 3.2;
          pokeAt(new THREE.Vector3(-1.1, 0, 0.2), 0.36);
          if (speed > 5.5) { dizzyTimer = 1.4; setExpression('dizzy', 1.4); }
          wallCb?.('left', speed);
        }
      } else if (pos.x > wallX) {
        pos.x = wallX;
        const speed = Math.abs(linVel.x);
        linVel.x = -speed * 0.72;
        if (speed > 2.4) {
          scaleVelX -= 4.2;
          scaleVelY += 3.2;
          pokeAt(new THREE.Vector3(1.1, 0, 0.2), 0.36);
          if (speed > 5.5) { dizzyTimer = 1.4; setExpression('dizzy', 1.4); }
          wallCb?.('right', speed);
        }
      }
      if (pos.y > wallTop) {
        pos.y = wallTop;
        const speed = Math.abs(linVel.y);
        linVel.y = -speed * 0.65;
        if (speed > 2.4) {
          scaleVelY -= 4.2;
          scaleVelX += 3.2;
          scaleVelZ += 3.2;
          wallCb?.('top', speed);
        }
      } else if (pos.y < wallBot) {
        pos.y = wallBot;
        const speed = Math.abs(linVel.y);
        linVel.y = speed * 0.56;
        if (speed > 2.2) {
          scaleVelY -= Math.min(5.5, speed * 0.7);
          scaleVelX += Math.min(4.2, speed * 0.52);
          scaleVelZ += Math.min(4.2, speed * 0.52);
          wallCb?.('bottom', speed);
        }
      }
    }

    // Rotation return spring (unless spinning from fish slap!)
    rotY += rotVelY * dt;
    rotVelY *= Math.exp(-dt * 4.2);
    if (Math.abs(rotVelY) < 1.2) {
      // Smoothly bring rotY back to nearest multiple of 2*PI so Eggy always faces camera again!
      const danceTwist = (overloadTimer > 0 && overloadTier === 2) ? Math.sin(t * 15 * 0.5) * 0.24 : 0;
      const nearest = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2 + danceTwist;
      rotY += (nearest - rotY) * Math.min(1, dt * 6.5);
    }

    // Disco rhythm bounce when headphones are on!
    let discoBounceY = 0;
    let discoTilt = 0;
    if (headphonesOn) {
      beatTime += dt * (128 / 60) * Math.PI * 2; // 128 BPM!
      const beat = Math.abs(Math.sin(beatTime * 0.5));
      discoBounceY = beat * 0.24;
      discoTilt = Math.sin(beatTime * 0.5) * 0.14;

      if (headphoneDrop > 0) {
        headphoneDrop = Math.max(0, headphoneDrop - dt * 4.5);
        headphonesGroup.position.y = headphoneDrop * headphoneDrop * 2.2;
      } else {
        headphonesGroup.position.y = 0;
      }

      // Rotating vibrant disco lights + pulsing dark neon studio!
      bgColor.setHSL((t * 0.14) % 1, 0.55, 0.18);
      for (let i = 0; i < discoLights.length; i++) {
        const a = t * 2.4 + i * ((Math.PI * 2) / 3);
        discoLights[i].position.set(Math.cos(a) * 3.8, 1.8 + Math.sin(t * 3 + i) * 0.9, Math.sin(a) * 3.2 + 1.5);
        discoLights[i].intensity = 3.2 + Math.sin(beatTime + i) * 1.4;
      }
    }

    // Overload active motion & plump base scale!
    let overloadLiftY = 0;
    let overloadTilt = 0;
    let baseMult = 1.0;
    if (overloadTimer > 0) {
      if (overloadTier === 1) {
        // Lv.1: 1.22x Inflated Giant Eggy with buoyant float & soft jelly wobble!
        baseMult = 1.22;
        overloadLiftY = 0.14 + Math.sin(t * 4.2) * 0.07;
        overloadTilt = Math.sin(t * 3.2) * 0.06;
      } else if (overloadTier === 2) {
        // Lv.2: Energetic Dance Frenzy!
        const dp = t * 15;
        baseMult = 1.04;
        overloadLiftY = Math.abs(Math.sin(dp * 0.5)) * 0.28;
        overloadTilt = Math.sin(dp * 0.5) * 0.21;
      } else if (overloadTier >= 3) {
        // Lv.3+: Golden Jelly Legend!
        baseMult = 1.09;
        overloadLiftY = Math.abs(Math.sin(t * 5.6)) * 0.13;
        overloadTilt = Math.sin(t * 4.4) * 0.07;
      }
    }

    // Squash & stretch spring-damper
    const kS = 140;
    const cS = 10.5;
    let tx = targetScaleX * baseMult;
    let ty = targetScaleY * baseMult;
    let tz = targetScaleZ * baseMult;
    if (overloadTimer > 0 && overloadTier === 1) {
      // Plump jelly wobble around 1.22x scale
      tx += Math.sin(t * 9.6) * 0.045;
      ty += Math.cos(t * 8.8) * 0.045;
      tz += Math.sin(t * 10.2 + 1.1) * 0.045;
    }
    if (isHolding && holdTime > 0.2) {
      // Micro-tremor tension wobble while squashed!
      const wob = Math.sin(t * 48) * 0.025 * Math.min(1, holdTime);
      tx += wob;
      ty -= wob * 0.6;
      tz += wob;
    } else if (!isDragging) {
      // Gentle alive idle breathing
      const breath = Math.sin(t * 2.8) * 0.022;
      ty += breath;
      tx -= breath * 0.5;
      tz -= breath * 0.5;
    }
    scaleVelX += ((tx - scaleX) * kS - scaleVelX * cS) * dt;
    scaleVelY += ((ty - scaleY) * kS - scaleVelY * cS) * dt;
    scaleVelZ += ((tz - scaleZ) * kS - scaleVelZ * cS) * dt;
    scaleX = Math.max(0.36, Math.min(1.9, scaleX + scaleVelX * dt));
    scaleY = Math.max(0.36, Math.min(1.9, scaleY + scaleVelY * dt));
    scaleZ = Math.max(0.36, Math.min(1.9, scaleZ + scaleVelZ * dt));

    // Apply transforms
    const groundOffset = -0.34 - (1 - scaleY) * 1.12;
    const totalLift = discoBounceY + overloadLiftY;
    eggyRoot.position.set(pos.x, pos.y + groundOffset + totalLift, pos.z);
    eggyRoot.rotation.y = rotY;
    rotZ += (discoTilt + overloadTilt - linVel.x * 0.045 - rotZ) * Math.min(1, dt * 10);
    eggyRoot.rotation.z = rotZ;
    squashGroup.scale.set(scaleX, scaleY, scaleZ);

    // Secondary motion: floppy antenna, arms, and dancing feet!
    if (overloadTimer > 0 && overloadTier === 2) {
      const dp = t * 15;
      antennaTiltZ += ((Math.sin(dp) * 0.54 - rotZ * 1.4) - antennaTiltZ) * Math.min(1, dt * 18);
      antennaTiltX += ((Math.cos(dp * 0.85) * 0.44) - antennaTiltX) * Math.min(1, dt * 18);
      antennaPivot.rotation.set(antennaTiltX, 0, antennaTiltZ);

      leftArmPivot.rotation.z = -0.78 + Math.sin(dp) * 0.82;
      leftArmPivot.rotation.x = Math.cos(dp * 0.7) * 0.42;
      rightArmPivot.rotation.z = 0.78 + Math.sin(dp + 0.9) * 0.82;
      rightArmPivot.rotation.x = -Math.cos(dp * 0.7) * 0.42;

      const lKick = Math.sin(dp);
      const rKick = Math.sin(dp + Math.PI);
      leftShoe.position.set(-0.44, -1.24 + Math.max(0, lKick) * 0.24, 0.14 + lKick * 0.15);
      leftShoe.rotation.x = Math.PI / 2 - lKick * 0.42;
      rightShoe.position.set(0.44, -1.24 + Math.max(0, rKick) * 0.24, 0.14 + rKick * 0.15);
      rightShoe.rotation.x = Math.PI / 2 - rKick * 0.42;
    } else {
      antennaTiltZ += ((-linVel.x * 0.14 - rotZ * 1.8 + Math.sin(t * 3.4) * 0.08) - antennaTiltZ) * Math.min(1, dt * 12);
      antennaTiltX += ((scaleVelY * 0.08 + Math.cos(t * 2.7) * 0.06) - antennaTiltX) * Math.min(1, dt * 12);
      antennaPivot.rotation.set(antennaTiltX, 0, antennaTiltZ);

      const armWave = headphonesOn
        ? Math.sin(beatTime) * 0.55
        : (overloadTimer > 0 && overloadTier >= 3)
          ? 0.42 + Math.sin(t * 9) * 0.36
          : Math.sin(t * 2.8) * 0.12 + Math.max(0, linVel.y * 0.1);
      leftArmPivot.rotation.set(0, 0, -armWave);
      rightArmPivot.rotation.set(0, 0, armWave);

      leftShoe.position.y += (-1.24 - leftShoe.position.y) * Math.min(1, dt * 14);
      leftShoe.position.z += (0.14 - leftShoe.position.z) * Math.min(1, dt * 14);
      leftShoe.rotation.x += (Math.PI / 2 - leftShoe.rotation.x) * Math.min(1, dt * 14);
      rightShoe.position.y += (-1.24 - rightShoe.position.y) * Math.min(1, dt * 14);
      rightShoe.position.z += (0.14 - rightShoe.position.z) * Math.min(1, dt * 14);
      rightShoe.rotation.x += (Math.PI / 2 - rightShoe.rotation.x) * Math.min(1, dt * 14);
    }

    // Ground shadow tracks Eggy X and height
    const lift = Math.max(0, pos.y + totalLift + 0.35);
    const shScale = Math.max(0.45, 1.05 - lift * 0.22) * (0.65 + scaleX * 0.35);
    shadowPlane.position.x = pos.x;
    shadowPlane.scale.set(shScale, shScale, 1);
    shadowMat.opacity = Math.max(0.18, 0.85 - lift * 0.22);

    // Per-vertex silicone spring-damper deformation!
    if (vertEnergy > 0.0005) {
      const kV = 210;
      const cV = 11.2;
      let maxE = 0;
      for (let i = 0; i < vertCount; i++) {
        const i3 = i * 3;
        for (let a = 0; a < 3; a++) {
          const idx = i3 + a;
          const d = disp[idx];
          let v = vel[idx];
          v += (-d * kV - v * cV) * dt;
          const nd = Math.max(-0.55, Math.min(0.42, d + v * dt));
          disp[idx] = nd;
          vel[idx] = v;
          const e = Math.abs(nd) + Math.abs(v) * 0.05;
          if (e > maxE) maxE = e;
        }
        posAttr.setXYZ(i, basePos[i3] + disp[i3], basePos[i3 + 1] + disp[i3 + 1], basePos[i3 + 2] + disp[i3 + 2]);
      }
      posAttr.needsUpdate = true;
      bodyGeo.computeVertexNormals();
      vertEnergy = maxE;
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

    // 3D Fish Slap swing animation!
    if (fishAnim > 0) {
      fishAnim -= dt;
      const p = 1 - fishAnim / 0.62; // 0..1
      if (p < 0.28) {
        // Wind-up right side
        const wp = p / 0.28;
        fishGroup.position.set(2.4 + wp * 0.6, 0.35 + wp * 0.2, 1.35);
        fishGroup.rotation.set(0.1, -0.35 - wp * 0.4, -0.25 + wp * 0.5);
      } else if (p < 0.46) {
        // WHACK across cheek!
        const sp = (p - 0.28) / 0.18;
        fishGroup.position.set(3.0 - sp * 2.55, 0.55 - sp * 0.5, 1.35 - sp * 0.25);
        fishGroup.rotation.set(0.2, -0.75 + sp * 1.9, 0.25 - sp * 0.8);
        if (!fishHitDone && sp > 0.65) {
          fishHitDone = true;
          pokeAt(new THREE.Vector3(0.95, 0.12, 0.55), 0.55);
          rotVelY = -22;
          linVel.x -= 4.8;
          dizzyTimer = 2.0;
          setExpression('dizzy', 2.0);
          onFishImpact?.();
        }
      } else {
        // Follow-through fly away
        const fp = (p - 0.46) / 0.54;
        fishGroup.position.set(0.45 - fp * 3.8, 0.05 + fp * 1.1, 1.1 + fp * 1.2);
        fishGroup.rotation.z -= dt * 9;
      }
      if (fishAnim <= 0) fishGroup.visible = false;
    }
  }

  function resize(w, h) {
    camera.aspect = w / Math.max(1, h);
    // Keep Eggy + arms + headphones comfortably framed with clean margin on 9:16 mobile viewports
    const aspect = camera.aspect;
    camera.position.z = Math.max(6.4, 4.65 / Math.max(0.42, aspect));
    camera.updateProjectionMatrix();
  }

  function render(renderer) {
    renderer.render(scene, camera);
  }

  // Initial paint
  applyFaceTexture();

  return {
    scene, camera, eggyRoot, bodyMesh,
    setSkin, setExpression, pokeAt,
    triggerOverload, clearOverload,
    get overloadTier() { return overloadTier; },
    get overloadTimer() { return overloadTimer; },
    buildCrispyShell, crackShell, clearShell,
    get shellRemaining() { return shellShards.filter(s => s.intact).length; },
    get headphonesOn() { return headphonesOn; },
    get currentSkin() { return currentSkin; },
    triggerFishSlap, toggleHeadphones,
    setHoldSquash, releaseBounce, setDragPull, fling,
    raycastBody, update, resize, render,
  };
}
