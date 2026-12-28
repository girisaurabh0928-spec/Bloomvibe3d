import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { adaptiveDpi } from './adaptiveDpi';

export type MinimalOccasionVariant = 'birthday-halo' | 'sorry-orb';

export interface MinimalOccasionSceneOptions {
  container: HTMLElement;
  variant: MinimalOccasionVariant;
  paused?: boolean;
  onFirstFrameReady?: () => void;
  onContextLost?: () => void;
}

export interface MinimalOccasionSceneController {
  replay: () => void;
  resetCamera: () => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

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

function createBokehTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.32, midRgba);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactGlowTexture(colorRgba: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, colorRgba);
  grad.addColorStop(0.55, colorRgba.replace(/[\d.]+\)$/, '0.09)'));
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLuminousGlassHeartGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.5);
  shape.bezierCurveTo(-0.08, -0.38, -0.66, -0.02, -0.64, 0.34);
  shape.bezierCurveTo(-0.62, 0.68, -0.22, 0.72, 0, 0.42);
  shape.bezierCurveTo(0.22, 0.72, 0.62, 0.68, 0.64, 0.34);
  shape.bezierCurveTo(0.66, -0.02, 0.08, -0.38, 0, -0.5);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.11,
    bevelSegments: 8,
    curveSegments: 24,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Shared procedural studio Three.js scene factory for the minimalist Silicon Valley / Apple-style
 * Birthday Iridescent Glass & Gold Stardust Halo and Sorry Midnight-Blue Liquid-Glass Orb / Rose.
 */
