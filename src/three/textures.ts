import * as THREE from 'three';

export interface BotanicalTextureSet {
  petalBump: THREE.CanvasTexture;
  petalRoughness: THREE.CanvasTexture;
  leafBump: THREE.CanvasTexture;
  ribbonBump: THREE.CanvasTexture;
  wrapPaperBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  studioFloor: THREE.CanvasTexture;
  bokehSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createPetalBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Plush velvet micro-grain
  for (let i = 0; i < 800; i += 1) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 114 + Math.floor(Math.random() * 30);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Soft fanning organic botanical veins from base to outer lip
  ctx.lineCap = 'round';
  for (let i = -16; i <= 16; i += 1) {
    const spread = i * 8.5;
    const grad = ctx.createLinearGradient(128, 254, 128 + spread * 1.45, 10);
    grad.addColorStop(0, 'rgba(218,218,218,0.52)');
    grad.addColorStop(0.55, 'rgba(176,176,176,0.28)');
    grad.addColorStop(1, 'rgba(128,128,128,0.0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = i === 0 ? 2.8 : 1.3;
    ctx.beginPath();
    ctx.moveTo(128, 254);
    ctx.quadraticCurveTo(128 + spread * 0.48, 136, 128 + spread * 1.4, 10);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createPetalRoughnessTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  // Deep velvety matte base transitioning to soft satin upper curl
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0, '#dedede'); // 0.87 deep matte velvet pocket
  grad.addColorStop(0.58, '#b8b8b8'); // 0.72 plush velvet body
  grad.addColorStop(0.86, '#909090'); // 0.56 soft silk bend
  grad.addColorStop(1, '#707070'); // 0.44 luminous lip edge
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 44; i += 1) {
    const x = (i / 44) * 256;
    ctx.beginPath();
    ctx.moveTo(128 + (x - 128) * 0.22, 256);
    ctx.quadraticCurveTo(x, 128, 128 + (x - 128) * 1.18, 0);
    ctx.stroke();
  }

  return new THREE.CanvasTexture(canvas);
}

function createLeafBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(240,240,240,0.85)';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(128, 252);
  ctx.lineTo(128, 8);
  ctx.stroke();

  ctx.lineWidth = 2.0;
  for (let y = 228; y >= 28; y -= 20) {
    const span = Math.sin(((256 - y) / 256) * Math.PI) * 112;
    ctx.strokeStyle = 'rgba(214,214,214,0.58)';
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(128 + span * 0.52, y - 6, 128 + span, y - 22);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(128 - span * 0.52, y - 6, 128 - span, y - 22);
    ctx.stroke();
  }

  return new THREE.CanvasTexture(canvas);
}

function createRibbonBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  ctx.fillStyle = '#7d7d7d';
  ctx.fillRect(0, 0, 128, 128);

  // Fine horizontal satin weave for silky anisotropic sheen
  ctx.fillStyle = 'rgba(210,210,210,0.28)';
  for (let y = 0; y < 128; y += 3) {
    ctx.fillRect(0, y, 128, 1);
  }
  ctx.strokeStyle = 'rgba(180,180,180,0.16)';
  ctx.lineWidth = 1;
  for (let i = -128; i < 256; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function createWrapPaperBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle luxury cotton-paper linen weave
  for (let i = 0; i < 800; i += 1) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 116 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 1);
  }

  // Soft vertical fold creases
  for (let x = 24; x < 256; x += 36) {
    const g = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
    g.addColorStop(0, 'rgba(128,128,128,0)');
    g.addColorStop(0.5, 'rgba(162,162,162,0.28)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 10, 0, 20, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 122);
  grad.addColorStop(0, 'rgba(72,48,44,0.28)');
  grad.addColorStop(0.36, 'rgba(116,86,78,0.14)');
  grad.addColorStop(0.7, 'rgba(168,136,124,0.04)');
  grad.addColorStop(1, 'rgba(168,136,124,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStudioFloorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  // Subtle warm blush-ivory studio bounce pool fading completely to alpha 0 before edge
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
  grad.addColorStop(0, 'rgba(232,216,204,0.34)');
  grad.addColorStop(0.35, 'rgba(242,230,220,0.18)');
  grad.addColorStop(0.68, 'rgba(246,239,232,0.06)');
  grad.addColorStop(1, 'rgba(246,239,232,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBokehSpriteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255,252,244,0.98)');
  grad.addColorStop(0.28, 'rgba(246,216,174,0.78)');
  grad.addColorStop(0.58, 'rgba(232,164,178,0.28)');
  grad.addColorStop(0.86, 'rgba(232,164,178,0.05)');
  grad.addColorStop(1, 'rgba(232,164,178,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBotanicalTextures(maxAnisotropy = 4): BotanicalTextureSet {
  const petalBump = createPetalBumpTexture();
  const petalRoughness = createPetalRoughnessTexture();
  const leafBump = createLeafBumpTexture();
  const ribbonBump = createRibbonBumpTexture();
  const wrapPaperBump = createWrapPaperBumpTexture();
  const contactShadow = createContactShadowTexture();
  const studioFloor = createStudioFloorTexture();
  const bokehSprite = createBokehSpriteTexture();

  const all = [
    petalBump,
    petalRoughness,
    leafBump,
    ribbonBump,
    wrapPaperBump,
    contactShadow,
    studioFloor,
    bokehSprite,
  ];
  for (const t of all) {
    t.anisotropy = Math.min(8, maxAnisotropy);
  }

  return {
    petalBump,
    petalRoughness,
    leafBump,
    ribbonBump,
    wrapPaperBump,
    contactShadow,
    studioFloor,
    bokehSprite,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}

let sharedTextureSet: BotanicalTextureSet | null = null;
let sharedMaxAnisotropy = 0;

/**
 * Returns a single shared procedural BotanicalTextureSet across hero and grid
 * renderers so canvas grain textures are only generated once per session.
 */
export function getSharedBotanicalTextures(maxAnisotropy = 4): BotanicalTextureSet {
  const clamped = Math.min(8, Math.max(1, maxAnisotropy));
  if (!sharedTextureSet) {
    sharedTextureSet = createBotanicalTextures(clamped);
    sharedMaxAnisotropy = clamped;
    return sharedTextureSet;
  }
  if (clamped > sharedMaxAnisotropy) {
    sharedMaxAnisotropy = clamped;
    sharedTextureSet.petalBump.anisotropy = clamped;
    sharedTextureSet.petalRoughness.anisotropy = clamped;
    sharedTextureSet.leafBump.anisotropy = clamped;
    sharedTextureSet.ribbonBump.anisotropy = clamped;
    sharedTextureSet.wrapPaperBump.anisotropy = clamped;
    sharedTextureSet.contactShadow.anisotropy = clamped;
    sharedTextureSet.studioFloor.anisotropy = clamped;
    sharedTextureSet.bokehSprite.anisotropy = clamped;
  }
  return sharedTextureSet;
}

