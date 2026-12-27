import * as THREE from 'three';
import type { FlowerType, TemplatePalette } from '../types';
import type { BotanicalTextureSet } from './textures';

export type VesselStyle = 'crystal' | 'silk';

export interface AnimatedPetalPivot {
  pivot: THREE.Object3D;
  closedTilt: number;
  openTilt: number;
  delay: number;
  phaseOffset: number;
}

export interface AnimatedButterfly {
  group: THREE.Group;
  leftWing: THREE.Object3D;
  rightWing: THREE.Object3D;
  orbitRadius: number;
  orbitSpeed: number;
  heightBase: number;
  phase: number;
  flapSpeed: number;
  disposables: Array<{ dispose: () => void }>;
}

// Singleton shared geometry/material pools reused across all 131 bouquets in RAM
let sharedWrapGeos: {
  lowerGeo: THREE.LatheGeometry;
  tissueGeo: THREE.LatheGeometry;
  fans: Array<{ rotY: number; sheetGeo: THREE.BufferGeometry; trimGeo: THREE.TubeGeometry }>;
} | null = null;

let sharedBowGeos: {
  bandGeo: THREE.CylinderGeometry;
  knotGeo: THREE.BoxGeometry;
  sideGeos: Array<{
    upperLoopGeo: THREE.BufferGeometry;
    lowerLoopGeo: THREE.BufferGeometry;
    tailGeo: THREE.BufferGeometry;
  }>;
} | null = null;

let sharedHeadGeos: {
  sepalGeo: THREE.ConeGeometry;
  cupGeo: THREE.SphereGeometry;
  antherGeo: THREE.SphereGeometry;
  heartCoreGeo: THREE.SphereGeometry;
  dewGeo: THREE.SphereGeometry;
  stamenDomes: Map<string, THREE.SphereGeometry>;
} | null = null;

let sharedButterflyAssets: {
  bodyGeo: THREE.CapsuleGeometry;
  bodyMat: THREE.MeshStandardMaterial;
  wingGeo: THREE.ShapeGeometry;
} | null = null;

/**
 * Generates a flat, wide satin ribbon BufferGeometry swept cleanly along a 3D curve
 * with a gentle convex cross-section so it catches rich silky specular highlights.
 */