export function createMinimalOccasionScene(
  options: MinimalOccasionSceneOptions,
): MinimalOccasionSceneController {
  const { container, variant } = options;
  const isSoftwareGl = detectSoftwareWebGL();
  const particleFactor = adaptiveDpi.getParticleFactor();
  const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let prefersReduced = Boolean(reducedMotionQuery?.matches);

  const width = Math.max(240, container.clientWidth || 480);
  const height = Math.max(200, container.clientHeight || 420);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: false,
  });
  let curDpr = adaptiveDpi.getTargetDpr(isSoftwareGl);
  renderer.setPixelRatio(curDpr);
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = variant === 'birthday-halo' ? 1.18 : 1.12;
  renderer.shadowMap.enabled = false;

  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.setProperty('touch-action', 'pan-y', 'important');
  renderer.domElement.setAttribute(
    'aria-label',
    variant === 'birthday-halo'
      ? 'Interactive 3D iridescent glass and gold stardust halo'
      : 'Interactive 3D midnight-blue and silver liquid-glass orb',
  );
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    options.onContextLost?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

  const scene = new THREE.Scene();
  const bgColor = new THREE.Color(variant === 'birthday-halo' ? '#07060a' : '#040812');
  scene.background = bgColor;
  scene.fog = new THREE.FogExp2(bgColor, 0.048);

  // Mandatory zero-dependency studio reflections via RoomEnvironment + PMREMGenerator
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  if ('environmentIntensity' in scene) {
    (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity =
      variant === 'birthday-halo' ? 0.92 : 0.88;
  }
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
  const defaultCamPos = new THREE.Vector3(0.28, 0.25, 6.55);
  camera.position.copy(defaultCamPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.minPolarAngle = Math.PI / 2.08;
  controls.maxPolarAngle = Math.PI / 1.92;
  controls.autoRotate = !prefersReduced;
  controls.autoRotateSpeed = variant === 'birthday-halo' ? 0.6 : 0.35;
  controls.target.set(0, 0, 0);
  controls.update();

  // Warm / Cool 3-point studio lighting rig
  const hemiLight = new THREE.HemisphereLight(
    variant === 'birthday-halo' ? 0xfff0d4 : 0x9fc8ff,
    variant === 'birthday-halo' ? 0x241c30 : 0x0b1224,
    variant === 'birthday-halo' ? 0.72 : 0.62,
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(
    variant === 'birthday-halo' ? 0xffe4b3 : 0xd9ecff,
    variant === 'birthday-halo' ? 2.4 : 2.1,
  );
  keyLight.position.set(4.5, 5.2, 5.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(
    variant === 'birthday-halo' ? 0xc0d8ff : 0x6ba7ff,
    1.65,
  );
  rimLight.position.set(-5.0, -1.5, -4.0);
  scene.add(rimLight);

  const accentPoint = new THREE.PointLight(
    variant === 'birthday-halo' ? 0xffd275 : 0x8fc3ff,
    variant === 'birthday-halo' ? 5.2 : 4.2,
    14,
    2,
  );
  accentPoint.position.set(0, 0.2, 2.2);
  scene.add(accentPoint);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTex: THREE.Texture[] = [];

  const heroGroup = new THREE.Group();
  scene.add(heroGroup);

  // Soft studio contact glow plane beneath sculpture
  const contactTex = createContactGlowTexture(
    variant === 'birthday-halo' ? 'rgba(255, 214, 130, 0.32)' : 'rgba(110, 168, 255, 0.28)',
  );
  disposableTex.push(contactTex);
  const contactGeo = new THREE.PlaneGeometry(5.6, 5.6);
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.9,
  });
  const contactPlane = new THREE.Mesh(contactGeo, contactMat);
  contactPlane.rotation.x = -Math.PI / 2;
  contactPlane.position.y = -1.92;
  scene.add(contactPlane);
  disposableGeos.push(contactGeo);
  disposableMats.push(contactMat);

  // Variant-specific state hooks for zero-GC updates
  let updateVariant = (_t: number, _dt: number, _intro: number) => {};

  if (variant === 'birthday-halo') {
    // 1. Primary Iridescent Optical Crystal Halo Ring
    const outerGlassGeo = new THREE.TorusGeometry(1.52, 0.14, 48, 128);
    const outerGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff3d8,
      emissive: 0x3a2608,
      emissiveIntensity: 0.24,
      roughness: 0.06,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 1.0,
      iridescenceIOR: 1.42,
      iridescenceThicknessMinimum: 180,
      iridescenceThicknessMaximum: 560,
      transmission: isSoftwareGl ? 0 : 0.88,
      transparent: true,
      opacity: isSoftwareGl ? 0.62 : 1.0,
      ior: 1.56,
      thickness: 0.9,
      attenuationColor: new THREE.Color(0xfff1cf),
      attenuationDistance: 2.2,
    });
    const outerGlassRing = new THREE.Mesh(outerGlassGeo, outerGlassMat);
    outerGlassRing.renderOrder = 2;
    heroGroup.add(outerGlassRing);
    disposableGeos.push(outerGlassGeo);
    disposableMats.push(outerGlassMat);

    // 2. Hairline Satin Gold Outer Rim Accent
    const goldEdgeGeo = new THREE.TorusGeometry(1.68, 0.016, 20, 128);
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0c979,
      metalness: 0.96,
      roughness: 0.16,
      anisotropy: 0.82,
      clearcoat: 0.4,
      emissive: 0x3b2606,
      emissiveIntensity: 0.35,
    });
    const goldEdge = new THREE.Mesh(goldEdgeGeo, goldMat);
    heroGroup.add(goldEdge);
    disposableGeos.push(goldEdgeGeo);
    disposableMats.push(goldMat);

    // 3. Counter-Rotating Brushed Champagne-Gold Inner Bezel Ring
    const innerRingGroup = new THREE.Group();
    const innerGoldGeo = new THREE.TorusGeometry(1.12, 0.042, 32, 112);
    const innerGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xfae1a7,
      metalness: 0.98,
      roughness: 0.12,
      anisotropy: 0.88,
      clearcoat: 0.6,
      emissive: 0x452d08,
      emissiveIntensity: 0.28,
    });
    const innerGoldRing = new THREE.Mesh(innerGoldGeo, innerGoldMat);
    innerRingGroup.add(innerGoldRing);
    disposableGeos.push(innerGoldGeo);
    disposableMats.push(innerGoldMat);

    // Micro diamond stardust beads instanced cleanly around inner halo
    const beadCount = 24;
    const beadGeo = new THREE.OctahedronGeometry(0.038, 1);
    const beadMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff8e7,
      emissive: 0xffd77b,
      emissiveIntensity: 1.4,
      roughness: 0.08,
      metalness: 0.2,
    });
    const beadsMesh = new THREE.InstancedMesh(beadGeo, beadMat, beadCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < beadCount; i += 1) {
      const ang = (i / beadCount) * Math.PI * 2;
      const r = 1.12;
      dummy.position.set(Math.cos(ang) * r, Math.sin(ang) * r, 0);
      const scale = i % 3 === 0 ? 1.25 : 0.72;
      dummy.scale.setScalar(scale);
      dummy.rotation.set(ang, ang * 0.5, 0);
      dummy.updateMatrix();
      beadsMesh.setMatrixAt(i, dummy.matrix);
    }
    beadsMesh.instanceMatrix.needsUpdate = true;
    beadsMesh.computeBoundingSphere();
    innerRingGroup.add(beadsMesh);
    heroGroup.add(innerRingGroup);
    disposableGeos.push(beadGeo);
    disposableMats.push(beadMat);

    // 4. Tilted Smoked-Pearl Gyro Halo
    const gyroGeo = new THREE.TorusGeometry(0.84, 0.055, 32, 96);
    const gyroMat = new THREE.MeshPhysicalMaterial({
      color: 0xdce6ff,
      metalness: 0.3,
      roughness: 0.14,
      clearcoat: 1.0,
      iridescence: 0.95,
      iridescenceIOR: 1.32,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const gyroRing = new THREE.Mesh(gyroGeo, gyroMat);
    gyroRing.rotation.set(0.65, 0.4, 0.2);
    heroGroup.add(gyroRing);
    disposableGeos.push(gyroGeo);
    disposableMats.push(gyroMat);

    // 5. Central Luminous Faceted Prism Core
    const coreGeo = new THREE.OctahedronGeometry(0.32, 0);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff5db,
      emissive: 0xf7be56,
      emissiveIntensity: 0.85,
      metalness: 0.35,
      roughness: 0.08,
      clearcoat: 1.0,
      iridescence: 1.0,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    heroGroup.add(coreMesh);
    disposableGeos.push(coreGeo);
    disposableMats.push(coreMat);

    const coreHaloTex = createBokehTexture('rgba(255, 248, 224, 0.95)', 'rgba(255, 206, 110, 0.32)');
    disposableTex.push(coreHaloTex);
    const coreHaloMat = new THREE.SpriteMaterial({
      map: coreHaloTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.65,
    });
    const coreHalo = new THREE.Sprite(coreHaloMat);
    coreHalo.scale.set(1.9, 1.9, 1);
    heroGroup.add(coreHalo);
    disposableMats.push(coreHaloMat);

    // 6. Slow-Motion Golden Stardust Particles (Zero-GC typed arrays)
    const dustCount = Math.max(80, Math.round(240 * particleFactor));
    const dustPos = new Float32Array(dustCount * 3);
    const dustMeta = new Float32Array(dustCount * 3); // radius, angle, speed
    for (let i = 0; i < dustCount; i += 1) {
      const r = 0.7 + Math.random() * 2.85;
      const a = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 3.8;
      dustPos[i * 3] = Math.cos(a) * r;
      dustPos[i * 3 + 1] = y;
      dustPos[i * 3 + 2] = Math.sin(a) * r;
      dustMeta[i * 3] = r;
      dustMeta[i * 3 + 1] = a;
      dustMeta[i * 3 + 2] = 0.1 + Math.random() * 0.28;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3).setUsage(THREE.DynamicDrawUsage));
    const dustTex = createBokehTexture('rgba(255, 245, 214, 1)', 'rgba(245, 198, 92, 0.45)');
    disposableTex.push(dustTex);
    const dustMat = new THREE.PointsMaterial({
      map: dustTex,
      size: 0.11,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xffdf91,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);
    disposableGeos.push(dustGeo);
    disposableMats.push(dustMat);

    // Ambient distant sparkle ring for subtle depth
    const ambientHaloRingGeo = new THREE.TorusGeometry(2.3, 0.008, 12, 128);
    const ambientHaloRingMat = new THREE.MeshBasicMaterial({
      color: 0xf6d388,
      transparent: true,
      opacity: 0.22,
    });
    const ambientHaloRing = new THREE.Mesh(ambientHaloRingGeo, ambientHaloRingMat);
    ambientHaloRing.rotation.x = Math.PI / 2.2;
    ambientHaloRing.position.y = -0.3;
    scene.add(ambientHaloRing);
    disposableGeos.push(ambientHaloRingGeo);
    disposableMats.push(ambientHaloRingMat);

    updateVariant = (t: number, dt: number, intro: number) => {
      const s = 0.68 + 0.26 * intro;
      heroGroup.scale.setScalar(s);
      heroGroup.position.y = Math.sin(t * 0.85) * 0.1;

      outerGlassRing.rotation.x = -0.52 + Math.sin(t * 0.36) * 0.18;
      outerGlassRing.rotation.y = 0.42 + t * 0.22;
      outerGlassRing.rotation.z = 0.16;

      goldEdge.rotation.copy(outerGlassRing.rotation);

      innerRingGroup.rotation.x = 0.56 - Math.sin(t * 0.44) * 0.22;
      innerRingGroup.rotation.y = -0.48 - t * 0.34;
      innerRingGroup.rotation.z = 0.28 + t * 0.14;

      gyroRing.rotation.x = 0.92 + Math.cos(t * 0.5) * 0.24;
      gyroRing.rotation.y = -0.32 + t * 0.42;
      gyroRing.rotation.z = -0.36;

      coreMesh.rotation.y = -t * 0.65;
      coreMesh.rotation.x = t * 0.38;
      coreHalo.scale.setScalar(1.75 + Math.sin(t * 1.4) * 0.2);

      ambientHaloRing.rotation.z = t * 0.06;

      const posArr = dustGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < dustCount; i += 1) {
        const r = dustMeta[i * 3];
        const ang = dustMeta[i * 3 + 1] + dt * dustMeta[i * 3 + 2];
        dustMeta[i * 3 + 1] = ang;
        let y = posArr[i * 3 + 1] + dt * (0.08 + dustMeta[i * 3 + 2] * 0.35);
        if (y > 2.2) y = -2.0;
        posArr[i * 3] = Math.cos(ang) * r;
        posArr[i * 3 + 1] = y;
        posArr[i * 3 + 2] = Math.sin(ang) * r;
      }
      dustGeo.attributes.position.needsUpdate = true;
    };
  } else {
    // 'sorry-orb' — Moody Midnight-Blue & Silver Liquid-Glass Orb / Rose + Rain Bokeh Light Trails
    const uniforms = { uTime: { value: 0 } };

    // 1. Hypnotic Liquid-Glass Outer Orb (MeshPhysicalMaterial + harmonic vertex ripples via onBeforeCompile)
    const orbGeo = new THREE.SphereGeometry(1.18, 64, 64);
    const orbMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#6b9cff'),
      roughness: 0.08,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      iridescence: 0.94,
      iridescenceIOR: 1.46,
      iridescenceThicknessMinimum: 240,
      iridescenceThicknessMaximum: 620,
      transparent: true,
      opacity: isSoftwareGl ? 0.52 : 0.44,
      depthWrite: false,
      emissive: new THREE.Color('#0c1f4a'),
      emissiveIntensity: 0.55,
      side: THREE.FrontSide,
    });
    orbMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float waveA = sin(position.x * 3.1 + uTime * 1.15) * cos(position.y * 2.7 - uTime * 0.85);
        float waveB = sin(position.z * 3.8 + uTime * 0.72) * 0.55;
        float disp = (waveA + waveB) * 0.036;
        transformed += normalize(normal) * disp;
        `,
      );
    };
    const orbMesh = new THREE.Mesh(orbGeo, orbMat);
    orbMesh.renderOrder = 3;
    heroGroup.add(orbMesh);
    disposableGeos.push(orbGeo);
    disposableMats.push(orbMat);

    // 2. Sculpted Luminous 3D Glass Heart suspended inside the Midnight-Velvet Orb
    const roseCoreGroup = new THREE.Group();
    const heartGeo = createLuminousGlassHeartGeometry();
    disposableGeos.push(heartGeo);
    const heartMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#c8e1ff'),
      emissive: new THREE.Color('#3b74d9'),
      emissiveIntensity: 0.95,
      metalness: 0.32,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 1.0,
      iridescenceIOR: 1.48,
      iridescenceThicknessMinimum: 200,
      iridescenceThicknessMaximum: 600,
      transparent: true,
      opacity: 0.94,
    });
    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.scale.setScalar(0.86);
    heartMesh.renderOrder = 2;
    roseCoreGroup.add(heartMesh);
    disposableMats.push(heartMat);
    roseCoreGroup.rotation.x = 0.06;
    heroGroup.add(roseCoreGroup);

    // Subtle soft cool center halo inside orb
    const innerGlowTex = createBokehTexture('rgba(218, 236, 255, 0.9)', 'rgba(96, 152, 245, 0.3)');
    disposableTex.push(innerGlowTex);
    const innerGlowMat = new THREE.SpriteMaterial({
      map: innerGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.55,
    });
    const innerGlow = new THREE.Sprite(innerGlowMat);
    innerGlow.scale.set(2.4, 2.4, 1);
    heroGroup.add(innerGlow);
    disposableMats.push(innerGlowMat);

    // 3. Silver-Chrome Liquid Filament Orbit Rings
    const ringMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6effd,
      metalness: 0.96,
      roughness: 0.12,
      anisotropy: 0.85,
      emissive: 0x10203d,
      emissiveIntensity: 0.35,
    });
    disposableMats.push(ringMat);

    const ringGeoA = new THREE.TorusGeometry(1.56, 0.015, 20, 128);
    const ringGeoB = new THREE.TorusGeometry(1.78, 0.01, 16, 128);
    const ringGeoC = new THREE.TorusGeometry(1.42, 0.012, 16, 112);
    const ringA = new THREE.Mesh(ringGeoA, ringMat);
    const ringB = new THREE.Mesh(ringGeoB, ringMat);
    const ringC = new THREE.Mesh(ringGeoC, ringMat);
    ringA.rotation.set(1.12, 0.35, 0);
    ringB.rotation.set(1.34, -0.45, 0.4);
    ringC.rotation.set(0.75, 0.65, -0.2);
    heroGroup.add(ringA, ringB, ringC);
    disposableGeos.push(ringGeoA, ringGeoB, ringGeoC);

    // 4. Gentle Rain-Like Vertical Bokeh Light Trails (LineSegments, zero GC)
    const streakCount = Math.max(40, Math.round(95 * particleFactor));
    const streakPositions = new Float32Array(streakCount * 6);
    const streakSpeeds = new Float32Array(streakCount);
    const streakLengths = new Float32Array(streakCount);

    for (let i = 0; i < streakCount; i += 1) {
      const x = (Math.random() - 0.5) * 9.5;
      const y = (Math.random() - 0.5) * 6.5;
      const z = -1.5 - Math.random() * 4.5;
      const len = 0.28 + Math.random() * 0.65;
      streakSpeeds[i] = 0.65 + Math.random() * 1.15;
      streakLengths[i] = len;

      streakPositions[i * 6] = x;
      streakPositions[i * 6 + 1] = y;
      streakPositions[i * 6 + 2] = z;
      streakPositions[i * 6 + 3] = x;
      streakPositions[i * 6 + 4] = y + len;
      streakPositions[i * 6 + 5] = z;
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3).setUsage(THREE.DynamicDrawUsage));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xaad0ff,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    scene.add(rainLines);
    disposableGeos.push(rainGeo);
    disposableMats.push(rainMat);

    // Soft floating silver mist bokeh dots
    const mistCount = Math.max(36, Math.round(76 * particleFactor));
    const mistPos = new Float32Array(mistCount * 3);
    const mistSpeed = new Float32Array(mistCount);
    for (let i = 0; i < mistCount; i += 1) {
      mistPos[i * 3] = (Math.random() - 0.5) * 7.2;
      mistPos[i * 3 + 1] = (Math.random() - 0.5) * 4.4;
      mistPos[i * 3 + 2] = -2.2 + Math.random() * 4.2;
      mistSpeed[i] = 0.14 + Math.random() * 0.22;
    }
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3).setUsage(THREE.DynamicDrawUsage));
    const mistTex = createBokehTexture('rgba(226, 240, 255, 0.92)', 'rgba(130, 178, 250, 0.28)');
    disposableTex.push(mistTex);
    const mistMat = new THREE.PointsMaterial({
      map: mistTex,
      size: 0.22,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mistPoints = new THREE.Points(mistGeo, mistMat);
    scene.add(mistPoints);
    disposableGeos.push(mistGeo);
    disposableMats.push(mistMat);

    updateVariant = (t: number, dt: number, intro: number) => {
      uniforms.uTime.value = t;
      const s = 0.78 + 0.22 * intro;
      heroGroup.scale.setScalar(s);
      heroGroup.position.y = Math.sin(t * 0.72) * 0.1;

      roseCoreGroup.rotation.y = Math.sin(t * 0.48) * 0.42 + t * 0.28;
      roseCoreGroup.rotation.x = 0.06 + Math.sin(t * 0.65) * 0.08;
      roseCoreGroup.scale.setScalar(0.96 + Math.sin(t * 1.9) * 0.045);

      ringA.rotation.z = t * 0.18;
      ringA.rotation.x = 1.12 + Math.sin(t * 0.35) * 0.12;
      ringB.rotation.z = -t * 0.14;
      ringB.rotation.y = -0.45 + Math.cos(t * 0.3) * 0.15;
      ringC.rotation.y = t * 0.22;

      innerGlow.scale.setScalar(2.3 + Math.sin(t * 1.1) * 0.16);

      const lineArr = rainGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < streakCount; i += 1) {
        let yBottom = lineArr[i * 6 + 1] - dt * streakSpeeds[i];
        if (yBottom < -3.8) {
          yBottom = 3.5 + Math.random() * 0.8;
          const x = (Math.random() - 0.5) * 9.5;
          lineArr[i * 6] = x;
          lineArr[i * 6 + 3] = x;
        }
        lineArr[i * 6 + 1] = yBottom;
        lineArr[i * 6 + 4] = yBottom + streakLengths[i];
      }
      rainGeo.attributes.position.needsUpdate = true;

      const mArr = mistGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < mistCount; i += 1) {
        let y = mArr[i * 3 + 1] - dt * mistSpeed[i];
        if (y < -2.4) y = 2.4;
        mArr[i * 3 + 1] = y;
      }
      mistGeo.attributes.position.needsUpdate = true;
    };
  }

  let paused = Boolean(options.paused);
  let disposed = false;
  let notifiedReady = false;
  let frameId = 0;
  let introProgress = 0;
  let elapsed = 0;
  let lastTs = performance.now();
  let resetAnimActive = false;

  controls.addEventListener('start', () => {
    resetAnimActive = false;
  });

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  const afterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  };

  const scheduleNext = () => {
    if (disposed || paused || document.hidden) return;
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
  };

  const tick = () => {
    if (disposed || paused || document.hidden) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (!prefersReduced) {
      elapsed += dt;
    }
    introProgress = Math.min(1, introProgress + dt * 1.45);
    const easedIntro = 1 - (1 - introProgress) ** 3;

    if (resetAnimActive) {
      camera.position.lerp(defaultCamPos, 1 - Math.exp(-8 * dt));
      _vec3A.set(0, 0, 0);
      controls.target.lerp(_vec3A, 1 - Math.exp(-8 * dt));
      if (camera.position.distanceTo(defaultCamPos) < 0.02) {
        camera.position.copy(defaultCamPos);
        controls.target.copy(_vec3A);
        resetAnimActive = false;
      }
    }

    updateVariant(elapsed, prefersReduced ? 0 : dt, easedIntro);
    controls.update();
    renderer.render(scene, camera);

    if (!notifiedReady) {
      notifiedReady = true;
      options.onFirstFrameReady?.();
    }

    adaptiveDpi.reportFrame(dt, now);
    scheduleNext();
  };

  const resize = () => {
    if (disposed) return;
    const nextW = Math.max(200, container.clientWidth || 480);
    const nextH = Math.max(180, container.clientHeight || 400);
    camera.aspect = nextW / nextH;
    camera.updateProjectionMatrix();
    const nextDpr = adaptiveDpi.getTargetDpr(isSoftwareGl);
    if (Math.abs(nextDpr - curDpr) > 0.05) {
      curDpr = nextDpr;
      renderer.setPixelRatio(curDpr);
    }
    renderer.setSize(nextW, nextH);
  };

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(container);

  const onVisibilityChange = () => {
    if (!document.hidden && !paused && !disposed) {
      lastTs = performance.now();
      scheduleNext();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const onReducedMotionChange = (e: MediaQueryListEvent) => {
    prefersReduced = e.matches;
    controls.autoRotate = !prefersReduced;
  };
  reducedMotionQuery?.addEventListener?.('change', onReducedMotionChange);

  const unsubDpi = adaptiveDpi.subscribe((_inMotion, dpr) => {
    if (disposed || isSoftwareGl) return;
    if (Math.abs(dpr - curDpr) > 0.05) {
      curDpr = dpr;
      renderer.setPixelRatio(curDpr);
      renderer.setSize(container.clientWidth || width, container.clientHeight || height, false);
    }
  });

  // Render first frame synchronously so screenshots & first paint always show the finished hero
  updateVariant(0, 0.016, 1);
  controls.update();
  renderer.render(scene, camera);
  notifiedReady = true;
  options.onFirstFrameReady?.();

  if (!paused && !document.hidden) {
    scheduleNext();
  }

  // Keep references used to prevent accidental unused lint warnings
  void _vec3B;

  return {
    replay() {
      introProgress = 0;
      elapsed = 0;
      resetAnimActive = true;
      lastTs = performance.now();
      if (!paused && !document.hidden && !disposed) {
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        scheduleNext();
      }
    },
    resetCamera() {
      resetAnimActive = true;
    },
    setPaused(nextPaused: boolean) {
      if (paused === nextPaused) return;
      paused = nextPaused;
      if (paused) {
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
      } else if (!document.hidden && !disposed) {
        lastTs = performance.now();
        scheduleNext();
      }
    },
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      unsubDpi();
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reducedMotionQuery?.removeEventListener?.('change', onReducedMotionChange);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
      for (const t of disposableTex) t.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
