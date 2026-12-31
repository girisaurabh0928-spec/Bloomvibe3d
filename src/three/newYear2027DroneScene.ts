import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { adaptiveDpi } from './adaptiveDpi';

export interface NewYearDroneCallbacks {
  paused?: boolean;
  onFlareWhistle?: () => void;
  onDetonation?: () => void;
  onLaunch?: () => void;
  onBoom?: (intensity: number) => void;
  onGrandVolley?: () => void;
}

export interface NewYearDroneController {
  triggerVolleyAtClient: (clientX: number, clientY: number) => void;
  triggerGrandFinale: () => void;
  replayChoreography: () => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

type BurstStyle = 'willow' | 'diamond' | 'chrysanthemum';

interface RocketState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  targetY: number;
  style: BurstStyle;
  color: THREE.Color;
  age: number;
}

interface BurstLight {
  pos: THREE.Vector3;
  color: THREE.Color;
  strength: number;
}

const MAX_BURST_LIGHTS = 8;

const STYLE_COLORS: Record<BurstStyle, THREE.Color[]> = {
  willow: [new THREE.Color('#FFE69E'), new THREE.Color('#F5C45E'), new THREE.Color('#FFF8E4')],
  diamond: [new THREE.Color('#FFFFFF'), new THREE.Color('#E8F1FF'), new THREE.Color('#FFE8A8')],
  chrysanthemum: [new THREE.Color('#FFB858'), new THREE.Color('#FF9938'), new THREE.Color('#FFE6A6')],
};

/**
 * Custom subtle Film Grain + Warm Golden Flash + Cinema Vignette post-processing shader.
 */
const CinemaGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uGrain: { value: 0.032 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uFlash;
    uniform float uGrain;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Subtle warm golden sky flash on giant firework detonations
      col += vec3(1.0, 0.82, 0.44) * uFlash * 0.09;

      // Subtle cinema vignette
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * 0.58;
      col *= clamp(vig, 0.65, 1.0);

      // Subtle organic film grain
      float n = (rand(vUv + fract(uTime * 0.13)) - 0.5) * uGrain;
      col += n;

      gl_FragColor = vec4(max(col, vec3(0.0)), tex.a);
    }
  `,
};

/**
 * Generates a soft radial glowing HDR spark/bokeh sprite texture (zero external files).
 */
function createGlowTexture(inner = 'rgba(255,254,244,1)', mid = 'rgba(255,220,130,0.68)'): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.26, mid);
  g.addColorStop(0.62, 'rgba(255,186,78,0.14)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates heavy brushed-gold front & beveled antique-gold side textures for the
 * 3D extruded "HAPPY NEW YEAR" / "2027" centerpiece + samples letter edge anchors
 * for burning sparkler rim particles & dripping molten embers.
 */
function createMetallicTitleAssets(isMobile: boolean): {
  frontTex: THREE.CanvasTexture;
  sideTex: THREE.CanvasTexture;
  edgeAnchors: Array<{ x: number; y: number }>;
} {
  const w = 1024;
  const h = 420;
  const fontFamily = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  const drawText = (ctx: CanvasRenderingContext2D, mode: 'front' | 'side') => {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const drawLine = (label: string, size: number, y: number, weight: string, spacing: number) => {
      ctx.font = `${weight} ${size}px ${fontFamily}`;
      if ('letterSpacing' in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
      }

      if (mode === 'front') {
        // 1. Crisp dark-bronze/black outer stroke (#1A0F00) so letters never bleed together
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#1A0F00';
        ctx.lineWidth = Math.max(9, size * 0.11);
        ctx.strokeText(label, w / 2, y);
        ctx.restore();

        // 2. Rich metallic champagne-gold face (#FFD466)
        const grad = ctx.createLinearGradient(0, y - size * 0.52, 0, y + size * 0.52);
        grad.addColorStop(0, '#FFF1BA');
        grad.addColorStop(0.22, '#FFD466');
        grad.addColorStop(0.48, '#C98F26');
        grad.addColorStop(0.74, '#FFD466');
        grad.addColorStop(1, '#946111');
        ctx.fillStyle = grad;
        ctx.fillText(label, w / 2, y);

        // 3. Subtle horizontal brushed-metal sheen streaks clipped inside text
        ctx.save();
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(255,250,232,0.11)';
        for (let sy = 0; sy < h; sy += 6) {
          if (Math.random() < 0.4) {
            ctx.fillRect(0, sy, w, 1.2);
          }
        }
        ctx.restore();

        // 4. Crisp subtle warm inner rim highlight (no hazy bloom bleed)
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(255, 212, 102, 0.55)';
        ctx.shadowBlur = 4;
        ctx.strokeStyle = '#FFF0BC';
        ctx.lineWidth = Math.max(1.2, size * 0.014);
        ctx.strokeText(label, w / 2, y);
        ctx.restore();
      } else {
        // Deep dark-bronze/black beveled 3D extrusion slab for razor-sharp edge separation
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.fillStyle = '#1A0F00';
        ctx.fillText(label, w / 2, y);
        ctx.strokeStyle = '#3B2305';
        ctx.lineWidth = Math.max(8, size * 0.09);
        ctx.strokeText(label, w / 2, y);
      }
    };

    drawLine('HAPPY NEW YEAR', 68, 112, '700', 16);
    drawLine('2027', 236, 286, '800', 22);
  };

  const frontC = document.createElement('canvas');
  frontC.width = w;
  frontC.height = h;
  const frontCtx = frontC.getContext('2d')!;
  drawText(frontCtx, 'front');

  const sideC = document.createElement('canvas');
  sideC.width = w;
  sideC.height = h;
  const sideCtx = sideC.getContext('2d')!;
  drawText(sideCtx, 'side');

  // Sample edge pixels so burning sparkler embers crackle & molten drops drip straight off the letters
  const edgeAnchors: Array<{ x: number; y: number }> = [];
  const data = frontCtx.getImageData(0, 0, w, h).data;
  const step = isMobile ? 8 : 5;
  for (let y = step; y < h - step; y += step) {
    for (let x = step; x < w - step; x += step) {
      const a = data[(y * w + x) * 4 + 3];
      if (a > 200) {
        const aTop = data[((y - step) * w + x) * 4 + 3];
        const aBot = data[((y + step) * w + x) * 4 + 3];
        const aL = data[(y * w + (x - step)) * 4 + 3];
        const aR = data[(y * w + (x + step)) * 4 + 3];
        if (aTop < 120 || aBot < 120 || aL < 120 || aR < 120) {
          edgeAnchors.push({
            x: ((x / w) - 0.5) * 32,
            y: ((1 - y / h) - 0.5) * 13.1,
          });
        }
      }
    }
  }

  const frontTex = new THREE.CanvasTexture(frontC);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.needsUpdate = true;

  const sideTex = new THREE.CanvasTexture(sideC);
  sideTex.colorSpace = THREE.SRGBColorSpace;
  sideTex.needsUpdate = true;

  return { frontTex, sideTex, edgeAnchors };
}

export function createNewYear2027DroneScene(
  canvas: HTMLCanvasElement,
  callbacks: NewYearDroneCallbacks = {},
): NewYearDroneController {
  const isMobile = window.innerWidth < 768;
  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    alpha: false,
  });
  const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(
    (() => {
      const glProbe = renderer.getContext();
      const ext = glProbe.getExtension('WEBGL_debug_renderer_info');
      return ext ? String(glProbe.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    })(),
  );
  renderer.setPixelRatio(adaptiveDpi.getTargetDpr(isSoftwareGl));
  renderer.setClearColor(0x04050a, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04050a);
  scene.fog = new THREE.FogExp2(0x04050a, 0.0085);

  const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.5, 240);
  camera.position.set(0, 7.2, 26.5);
  camera.lookAt(0, 8.8, -18);

  // Post-processing pipeline with crisp controlled UnrealBloomPass (strength 0.35, threshold 0.85)
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(640, 360),
    0.35, // strength — 65% lower to keep obsidian sky crisp and fireworks vivid
    0.32, // radius — tight crisp glow halo
    0.85, // threshold — only true bright highlights bloom
  );
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(CinemaGradeShader);
  composer.addPass(gradePass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const glowTex = createGlowTexture('rgba(255,255,250,1)', 'rgba(255,224,140,0.68)');
  const mistTex = createGlowTexture('rgba(255,214,132,0.2)', 'rgba(220,175,88,0.08)');
  const titleAssets = createMetallicTitleAssets(isMobile);

  const disposables: Array<{ dispose: () => void }> = [
    glowTex,
    mistTex,
    titleAssets.frontTex,
    titleAssets.sideTex,
    composer,
  ];

  // ------------------------------------------------------------------
  // 1. Starfield Dome
  // ------------------------------------------------------------------
  const particleFactor = adaptiveDpi.getParticleFactor();
  const starCount = Math.max(120, Math.round((isMobile ? 300 : 650) * particleFactor));
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 100 + Math.random() * 50;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r + 5;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 18;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf0f4ff,
    size: isMobile ? 0.52 : 0.68,
    map: glowTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(starGeo, starMat));
  disposables.push(starGeo, starMat);

  // ------------------------------------------------------------------
  // 2. Luxury NYC / Dubai City Skyline Silhouette Across the Bay
  // ------------------------------------------------------------------
  const skylineGroup = new THREE.Group();
  const bMat = new THREE.MeshBasicMaterial({ color: 0x050812 });
  const bGeo = new THREE.BoxGeometry(1, 1, 1);
  disposables.push(bMat, bGeo);

  const winPositions: number[] = [];
  const winColors: number[] = [];
  const beaconPositions: number[] = [];
  const winPalette = [
    new THREE.Color('#FFE599'),
    new THREE.Color('#FFBE66'),
    new THREE.Color('#DDEAFF'),
    new THREE.Color('#F6D27E'),
  ];

  // Central Burj-inspired stepped needle spire
  const spireTiers = [
    { w: 3.8, h: 4.5, y: 2.25 },
    { w: 2.6, h: 5.5, y: 6.5 },
    { w: 1.7, h: 5.5, y: 11.2 },
    { w: 0.9, h: 5.0, y: 15.8 },
    { w: 0.25, h: 3.6, y: 19.6 },
  ];
  for (const tier of spireTiers) {
    const m = new THREE.Mesh(bGeo, bMat);
    m.scale.set(tier.w, tier.h, 2.2);
    m.position.set(0, tier.y, -64);
    skylineGroup.add(m);
  }
  beaconPositions.push(0, 21.5, -62.5);

  const bCount = isMobile ? 30 : 52;
  for (let i = 0; i < bCount; i++) {
    const bx = ((i / (bCount - 1)) - 0.5) * 134 + (Math.random() - 0.5) * 1.4;
    if (Math.abs(bx) < 3.4) continue;
    const bw = 2.0 + Math.random() * 3.8;
    const cluster = Math.exp(-Math.pow((Math.abs(bx) - 18) / 22, 2));
    const bh = 2.2 + (Math.random() * 5.2 + cluster * 6.5);
    const bz = -62 + (Math.random() - 0.5) * 8;

    const m = new THREE.Mesh(bGeo, bMat);
    m.scale.set(bw, bh, 2.6);
    m.position.set(bx, bh * 0.5 - 0.2, bz);
    skylineGroup.add(m);

    if (bh > 8.5) {
      beaconPositions.push(bx, bh + 0.2, bz + 1.3);
    }

    const wLights = isMobile ? 3 : 6;
    for (let k = 0; k < wLights; k++) {
      const col = winPalette[Math.floor(Math.random() * winPalette.length)];
      winPositions.push(
        bx + (Math.random() - 0.5) * bw * 0.78,
        0.5 + Math.random() * (bh - 0.8),
        bz + 1.5,
      );
      winColors.push(col.r, col.g, col.b);
    }
  }
  scene.add(skylineGroup);

  const winGeo = new THREE.BufferGeometry();
  winGeo.setAttribute('position', new THREE.Float32BufferAttribute(winPositions, 3));
  winGeo.setAttribute('color', new THREE.Float32BufferAttribute(winColors, 3));
  const winMat = new THREE.PointsMaterial({
    size: isMobile ? 1.05 : 1.35,
    map: glowTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(winGeo, winMat));
  disposables.push(winGeo, winMat);

  const beaconGeo = new THREE.BufferGeometry();
  beaconGeo.setAttribute('position', new THREE.Float32BufferAttribute(beaconPositions, 3));
  const beaconMat = new THREE.PointsMaterial({
    color: 0xff5a5a,
    size: 0.95,
    map: glowTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(beaconGeo, beaconMat));
  disposables.push(beaconGeo, beaconMat);

  // ------------------------------------------------------------------
  // 3. Normal-Mapped Real-Time Reflective Dark Ocean Shader
  // ------------------------------------------------------------------
  const burstLights: BurstLight[] = Array.from({ length: MAX_BURST_LIGHTS }, () => ({
    pos: new THREE.Vector3(0, -100, 0),
    color: new THREE.Color(0xffe69e),
    strength: 0,
  }));

  const oceanUniforms = {
    uTime: { value: 0 },
    uGlobalFlash: { value: 0 },
    uTitleGlow: { value: 0 },
    uShockOrigin: { value: new THREE.Vector2(0, -18) },
    uShockTime: { value: -10 },
    uBurstPos: { value: burstLights.map((b) => b.pos) },
    uBurstColor: { value: burstLights.map((b) => b.color) },
    uBurstStrength: { value: new Float32Array(MAX_BURST_LIGHTS) },
  };

  const oceanGeo = new THREE.PlaneGeometry(190, 128, isMobile ? 52 : 96, isMobile ? 40 : 72);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: `
      uniform float uTime;
      uniform vec2 uShockOrigin;
      uniform float uShockTime;
      varying vec3 vWorldPos;
      varying vec3 vWaveNorm;

      void main() {
        vec3 pos = position;
        vec4 wb = modelMatrix * vec4(pos, 1.0);
        float t = uTime;

        float h = sin(wb.x * 0.3 + t * 1.6) * 0.085 +
                  cos(wb.z * 0.48 - t * 1.25) * 0.075 +
                  sin((wb.x * 0.2 - wb.z * 0.36) + t * 2.3) * 0.04;

        float dHdx = cos(wb.x * 0.3 + t * 1.6) * 0.025 + cos((wb.x * 0.2 - wb.z * 0.36) + t * 2.3) * 0.008;
        float dHdz = -sin(wb.z * 0.48 - t * 1.25) * 0.036 - cos((wb.x * 0.2 - wb.z * 0.36) + t * 2.3) * 0.014;

        float sAge = t - uShockTime;
        if (sAge > 0.0 && sAge < 3.6) {
          float dist = length(wb.xz - uShockOrigin);
          float ringR = sAge * 21.0;
          float wave = exp(-pow(dist - ringR, 2.0) * 0.14) * sin((dist - ringR) * 2.5);
          h += wave * (1.0 - sAge / 3.6) * 0.48;
        }

        pos.y += h;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vWaveNorm = normalize(vec3(-dHdx * 3.5, 1.0, -dHdz * 3.5));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uGlobalFlash;
      uniform float uTitleGlow;
      uniform vec2 uShockOrigin;
      uniform float uShockTime;
      uniform vec3 uBurstPos[${MAX_BURST_LIGHTS}];
      uniform vec3 uBurstColor[${MAX_BURST_LIGHTS}];
      uniform float uBurstStrength[${MAX_BURST_LIGHTS}];
      varying vec3 vWorldPos;
      varying vec3 vWaveNorm;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, vWaveNorm), 0.0), 3.6);

        float depthFade = smoothstep(-66.0, 26.0, vWorldPos.z);
        vec3 waterBase = mix(vec3(0.028, 0.048, 0.1), vec3(0.006, 0.012, 0.028), depthFade);

        // Animated micro-normal shimmer
        float micro = sin(vWorldPos.x * 2.2 + uTime * 2.8 + vWaveNorm.x * 6.0) * 0.5 +
                      cos(vWorldPos.z * 3.4 - uTime * 3.5 + vWaveNorm.z * 6.0) * 0.5;
        vec3 col = waterBase + vec3(0.06, 0.085, 0.15) * fresnel * (0.45 + 0.25 * micro);

        // Global warm golden sky detonation reflection across entire ocean
        col += vec3(1.0, 0.82, 0.44) * uGlobalFlash * (0.16 + fresnel * 0.52);

        // Blazing golden reflection column directly beneath the 3D extruded "2027" centerpiece
        float tx = vWorldPos.x * 0.068;
        float tz = (vWorldPos.z + 17.5) * 0.048;
        float titlePool = exp(-(tx * tx + tz * tz));
        float titleShimmer = 0.6 + 0.4 * sin(vWorldPos.z * 2.8 - uTime * 4.4 + micro * 2.8);
        col += vec3(1.0, 0.83, 0.46) * titlePool * titleShimmer * (0.34 + fresnel * 0.3) * uTitleGlow;

        // Dynamic real-time reflections from up to 8 active firework bursts
        for (int i = 0; i < ${MAX_BURST_LIGHTS}; i++) {
          float str = uBurstStrength[i];
          if (str > 0.01) {
            vec2 bp = uBurstPos[i].xz;
            float dx = (vWorldPos.x - bp.x) * 0.095;
            float dz = (vWorldPos.z - bp.y) * 0.058;
            float falloff = exp(-(dx * dx + dz * dz));
            float spark = 0.52 + 0.48 * sin(vWorldPos.z * 3.8 - uTime * 5.6 + micro * 3.2);
            col += uBurstColor[i] * falloff * spark * str * (0.58 + fresnel * 0.25);
          }
        }

        // Luminous golden shockwave ripple ring
        float sAge = uTime - uShockTime;
        if (sAge > 0.0 && sAge < 3.6) {
          float dist = length(vWorldPos.xz - uShockOrigin);
          float ringR = sAge * 21.0;
          float ring = exp(-pow(dist - ringR, 2.0) * 0.22);
          col += vec3(1.0, 0.92, 0.66) * ring * (1.0 - sAge / 3.6) * 0.72;
        }

        // Far horizon atmospheric mist blend
        float fogF = smoothstep(-28.0, -82.0, vWorldPos.z);
        col = mix(col, vec3(0.014, 0.024, 0.058), fogF * 0.72);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(0, 0, -26);
  scene.add(oceanMesh);
  disposables.push(oceanGeo, oceanMat);

  // Low volumetric golden mist floating subtly over ocean (kept light so sky stays deep #04050A)
  const mistMat = new THREE.SpriteMaterial({
    map: mistTex,
    color: 0xd9b25e,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(mistMat);
  const mistSprites: Array<{ sp: THREE.Sprite; bx: number; spd: number; ph: number }> = [];
  const mistCount = Math.max(3, Math.round((isMobile ? 5 : 10) * particleFactor));
  for (let i = 0; i < mistCount; i++) {
    const sp = new THREE.Sprite(mistMat);
    const bx = ((i / Math.max(1, mistCount - 1)) - 0.5) * 64;
    sp.position.set(bx, 1.6 + Math.random() * 2.0, -28 - Math.random() * 18);
    sp.scale.set(24 + Math.random() * 14, 6 + Math.random() * 3.5, 1);
    scene.add(sp);
    mistSprites.push({ sp, bx, spd: 0.14 + Math.random() * 0.12, ph: Math.random() * 6.28 });
  }

  // ------------------------------------------------------------------
  // 4. Heavy 3D Extruded Brushed-Gold "HAPPY NEW YEAR" / "2027" + Reflection
  // ------------------------------------------------------------------
  const titleGroup = new THREE.Group();
  const titleGeo = new THREE.PlaneGeometry(32, 13.1);
  const sideMat = new THREE.MeshBasicMaterial({
    map: titleAssets.sideTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.98,
  });
  const frontMat = new THREE.MeshBasicMaterial({
    map: titleAssets.frontTex,
    transparent: true,
    depthWrite: false,
    color: 0xffffff, // No HDR over-drive: keeps #FFD466 face & #1A0F00 dark rim razor-sharp
  });
  disposables.push(titleGeo, sideMat, frontMat);

  // Stack beveled depth slabs for authentic heavy 3D metallic extrusion
  const extrudeLayers = isMobile ? 5 : 7;
  for (let l = extrudeLayers; l >= 1; l--) {
    const slab = new THREE.Mesh(titleGeo, sideMat);
    slab.position.z = -l * 0.16;
    titleGroup.add(slab);
  }
  const frontFace = new THREE.Mesh(titleGeo, frontMat);
  frontFace.position.z = 0;
  titleGroup.add(frontFace);

  titleGroup.position.set(0, 10.6, -30);
  titleGroup.scale.setScalar(0.01);
  titleGroup.visible = false;
  scene.add(titleGroup);

  // Mirrored crisp golden reflection beneath the water surface
  const titleReflMat = new THREE.MeshBasicMaterial({
    map: titleAssets.frontTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    color: new THREE.Color(0.85, 0.68, 0.36),
  });
  const titleReflMesh = new THREE.Mesh(titleGeo, titleReflMat);
  titleReflMesh.scale.set(1.0, -0.34, 1.0);
  titleReflMesh.position.set(0, -1.8, -14.5);
  titleReflMesh.rotation.x = -0.35;
  scene.add(titleReflMesh);
  disposables.push(titleReflMat);

  // ------------------------------------------------------------------
  // 5. Colossal 2.0s Expanding Shockwave Ring Mesh
  // ------------------------------------------------------------------
  const ringGeo = new THREE.RingGeometry(0.965, 1.0, 64);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffdf88,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shockRing = new THREE.Mesh(ringGeo, ringMat);
  shockRing.position.set(0, 19.5, -24);
  scene.add(shockRing);
  disposables.push(ringGeo, ringMat);

  // ------------------------------------------------------------------
  // 6. Spark / Ember Particle Pool (Willows, White-Diamonds, Helix Dust, Molten Drips)
  // ------------------------------------------------------------------
  const MAX_SPARKS = isMobile ? 2200 : 4200;
  const sparkPos = new Float32Array(MAX_SPARKS * 3);
  const sparkVel = new Float32Array(MAX_SPARKS * 3);
  const sparkCol = new Float32Array(MAX_SPARKS * 3);
  const sparkLife = new Float32Array(MAX_SPARKS);
  const sparkMaxLife = new Float32Array(MAX_SPARKS);
  const sparkDrag = new Float32Array(MAX_SPARKS);
  const sparkGrav = new Float32Array(MAX_SPARKS);
  const sparkActive = new Uint8Array(MAX_SPARKS);
  const sparkSplash = new Uint8Array(MAX_SPARKS); // 1 = molten ember drips splash on ocean impact
  let sparkCursor = 0;

  for (let i = 0; i < MAX_SPARKS; i++) sparkPos[i * 3 + 1] = -999;

  const sparkGeo = new THREE.BufferGeometry();
  const sparkPosAttr = new THREE.BufferAttribute(sparkPos, 3).setUsage(THREE.DynamicDrawUsage);
  const sparkColAttr = new THREE.BufferAttribute(sparkCol, 3).setUsage(THREE.DynamicDrawUsage);
  sparkGeo.setAttribute('position', sparkPosAttr);
  sparkGeo.setAttribute('color', sparkColAttr);

  const sparkMat = new THREE.PointsMaterial({
    size: isMobile ? 1.65 : 1.75,
    map: glowTex,
    vertexColors: true,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  scene.add(sparkPoints);
  disposables.push(sparkGeo, sparkMat);

  // Rocket pool for non-stop harbor fireworks & hold-to-fire Finale Volleys
  const rockets: RocketState[] = Array.from({ length: 36 }, () => ({
    active: false,
    x: 0,
    y: -100,
    z: -24,
    vx: 0,
    vy: 0,
    vz: 0,
    targetY: 16,
    style: 'willow',
    color: new THREE.Color('#FFE69E'),
    age: 0,
  }));

  const emitSpark = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    maxLife: number,
    drag: number,
    grav: number,
    splash = 0,
  ) => {
    const idx = sparkCursor;
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    const i3 = idx * 3;
    sparkActive[idx] = 1;
    sparkSplash[idx] = splash;
    sparkPos[i3] = x;
    sparkPos[i3 + 1] = y;
    sparkPos[i3 + 2] = z;
    sparkVel[i3] = vx;
    sparkVel[i3 + 1] = vy;
    sparkVel[i3 + 2] = vz;
    sparkCol[i3] = r;
    sparkCol[i3 + 1] = g;
    sparkCol[i3 + 2] = b;
    sparkLife[idx] = 0;
    sparkMaxLife[idx] = maxLife;
    sparkDrag[idx] = drag;
    sparkGrav[idx] = grav;
  };

  let nextLightIdx = 0;
  let globalFlash = 0;
  let cameraShake = 0;
  let showTime = 0;
  let flareWhistled = false;
  let detonated = false;
  let firedStageBursts = 0;
  let shockRingAge = -1;
  let autoSalvoCooldown = 0.25;
  let emberEmitCooldown = 0;
  let holdActive = false;
  let holdCooldown = 0;
  let holdTargetX = 0;
  let holdTargetY = 17;
  const ROCKET_STYLES: BurstStyle[] = ['willow', 'diamond', 'chrysanthemum'];
  const scheduledTimers = new Set<number>();
  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      scheduledTimers.delete(id);
      fn();
    }, ms);
    scheduledTimers.add(id);
  };

  const triggerBurst = (x: number, y: number, z: number, style: BurstStyle, intensity = 1) => {
    const palette = STYLE_COLORS[style];
    const baseCount = isMobile ? 105 : 195;
    const count = Math.max(36, Math.floor(baseCount * intensity * adaptiveDpi.getParticleFactor()));

    const bl = burstLights[nextLightIdx];
    nextLightIdx = (nextLightIdx + 1) % MAX_BURST_LIGHTS;
    bl.pos.set(x, y, z);
    bl.color.copy(palette[0]);
    bl.strength = Math.min(1.8, 1.25 * intensity);

    if (intensity >= 1.1) {
      globalFlash = Math.min(0.65, globalFlash + 0.25 * intensity);
      cameraShake = Math.max(cameraShake, 0.36 * intensity);
      bloomPass.strength = Math.min(0.58, 0.35 + 0.16 * intensity);
    }

    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const speedBase =
        style === 'willow'
          ? 8.5 + Math.random() * 6.8
          : style === 'diamond'
            ? 10.5 + Math.random() * 7.8
            : 9.0 + Math.random() * 6.0;
      const sp = speedBase * (0.85 + 0.25 * intensity);
      const col = palette[i % palette.length];
      const hdr = style === 'diamond' ? 1.18 : 1.05;
      const maxLife = style === 'willow' ? 2.6 + Math.random() * 1.2 : 1.55 + Math.random() * 0.9;
      const drag = style === 'willow' ? 0.942 : 0.95;
      const grav = style === 'willow' ? 5.9 : 4.2;

      emitSpark(
        x,
        y,
        z,
        Math.sin(phi) * Math.cos(theta) * sp,
        Math.cos(phi) * sp,
        Math.sin(phi) * Math.sin(theta) * sp,
        col.r * hdr,
        col.g * hdr,
        col.b * hdr,
        maxLife,
        drag,
        grav,
        0,
      );
    }
  };

  const launchRocket = (targetX?: number, targetY?: number, styleOverride?: BurstStyle, z = -25) => {
    const slot = rockets.find((r) => !r.active);
    if (!slot) return;
    const style = styleOverride ?? ROCKET_STYLES[Math.floor(Math.random() * ROCKET_STYLES.length)];
    const x = targetX ?? (Math.random() - 0.5) * 44;
    const goalY = targetY ?? (12.5 + Math.random() * 10.5);
    const vy = Math.sqrt(2 * 9.8 * Math.max(8, goalY)) + 1.8;
    slot.active = true;
    slot.x = x;
    slot.y = 0.2;
    slot.z = z + (Math.random() - 0.5) * 6;
    slot.vx = (Math.random() - 0.5) * 1.6;
    slot.vy = vy;
    slot.vz = 0;
    slot.targetY = goalY;
    slot.style = style;
    slot.color.copy(STYLE_COLORS[style][0]);
    slot.age = 0;
    callbacks.onLaunch?.();
  };

  const triggerColossalDetonation = () => {
    detonated = true;
    shockRingAge = 0;
    shockRing.position.set(0, 19.5, -24);
    globalFlash = 0.52;
    cameraShake = 0.62;
    bloomPass.strength = 0.56;

    // 360-degree colossal golden willow + white-diamond shockwave
    triggerBurst(0, 19.5, -24, 'willow', 1.75);
    triggerBurst(0, 19.5, -23.5, 'diamond', 1.35);
    oceanUniforms.uShockOrigin.value.set(0, -22);
    oceanUniforms.uShockTime.value = showTime;
    callbacks.onDetonation?.();
  };

  const launchStaggeredSalvo = (count: 2 | 3) => {
    const baseOffset = Math.floor(Math.random() * ROCKET_STYLES.length);
    for (let s = 0; s < count; s++) {
      const lane = count === 2 ? (s === 0 ? -12.5 : 12.5) : (s - 1) * 14;
      const tx = lane + (Math.random() - 0.5) * 8.5;
      const ty = 15.5 + Math.random() * 8.5;
      const style = ROCKET_STYLES[(baseOffset + s) % ROCKET_STYLES.length];
      const zOffset = -25 + (s - 1) * 2.5;
      if (s === 0) {
        launchRocket(tx, ty, style, zOffset);
      } else {
        scheduleTimer(() => {
          launchRocket(tx, ty, style, zOffset);
        }, s * 150);
      }
    }
  };

  const replayChoreography = () => {
    scheduledTimers.forEach((id) => window.clearTimeout(id));
    scheduledTimers.clear();

    showTime = 0;
    flareWhistled = false;
    detonated = false;
    firedStageBursts = 0;
    shockRingAge = -1;
    ringMat.opacity = 0;
    titleGroup.visible = false;
    titleReflMat.opacity = 0.08;
    oceanUniforms.uTitleGlow.value = 0.25;
    autoSalvoCooldown = 0.55;
    if (reducedMotion) {
      showTime = 4.2;
      detonated = true;
      titleGroup.visible = false;
      titleReflMat.opacity = 0.34;
      oceanUniforms.uTitleGlow.value = 1;
      return;
    }

    // Immediate opening blooms + staggered rockets from t = 0 so sky is never empty
    triggerBurst(-12, 18.5, -26, 'willow', 1.15);
    scheduleTimer(() => triggerBurst(12.5, 19.5, -25, 'chrysanthemum', 1.1), 180);
    scheduleTimer(() => triggerBurst(0, 22.0, -27, 'diamond', 1.05), 360);
    launchStaggeredSalvo(3);
  };

  let hasStarted = !callbacks.paused;
  if (hasStarted) {
    replayChoreography();
  }

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const skyPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 24);
  const hitPt = new THREE.Vector3();

  const projectClientToSky = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    raycaster.ray.intersectPlane(skyPlane, hitPt);
    holdTargetX = Math.max(-24, Math.min(24, hitPt.x || 0));
    holdTargetY = Math.max(10, Math.min(23, hitPt.y || 17));
  };

  const triggerVolleyAtClient = (clientX: number, clientY: number) => {
    projectClientToSky(clientX, clientY);
    holdActive = true;
    holdCooldown = 0.16;

    // Immediate rhythmic volley burst + expanding ocean shockwave
    triggerBurst(holdTargetX, holdTargetY, -24, 'willow', 1.25);
    callbacks.onBoom?.(1.1);
    scheduleTimer(() => {
      triggerBurst(holdTargetX - 8, holdTargetY - 1.5, -26, 'diamond', 0.95);
    }, 120);
    scheduleTimer(() => {
      triggerBurst(holdTargetX + 8, holdTargetY - 1.0, -25, 'chrysanthemum', 1.0);
    }, 240);

    oceanUniforms.uShockOrigin.value.set(holdTargetX, -22);
    oceanUniforms.uShockTime.value = showTime;
    callbacks.onGrandVolley?.();
  };

  const onWindowPointerUp = () => {
    holdActive = false;
  };
  const onWindowPointerMove = (e: PointerEvent) => {
    if (!holdActive) return;
    projectClientToSky(e.clientX, e.clientY);
  };
  window.addEventListener('pointerup', onWindowPointerUp, { passive: true });
  window.addEventListener('pointercancel', onWindowPointerUp, { passive: true });
  window.addEventListener('pointermove', onWindowPointerMove, { passive: true });

  const triggerGrandFinale = () => {
    triggerBurst(-13, 16.5, -24, 'willow', 1.3);
    triggerBurst(13, 17, -25, 'chrysanthemum', 1.3);
    scheduleTimer(() => {
      triggerBurst(0, 20.5, -27, 'diamond', 1.45);
      callbacks.onBoom?.(1.25);
    }, 220);
    oceanUniforms.uShockOrigin.value.set(0, -21);
    oceanUniforms.uShockTime.value = showTime;
    callbacks.onGrandVolley?.();
  };

  let curW = 640;
  let curH = 360;
  let curDpr = adaptiveDpi.getTargetDpr(isSoftwareGl);
  let sceneDisposed = false;

  const applySize = (rawW: number, rawH: number) => {
    if (sceneDisposed || rawW < 120 || rawH < 120) return;
    const w = Math.floor(rawW);
    const h = Math.floor(rawH);
    if (w === curW && h === curH) return;
    curW = w;
    curH = h;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloomPass.setSize(Math.floor(w * 0.5), Math.floor(h * 0.5));
    camera.aspect = w / h;
    camera.fov = w < h ? 70 : 48;
    camera.updateProjectionMatrix();
  };

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent || sceneDisposed) return;
    const rect = parent.getBoundingClientRect();
    applySize(rect.width, rect.height);
  };
  resize();

  const unsubAdaptive = adaptiveDpi.subscribe((_motion, nextDpr) => {
    if (sceneDisposed) return;
    const target = isSoftwareGl ? 1 : nextDpr;
    if (Math.abs(target - curDpr) < 0.04) return;
    curDpr = target;
    renderer.setPixelRatio(target);
    renderer.setSize(curW, curH, false);
    composer.setPixelRatio(target);
    composer.setSize(curW, curH);
  });

  let rafId = 0;
  let lastNow = performance.now();
  let extPaused = Boolean(callbacks.paused);
  let paused = extPaused || document.hidden;

  const tick = (now: number) => {
    if (paused || sceneDisposed) return;
    const dt = Math.min(0.034, Math.max(0.004, (now - lastNow) / 1000));
    lastNow = now;
    showTime += dt;
    if (!isSoftwareGl) {
      adaptiveDpi.reportFrame(dt, now);
    }

    // ------------------------------------------------------------------
    // Choreographed Grand Finale Sequence
    // ------------------------------------------------------------------
    // 0.0s – 5.5s: Golden spark trails streak high with swirling helix of gold dust
    if (showTime < 5.5 && !detonated) {
      if (!flareWhistled) {
        flareWhistled = true;
        callbacks.onFlareWhistle?.();
      }
      const p = showTime / 5.5;
      const easeOut = 1 - Math.pow(1 - p, 2.2);
      const flareY = 0.2 + easeOut * 19.3;
      const helixAngle = showTime * 19.0;
      const helixR = 0.55 + (1 - p) * 0.8;

      // Blazing flare head + swirling gold dust helix
      emitSpark(0, flareY, -24, (Math.random() - 0.5) * 0.8, -1.2, (Math.random() - 0.5) * 0.8, 2.2, 1.9, 1.1, 0.45, 0.94, 0.6, 0);
      const helixCount = isMobile || adaptiveDpi.isLowTier() ? 2 : 4;
      for (let h = 0; h < helixCount; h++) {
        const a = helixAngle + h * 1.57;
        emitSpark(
          Math.cos(a) * helixR,
          flareY - 0.2,
          -24 + Math.sin(a) * helixR,
          Math.cos(a) * 1.4,
          -0.6 - Math.random() * 1.0,
          Math.sin(a) * 1.4,
          1.7,
          1.35,
          0.65,
          0.85,
          0.95,
          1.2,
          0,
        );
      }

      // Staggered layered sky firework bursts during the 5.5s golden spark ascent
      if (firedStageBursts === 0 && showTime >= 1.2) {
        firedStageBursts = 1;
        triggerBurst(-11.5, 16.5, -26, 'willow', 1.15);
      } else if (firedStageBursts === 1 && showTime >= 2.45) {
        firedStageBursts = 2;
        triggerBurst(12.0, 18.0, -25, 'chrysanthemum', 1.2);
      } else if (firedStageBursts === 2 && showTime >= 3.7) {
        firedStageBursts = 3;
        triggerBurst(-7.5, 21.0, -27, 'diamond', 1.15);
        triggerBurst(8.0, 19.8, -26, 'willow', 1.1);
      } else if (firedStageBursts === 3 && showTime >= 4.75) {
        firedStageBursts = 4;
        triggerBurst(0, 21.8, -26, 'chrysanthemum', 1.3);
      }

      // Dynamic water glow tracks the ascending flare
      burstLights[0].pos.set(0, flareY, -24);
      burstLights[0].color.set('#FFE599');
      burstLights[0].strength = 0.65 + p * 0.65;
    }

    // 5.5s: The Colossal Detonation!
    if (showTime >= 5.5 && !detonated) {
      triggerColossalDetonation();
    }

    // Expanding 360° white-diamond shockwave ring
    if (shockRingAge >= 0) {
      shockRingAge += dt;
      const rp = shockRingAge / 1.15;
      if (rp >= 1) {
        shockRingAge = -1;
        ringMat.opacity = 0;
      } else {
        shockRing.scale.setScalar(1 + rp * 26);
        ringMat.opacity = Math.pow(1 - rp, 2.2) * 0.28;
      }
    }

    // Golden reflection column swells across the reflective water over 5.5s as title materializes
    {
      const rp = Math.min(1, showTime / 5.5);
      const easeBack = 1 - Math.pow(1 - rp, 2.4);
      titleGroup.visible = false;
      titleReflMat.opacity = 0.08 + 0.34 * easeBack;
      oceanUniforms.uTitleGlow.value = 0.28 + 0.85 * easeBack;
    }

    // Hold-to-fire rapid-fire rhythmic "Finale Volley" rockets
    if (holdActive && !reducedMotion) {
      holdCooldown -= dt;
      if (holdCooldown <= 0) {
        launchRocket(
          holdTargetX + (Math.random() - 0.5) * 14,
          holdTargetY + (Math.random() - 0.5) * 4.5,
          undefined,
          -25,
        );
        holdCooldown = 0.16;
      }
    }

    // Zero-gap continuous fireworks salvo (2-3 staggered rockets every 0.5s-0.7s forever)
    if (!reducedMotion) {
      autoSalvoCooldown -= dt;
      if (autoSalvoCooldown <= 0) {
        const salvoCount = Math.random() < 0.45 ? 2 : 3;
        launchStaggeredSalvo(salvoCount);
        autoSalvoCooldown = 0.5 + Math.random() * 0.2;
      }
    }

    // Update active rockets + ascent trails
    for (let i = 0; i < rockets.length; i++) {
      const r = rockets[i];
      if (!r.active) continue;
      r.age += dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      r.vy -= 9.8 * dt;

      emitSpark(
        r.x + (Math.random() - 0.5) * 0.16,
        r.y,
        r.z,
        (Math.random() - 0.5) * 0.65,
        -1.3,
        (Math.random() - 0.5) * 0.65,
        r.color.r * 1.5,
        r.color.g * 1.5,
        r.color.b * 1.5,
        0.4,
        0.92,
        1.2,
        0,
      );

      if (r.y >= r.targetY || r.vy <= 0.4) {
        triggerBurst(r.x, r.y, r.z, r.style, 1.0);
        callbacks.onBoom?.(0.85);
        r.active = false;
      }
    }

    // Update all sparks (including molten ember ocean splashes!)
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (!sparkActive[i]) continue;
      sparkLife[i] += dt;
      const p = sparkLife[i] / sparkMaxLife[i];
      const i3 = i * 3;
      if (p >= 1) {
        sparkActive[i] = 0;
        sparkPos[i3 + 1] = -999;
        continue;
      }

      const d = Math.pow(sparkDrag[i], dt * 60);
      sparkVel[i3] *= d;
      sparkVel[i3 + 1] = sparkVel[i3 + 1] * d - sparkGrav[i] * dt;
      sparkVel[i3 + 2] *= d;
      sparkPos[i3] += sparkVel[i3] * dt;
      sparkPos[i3 + 1] += sparkVel[i3 + 1] * dt;
      sparkPos[i3 + 2] += sparkVel[i3 + 2] * dt;

      // Molten ember ocean impact splash!
      if (sparkPos[i3 + 1] <= 0.04) {
        if (sparkSplash[i] === 1) {
          sparkSplash[i] = 0;
          sparkPos[i3 + 1] = 0.08;
          sparkVel[i3] *= 2.4;
          sparkVel[i3 + 1] = 1.6 + Math.random() * 1.4;
          sparkVel[i3 + 2] *= 2.4;
          sparkLife[i] = sparkMaxLife[i] * 0.72;
        } else {
          sparkActive[i] = 0;
          sparkPos[i3 + 1] = -999;
          continue;
        }
      }

      if (p > 0.68) {
        sparkCol[i3] *= 0.91;
        sparkCol[i3 + 1] *= 0.91;
        sparkCol[i3 + 2] *= 0.91;
      }
    }
    sparkPosAttr.needsUpdate = true;
    sparkColAttr.needsUpdate = true;

    // Cinematic camera breathing + micro-shake
    if (!reducedMotion) {
      const swayX = Math.sin(showTime * 0.19) * 2.2;
      const swayY = 7.0 + Math.sin(showTime * 0.31) * 0.38;
      const pushZ = 26.2 + Math.cos(showTime * 0.15) * 1.6;
      const sx = cameraShake > 0.01 ? (Math.random() - 0.5) * cameraShake : 0;
      const sy = cameraShake > 0.01 ? (Math.random() - 0.5) * cameraShake * 0.75 : 0;
      camera.position.set(swayX + sx, swayY + sy, pushZ);
      camera.lookAt(swayX * 0.14, 9.2, -18);
      cameraShake = Math.max(0, cameraShake - dt * 1.35);
    }

    // Mist drift
    if (!reducedMotion) {
      for (let i = 0; i < mistSprites.length; i++) {
        const m = mistSprites[i];
        m.sp.position.x = m.bx + Math.sin(showTime * m.spd + m.ph) * 4.2;
      }
    }

    // Decay bloom gently back to crisp baseline 0.35 (no hazy yellow whiteout)
    const baseBloom = 0.35;
    bloomPass.strength += (baseBloom - bloomPass.strength) * Math.min(1, dt * 3.6);
    globalFlash = Math.max(0, globalFlash - dt * 2.4);
    oceanUniforms.uTime.value = showTime;
    oceanUniforms.uGlobalFlash.value = globalFlash;
    gradePass.uniforms.uTime.value = showTime;
    gradePass.uniforms.uFlash.value = globalFlash;

    const strengths = oceanUniforms.uBurstStrength.value;
    for (let i = 0; i < MAX_BURST_LIGHTS; i++) {
      if (!(showTime < 2.0 && i === 0)) {
        burstLights[i].strength = Math.max(0, burstLights[i].strength - dt * 0.48);
      }
      strengths[i] = burstLights[i].strength;
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
    } else {
      composer.render();
    }

    rafId = window.requestAnimationFrame(tick);
  };

  const syncPausedState = () => {
    const nextPaused = extPaused || document.hidden;
    if (nextPaused === paused && rafId !== 0) return;
    paused = nextPaused;
    if (paused) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      scheduledTimers.forEach((id) => window.clearTimeout(id));
      scheduledTimers.clear();
    } else if (!sceneDisposed) {
      if (!hasStarted) {
        hasStarted = true;
        replayChoreography();
      }
      lastNow = performance.now();
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const onVisibility = () => {
    syncPausedState();
  };

  // Pre-warm shaders once so first activation or burst triggers zero shader compilation stalls
  try {
    renderer.compile(scene, camera);
  } catch {
    // Graceful skip on restricted software WebGL drivers
  }
  if (isSoftwareGl) {
    renderer.render(scene, camera);
  } else {
    composer.render();
  }

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
    resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      applySize(entry.contentRect.width, entry.contentRect.height);
    });
    resizeObserver.observe(canvas.parentElement);
  }

  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  lastNow = performance.now();
  if (!paused) {
    rafId = window.requestAnimationFrame(tick);
  }

  return {
    triggerVolleyAtClient,
    triggerGrandFinale,
    replayChoreography,
    setPaused: (nextExtPaused: boolean) => {
      if (sceneDisposed) return;
      extPaused = nextExtPaused;
      syncPausedState();
    },
    dispose: () => {
      sceneDisposed = true;
      unsubAdaptive();
      window.cancelAnimationFrame(rafId);
      scheduledTimers.forEach((id) => window.clearTimeout(id));
      scheduledTimers.clear();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('pointermove', onWindowPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      disposables.forEach((d) => d.dispose());
      bloomPass.dispose();
      gradePass.dispose();
      outputPass.dispose();
      renderPass.dispose();
      scene.clear();
      renderer.dispose();
    },
  };
}
