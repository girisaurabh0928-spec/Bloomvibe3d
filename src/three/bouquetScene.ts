import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { BloomTemplate } from '../types';
import { adaptiveDpi } from './adaptiveDpi';
import { getSharedBotanicalTextures } from './textures';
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
  type VesselStyle,
} from './botanicalGeometry';
import {
  computeOriginStageState,
  getMagicalOriginConfig,
  getTemplateOriginIndex,
} from './magicalOrigins';
import { buildOriginProp } from './originProps';

export interface BouquetSceneOptions {
  container: HTMLElement;
  template: BloomTemplate;
  vessel?: VesselStyle;
  showButterflies?: boolean;
  compact?: boolean;
  initialElapsed?: number;
  paused?: boolean;
  onPhaseChange?: (phase: 'stems' | 'petals' | 'sway') => void;
  onFirstFrameReady?: () => void;
  onContextLost?: () => void;
}

export interface BouquetSceneController {
  replay: () => void;
  resetCamera: () => void;
  setVessel: (vessel: VesselStyle) => void;
  setShowButterflies: (visible: boolean) => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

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
  const c1 = 1.12;
  const c3 = c1 + 1;
  return 1 + c3 * (c - 1) ** 3 + c1 * (c - 1) ** 2;
}

export function createBouquetScene(options: BouquetSceneOptions): BouquetSceneController {
  const { container, template, compact = false } = options;
  const isSoftwareGl = detectSoftwareWebGL();
  const isLowTier = adaptiveDpi.isLowTier();
  const useComposer = false;
  const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let prefersReduced = Boolean(reducedMotionQuery?.matches);

  const width = Math.max(240, container.clientWidth || 480);
  const height = Math.max(200, container.clientHeight || (compact ? 280 : 440));

  const isHighDpi = typeof window !== 'undefined' && (window.devicePixelRatio || 1) >= 1.5;
  const renderer = new THREE.WebGLRenderer({
    antialias: !isHighDpi,
    powerPreference: 'high-performance',
    alpha: true,
  });
  let curWidth = width;
  let curHeight = height;
  let curDpr = adaptiveDpi.getTargetDpr(isSoftwareGl);
  renderer.setPixelRatio(curDpr);
  renderer.setSize(width, height);
  renderer.setClearColor(0xf5ede6, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = !isSoftwareGl && !isLowTier;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.setProperty('touch-action', 'pan-y', 'important');
  renderer.domElement.setAttribute('aria-label', `Interactive 3D bouquet: ${template.name}`);
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    options.onContextLost?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

  // Transparent studio scene so the exact #FFFDFB -> #F6EFE8 warm ivory-blush radial backdrop shines cleanly underneath
  const scene = new THREE.Scene();
  scene.background = null;

  // Soft daylight PMREM studio reflections for gold trim, satin bow, dewdrops, and crystal glass
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  if ('environmentIntensity' in scene) {
    (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.52;
  }
  pmrem.dispose();

  const HERO_FOV = 42;
  const computeFov = (aspect: number) =>
    aspect < 0.85 ? Math.min(58, HERO_FOV / Math.max(0.72, aspect * 0.92)) : HERO_FOV;
  const camera = new THREE.PerspectiveCamera(computeFov(width / height), width / height, 0.1, 40);
  const defaultCamPos = new THREE.Vector3(0, 0.87, 5.3);
  const defaultTarget = new THREE.Vector3(0, 0.1, 0);
  camera.position.copy(defaultCamPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  renderer.domElement.style.setProperty('touch-action', 'pan-y', 'important');
  controls.target.copy(defaultTarget);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minDistance = 2.4;
  controls.maxDistance = 8.5;
  controls.minPolarAngle = Math.PI / 2.2;
  controls.maxPolarAngle = Math.PI / 2.2;
  controls.autoRotate = false;
  controls.update();

  let userDragging = false;
  let lastDragEndAt = -Infinity;
  const onControlsStart = () => {
    userDragging = true;
    resettingCam = false;
    adaptiveDpi.markMotion();
  };
  const onControlsChange = () => {
    if (userDragging) {
      adaptiveDpi.markMotion();
    }
    if (prefersReduced && !paused && !disposed) {
      renderOnce(performance.now());
    }
  };
  const onControlsEnd = () => {
    userDragging = false;
    lastDragEndAt = performance.now();
  };
  controls.addEventListener('start', onControlsStart);
  controls.addEventListener('change', onControlsChange);
  controls.addEventListener('end', onControlsEnd);

  // Per-origin curated lighting mood (8 distinct visual atmospheres)
  const originIndex = getTemplateOriginIndex(template.id);
  const originConfig = getMagicalOriginConfig(originIndex);
  const hemiLight = new THREE.HemisphereLight(
    originConfig.hemiSky,
    originConfig.hemiGround,
    originConfig.hemiIntensity,
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(originConfig.keyColor, originConfig.keyIntensity);
  keyLight.position.set(4.0, 6.2, 5.2);
  if (!isSoftwareGl && !isLowTier) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.left = -3.4;
    keyLight.shadow.camera.right = 3.4;
    keyLight.shadow.camera.top = 4.2;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(originConfig.rimColor, originConfig.rimIntensity);
  rimLight.position.set(-4.2, 3.8, -3.4);
  scene.add(rimLight);

  if (!isLowTier) {
    const fillLight = new THREE.PointLight(
      new THREE.Color(template.palette.secondary).lerp(new THREE.Color(0xfff5ec), 0.55),
      0.42,
      6.8,
      1.8,
    );
    fillLight.position.set(0.25, 2.55, 2.2);
    scene.add(fillLight);
  }

  // Shared procedural PBR textures (created once per session)
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures = getSharedBotanicalTextures(maxAniso);
  const localDisposables: Array<{ dispose: () => void }> = [];

  // Normalized stage group so the full glowing bouquet (ribbon bow/vase foot → top petals → heart → butterflies) fills the stage centered around target (0, 0.1, 0)
  const stageGroup = new THREE.Group();
  stageGroup.scale.setScalar(0.88);
  stageGroup.position.y = -1.16;
  scene.add(stageGroup);

  // Seamless radial floor tint tailored to the active magical origin
  const floorGeo = new THREE.PlaneGeometry(7.2, 7.2);
  const floorMat = new THREE.MeshBasicMaterial({
    map: textures.studioFloor,
    color: originConfig.floorTint,
    transparent: true,
    opacity: originConfig.theme === 'dark' ? 0.55 : 0.9,
    depthWrite: false,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0.0;
  stageGroup.add(floorMesh);

  // Grounded contact shadow directly under wrap base / vase foot
  const shadowGeo = new THREE.PlaneGeometry(2.6, 2.6);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: originConfig.theme === 'dark' ? 0.5 : 0.85,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.008;
  stageGroup.add(contactShadow);

  // Distinct 5.5s magical origin stage prop (book, bell jar, constellation, ripples, origami, ribbon, fireflies, vortex)
  const originProp = buildOriginProp(
    originIndex,
    textures,
    originConfig.accentHex,
    originConfig.secondaryHex,
    compact,
  );
  stageGroup.add(originProp.group);

  // Root bouquet group for gentle organic wind-sway breathing
  const bouquetRoot = new THREE.Group();
  stageGroup.add(bouquetRoot);

  const isPlushRose =
    template.flowerType === 'rose' ||
    template.flowerType === 'peony' ||
    template.flowerType === 'camellia' ||
    template.flowerType === 'heart';

  // Shared PBR botanical materials
  const petalGeo = createSculptedPetalGeometry(
    template.flowerType === 'heart' ? 'rose' : template.flowerType,
    template.palette.primary,
    template.palette.secondary,
    template.palette.accent,
  );
  const leafGeo = createBotanicalLeafGeometry();

  const petalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: isPlushRose ? 0.68 : 0.54,
    roughnessMap: textures.petalRoughness,
    metalness: 0.03,
    bumpMap: textures.petalBump,
    bumpScale: 0.03,
    sheen: isPlushRose ? 0.56 : 0.44,
    sheenRoughness: isPlushRose ? 0.52 : 0.46,
    sheenColor: new THREE.Color(template.palette.secondary),
    emissive: new THREE.Color(template.palette.primary),
    emissiveIntensity: 0.045,
    side: THREE.DoubleSide,
  });

  // Deeper rich velvet material for inner spiral bud petals with balanced daylight depth
  const innerPetalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: new THREE.Color(0xc4b4b6),
    roughness: 0.78,
    roughnessMap: textures.petalRoughness,
    metalness: 0.02,
    bumpMap: textures.petalBump,
    bumpScale: 0.032,
    sheen: 0.38,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color(template.palette.primary),
    emissive: new THREE.Color(template.palette.primary),
    emissiveIntensity: 0.02,
    side: THREE.DoubleSide,
  });

  const leafMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(template.palette.stem).multiplyScalar(0.88),
    roughness: 0.44,
    metalness: 0.02,
    clearcoat: 0.32,
    clearcoatRoughness: 0.36,
    bumpMap: textures.leafBump,
    bumpScale: 0.026,
    side: THREE.DoubleSide,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(template.palette.stem).multiplyScalar(0.82),
    roughness: 0.68,
    metalness: 0.02,
  });

  const dewMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.02,
    metalness: 0.06,
    transmission: isSoftwareGl ? 0 : 0.94,
    ior: 1.333,
    reflectivity: 1.0,
    thickness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: isSoftwareGl ? 0.82 : 0.98,
  });

  const stamenMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(template.palette.accent),
    emissive: new THREE.Color(template.palette.accent),
    emissiveIntensity: 1.15,
    roughness: 0.22,
    metalness: 0.35,
  });

  // --- Vessels: Fluted Crystal Glass Amphora Vase vs. Couture Parisian Gold-Trimmed Wrap + Bow ---
  const crystalGroup = new THREE.Group();
  const crystalGeo = createCrystalVaseGeometry();
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.06,
    metalness: 0.04,
    transmission: isSoftwareGl ? 0 : 0.9,
    ior: 1.52,
    thickness: 0.72,
    attenuationColor: new THREE.Color(template.palette.secondary).lerp(new THREE.Color(0xfff5ee), 0.55),
    attenuationDistance: 2.8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: isSoftwareGl ? 0.28 : 0.96,
    depthWrite: false,
  });
  const crystalMesh = new THREE.Mesh(crystalGeo, crystalMat);
  crystalMesh.renderOrder = 5;
  crystalGroup.add(crystalMesh);

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xebd0a8,
    roughness: 0.18,
    metalness: 0.95,
    clearcoat: 0.6,
  });
  const rimGeo = new THREE.TorusGeometry(0.54, 0.02, 12, 28);
  const vaseRim = new THREE.Mesh(rimGeo, goldMat);
  vaseRim.rotation.x = Math.PI / 2;
  vaseRim.position.y = 1.65;
  crystalGroup.add(vaseRim);

  const footGeo = new THREE.TorusGeometry(0.47, 0.016, 10, 28);
  const vaseFoot = new THREE.Mesh(footGeo, goldMat);
  vaseFoot.rotation.x = Math.PI / 2;
  vaseFoot.position.y = 0.02;
  crystalGroup.add(vaseFoot);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(template.palette.secondary).lerp(new THREE.Color(0x88ccee), 0.62),
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const waterGeo = new THREE.CircleGeometry(0.32, 24);
  const waterDisc = new THREE.Mesh(waterGeo, waterMat);
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.y = 0.9;
  crystalGroup.add(waterDisc);
  localDisposables.push(rimGeo, footGeo, waterGeo);

  const coutureWrap = buildCoutureWrapGroup(template.palette, textures);
  const silkGroup = coutureWrap.group;

  bouquetRoot.add(crystalGroup, silkGroup);

  const applyVessel = (v: VesselStyle) => {
    crystalGroup.visible = v === 'crystal';
    silkGroup.visible = v === 'silk';
  };
  applyVessel(options.vessel ?? (Number(template.id) % 2 === 0 ? 'crystal' : 'silk'));

  // --- Sculpted Stems, Serrated Leaves & Tight Parisian Dome Crown ---
  const stemEntries: Array<{
    mesh: THREE.Mesh;
    head: THREE.Group;
    leafMeshes: THREE.Mesh[];
    baseHeadPos: THREE.Vector3;
    delay: number;
  }> = [];
  const allPetals: AnimatedPetalPivot[] = [];
  const bloomArrangementCount = Math.min(9, Math.max(7, template.stemCount));

  // Sculpted Parisian florist dome: 1 elevated hero + 4 mid crown + 4 angled outer collar
  const stemSpecs: Array<{
    x: number;
    y: number;
    z: number;
    scale: number;
    tiltX: number;
    tiltZ: number;
  }> = [
    { x: 0, y: 2.34, z: 0.16, scale: 0.96, tiltX: 0.28, tiltZ: 0 },
  ];
  const outerCount = bloomArrangementCount - 1;
  for (let i = 0; i < outerCount; i += 1) {
    const angle = (i / outerCount) * Math.PI * 2 + 0.35;
    const isUpper = i % 2 === 0;
    const radius = isUpper ? 0.62 : 0.9;
    const y = isUpper ? 2.14 + (i % 3) * 0.05 : 1.88 + (i % 2) * 0.05;
    const zBias = Math.sin(angle) > 0 ? 0.08 : -0.02;
    stemSpecs.push({
      x: Math.cos(angle) * radius,
      y,
      z: Math.sin(angle) * radius * 0.88 + zBias,
      scale: isUpper ? 0.82 : 0.74,
      tiltX: Math.sin(angle) * 0.64 + 0.12,
      tiltZ: -Math.cos(angle) * 0.64,
    });
  }

  let heartMesh: THREE.Mesh | null = null;
  if (template.flowerType === 'heart') {
    const heartGeo = createSculptedHeartGeometry();
    const heartMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(template.palette.primary),
      emissive: new THREE.Color(template.palette.primary),
      emissiveIntensity: 0.24,
      roughness: 0.18,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      sheen: 0.65,
      sheenColor: new THREE.Color(template.palette.accent),
    });
    heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.position.set(0, 2.48, 0.2);
    heartMesh.scale.setScalar(0.84);
    heartMesh.castShadow = !isSoftwareGl && !isLowTier;
    bouquetRoot.add(heartMesh);
    localDisposables.push(heartGeo, heartMat);
  }

  stemSpecs.forEach((spec, idx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(spec.x * 0.08, 0.22, spec.z * 0.08),
      new THREE.Vector3(spec.x * 0.22, 0.98, spec.z * 0.22),
      new THREE.Vector3(spec.x * 0.68, spec.y * 0.74, spec.z * 0.68),
      new THREE.Vector3(spec.x, spec.y - 0.06, spec.z),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 24, idx === 0 ? 0.036 : 0.028, 8, false);
    localDisposables.push(tubeGeo);
    const stemMesh = new THREE.Mesh(tubeGeo, stemMat);
    stemMesh.castShadow = !isSoftwareGl && !isLowTier;
    bouquetRoot.add(stemMesh);

    // Sculpted dark emerald serrated leaves tucked right under the outer flower dome
    const leafMeshes: THREE.Mesh[] = [];
    const leafSpots = idx === 0 ? [] : idx % 2 === 0 ? [0.68] : [0.64, 0.76];
    leafSpots.forEach((u, li) => {
      const pt = curve.getPoint(u);
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.copy(pt);
      const sideAngle = Math.atan2(spec.x, spec.z) + (li === 0 ? 0.55 : -0.65);
      leaf.rotation.set(0.96, sideAngle, 0.14);
      leaf.scale.setScalar(0.72);
      leaf.castShadow = !isSoftwareGl;
      bouquetRoot.add(leaf);
      leafMeshes.push(leaf);
    });

    const headResult = buildSculptedFlowerHead({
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
    const hx = template.flowerType === 'heart' && idx === 0 ? 0.54 : spec.x;
    const hy = template.flowerType === 'heart' && idx === 0 ? 2.02 : spec.y;
    const hz = template.flowerType === 'heart' && idx === 0 ? 0.44 : spec.z;
    headResult.group.position.set(hx, hy, hz);
    headResult.group.rotation.set(spec.tiltX, idx * 0.85, spec.tiltZ);
    bouquetRoot.add(headResult.group);

    allPetals.push(...headResult.petals);
    stemEntries.push({
      mesh: stemMesh,
      head: headResult.group,
      leafMeshes,
      baseHeadPos: new THREE.Vector3(hx, hy, hz),
      delay: idx * 0.08,
    });
  });

  // --- Animated 3D Fluttering Butterflies ---
  const butterflyGroup = new THREE.Group();
  const butterflies: AnimatedButterfly[] = [
    buildButterflyGroup(template.palette.accent, template.palette.secondary, 0),
    buildButterflyGroup(template.palette.primary, template.palette.accent, 1),
  ];
  // Keep orbiting butterflies inside comfortable vertical headroom of hero camera frustum
  butterflies[0].heightBase = 2.24;
  butterflies[1].heightBase = 2.52;
  butterflies.forEach((b) => {
    butterflyGroup.add(b.group);
    localDisposables.push(...b.disposables);
  });
  butterflyGroup.visible = options.showButterflies ?? true;
  stageGroup.add(butterflyGroup);

  // --- Soft Champagne-Gold & Rose-Petal Light Motes (THREE.Points) ---
  const pointCount = Math.max(16, Math.round((compact ? 42 : 76) * adaptiveDpi.getParticleFactor()));
  const pPos = new Float32Array(pointCount * 3);
  const pBase = new Float32Array(pointCount * 3);
  const pColor = new Float32Array(pointCount * 3);
  const cGold = new THREE.Color(0xd9b277);
  const cRose = new THREE.Color(0xe295a8);
  const cPearl = new THREE.Color(0xf2dcc8);
  const cMix = new THREE.Color();

  for (let i = 0; i < pointCount; i += 1) {
    const r = 0.9 + Math.random() * 2.05;
    const theta = Math.random() * Math.PI * 2;
    const y = 0.65 + Math.random() * 3.05;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    pPos[i * 3] = x;
    pPos[i * 3 + 1] = y;
    pPos[i * 3 + 2] = z;
    pBase[i * 3] = x;
    pBase[i * 3 + 1] = y;
    pBase[i * 3 + 2] = z;
    const roll = Math.random();
    if (roll < 0.45) {
      cMix.copy(cGold).lerp(cPearl, Math.random() * 0.35);
    } else if (roll < 0.85) {
      cMix.copy(cRose).lerp(cPearl, Math.random() * 0.25);
    } else {
      cMix.copy(cPearl);
    }
    pColor[i * 3] = cMix.r;
    pColor[i * 3 + 1] = cMix.g;
    pColor[i * 3 + 2] = cMix.b;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(pColor, 3));

  // Subtle warm blush halo behind bouquet crown to anchor the floating centerpiece
  const auraMat = new THREE.SpriteMaterial({
    map: textures.bokehSprite,
    color: new THREE.Color(template.palette.secondary).lerp(new THREE.Color(0xfbe8e2), 0.55),
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const auraSprite = new THREE.Sprite(auraMat);
  auraSprite.position.set(0, 2.02, -0.58);
  auraSprite.scale.set(4.1, 4.1, 1);
  stageGroup.add(auraSprite);

  const particleMat = new THREE.PointsMaterial({
    size: compact ? 0.14 : 0.18,
    map: textures.bokehSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const pollenPoints = new THREE.Points(particleGeo, particleMat);
  stageGroup.add(pollenPoints);

  // --- Post-Processing: HalfFloat EffectComposer + UnrealBloomPass on desktop; direct fast render on low-tier/mobile ---
  let composerTarget: THREE.WebGLRenderTarget | null = null;
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  if (useComposer) {
    composerTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.round(width * curDpr)),
      Math.max(1, Math.round(height * curDpr)),
      {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        samples: 0,
      },
    );
    composer = new EffectComposer(renderer, composerTarget);
    composer.setPixelRatio(curDpr);
    composer.setSize(width, height);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, width / 2), Math.max(1, height / 2)),
      0.38, // lush HDR HalfFloat bloom on stamens, dewdrops, ribbon & fireflies without washing out pale petals
      0.52,
      0.86,
    );
    composer.addPass(bloomPass);
  }
  renderer.compile(scene, camera);

  // Animation state
  const initialElapsedMs = Math.max(0, (options.initialElapsed ?? 0) * 1000);
  let startTime = performance.now() - initialElapsedMs;
  let lastFrameAt = performance.now();
  let lastPhase: 'stems' | 'petals' | 'sway' =
    initialElapsedMs < 2000 ? 'stems' : initialElapsedMs < 4500 ? 'petals' : 'sway';
  let frameId = 0;
  let disposed = false;
  let paused = Boolean(options.paused);
  let tabHidden = typeof document !== 'undefined' ? document.hidden : false;
  let pausedAt = 0;
  const _targetCam = new THREE.Vector3();
  let resettingCam = false;

  const afterDraw = (cb: () => void) => {
    try {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush?.();
      if (!sync) {
        frameId = window.setTimeout(cb, 85);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 8);
    } catch {
      frameId = window.setTimeout(cb, 90);
    }
  };

  const _tmpHeadPos = new THREE.Vector3();

  const renderOnce = (now: number) => {
    const elapsed = prefersReduced ? 6.2 : (now - startTime) / 1000;
    const originState = computeOriginStageState(originIndex, elapsed);
    const phase = originState.phase;
    if (phase !== lastPhase) {
      lastPhase = phase;
      options.onPhaseChange?.(phase);
    }

    originProp.update(elapsed, originState);

    const riseFactor = originProp.getBouquetRise ? originProp.getBouquetRise(originState) : 1;
    const stemGlobal = originState.stemProgress;
    // Scale the whole bouquet container subtly on entry so the wrap/vase never appears empty
    const rootRise = 0.2 + riseFactor * 0.8;
    bouquetRoot.scale.setScalar(rootRise);
    for (let i = 0; i < stemEntries.length; i += 1) {
      const entry = stemEntries[i];
      const lp = easeOutCubic((elapsed - 0.15 - entry.delay) / 2.25);
      entry.mesh.visible = lp > 0.06;
      entry.mesh.scale.set(1, Math.max(0.08, lp), 1);
      entry.head.visible = lp > 0.18;
      const headScale = easeOutBack((elapsed - 0.85 - entry.delay) / 2.15);
      entry.head.scale.setScalar(
        Math.max(0.08, headScale) *
          (stemSpecs[i]?.scale ?? 1) *
          (template.flowerType === 'heart' ? 0.56 : 1),
      );
      _tmpHeadPos.copy(entry.baseHeadPos);
      originProp.applyHeadOffset?.(i, stemEntries.length, originState, _tmpHeadPos);
      entry.head.position.copy(_tmpHeadPos);
      for (let li = 0; li < entry.leafMeshes.length; li += 1) {
        const leafP = easeOutCubic((elapsed - 0.55 - entry.delay - li * 0.1) / 1.7);
        entry.leafMeshes[li].scale.setScalar(Math.max(0.05, leafP * 0.72));
      }
    }

    for (let i = 0; i < allPetals.length; i += 1) {
      const p = allPetals[i];
      const openT = easeOutCubic((elapsed - 1.95 - p.delay * 1.15) / 2.85);
      const breathe = elapsed > 5.0 ? Math.sin(elapsed * 1.35 + p.phaseOffset) * 0.025 : 0;
      p.pivot.rotation.x = p.closedTilt + (p.openTilt - p.closedTilt) * openT + breathe;
    }

    if (heartMesh) {
      const hBloom = easeOutBack((elapsed - 1.45) / 2.35) * riseFactor;
      const pulse = 1 + Math.sin(elapsed * 2.2) * 0.036;
      heartMesh.scale.setScalar(Math.max(0.01, hBloom) * 0.84 * pulse);
      heartMesh.rotation.y = Math.sin(elapsed * 0.6) * 0.25;
    }

    const dt = Math.min(0.08, Math.max(0.001, (now - lastFrameAt) / 1000));
    lastFrameAt = now;
    if (!isSoftwareGl && !prefersReduced) {
      adaptiveDpi.reportFrame(dt, now);
    }

    // Continuous graceful 360° live auto-rotation + organic breeze sway
    const autoRotateY = prefersReduced ? 0 : elapsed * 0.28 * (userDragging ? 0.15 : 1);
    bouquetRoot.rotation.y = autoRotateY;
    bouquetRoot.rotation.z = Math.sin(elapsed * 0.82) * 0.026 * stemGlobal;
    bouquetRoot.rotation.x = Math.cos(elapsed * 0.58) * 0.016 * stemGlobal;

    if (butterflyGroup.visible) {
      for (let bi = 0; bi < butterflies.length; bi += 1) {
        const b = butterflies[bi];
        const ang = elapsed * b.orbitSpeed + b.phase;
        b.group.position.set(
          Math.cos(ang) * b.orbitRadius,
          b.heightBase + Math.sin(elapsed * 1.6 + b.phase) * 0.2,
          Math.sin(ang) * b.orbitRadius * 0.78,
        );
        b.group.rotation.y = -ang;
        const flap = Math.sin(elapsed * b.flapSpeed) * 0.92;
        b.leftWing.rotation.z = flap;
        b.rightWing.rotation.z = -flap;
      }
    }

    const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pointCount; i += 1) {
      const bx = pBase[i * 3];
      const by = pBase[i * 3 + 1];
      const bz = pBase[i * 3 + 2];
      const driftY = ((by + elapsed * 0.14 + i * 0.03) % 2.8) + 0.35;
      posAttr.setXYZ(
        i,
        bx + Math.sin(elapsed * 0.7 + i) * 0.12,
        driftY,
        bz + Math.cos(elapsed * 0.55 + i) * 0.12,
      );
    }
    posAttr.needsUpdate = true;
    pollenPoints.rotation.y = elapsed * 0.045;

    // Smoothly damp camera back toward hero front 3/4 framing after user releases drag
    const shouldReturn =
      resettingCam ||
      (!userDragging && lastDragEndAt > 0 && now - lastDragEndAt > 1100);
    if (shouldReturn) {
      const alpha = 1 - Math.exp(-dt * (resettingCam ? 3.2 : 1.7));
      camera.position.lerp(_targetCam.copy(defaultCamPos), alpha);
      controls.target.lerp(defaultTarget, alpha);
      if (camera.position.distanceTo(defaultCamPos) < 0.025) {
        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultTarget);
        resettingCam = false;
        if (!resettingCam) {
          lastDragEndAt = -Infinity;
        }
      }
    }

    controls.update();
    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  };

  const tick = (now = performance.now()) => {
    if (disposed || paused || tabHidden || prefersReduced) return;
    renderOnce(now);
    if (isSoftwareGl) {
      afterDraw(() => tick(performance.now()));
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
  };

  const stopFrames = () => {
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
  };

  const onVisibilityChange = () => {
    if (disposed) return;
    const nowHidden = document.hidden;
    if (nowHidden === tabHidden) return;
    tabHidden = nowHidden;
    if (tabHidden) {
      pausedAt = performance.now();
      stopFrames();
    } else if (!paused && !prefersReduced) {
      const pauseDuration = pausedAt > 0 ? performance.now() - pausedAt : 0;
      startTime += pauseDuration;
      lastFrameAt = performance.now();
      tick(performance.now());
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const onReducedMotionChange = (e: MediaQueryListEvent) => {
    prefersReduced = e.matches;
    if (prefersReduced) {
      stopFrames();
      renderOnce(performance.now());
    } else if (!paused && !tabHidden) {
      lastFrameAt = performance.now();
      tick(performance.now());
    }
  };
  reducedMotionQuery?.addEventListener?.('change', onReducedMotionChange);

  const ro = new ResizeObserver((entries) => {
    if (disposed) return;
    const entry = entries[0];
    if (!entry) return;
    const rawW = entry.contentRect.width;
    const rawH = entry.contentRect.height;
    if (rawW < 120 || rawH < 120) return;
    const nw = Math.floor(rawW);
    const nh = Math.floor(rawH);
    if (nw !== curWidth || nh !== curHeight) {
      curWidth = nw;
      curHeight = nh;
      const nextAspect = nw / nh;
      camera.fov = computeFov(nextAspect);
      camera.aspect = nextAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      composer?.setSize(nw, nh);
      bloomPass?.resolution.set(Math.max(1, nw / 2), Math.max(1, nh / 2));
    }
    if (paused || prefersReduced || tabHidden) {
      renderOnce(pausedAt || performance.now());
    }
  });
  ro.observe(container);

  const unsubAdaptiveDpi = adaptiveDpi.subscribe((scrolling) => {
    if (disposed) return;
    const nextDpr = adaptiveDpi.getTargetDpr(isSoftwareGl);
    if (Math.abs(nextDpr - curDpr) < 0.05) return;
    curDpr = nextDpr;
    renderer.setPixelRatio(nextDpr);
    renderer.setSize(curWidth, curHeight);
    composer?.setPixelRatio(nextDpr);
    composer?.setSize(curWidth, curHeight);
    if (!scrolling && !paused && !tabHidden) {
      renderOnce(performance.now());
    }
  });

  options.onPhaseChange?.(lastPhase);
  renderOnce(performance.now());
  options.onFirstFrameReady?.();
  if (!paused && !tabHidden && !prefersReduced) {
    if (isSoftwareGl) {
      afterDraw(() => tick(performance.now()));
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
  }

  return {
    replay: () => {
      startTime = performance.now();
      lastPhase = 'stems';
      options.onPhaseChange?.('stems');
      if (paused) {
        renderOnce(performance.now());
      }
    },
    resetCamera: () => {
      resettingCam = true;
      lastDragEndAt = -Infinity;
    },
    setVessel: (v: VesselStyle) => {
      applyVessel(v);
      if (paused) {
        renderOnce(pausedAt || performance.now());
      }
    },
    setShowButterflies: (visible: boolean) => {
      butterflyGroup.visible = visible;
      if (paused) {
        renderOnce(pausedAt || performance.now());
      }
    },
    setPaused: (nextPaused: boolean) => {
      if (disposed || paused === nextPaused) return;
      paused = nextPaused;
      if (paused) {
        pausedAt = performance.now();
        stopFrames();
      } else {
        if (!tabHidden && !prefersReduced) {
          const pauseDuration = pausedAt > 0 ? performance.now() - pausedAt : 0;
          startTime += pauseDuration;
          lastFrameAt = performance.now();
          tick(performance.now());
        } else {
          renderOnce(performance.now());
        }
      }
    },
    dispose: () => {
      disposed = true;
      stopFrames();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reducedMotionQuery?.removeEventListener?.('change', onReducedMotionChange);
      ro.disconnect();
      unsubAdaptiveDpi();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('end', onControlsEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      envTex.dispose();
      petalGeo.dispose();
      leafGeo.dispose();
      crystalGeo.dispose();
      shadowGeo.dispose();
      floorGeo.dispose();
      particleGeo.dispose();
      petalMat.dispose();
      innerPetalMat.dispose();
      leafMat.dispose();
      stemMat.dispose();
      dewMat.dispose();
      stamenMat.dispose();
      crystalMat.dispose();
      goldMat.dispose();
      waterMat.dispose();
      shadowMat.dispose();
      floorMat.dispose();
      auraMat.dispose();
      particleMat.dispose();
      for (const d of localDisposables) d.dispose();
      for (const d of coutureWrap.disposables) d.dispose();
      originProp.dispose();
      composerTarget?.dispose();
      composer?.dispose();
      scene.clear();
      renderer.dispose();
    },
  };
}