function createRibbonStripGeometry(
  curve: THREE.CatmullRomCurve3,
  width: number,
  segments = 24,
  twistFn?: (t: number) => number,
  taperEnd = false,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, false);
  const wSeg = 3;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3();
  const side = new THREE.Vector3();
  const p = new THREE.Vector3();

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    curve.getPointAt(t, p);

    // Build stable ribbon frame using tangent + twist around tangent
    const tangent = frames.tangents[i];
    side.copy(frames.normals[i]).normalize();
    up.crossVectors(tangent, side).normalize();

    if (twistFn) {
      const ang = twistFn(t);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const sx = side.x * ca + up.x * sa;
      const sy = side.y * ca + up.y * sa;
      const sz = side.z * ca + up.z * sa;
      const ux = -side.x * sa + up.x * ca;
      const uy = -side.y * sa + up.y * ca;
      const uz = -side.z * sa + up.z * ca;
      side.set(sx, sy, sz);
      up.set(ux, uy, uz);
    }

    // Optional swallowtail pinch near ends
    const wScale = taperEnd ? (t < 0.08 ? 0.55 + (t / 0.08) * 0.45 : 1.0) : 1.0;

    for (let j = 0; j <= wSeg; j += 1) {
      const u = j / wSeg;
      const s = (u - 0.5) * 2; // -1..1 across ribbon width
      const hw = width * 0.5 * wScale;
      // Gentle arched cushion across satin ribbon face
      const arch = (1 - s * s) * width * 0.09;
      // Classic notched V-cut at tip of trailing ribbons
      let notchOffset = 0;
      if (taperEnd && t > 0.91) {
        const nt = (t - 0.91) / 0.09;
        notchOffset = -(1 - Math.abs(s)) * width * 0.65 * nt;
      }

      positions.push(
        p.x + side.x * (s * hw) + up.x * arch + tangent.x * notchOffset,
        p.y + side.y * (s * hw) + up.y * arch + tangent.y * notchOffset,
        p.z + side.z * (s * hw) + up.z * arch + tangent.z * notchOffset,
      );
      uvs.push(t * 2, u);
    }
  }

  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < wSeg; j += 1) {
      const a = i * (wSeg + 1) + j;
      const b = a + 1;
      const c = a + (wSeg + 1);
      const d = c + 1;
      indices.push(a, c, d, a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic broad, deeply-cupped, velvety 3D petal BufferGeometry.
 * Roses and peonies get plush rounded heart-fan silhouettes (NOT narrow spiky tips)
 * with deep moody inner-pocket occlusion vertex colors and subtle curled top lips.
 */
export function createSculptedPetalGeometry(
  flowerType: FlowerType,
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
): THREE.BufferGeometry {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const uSeg = isMobile ? 6 : 12;
  const vSeg = isMobile ? 6 : 12;

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const isPlushRose =
    flowerType === 'rose' || flowerType === 'peony' || flowerType === 'camellia';

  // Rich velvet shading: deep wine inner pocket AO -> saturated velvet primary -> delicate curled rim catch
  const cBase = new THREE.Color(primaryHex).multiplyScalar(isPlushRose ? 0.12 : 0.35);
  const cMid = new THREE.Color(primaryHex).multiplyScalar(isPlushRose ? 0.62 : 0.86);
  const cUpper = new THREE.Color(primaryHex)
    .multiplyScalar(isPlushRose ? 0.84 : 0.98)
    .lerp(new THREE.Color(secondaryHex), isPlushRose ? 0.14 : 0.48);
  const cRim = new THREE.Color(primaryHex).lerp(
    new THREE.Color(secondaryHex).lerp(new THREE.Color(accentHex), 0.35),
    isPlushRose ? 0.55 : 0.72,
  );
  const cScratch = new THREE.Color();

  const widthScale =
    flowerType === 'sunflower' || flowerType === 'daisy'
      ? 0.23
      : flowerType === 'lily' || flowerType === 'lotus'
        ? 0.34
        : flowerType === 'tulip'
          ? 0.48
          : flowerType === 'sakura'
            ? 0.52
            : flowerType === 'peony'
              ? 0.72
              : flowerType === 'camellia'
                ? 0.62
                : 0.66; // broad plush rose petal

  const lengthScale =
    flowerType === 'sunflower' || flowerType === 'daisy'
      ? 0.88
      : flowerType === 'lily'
        ? 0.84
        : flowerType === 'tulip'
          ? 0.76
          : flowerType === 'sakura'
            ? 0.62
            : 0.64; // balanced rounded rose proportions

  const curlStrength =
    isPlushRose
      ? 0.16 // subtle delicate scrolled rose lip — never spiky!
      : flowerType === 'lily'
        ? 0.28
        : flowerType === 'tulip'
          ? -0.14
          : 0.12;

  const cupStrength =
    flowerType === 'tulip'
      ? 0.26
      : isPlushRose
        ? 0.25 // deep plush spoon-bowl cupping
        : flowerType === 'sakura'
          ? 0.1
          : 0.12;

  for (let iv = 0; iv <= vSeg; iv += 1) {
    const v = iv / vSeg; // 0 = base attached to receptacle, 1 = upper curled lip

    let profile = Math.sin(Math.pow(v, 0.78) * Math.PI);
    if (isPlushRose) {
      // Broad rounded garden-rose fan silhouette (full upper cheeks, softly rounded top edge)
      const lowerFlare = 0.24 + 0.76 * Math.pow(Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.5), 0.75);
      const upperRound = v > 0.76 ? Math.cos(((v - 0.76) / 0.24) * Math.PI * 0.48) : 1.0;
      profile = lowerFlare * Math.max(0.22, Math.pow(upperRound, 0.52));
    } else if (flowerType === 'sakura') {
      profile = Math.pow(Math.sin(Math.pow(v, 0.62) * Math.PI), 0.75) * (0.3 + 0.82 * v);
    } else if (flowerType === 'sunflower' || flowerType === 'daisy') {
      profile = Math.sin(Math.pow(v, 0.85) * Math.PI) * 0.9;
    }

    for (let iu = 0; iu <= uSeg; iu += 1) {
      const u = iu / uSeg;
      const s = (u - 0.5) * 2; // -1..1

      const x = s * profile * widthScale * 0.5;
      let y = v * lengthScale;

      // Delicate rose center-top curve & sakura notch
      if (flowerType === 'sakura' && v > 0.82) {
        const notch = Math.exp(-(s * s) * 18) * ((v - 0.82) / 0.18) * 0.075;
        y -= notch;
      } else if (isPlushRose && v > 0.78) {
        // Subtle dipped arch like classic David Austin velvet roses
        const shoulderLift = Math.sin(Math.abs(s) * Math.PI * 0.5) * 0.022 * ((v - 0.78) / 0.22);
        const tipPoint = Math.exp(-(s * s) * 12) * 0.028 * ((v - 0.78) / 0.22);
        y += shoulderLift + tipPoint;
      }

      // Deep spoon concavity cradling the inner bud
      const cup = (1 - s * s) * cupStrength * Math.sin(v * Math.PI * 0.92);
      // Graceful outward lip scroll right at the upper margin (v > 0.68)
      const lipCurl = Math.pow(Math.max(0, v - 0.66) / 0.34, 2.0) * curlStrength;
      // Extra outward curl at the very center top of rose petals (iconic rose spiral point!)
      const centerScroll =
        isPlushRose ? Math.exp(-(s * s) * 4.5) * Math.pow(Math.max(0, v - 0.74) / 0.26, 1.8) * 0.075 : 0;
      // Soft organic ruffle along outer peony/rose edges
      const ruffle =
        flowerType === 'peony' || flowerType === 'rose' || flowerType === 'orchid'
          ? Math.sin(s * Math.PI * 2.2) * Math.pow(v, 2.6) * (flowerType === 'peony' ? 0.035 : 0.02)
          : 0;

      const spineCurve = Math.sin(v * Math.PI * 0.95) * 0.04;
      const z = -cup + lipCurl + centerScroll + ruffle + spineCurve;

      positions.push(x, y, z);
      uvs.push(u, v);

      // Rich deep velvet gradient (dark inside pocket -> jewel primary -> subtle luminous rim)
      if (v < 0.34) {
        cScratch.lerpColors(cBase, cMid, v / 0.34);
      } else if (v < 0.84) {
        cScratch.lerpColors(cMid, cUpper, (v - 0.34) / 0.5);
      } else {
        cScratch.lerpColors(cUpper, cRim, ((v - 0.84) / 0.16) * (isPlushRose ? 0.52 : 0.72));
      }
      // Subtle edge-rim catch only along very outer curved crest
      const edgeCatch = Math.pow(Math.abs(s), 2.8) * Math.pow(v, 1.8) * (isPlushRose ? 0.18 : 0.25);
      cScratch.lerp(cRim, edgeCatch);

      colors.push(cScratch.r, cScratch.g, cScratch.b);
    }
  }

  for (let iv = 0; iv < vSeg; iv += 1) {
    for (let iu = 0; iu < uSeg; iu += 1) {
      const a = iv * (uSeg + 1) + iu;
      const b = a + 1;
      const c = a + (uSeg + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic curved, serrated botanical leaf BufferGeometry with midrib crease.
 */
export function createBotanicalLeafGeometry(): THREE.BufferGeometry {
  const uSeg = 6;
  const vSeg = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSeg; iv += 1) {
    const v = iv / vSeg;
    const baseProfile = Math.sin(Math.pow(v, 0.72) * Math.PI);
    const serration = v > 0.12 && v < 0.92 ? 1 + (iv % 2 === 0 ? 0.08 : -0.04) : 1;

    for (let iu = 0; iu <= uSeg; iu += 1) {
      const u = iu / uSeg;
      const s = (u - 0.5) * 2;
      const x = s * baseProfile * serration * 0.31;
      const y = v * 0.88;
      const midribFold = Math.abs(s) * 0.052 * baseProfile;
      const droop = Math.pow(v, 1.85) * 0.28;
      const z = midribFold + droop;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < vSeg; iv += 1) {
    for (let iu = 0; iu < uSeg; iu += 1) {
      const a = iv * (uSeg + 1) + iu;
      const b = a + 1;
      const c = a + (uSeg + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a refined fluted crystal amphora vase using LatheGeometry.
 */
export function createCrystalVaseGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.45, 0.0),
    new THREE.Vector2(0.54, 0.06),
    new THREE.Vector2(0.6, 0.28),
    new THREE.Vector2(0.52, 0.58),
    new THREE.Vector2(0.32, 0.96),
    new THREE.Vector2(0.28, 1.15),
    new THREE.Vector2(0.38, 1.4),
    new THREE.Vector2(0.54, 1.62),
    new THREE.Vector2(0.57, 1.66),
    new THREE.Vector2(0.51, 1.66),
    new THREE.Vector2(0.34, 1.38),
    new THREE.Vector2(0.25, 1.08),
    new THREE.Vector2(0.44, 0.24),
    new THREE.Vector2(0.0, 0.16),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  // Subtle vertical crystal fluting facets
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.22 && y > 0.14 && y < 1.58) {
      const a = Math.atan2(z, x);
      const flute = Math.cos(a * 16) * 0.012;
      pos.setXYZ(i, (r + flute) * Math.cos(a), y, (r + flute) * Math.sin(a));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a single curved florist wrapping paper fan sheet with delicate top border curve.
 */
function createWrapFanSheetGeometry(
  arcSpan: number,
  topHeight: number,
  bottomY: number,
  topRadius: number,
  bottomRadius: number,
  pleatCount: number,
): { sheetGeo: THREE.BufferGeometry; rimCurve: THREE.CatmullRomCurve3 } {
  const uSeg = 12;
  const vSeg = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const rimPts: THREE.Vector3[] = [];

  for (let iv = 0; iv <= vSeg; iv += 1) {
    const v = iv / vSeg;
    for (let iu = 0; iu <= uSeg; iu += 1) {
      const u = iu / uSeg;
      const s = (u - 0.5) * 2; // -1..1
      const theta = s * arcSpan * 0.5;
      // Waist cinches tightly at v = 0..0.28 then flares smoothly upward
      const rBase = THREE.MathUtils.lerp(bottomRadius, topRadius, Math.pow(v, 1.15));
      const pleat = Math.sin(u * Math.PI * pleatCount) * 0.032 * Math.pow(v, 1.2);
      const r = rBase + pleat;
      // Graceful curved fan crest peaking slightly in center
      const crestLift = (1 - s * s * 0.55) * 0.26 * v;
      const y = THREE.MathUtils.lerp(bottomY, topHeight, v) + crestLift;
      const x = Math.sin(theta) * r;
      const z = Math.cos(theta) * r;

      positions.push(x, y, z);
      uvs.push(u, v);

      if (iv === vSeg && iu % 2 === 0) {
        rimPts.push(new THREE.Vector3(x, y, z));
      }
    }
  }

  for (let iv = 0; iv < vSeg; iv += 1) {
    for (let iu = 0; iu < uSeg; iu += 1) {
      const a = iv * (uSeg + 1) + iu;
      const b = a + 1;
      const c = a + (uSeg + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const sheetGeo = new THREE.BufferGeometry();
  sheetGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  sheetGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  sheetGeo.setIndex(indices);
  sheetGeo.computeVertexNormals();

  return { sheetGeo, rimCurve: new THREE.CatmullRomCurve3(rimPts) };
}

/**
 * Builds a luxury multi-layered Parisian florist wrap:
 * 1. Dark velvet cinched lower sleeve cone
 * 2. 6 layered outer dark obsidian/plum wrap fan sheets trimmed in brushed metallic gold
 * 3. Pleated inner champagne-ivory silk tissue collar framing the emerald leaves & crimson roses
 * 4. Sculpted wide satin ribbon bow cinched flush against the waist
 */
export function buildCoutureWrapGroup(
  palette: TemplatePalette,
  textures: BotanicalTextureSet,
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Deep luxury charcoal-plum outer wrapping paper tinted delicately by template palette
  const outerWrapColor = new THREE.Color(0x160f19).lerp(new THREE.Color(palette.bgFrom), 0.35);
  const outerMat = new THREE.MeshPhysicalMaterial({
    color: outerWrapColor,
    roughness: 0.62,
    metalness: 0.08,
    sheen: 0.6,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(palette.primary).multiplyScalar(0.65),
    bumpMap: textures.wrapPaperBump,
    bumpScale: 0.014,
    side: THREE.DoubleSide,
  });

  // Rich brushed champagne-gold edge trim
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xe6c39a),
    roughness: 0.24,
    metalness: 0.92,
    clearcoat: 0.55,
  });

  // Soft muted ivory-blush inner tissue paper
  const tissueColor = new THREE.Color(0xeaded6).lerp(new THREE.Color(palette.secondary), 0.22);
  const tissueMat = new THREE.MeshPhysicalMaterial({
    color: tissueColor,
    roughness: 0.78,
    metalness: 0.02,
    sheen: 0.4,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0xfff5ec),
    bumpMap: textures.wrapPaperBump,
    bumpScale: 0.01,
    side: THREE.DoubleSide,
  });

  disposables.push(outerMat, goldMat, tissueMat);

  if (!sharedWrapGeos) {
    // Tapered cinched lower stem handle sleeve
    const lowerPts = [
      new THREE.Vector2(0.0, 0.03),
      new THREE.Vector2(0.15, 0.14),
      new THREE.Vector2(0.24, 0.56),
      new THREE.Vector2(0.215, 0.96), // snug waist where satin ribbon collar hugs
      new THREE.Vector2(0.46, 1.38),
      new THREE.Vector2(0.74, 1.62),
    ];
    const lowerGeo = new THREE.LatheGeometry(lowerPts, 28);

    // 6 overlapping couture fan sheets rising higher behind the bouquet dome
    const sheetConfigs = [
      { rotY: Math.PI, span: 1.55, topH: 2.38, topR: 1.28, pleat: 2 },
      { rotY: Math.PI + 0.85, span: 1.38, topH: 2.16, topR: 1.18, pleat: 2 },
      { rotY: Math.PI - 0.85, span: 1.38, topH: 2.12, topR: 1.16, pleat: 2 },
      { rotY: 1.12, span: 1.22, topH: 1.78, topR: 1.08, pleat: 2 },
      { rotY: -1.12, span: 1.22, topH: 1.78, topR: 1.08, pleat: 2 },
      { rotY: 0, span: 1.36, topH: 1.48, topR: 0.86, pleat: 3 },
    ];
    const fans = sheetConfigs.map((cfg) => {
      const { sheetGeo, rimCurve } = createWrapFanSheetGeometry(
        cfg.span,
        cfg.topH,
        0.92,
        cfg.topR,
        0.225,
        cfg.pleat,
      );
      const trimGeo = new THREE.TubeGeometry(rimCurve, 24, 0.011, 6, false);
      return { rotY: cfg.rotY, sheetGeo, trimGeo };
    });

    // Delicate pleated inner champagne-ivory tissue ring peeking right beneath the flowers
    const tissuePts = [
      new THREE.Vector2(0.21, 0.96),
      new THREE.Vector2(0.38, 1.32),
      new THREE.Vector2(0.66, 1.62),
      new THREE.Vector2(0.94, 1.78),
    ];
    const tissueGeo = new THREE.LatheGeometry(tissuePts, 28);
    const tPos = tissueGeo.attributes.position;
    for (let i = 0; i < tPos.count; i += 1) {
      const x = tPos.getX(i);
      const y = tPos.getY(i);
      const z = tPos.getZ(i);
      const r = Math.hypot(x, z);
      if (y > 1.05 && r > 0.15) {
        const a = Math.atan2(z, x);
        const flare = (y - 1.05) / 0.73;
        const ruffle = Math.sin(a * 14) * 0.042 * flare;
        const lift = Math.cos(a * 7) * 0.03 * flare;
        tPos.setXYZ(i, (r + ruffle) * Math.cos(a), y + lift, (r + ruffle) * Math.sin(a));
      }
    }
    tissueGeo.computeVertexNormals();

    sharedWrapGeos = { lowerGeo, tissueGeo, fans };
  }

  const lowerMesh = new THREE.Mesh(sharedWrapGeos.lowerGeo, outerMat);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  group.add(lowerMesh);

  for (const fan of sharedWrapGeos.fans) {
    const sheetMesh = new THREE.Mesh(fan.sheetGeo, outerMat);
    sheetMesh.rotation.y = fan.rotY;
    sheetMesh.castShadow = true;
    sheetMesh.receiveShadow = true;
    group.add(sheetMesh);

    const trimMesh = new THREE.Mesh(fan.trimGeo, goldMat);
    trimMesh.rotation.y = fan.rotY;
    group.add(trimMesh);
  }

  const tissueMesh = new THREE.Mesh(sharedWrapGeos.tissueGeo, tissueMat);
  group.add(tissueMesh);

  // Sculpted wide satin ribbon bow cinched flush at y = 0.96
  const bowResult = buildSilkRibbonBow(palette.accent, palette.primary, textures);
  bowResult.group.position.y = 0.96;
  group.add(bowResult.group);
  disposables.push(...bowResult.disposables);

  return { group, disposables };
}

/**
 * Generates a silky beveled 3D heart ExtrudeGeometry for heart-themed templates.
 */
export function createSculptedHeartGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.25);
  shape.bezierCurveTo(0, 0.25, -0.05, 0.55, -0.35, 0.55);
  shape.bezierCurveTo(-0.75, 0.55, -0.75, 0.08, -0.75, 0.08);
  shape.bezierCurveTo(-0.75, -0.22, -0.45, -0.52, 0, -0.78);
  shape.bezierCurveTo(0.45, -0.52, 0.75, -0.22, 0.75, 0.08);
  shape.bezierCurveTo(0.75, 0.08, 0.75, 0.55, 0.35, 0.55);
  shape.bezierCurveTo(0.05, 0.55, 0, 0.25, 0, 0.25);

  const geo = new THREE.ExtrudeGeometry(shape, {
    curveSegments: 20,
    depth: 0.24,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.11,
    bevelThickness: 0.14,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a lush double-tiered wide satin ribbon bow hugging flush against the bouquet waist.
 */
export function buildSilkRibbonBow(
  accentHex: string,
  primaryHex: string,
  textures: BotanicalTextureSet,
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Rich champagne-gold warmed slightly toward the bouquet hue (never flat grey!)
  const ribbonColor = new THREE.Color(accentHex).lerp(new THREE.Color(primaryHex), 0.16);
  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: ribbonColor,
    roughness: 0.26,
    metalness: 0.52,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
    sheen: 0.65,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color(0xfff0dc),
    bumpMap: textures.ribbonBump,
    bumpScale: 0.008,
    side: THREE.DoubleSide,
  });
  disposables.push(ribbonMat);

  if (!sharedBowGeos) {
    const bandGeo = new THREE.CylinderGeometry(0.232, 0.238, 0.14, 24, 1, true);

    const knotGeo = new THREE.BoxGeometry(0.11, 0.13, 0.085, 2, 2, 1);
    const kPos = knotGeo.attributes.position;
    for (let i = 0; i < kPos.count; i += 1) {
      const x = kPos.getX(i);
      const y = kPos.getY(i);
      const z = kPos.getZ(i);
      const bulge = 1 + (1 - Math.abs(y) / 0.065) * 0.14;
      const pinchX = 1 - Math.pow(Math.abs(y) / 0.065, 2) * 0.15;
      kPos.setXYZ(i, x * pinchX, y, z * bulge);
    }
    knotGeo.computeVertexNormals();

    const sideGeos = [-1, 1].map((side) => {
      const upperLoopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.03, 0.01, 0.255),
        new THREE.Vector3(side * 0.22, 0.16, 0.34),
        new THREE.Vector3(side * 0.44, 0.09, 0.29),
        new THREE.Vector3(side * 0.36, -0.05, 0.24),
        new THREE.Vector3(side * 0.14, -0.04, 0.23),
        new THREE.Vector3(side * 0.03, -0.01, 0.24),
      ]);
      const upperLoopGeo = createRibbonStripGeometry(upperLoopCurve, 0.125, 24, () => Math.PI * 0.5);

      const lowerLoopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.03, -0.01, 0.25),
        new THREE.Vector3(side * 0.19, -0.04, 0.35),
        new THREE.Vector3(side * 0.34, -0.14, 0.32),
        new THREE.Vector3(side * 0.2, -0.17, 0.24),
        new THREE.Vector3(side * 0.03, -0.04, 0.24),
      ]);
      const lowerLoopGeo = createRibbonStripGeometry(lowerLoopCurve, 0.095, 20, () => Math.PI * 0.46);

      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.035, -0.04, 0.255),
        new THREE.Vector3(side * 0.12, -0.26, 0.33),
        new THREE.Vector3(side * 0.19, -0.52, 0.29),
        new THREE.Vector3(side * 0.25, -0.76, 0.36),
      ]);
      const tailGeo = createRibbonStripGeometry(
        tailCurve,
        0.115,
        24,
        (t) => side * 0.18 * Math.sin(t * Math.PI * 1.4),
        true,
      );

      return { upperLoopGeo, lowerLoopGeo, tailGeo };
    });

    sharedBowGeos = { bandGeo, knotGeo, sideGeos };
  }

  const band = new THREE.Mesh(sharedBowGeos.bandGeo, ribbonMat);
  group.add(band);

  const knot = new THREE.Mesh(sharedBowGeos.knotGeo, ribbonMat);
  knot.position.set(0, 0, 0.245);
  group.add(knot);

  for (const sGeo of sharedBowGeos.sideGeos) {
    const upperLoop = new THREE.Mesh(sGeo.upperLoopGeo, ribbonMat);
    upperLoop.castShadow = true;
    group.add(upperLoop);

    const lowerLoop = new THREE.Mesh(sGeo.lowerLoopGeo, ribbonMat);
    group.add(lowerLoop);

    const tailMesh = new THREE.Mesh(sGeo.tailGeo, ribbonMat);
    tailMesh.castShadow = true;
    group.add(tailMesh);
  }

  return { group, disposables };
}

