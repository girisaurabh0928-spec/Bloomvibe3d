import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { BloomTemplate, FlowerType } from '../types';
import { adaptiveDpi } from './adaptiveDpi';
import { createBotanicalTextures, type BotanicalTextureSet } from './textures';
import {
  buildButterflyGroup,
  buildCoutureWrapGroup,
  buildSculptedFlowerHead,
  createBotanicalLeafGeometry,
  createCrystalVaseGeometry,
  createSculptedHeartGeometry,
  createSculptedPetalGeometry,
  type AnimatedButterfly,
  type AnimatedPetalPivot,
} from './botanicalGeometry';

interface CardSceneData {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  bouquetRoot: THREE.Group;
  petals: AnimatedPetalPivot[];
  stems: Array<{ mesh: THREE.Mesh; head: THREE.Group; leafMeshes: THREE.Mesh[]; delay: number; baseScale: number }>;
  heartMesh: THREE.Mesh | null;
  butterfly: AnimatedButterfly;
  pollenPoints: THREE.Points;
  pollenBase: Float32Array;
  elapsed: number;
  lastTick: number;
  disposables: Array<{ dispose: () => void }>;
}

interface CardEntry {
  id: string;
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  template: BloomTemplate;
  active: boolean;
  renderedOnce: boolean;
  yawOffset: number;
  pitchOffset: number;
  dragging: boolean;
  lastTouchX: number;
  lastTouchY: number;
  lastDragEndAt: number;
  sceneData: CardSceneData | null;
  lastRenderedDpr: number;
  lastUsedAt: number;
}

const VIEWPORT_ROOT_MARGIN = '40px 0px 40px 0px';
const HERO_FOV = 42;
const MAX_SWAY_RAD = (15 * Math.PI) / 180;
const MAX_CENTERED_ANIMATED = 1;

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) ** 3;
}

function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.1;
  const c3 = c1 + 1;
  return 1 + c3 * (c - 1) ** 3 + c1 * (c - 1) ** 2;
}

/**
 * Shared Full-HD WebGLRenderer + EffectComposer + UnrealBloomPass pipeline.
 *
 * Uses the exact same Math.min(window.devicePixelRatio, 2) pixel ratio and
 * EffectComposer(RenderPass + UnrealBloomPass) post-processing shader as the
 * full-screen preview, while strictly animating only the 1-2 cards centered
 * inside the viewport (IntersectionObserver) and pausing off-screen cards.
 */
class SharedBouquetRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private curW = 300;
  private curH = 360;
  private curDpr = 1;
  private isSoftwareGl = false;

  private textures: BotanicalTextureSet | null = null;
  private envTex: THREE.Texture | null = null;
  private observer: IntersectionObserver | null = null;
  private entries = new Map<string, CardEntry>();
  private elToId = new WeakMap<Element, string>();

  // Shared GPU geometries cached across all 131 cards
  private petalGeoCache = new Map<FlowerType, THREE.BufferGeometry>();
  private leafGeo: THREE.BufferGeometry | null = null;
  private crystalGeo: THREE.LatheGeometry | null = null;
  private heartGeo: THREE.ExtrudeGeometry | null = null;
  private floorGeo: THREE.PlaneGeometry | null = null;
  private shadowGeo: THREE.PlaneGeometry | null = null;
  private vaseRimGeo: THREE.TorusGeometry | null = null;
  private vaseFootGeo: THREE.TorusGeometry | null = null;
  private waterDiscGeo: THREE.CircleGeometry | null = null;

  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private frameId = 0;
  private running = false;
  private contextLostHandler: ((e: Event) => void) | null = null;
  private unsubAdaptiveDpi: (() => void) | null = null;
  private prefersReduced = false;

  private ensureInit(): boolean {
    if (this.renderer && this.composer) return true;
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;

    this.prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return false;
    }

    const dpr = adaptiveDpi.getTargetDpr(this.isSoftwareGl);
    this.curDpr = dpr;
    this.curW = 300;
    this.curH = 360;

    renderer.setPixelRatio(dpr);
    renderer.setSize(this.curW, this.curH, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;

    this.contextLostHandler = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
    };
    renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler);

    // High-Precision HalfFloat EffectComposer + RenderPass + UnrealBloomPass matching full-screen studio
    const dummyScene = new THREE.Scene();
    const dummyCam = new THREE.PerspectiveCamera(HERO_FOV, this.curW / this.curH, 0.1, 32);
    const composerTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.round(this.curW * dpr)),
      Math.max(1, Math.round(this.curH * dpr)),
      {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      },
    );
    const composer = new EffectComposer(renderer, composerTarget);
    composer.setPixelRatio(dpr);
    composer.setSize(this.curW, this.curH);
    const renderPass = new RenderPass(dummyScene, dummyCam);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, this.curW / 2), Math.max(1, this.curH / 2)),
      0.34, // HDR HalfFloat bloom tuned for glowing dewdrops & fireflies while keeping ivory petals richly sculpted
      0.5,
      0.88,
    );
    composer.addPass(renderPass);
    composer.addPass(bloomPass);

    // Re-sharpen paused visible cards back to 8K DPR when fast scroll settles
    this.unsubAdaptiveDpi = adaptiveDpi.subscribe((scrolling) => {
      if (!scrolling) {
        let hasActive = false;
        for (const entry of this.entries.values()) {
          if (entry.active) {
            hasActive = true;
            break;
          }
        }
        if (hasActive) {
          this.startLoop();
        }
      }
    });

    // Shared PMREM environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createBotanicalTextures(renderer.capabilities.getMaxAnisotropy());

    // Pre-build high-segment shared base geometries once
    this.leafGeo = createBotanicalLeafGeometry();
    this.crystalGeo = createCrystalVaseGeometry();
    this.heartGeo = createSculptedHeartGeometry();
    this.floorGeo = new THREE.PlaneGeometry(6.8, 6.8);
    this.shadowGeo = new THREE.PlaneGeometry(2.5, 2.5);
    this.vaseRimGeo = new THREE.TorusGeometry(0.54, 0.02, 16, 48);
    this.vaseFootGeo = new THREE.TorusGeometry(0.47, 0.016, 14, 48);
    this.waterDiscGeo = new THREE.CircleGeometry(0.32, 48);
    this.composerTarget = composerTarget;

    // IntersectionObserver pauses off-screen cards and activates only visible viewport cards
    this.observer = new IntersectionObserver(
      (obsEntries) => {
        const now = performance.now();
        let anyActive = false;

        for (const oe of obsEntries) {
          const id = this.elToId.get(oe.target);
          if (!id) continue;
          const entry = this.entries.get(id);
          if (!entry) continue;

          if (oe.isIntersecting) {
            entry.active = true;
            entry.lastUsedAt = now;
            if (!entry.sceneData) {
              entry.sceneData = this.buildCardScene(entry.template);
            } else {
              entry.sceneData.lastTick = now;
            }
          } else {
            entry.active = false;
            entry.el.setAttribute('data-3d-state', 'paused');
          }
        }

        for (const entry of this.entries.values()) {
          if (entry.active) {
            anyActive = true;
            break;
          }
        }

        this.trimSceneCache();

        if (anyActive) {
          this.startLoop();
        }
      },
      {
        rootMargin: VIEWPORT_ROOT_MARGIN,
        threshold: [0, 0.25, 0.6],
      },
    );

    this.renderer = renderer;
    this.composer = composer;
    this.renderPass = renderPass;
    this.bloomPass = bloomPass;
    return true;
  }

  private getPetalGeometry(flowerType: FlowerType): THREE.BufferGeometry {
    const resolved: FlowerType = flowerType === 'heart' ? 'rose' : flowerType;
    let geo = this.petalGeoCache.get(resolved);
    if (!geo) {
      // Neutral grayscale AO vertex colors so petalMat.color cleanly tints all 131 palettes
      geo = createSculptedPetalGeometry(resolved, '#f2f2f2', '#e4e4e4', '#ffffff');
      this.petalGeoCache.set(resolved, geo);
    }
    return geo;
  }

  private buildCardScene(template: BloomTemplate): CardSceneData {
    const disposables: Array<{ dispose: () => void }> = [];
    const textures = this.textures!;

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(template.palette.bgTo).multiplyScalar(0.52);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(bgColor, 0.036);

    if (this.envTex) {
      scene.environment = this.envTex;
      if ('environmentIntensity' in scene) {
        (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.3;
      }
    }

    const camera = new THREE.PerspectiveCamera(HERO_FOV, 0.82, 0.1, 32);
    // Tall portrait framing matching full-screen preview: bouquet dead-center at (0,0,0) with equal space above & below
    camera.position.set(0, 0.9, 4.3);
    camera.lookAt(0, 0.0, 0);

    // Multi-stop golden & rose-crimson studio rim lighting rig matching full-screen cinema studio
    scene.add(new THREE.HemisphereLight(0xfff0f6, 0x1a0c16, 0.32));

    const keyLight = new THREE.DirectionalLight(0xfff2e0, 1.98);
    keyLight.position.set(4.2, 6.4, 4.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff9bc2, 2.02);
    rimLight.position.set(-4.5, 4.0, -3.8);
    scene.add(rimLight);

    const goldRimLight = new THREE.DirectionalLight(0xffdca8, 0.68);
    goldRimLight.position.set(3.8, 3.6, -4.0);
    scene.add(goldRimLight);

    const fillLight = new THREE.PointLight(new THREE.Color(template.palette.primary), 0.72, 6.2, 1.85);
    fillLight.position.set(0.25, 2.55, 1.9);
    scene.add(fillLight);

    const crownGlow = new THREE.PointLight(new THREE.Color(template.palette.accent), 0.52, 5.2, 1.85);
    crownGlow.position.set(-0.4, 2.9, 1.2);
    scene.add(crownGlow);

    // Vertically centered stage group: equal top headroom and bottom ribbon bow margin around target (0,0,0)
    const stageGroup = new THREE.Group();
    stageGroup.scale.setScalar(0.86);
    stageGroup.position.y = -1.3;
    scene.add(stageGroup);

    // Soft radial spotlight floor & grounded shadow
    const floorMat = new THREE.MeshBasicMaterial({
      map: textures.studioFloor,
      transparent: true,
      depthWrite: false,
    });
    const floorMesh = new THREE.Mesh(this.floorGeo!, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    stageGroup.add(floorMesh);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(this.shadowGeo!, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.008;
    stageGroup.add(shadowMesh);
    disposables.push(floorMat, shadowMat);

    const bouquetRoot = new THREE.Group();
    stageGroup.add(bouquetRoot);

    const isPlushRose =
      template.flowerType === 'rose' ||
      template.flowerType === 'peony' ||
      template.flowerType === 'camellia' ||
      template.flowerType === 'heart';

    const petalGeo = this.getPetalGeometry(template.flowerType);

    const petalMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(template.palette.primary),
      vertexColors: true,
      roughness: isPlushRose ? 0.68 : 0.54,
      roughnessMap: textures.petalRoughness,
      metalness: 0.03,
      bumpMap: textures.petalBump,
      bumpScale: 0.03,
      sheen: isPlushRose ? 0.56 : 0.44,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color(template.palette.secondary),
      emissive: new THREE.Color(template.palette.primary),
      emissiveIntensity: 0.035,
      side: THREE.DoubleSide,
    });

    const innerPetalMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(template.palette.primary).multiplyScalar(0.66),
      vertexColors: true,
      roughness: 0.82,
      roughnessMap: textures.petalRoughness,
      metalness: 0.03,
      bumpMap: textures.petalBump,
      bumpScale: 0.034,
      sheen: 0.36,
      sheenRoughness: 0.64,
      sheenColor: new THREE.Color(template.palette.primary),
      emissive: new THREE.Color(template.palette.primary),
      emissiveIntensity: 0.03,
      side: THREE.DoubleSide,
    });

    const leafMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(template.palette.stem).multiplyScalar(0.62),
      roughness: 0.4,
      metalness: 0.04,
      clearcoat: 0.42,
      clearcoatRoughness: 0.32,
      bumpMap: textures.leafBump,
      bumpScale: 0.026,
      side: THREE.DoubleSide,
    });

    const stemMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(template.palette.stem).multiplyScalar(0.54),
      roughness: 0.64,
      metalness: 0.04,
    });

    const dewMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.02,
      metalness: 0.08,
      ior: 1.333,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.9,
    });

    const stamenMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(template.palette.accent),
      emissive: new THREE.Color(template.palette.accent),
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.35,
    });

    disposables.push(petalMat, innerPetalMat, leafMat, stemMat, dewMat, stamenMat);

    // Alternating couture gold-trimmed silk wrap + ribbon bow vs. fluted crystal vase
    if (Number(template.id) % 2 === 0) {
      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: 0xf4edff,
        roughness: 0.06,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });
      const crystalMesh = new THREE.Mesh(this.crystalGeo!, crystalMat);
      crystalMesh.renderOrder = 5;
      bouquetRoot.add(crystalMesh);

      const goldMat = new THREE.MeshPhysicalMaterial({
        color: 0xebd0a8,
        roughness: 0.2,
        metalness: 0.94,
        clearcoat: 0.55,
      });
      const rim = new THREE.Mesh(this.vaseRimGeo!, goldMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.65;
      bouquetRoot.add(rim);

      const foot = new THREE.Mesh(this.vaseFootGeo!, goldMat);
      foot.rotation.x = Math.PI / 2;
      foot.position.y = 0.02;
      bouquetRoot.add(foot);

      const waterMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(template.palette.secondary).lerp(new THREE.Color(0x88ccee), 0.6),
        roughness: 0.08,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      });
      const water = new THREE.Mesh(this.waterDiscGeo!, waterMat);
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.9;
      bouquetRoot.add(water);

      disposables.push(crystalMat, goldMat, waterMat);
    } else {
      const wrap = buildCoutureWrapGroup(template.palette, textures);
      bouquetRoot.add(wrap.group);
      disposables.push(...wrap.disposables);
    }

    // Lush 6-stem sculpted dome matching full-screen preview richness
    const stemSpecs = [
      { x: 0, y: 2.34, z: 0.16, scale: 0.96, tiltX: 0.28, tiltZ: 0 },
      { x: -0.64, y: 2.08, z: 0.24, scale: 0.82, tiltX: 0.36, tiltZ: 0.48 },
      { x: 0.64, y: 2.1, z: 0.18, scale: 0.82, tiltX: 0.32, tiltZ: -0.48 },
      { x: -0.52, y: 2.18, z: -0.48, scale: 0.78, tiltX: -0.25, tiltZ: 0.4 },
      { x: 0.52, y: 2.16, z: -0.44, scale: 0.78, tiltX: -0.22, tiltZ: -0.4 },
      { x: 0, y: 1.92, z: -0.62, scale: 0.75, tiltX: -0.35, tiltZ: 0 },
    ];

    let heartMesh: THREE.Mesh | null = null;
    if (template.flowerType === 'heart') {
      const heartMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(template.palette.primary),
        emissive: new THREE.Color(template.palette.primary),
        emissiveIntensity: 0.28,
        roughness: 0.16,
        metalness: 0.22,
        clearcoat: 1.0,
        sheen: 0.65,
        sheenColor: new THREE.Color(template.palette.accent),
      });
      heartMesh = new THREE.Mesh(this.heartGeo!, heartMat);
      heartMesh.position.set(0, 2.48, 0.22);
      heartMesh.scale.setScalar(0.84);
      bouquetRoot.add(heartMesh);
      disposables.push(heartMat);
    }

    const stems: CardSceneData['stems'] = [];
    const petals: AnimatedPetalPivot[] = [];

    stemSpecs.forEach((spec, idx) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(spec.x * 0.08, 0.22, spec.z * 0.08),
        new THREE.Vector3(spec.x * 0.22, 0.96, spec.z * 0.22),
        new THREE.Vector3(spec.x * 0.68, spec.y * 0.74, spec.z * 0.68),
        new THREE.Vector3(spec.x, spec.y - 0.06, spec.z),
      ]);
      const tubeGeo = new THREE.TubeGeometry(curve, 48, idx === 0 ? 0.036 : 0.028, 16, false);
      const stemMesh = new THREE.Mesh(tubeGeo, stemMat);
      bouquetRoot.add(stemMesh);
      disposables.push(tubeGeo);

      const leafMeshes: THREE.Mesh[] = [];
      if (idx > 0) {
        const pt = curve.getPoint(0.66);
        const leaf = new THREE.Mesh(this.leafGeo!, leafMat);
        leaf.position.copy(pt);
        leaf.rotation.set(0.95, Math.atan2(spec.x, spec.z) + (idx % 2 === 0 ? 0.55 : -0.65), 0.14);
        leaf.scale.setScalar(0.74);
        bouquetRoot.add(leaf);
        leafMeshes.push(leaf);
      }

      const head = buildSculptedFlowerHead({
        flowerType: template.flowerType === 'heart' ? 'rose' : template.flowerType,
        palette: template.palette,
        petalGeo,
        petalMat,
        innerPetalMat,
        sepalMat: leafMat,
        dewMat,
        stamenMat,
        scale: template.flowerType === 'heart' ? spec.scale * 0.56 : spec.scale,
        petalCount: template.petalCount,
        heroIndex: idx,
      });
      head.group.position.set(
        template.flowerType === 'heart' && idx === 0 ? 0.52 : spec.x,
        template.flowerType === 'heart' && idx === 0 ? 2.02 : spec.y,
        template.flowerType === 'heart' && idx === 0 ? 0.42 : spec.z,
      );
      head.group.rotation.set(spec.tiltX, idx * 0.85, spec.tiltZ);
      bouquetRoot.add(head.group);

      petals.push(...head.petals);
      stems.push({
        mesh: stemMesh,
        head: head.group,
        leafMeshes,
        delay: idx * 0.08,
        baseScale: template.flowerType === 'heart' ? spec.scale * 0.56 : spec.scale,
      });
    });

    // Fluttering iridescent 3D butterfly
    const butterfly = buildButterflyGroup(
      template.palette.accent,
      template.palette.secondary,
      Number(template.id) % 2,
    );
    butterfly.heightBase = 2.26;
    butterfly.orbitRadius = 1.46;
    stageGroup.add(butterfly.group);

    // Soft luminous radial aura halo behind every bouquet crown matching Hero Studio
    const auraMat = new THREE.SpriteMaterial({
      map: textures.bokehSprite,
      color: new THREE.Color(template.palette.primary),
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const auraSprite = new THREE.Sprite(auraMat);
    auraSprite.position.set(0, 1.98, -0.55);
    auraSprite.scale.set(4.5, 4.5, 1);
    stageGroup.add(auraSprite);
    disposables.push(auraMat);

    // Floating glowing firefly / pollen bokeh trails (THREE.Points)
    const pCount = 40;
    const pPos = new Float32Array(pCount * 3);
    const pBase = new Float32Array(pCount * 3);
    const pColor = new Float32Array(pCount * 3);
    const cGold = new THREE.Color(template.palette.accent);
    const cPrimary = new THREE.Color(template.palette.primary);
    const cMix = new THREE.Color();

    for (let i = 0; i < pCount; i += 1) {
      const r = 0.85 + Math.random() * 1.65;
      const theta = Math.random() * Math.PI * 2;
      const y = 0.7 + Math.random() * 2.6;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      pPos[i * 3] = x;
      pPos[i * 3 + 1] = y;
      pPos[i * 3 + 2] = z;
      pBase[i * 3] = x;
      pBase[i * 3 + 1] = y;
      pBase[i * 3 + 2] = z;
      cMix.lerpColors(cGold, cPrimary, Math.random() * 0.5);
      pColor[i * 3] = cMix.r;
      pColor[i * 3 + 1] = cMix.g;
      pColor[i * 3 + 2] = cMix.b;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pColor, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.21,
      map: textures.bokehSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pollenPoints = new THREE.Points(pGeo, pMat);
    stageGroup.add(pollenPoints);
    disposables.push(pGeo, pMat);

    return {
      scene,
      camera,
      bouquetRoot,
      petals,
      stems,
      heartMesh,
      butterfly,
      pollenPoints,
      pollenBase: pBase,
      elapsed: 0.12 + (Number(template.id) % 4) * 0.14,
      lastTick: performance.now(),
      disposables,
    };
  }

  private disposeCardScene(data: CardSceneData) {
    for (const d of data.disposables) {
      d.dispose();
    }
    data.scene.clear();
  }

  private trimSceneCache() {
    const maxCached = this.isSoftwareGl ? 14 : 24;
    const pausedWithScene: CardEntry[] = [];
    let totalCached = 0;

    for (const entry of this.entries.values()) {
      if (entry.sceneData) {
        totalCached += 1;
        if (!entry.active) {
          pausedWithScene.push(entry);
        }
      }
    }

    if (totalCached <= maxCached || pausedWithScene.length === 0) return;

    pausedWithScene.sort((a, b) => a.lastUsedAt - b.lastUsedAt);
    const toDrop = totalCached - maxCached;
    for (let i = 0; i < Math.min(toDrop, pausedWithScene.length); i += 1) {
      const target = pausedWithScene[i];
      if (target.sceneData) {
        this.disposeCardScene(target.sceneData);
        target.sceneData = null;
        target.renderedOnce = false;
      }
    }
  }

  public register(template: BloomTemplate, el: HTMLElement, canvas: HTMLCanvasElement): () => void {
    if (!this.ensureInit()) {
      el.setAttribute('data-3d-state', 'fallback');
      return () => {};
    }

    const id = template.id;
    const prev = this.entries.get(id);
    if (prev && prev.el !== el) {
      this.observer?.unobserve(prev.el);
      this.elToId.delete(prev.el);
    }

    const entry: CardEntry = {
      id,
      el,
      canvas,
      template,
      active: false,
      renderedOnce: false,
      yawOffset: 0,
      pitchOffset: 0,
      dragging: false,
      lastTouchX: 0,
      lastTouchY: 0,
      lastDragEndAt: -Infinity,
      sceneData: prev?.sceneData ?? null,
      lastRenderedDpr: 0,
      lastUsedAt: performance.now(),
    };
    this.entries.set(id, entry);
    this.elToId.set(el, id);
    el.setAttribute('data-3d-state', 'paused');

    this.observer?.observe(el);

    return () => {
      const cur = this.entries.get(id);
      if (cur && cur.el === el) {
        this.observer?.unobserve(el);
        this.elToId.delete(el);
        if (cur.sceneData) {
          this.disposeCardScene(cur.sceneData);
        }
        this.entries.delete(id);
      }
    };
  }

  public startDrag(id: string, x: number, y: number) {
    const entry = this.entries.get(id);
    if (!entry) return;
    entry.dragging = true;
    entry.lastTouchX = x;
    entry.lastTouchY = y;
    this.startLoop();
  }

  public moveDrag(id: string, x: number, y: number) {
    const entry = this.entries.get(id);
    if (!entry || !entry.dragging) return;
    const dx = x - entry.lastTouchX;
    const dy = y - entry.lastTouchY;
    entry.lastTouchX = x;
    entry.lastTouchY = y;
    entry.yawOffset += dx * 0.014;
    entry.pitchOffset = Math.max(-0.45, Math.min(0.45, entry.pitchOffset + dy * 0.008));
  }

  public endDrag(id: string) {
    const entry = this.entries.get(id);
    if (!entry) return;
    entry.dragging = false;
    entry.lastDragEndAt = performance.now();
  }

  private applyPose(entry: CardEntry, data: CardSceneData, now: number, forceElapsed?: number) {
    const dt = Math.min(0.08, Math.max(0, (now - data.lastTick) / 1000));
    data.lastTick = now;

    if (!this.prefersReduced && forceElapsed === undefined) {
      data.elapsed += dt;
    }
    const elapsed = forceElapsed ?? (this.prefersReduced ? 5.2 : data.elapsed);

    // 0-2s stems rise gracefully, then stay full height
    const stemGlobal = easeOutCubic(Math.min(1, elapsed / 2.0));
    for (let i = 0; i < data.stems.length; i += 1) {
      const s = data.stems[i];
      const lp = easeOutCubic((elapsed - s.delay) / 1.8);
      s.mesh.scale.set(1, Math.max(0.01, lp), 1);
      s.head.visible = lp > 0.3;
      const hs = easeOutBack((elapsed - 0.7 - s.delay) / 1.6);
      s.head.scale.setScalar(Math.max(0.01, hs) * s.baseScale);
      for (const leaf of s.leafMeshes) {
        const lfp = easeOutCubic((elapsed - 0.45 - s.delay) / 1.2);
        leaf.scale.setScalar(Math.max(0.01, lfp * 0.74));
      }
    }

    // Slow continuous breathing petal-bloom cycle
    const bloomLoop = elapsed > 4.6 ? Math.sin(elapsed * 0.55) * 0.08 : 0;
    for (let i = 0; i < data.petals.length; i += 1) {
      const p = data.petals[i];
      const openT = easeOutCubic((elapsed - 1.2 - p.delay) / 2.3);
      const breathe = Math.sin(elapsed * 1.25 + p.phaseOffset) * 0.024;
      p.pivot.rotation.x = p.closedTilt + (p.openTilt - p.closedTilt) * openT + bloomLoop + breathe;
    }

    if (data.heartMesh) {
      const pulse = 1 + Math.sin(elapsed * 2.2) * 0.04;
      data.heartMesh.scale.setScalar(0.84 * pulse);
      data.heartMesh.rotation.y = Math.sin(elapsed * 0.7) * 0.25;
    }

    // Smooth return damping toward hero front angle after release + gentle ±15° idle horizontal auto-sway
    if (!entry.dragging && entry.lastDragEndAt > 0 && now - entry.lastDragEndAt > 750) {
      const returnAlpha = 1 - Math.exp(-dt * 2.2);
      entry.yawOffset *= 1 - returnAlpha;
      entry.pitchOffset *= 1 - returnAlpha;
      if (Math.abs(entry.yawOffset) < 0.004 && Math.abs(entry.pitchOffset) < 0.004) {
        entry.yawOffset = 0;
        entry.pitchOffset = 0;
        entry.lastDragEndAt = -Infinity;
      }
    }
    const swayPhase = (Number(entry.id) % 7) * 0.9;
    const sway = this.prefersReduced ? 0 : Math.sin(elapsed * 0.62 + swayPhase) * MAX_SWAY_RAD * (entry.dragging ? 0.1 : 1);
    data.bouquetRoot.rotation.y = entry.yawOffset + sway;
    data.bouquetRoot.rotation.x = entry.pitchOffset + Math.cos(elapsed * 0.6) * 0.014 * stemGlobal;
    data.bouquetRoot.rotation.z = Math.sin(elapsed * 0.85) * 0.02 * stemGlobal;

    // Animated fluttering butterfly
    const b = data.butterfly;
    const ang = elapsed * b.orbitSpeed + b.phase;
    b.group.position.set(
      Math.cos(ang) * b.orbitRadius,
      b.heightBase + Math.sin(elapsed * 1.5 + b.phase) * 0.18,
      Math.sin(ang) * b.orbitRadius * 0.78,
    );
    b.group.rotation.y = -ang;
    const flap = Math.sin(elapsed * b.flapSpeed) * 0.92;
    b.leftWing.rotation.z = flap;
    b.rightWing.rotation.z = -flap;

    // Floating firefly bokeh trails kept cleanly inside vertical camera frustum
    const posAttr = data.pollenPoints.geometry.attributes.position as THREE.BufferAttribute;
    const count = posAttr.count;
    for (let i = 0; i < count; i += 1) {
      const bx = data.pollenBase[i * 3];
      const by = data.pollenBase[i * 3 + 1];
      const bz = data.pollenBase[i * 3 + 2];
      posAttr.setXYZ(
        i,
        bx + Math.sin(elapsed * 0.7 + i) * 0.12,
        ((by + elapsed * 0.14 + i * 0.05) % 2.6) + 0.4,
        bz + Math.cos(elapsed * 0.55 + i) * 0.12,
      );
    }
    posAttr.needsUpdate = true;
    data.pollenPoints.rotation.y = (entry.yawOffset + sway) * 0.25;
  }

  private renderCardToCanvas(entry: CardEntry, data: CardSceneData, rect: DOMRect, dpr: number) {
    const renderer = this.renderer!;
    const composer = this.composer!;
    const renderPass = this.renderPass!;
    const bloomPass = this.bloomPass!;

    const targetW = Math.max(120, Math.round(rect.width));
    const targetH = Math.max(120, Math.round(rect.height));

    if (this.curW !== targetW || this.curH !== targetH || this.curDpr !== dpr) {
      this.curW = targetW;
      this.curH = targetH;
      this.curDpr = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(targetW, targetH, false);
      composer.setPixelRatio(dpr);
      composer.setSize(targetW, targetH);
      bloomPass.resolution.set(Math.max(1, targetW / 2), Math.max(1, targetH / 2));
    }

    data.camera.aspect = targetW / targetH;
    data.camera.updateProjectionMatrix();
    renderPass.scene = data.scene;
    renderPass.camera = data.camera;

    composer.render();

    const destW = Math.round(targetW * dpr);
    const destH = Math.round(targetH * dpr);
    if (entry.canvas.width !== destW || entry.canvas.height !== destH) {
      entry.canvas.width = destW;
      entry.canvas.height = destH;
    }
    const ctx2d = entry.canvas.getContext('2d');
    if (ctx2d) {
      ctx2d.drawImage(renderer.domElement, 0, 0, destW, destH);
    }
    entry.renderedOnce = true;
    entry.lastRenderedDpr = dpr;
  }

  private renderFrame = (now: number) => {
    if (!this.running || !this.renderer || !this.composer) return;

    // Pause card rendering whenever any modal is open so preview/share gets 100% GPU
    if (document.body.dataset.modalOpen === 'true') {
      this.scheduleNext();
      return;
    }

    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const dpr = adaptiveDpi.getTargetDpr(this.isSoftwareGl);
    const heroActiveInView = Boolean(
      document.querySelector('[data-testid="bouquet-3d-viewport"][data-paused="false"]'),
    );

    const visible: Array<{ entry: CardEntry; rect: DOMRect; dist: number }> = [];
    let anyActive = false;
    let anyDragging = false;

    for (const entry of this.entries.values()) {
      if (!entry.active) continue;
      anyActive = true;
      if (entry.dragging) anyDragging = true;

      if (!entry.sceneData) {
        entry.sceneData = this.buildCardScene(entry.template);
      }

      const rect = entry.el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) continue;
      if (rect.bottom <= 0 || rect.top >= vh || rect.right <= 0 || rect.left >= vw) {
        entry.el.setAttribute('data-3d-state', 'paused');
        continue;
      }

      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dist = Math.hypot((cy - vh * 0.5) * 1.25, (cx - vw * 0.5) * 0.55);
      visible.push({ entry, rect, dist });
    }

    if (!anyActive) {
      this.running = false;
      return;
    }

    visible.sort((a, b) => a.dist - b.dist);

    // Strictly run continuous requestAnimationFrame ONLY on the single most-visible bouquet in the viewport
    // (When hero #1 bouquet is actively in view at y=0 and user isn't dragging a card, render peeking cards once cleanly and yield rAF to hero!)
    const centeredSet = new Set<string>();
    if (!heroActiveInView || anyDragging) {
      for (const item of visible) {
        if (centeredSet.size < MAX_CENTERED_ANIMATED || item.entry.dragging) {
          centeredSet.add(item.entry.id);
        }
      }
    }

    // 1) Strictly animate the single most-visible bouquet in the viewport (or dragged card) FIRST
    let rendersUsed = 0;
    for (const item of visible) {
      if (!centeredSet.has(item.entry.id)) {
        item.entry.el.setAttribute('data-3d-state', 'paused');
        continue;
      }
      if (rendersUsed >= MAX_CENTERED_ANIMATED && !item.entry.dragging) {
        item.entry.el.setAttribute('data-3d-state', 'paused');
        continue;
      }
      const data = item.entry.sceneData!;
      item.entry.el.setAttribute('data-3d-state', 'active');
      this.applyPose(item.entry, data, now);
      this.renderCardToCanvas(item.entry, data, item.rect, dpr);
      rendersUsed += 1;
    }

    // 2) Render crisp bloomed snapshots for newly visible secondary cards without stalling the active bouquet
    const isScrollingNow = adaptiveDpi.isScrolling();
    const needsCrispSnapshot = visible.filter(
      (v) =>
        !centeredSet.has(v.entry.id) &&
        (!v.entry.renderedOnce || (!isScrollingNow && Math.abs(v.entry.lastRenderedDpr - dpr) > 0.1)),
    );

    const maxSnapshots = heroActiveInView ? 4 : isScrollingNow ? 1 : 2;
    let snapCount = 0;
    for (const item of needsCrispSnapshot) {
      if (snapCount >= maxSnapshots) break;
      const data = item.entry.sceneData!;
      this.applyPose(item.entry, data, now, 5.2);
      this.renderCardToCanvas(item.entry, data, item.rect, dpr);
      item.entry.el.setAttribute('data-3d-state', 'paused');
      snapCount += 1;
      rendersUsed += 1;
    }

    // Halt GPU rAF work completely if hero is handling the active loop and all peeking cards have their crisp snapshot
    if (centeredSet.size === 0 && rendersUsed === 0 && needsCrispSnapshot.length === 0) {
      this.running = false;
      return;
    }

    this.scheduleNext();
  };

  private scheduleNext() {
    if (!this.running) return;
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(() => this.renderFrame(performance.now()), 110);
    } else {
      this.frameId = window.requestAnimationFrame(this.renderFrame);
    }
  }

  private startLoop() {
    if (this.running) return;
    this.running = true;
    this.scheduleNext();
  }

  private stopLoop() {
    this.running = false;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  public wakeIfNeeded() {
    for (const entry of this.entries.values()) {
      if (entry.active) {
        this.startLoop();
        break;
      }
    }
  }
}

export const sharedBouquetRenderer = new SharedBouquetRenderer();