/**
 * Builds a multi-tiered spiral flower head (24 individually curved 3D petals for roses/peonies)
 * with tight swirled rosebud heart, lush overlapping outer guard petals, calyx sepals, and glistening dewdrops.
 */
export function buildSculptedFlowerHead(params: {
  flowerType: FlowerType;
  palette: TemplatePalette;
  petalGeo: THREE.BufferGeometry;
  petalMat: THREE.MeshPhysicalMaterial;
  innerPetalMat?: THREE.MeshPhysicalMaterial;
  sepalMat: THREE.MeshStandardMaterial;
  dewMat: THREE.MeshPhysicalMaterial;
  stamenMat: THREE.MeshStandardMaterial;
  scale: number;
  petalCount: number;
  heroIndex: number;
}): { group: THREE.Group; petals: AnimatedPetalPivot[] } {
  const {
    flowerType,
    petalGeo,
    petalMat,
    innerPetalMat,
    sepalMat,
    dewMat,
    stamenMat,
    scale,
    petalCount,
    heroIndex,
  } = params;

  const group = new THREE.Group();
  const petals: AnimatedPetalPivot[] = [];
  const goldenAngle = 2.399963229728653; // 137.508 deg in radians
  const isPlushRose =
    flowerType === 'rose' || flowerType === 'peony' || flowerType === 'camellia';

  const totalPetals = isPlushRose
    ? Math.max(22, Math.min(24, petalCount + 8))
    : flowerType === 'sunflower' || flowerType === 'daisy'
      ? 18
      : flowerType === 'lotus'
        ? 16
        : flowerType === 'sakura'
          ? 10
          : flowerType === 'tulip'
            ? 8
            : 12;

  if (!sharedHeadGeos) {
    const sepalGeo = new THREE.ConeGeometry(0.085, 0.28, 5);
    sepalGeo.translate(0, 0.14, 0);
    sharedHeadGeos = {
      sepalGeo,
      cupGeo: new THREE.SphereGeometry(0.11, 8, 6),
      antherGeo: new THREE.SphereGeometry(0.022, 6, 5),
      heartCoreGeo: new THREE.SphereGeometry(0.048, 8, 6),
      dewGeo: new THREE.SphereGeometry(0.024, 8, 6),
      stamenDomes: new Map(),
    };
  }

  // Instanced tucked sepal calyx collar underneath the bloom (1 draw call instead of 5)
  const sepalInst = new THREE.InstancedMesh(sharedHeadGeos.sepalGeo, sepalMat, 5);
  const sepalDummy = new THREE.Object3D();
  for (let s = 0; s < 5; s += 1) {
    sepalDummy.position.set(0, -0.05, 0);
    sepalDummy.rotation.set(1.24, (s / 5) * Math.PI * 2, 0);
    sepalDummy.scale.set(0.85, 1.0, 0.35);
    sepalDummy.updateMatrix();
    sepalInst.setMatrixAt(s, sepalDummy.matrix);
  }
  sepalInst.instanceMatrix.needsUpdate = true;
  group.add(sepalInst);

  // Receptacle bud base cup
  const cup = new THREE.Mesh(sharedHeadGeos.cupGeo, sepalMat);
  cup.scale.set(1, 0.62, 1);
  cup.position.y = -0.04;
  group.add(cup);

  // Inner core: deep velvet bud shadow for roses, gleaming golden stamens for open blooms
  if (!isPlushRose) {
    const coreRadius = flowerType === 'sunflower' ? 0.28 : 0.12;
    const domeKey = String(coreRadius);
    let stamenGeo = sharedHeadGeos.stamenDomes.get(domeKey);
    if (!stamenGeo) {
      stamenGeo = new THREE.SphereGeometry(coreRadius, 10, 8);
      sharedHeadGeos.stamenDomes.set(domeKey, stamenGeo);
    }
    const stamenDome = new THREE.Mesh(stamenGeo, stamenMat);
    stamenDome.scale.set(1, 0.55, 1);
    stamenDome.position.y = 0.05;
    group.add(stamenDome);

    if (flowerType !== 'tulip') {
      const filamentCount = flowerType === 'sunflower' ? 16 : 9;
      const antherInst = new THREE.InstancedMesh(sharedHeadGeos.antherGeo, stamenMat, filamentCount);
      for (let f = 0; f < filamentCount; f += 1) {
        const a = f * goldenAngle;
        const rr = coreRadius * 0.66;
        sepalDummy.position.set(Math.cos(a) * rr, 0.16 + (f % 3) * 0.03, Math.sin(a) * rr);
        sepalDummy.rotation.set(0, 0, 0);
        sepalDummy.scale.set(1, 1, 1);
        sepalDummy.updateMatrix();
        antherInst.setMatrixAt(f, sepalDummy.matrix);
      }
      antherInst.instanceMatrix.needsUpdate = true;
      group.add(antherInst);
    }
  } else {
    // Tiny subtle gold heart whisper nestled deep inside the velvet spiral
    const heartCore = new THREE.Mesh(sharedHeadGeos.heartCoreGeo, stamenMat);
    heartCore.position.y = 0.08;
    group.add(heartCore);
  }

  const dewGeo = sharedHeadGeos.dewGeo;

  // Multi-tiered golden-angle spiral petals
  for (let i = 0; i < totalPetals; i += 1) {
    const t = i / Math.max(1, totalPetals - 1); // 0 = tight upright inner swirl, 1 = plush outer guard petal
    const yaw = i * goldenAngle + heroIndex * 0.85;

    const ringPivot = new THREE.Object3D();
    ringPivot.rotation.y = yaw;
    const radialOffset = isPlushRose
      ? 0.015 + Math.pow(t, 1.25) * 0.155
      : 0.025 + Math.pow(t, 1.15) * (flowerType === 'tulip' ? 0.1 : 0.17);
    const verticalLift = isPlushRose ? (1 - t) * 0.055 : t * 0.012;
    ringPivot.position.set(
      Math.sin(yaw) * radialOffset,
      verticalLift - 0.01,
      Math.cos(yaw) * radialOffset,
    );

    const tiltPivot = new THREE.Object3D();
    ringPivot.add(tiltPivot);

    const useInnerMat = isPlushRose && innerPetalMat && t < 0.48;
    const petalMesh = new THREE.Mesh(petalGeo, useInnerMat ? innerPetalMat : petalMat);
    const petalScale =
      flowerType === 'sakura' || flowerType === 'daisy'
        ? 0.78 + t * 0.34
        : isPlushRose
          ? 0.48 + t * 0.68
          : 0.44 + t * 0.7;
    petalMesh.scale.set(petalScale, petalScale, petalScale);
    petalMesh.castShadow = i > totalPetals - 8;
    petalMesh.receiveShadow = true;
    tiltPivot.add(petalMesh);

    // Glistening 3D dewdrops perched naturally on outer velvet guard petals
    if (i % 6 === 3 && i >= Math.floor(totalPetals * 0.52)) {
      const dew = new THREE.Mesh(dewGeo, dewMat);
      dew.position.set(((i % 3) - 1) * 0.08 * petalScale, 0.42 * petalScale, 0.045);
      dew.scale.set(1.0, 0.74, 1.2);
      tiltPivot.add(dew);
    }

    const closedTilt = isPlushRose ? 0.05 + t * 0.18 : 0.1 + t * 0.18;
    const openTilt =
      flowerType === 'tulip'
        ? 0.24 + t * 0.34
        : flowerType === 'sunflower' || flowerType === 'daisy'
          ? 1.08 + t * 0.34
          : flowerType === 'sakura'
            ? 0.72 + t * 0.52
            : isPlushRose
              ? // Iconic garden-rose spiral opening: tight upright center swirl -> plush cupped middle -> graceful outer guard petals
                0.08 + Math.pow(t, 1.05) * 0.88
              : 0.28 + Math.pow(t, 0.85) * 1.02;

    tiltPivot.rotation.x = closedTilt;
    group.add(ringPivot);

    petals.push({
      pivot: tiltPivot,
      closedTilt,
      openTilt,
      delay: t * 0.36 + heroIndex * 0.04,
      phaseOffset: i * 0.5 + heroIndex,
    });
  }

  group.scale.setScalar(scale);
  return { group, petals };
}

/**
 * Builds an animated iridescent 3D fluttering butterfly.
 */
export function buildButterflyGroup(
  accentHex: string,
  secondaryHex: string,
  index: number,
): AnimatedButterfly {
  const group = new THREE.Group();

  if (!sharedButterflyAssets) {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x221628,
      roughness: 0.5,
      metalness: 0.3,
    });
    const bodyGeo = new THREE.CapsuleGeometry(0.018, 0.14, 4, 6);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.bezierCurveTo(0.14, 0.18, 0.28, 0.16, 0.24, 0.02);
    wingShape.bezierCurveTo(0.22, -0.04, 0.12, -0.04, 0.08, -0.05);
    wingShape.bezierCurveTo(0.18, -0.14, 0.14, -0.24, 0.02, -0.18);
    wingShape.bezierCurveTo(-0.02, -0.14, 0, -0.06, 0, 0);

    const wingGeo = new THREE.ShapeGeometry(wingShape, 14);
    wingGeo.rotateX(-Math.PI / 2);

    sharedButterflyAssets = { bodyGeo, bodyMat, wingGeo };
  }

  const body = new THREE.Mesh(sharedButterflyAssets.bodyGeo, sharedButterflyAssets.bodyMat);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const wingMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(secondaryHex),
    emissiveIntensity: 0.42,
    roughness: 0.24,
    metalness: 0.3,
    iridescence: 0.9,
    iridescenceIOR: 1.35,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  const leftWing = new THREE.Object3D();
  const rightWing = new THREE.Object3D();

  const lwMesh = new THREE.Mesh(sharedButterflyAssets.wingGeo, wingMat);
  const rwMesh = new THREE.Mesh(sharedButterflyAssets.wingGeo, wingMat);
  rwMesh.scale.x = -1;

  leftWing.add(lwMesh);
  rightWing.add(rwMesh);
  group.add(leftWing, rightWing);

  group.scale.setScalar(0.72 + (index % 2) * 0.18);

  return {
    group,
    leftWing,
    rightWing,
    orbitRadius: 1.48 + index * 0.38,
    orbitSpeed: 0.5 + index * 0.15,
    heightBase: 2.38 + index * 0.42,
    phase: index * 2.4,
    flapSpeed: 10.5 + index * 1.8,
    disposables: [wingMat],
  };
}
