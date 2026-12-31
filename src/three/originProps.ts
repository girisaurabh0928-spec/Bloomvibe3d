import * as THREE from 'three';
import {
  type MagicalOriginId,
  type OriginStageState,
} from './magicalOrigins';
import type { BotanicalTextureSet } from './textures';

export interface OriginPropHandle {
  group: THREE.Group;
  originId: MagicalOriginId;
  update: (elapsed: number, state: OriginStageState) => void;
  /**
   * Optional per-stem position/scale offset during the 5.5s creation sequence.
   * Zero allocations: mutates `outPos` directly and returns scale multiplier.
   */
  applyHeadOffset?: (
    stemIndex: number,
    totalStems: number,
    state: OriginStageState,
    outPos: THREE.Vector3,
  ) => void;
  /**
   * Optional overall bouquet scale/visibility curve modifier.
   */
  getBouquetRise?: (state: OriginStageState) => number;
  dispose: () => void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - (1 - c) ** 3;
}

function easeInOutQuad(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - (-2 * c + 2) ** 2 / 2;
}

function createScriptPageTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 320);
    grad.addColorStop(0, '#f4e4c1');
    grad.addColorStop(0.55, '#e8d0a3');
    grad.addColorStop(1, '#d3b27b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 320);

    // Ornate antique border
    ctx.strokeStyle = 'rgba(138, 92, 24, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 220, 284);
    ctx.lineWidth = 1;
    ctx.strokeRect(25, 25, 206, 270);

    // Illuminated calligraphic lines
    ctx.strokeStyle = 'rgba(186, 128, 28, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let row = 0; row < 10; row += 1) {
      const y = 62 + row * 22;
      ctx.beginPath();
      const maxX = row === 9 ? 170 : 210;
      for (let x = 44; x <= maxX; x += 6) {
        const wave = Math.sin(x * 0.14 + row * 1.9) * 3.2;
        if (x === 44) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }

    // Glowing golden rose flourish glyph
    ctx.beginPath();
    ctx.arc(128, 44, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#f6cc68';
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHolographicButterfly(
  disposables: Array<{ dispose: () => void }>,
): {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
} {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.06, 0.14, 0.24, 0.2, 0.26, 0.08);
  shape.bezierCurveTo(0.28, -0.02, 0.14, -0.06, 0.1, -0.05);
  shape.bezierCurveTo(0.18, -0.1, 0.16, -0.22, 0.06, -0.2);
  shape.bezierCurveTo(0.02, -0.18, 0.01, -0.08, 0, 0);

  const wingGeo = new THREE.ShapeGeometry(shape, 10);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const leftWing = new THREE.Mesh(wingGeo, mat);
  const rightWing = new THREE.Mesh(wingGeo, mat);
  rightWing.scale.x = -1;

  const group = new THREE.Group();
  group.add(leftWing, rightWing);
  group.scale.setScalar(0.95);
  disposables.push(wingGeo, mat);
  return { group, leftWing, rightWing, mat };
}

/**
 * Builds the distinct 3D origin stage prop & 5.5-second magical creation sequence
 * for each of the 8 bouquet origins (index % 8).
 */
export function buildOriginProp(
  originId: MagicalOriginId,
  textures: BotanicalTextureSet,
  accentHex: string,
  secondaryHex: string,
  compact = false,
): OriginPropHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const accentColor = new THREE.Color(accentHex);
  const secondaryColor = new THREE.Color(secondaryHex);

  // ------------------------------------------------------------------
  // 0 — Enchanted Golden-Script Storybook
  // ------------------------------------------------------------------
  if (originId === 0) {
    const bookGroup = new THREE.Group();
    bookGroup.position.set(0, 0.08, 0.18);
    group.add(bookGroup);

    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x3b1714,
      roughness: 0.72,
      metalness: 0.18,
    });
    const goldEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xe6be63,
      emissive: 0x7c5310,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.88,
    });
    const pageTex = createScriptPageTexture();
    const pageMat = new THREE.MeshStandardMaterial({
      map: pageTex,
      emissive: 0xf4c86a,
      emissiveMap: pageTex,
      emissiveIntensity: 0.32,
      roughness: 0.82,
      side: THREE.DoubleSide,
    });

    const coverGeo = new THREE.BoxGeometry(1.16, 0.06, 1.5);
    const spineGeo = new THREE.BoxGeometry(0.18, 0.09, 1.54);
    const spine = new THREE.Mesh(spineGeo, goldEdgeMat);
    spine.position.y = -0.01;
    bookGroup.add(spine);

    const leftCoverPivot = new THREE.Group();
    const rightCoverPivot = new THREE.Group();
    const leftCover = new THREE.Mesh(coverGeo, leatherMat);
    leftCover.position.set(-0.58, 0, 0);
    leftCoverPivot.add(leftCover);
    const rightCover = new THREE.Mesh(coverGeo, leatherMat);
    rightCover.position.set(0.58, 0, 0);
    rightCoverPivot.add(rightCover);

    const pageGeo = new THREE.PlaneGeometry(1.06, 1.38, 8, 1);
    const pArr = pageGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pArr.count; i += 1) {
      const x = pArr.getX(i);
      const t = (x + 0.53) / 1.06;
      const arch = Math.sin(t * Math.PI) * 0.12;
      pArr.setZ(i, arch);
    }
    pageGeo.computeVertexNormals();
    pageGeo.rotateX(-Math.PI / 2);

    const leftPage = new THREE.Mesh(pageGeo, pageMat);
    leftPage.position.set(-0.55, 0.055, 0);
    leftCoverPivot.add(leftPage);
    const rightPage = new THREE.Mesh(pageGeo, pageMat);
    rightPage.position.set(0.55, 0.055, 0);
    rightCoverPivot.add(rightPage);

    bookGroup.add(leftCoverPivot, rightCoverPivot);

    // Delicate champagne-gold wireframe halo around the emerging rose
    const wireGeo = new THREE.TorusKnotGeometry(0.32, 0.016, compact ? 36 : 52, 6, 2, 3);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xe8bc5a,
      wireframe: true,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const wireRose = new THREE.Mesh(wireGeo, wireMat);
    wireRose.position.set(0, 2.26, 0.18);
    group.add(wireRose);

    // Emerald thorny sprout stem line rising out of the book
    const sproutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.1, 0.14),
      new THREE.Vector3(0.08, 0.72, 0.16),
      new THREE.Vector3(-0.04, 1.32, 0.12),
      new THREE.Vector3(0, 2.02, 0.1),
    ]);
    const sproutGeo = new THREE.TubeGeometry(sproutCurve, 20, 0.025, 6, false);
    const sproutMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.75,
    });
    const sproutMesh = new THREE.Mesh(sproutGeo, sproutMat);
    group.add(sproutMesh);

    // Fluttering cyan holographic butterfly
    const holoFly = createHolographicButterfly(disposables);
    holoFly.group.position.set(0.65, 1.4, 0.4);
    group.add(holoFly.group);

    // Golden script dust rising off pages
    const dustCount = compact ? 28 : 48;
    const dPos = new Float32Array(dustCount * 3);
    const dSeed = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i += 1) {
      dSeed[i] = Math.random() * Math.PI * 2;
      dPos[i * 3] = (Math.random() - 0.5) * 1.9;
      dPos[i * 3 + 1] = 0.2 + Math.random() * 2.1;
      dPos[i * 3 + 2] = (Math.random() - 0.5) * 1.3 + 0.15;
    }
    const dGeo = new THREE.BufferGeometry();
    const dAttr = new THREE.BufferAttribute(dPos, 3).setUsage(THREE.DynamicDrawUsage);
    dGeo.setAttribute('position', dAttr);
    const dMat = new THREE.PointsMaterial({
      color: 0xf6cf74,
      size: 0.13,
      map: textures.bokehSprite,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dustPts = new THREE.Points(dGeo, dMat);
    group.add(dustPts);

    disposables.push(
      leatherMat,
      goldEdgeMat,
      pageTex,
      pageMat,
      coverGeo,
      spineGeo,
      pageGeo,
      wireGeo,
      wireMat,
      sproutGeo,
      sproutMat,
      dGeo,
      dMat,
    );

    return {
      group,
      originId,
      getBouquetRise: (state) => easeOutCubic((state.elapsed - 0.7) / 2.2),
      update: (elapsed, state) => {
        const openT = easeOutCubic(elapsed / 1.15);
        const foldAngle = (1 - openT) * 0.36;
        leftCoverPivot.rotation.z = -foldAngle;
        rightCoverPivot.rotation.z = foldAngle;
        bookGroup.position.set(0, -0.02, 0.22);
        bookGroup.scale.setScalar(0.92 + openT * 0.08);
        pageMat.emissiveIntensity = 0.22 + openT * 0.28 + Math.sin(elapsed * 2.2) * 0.06;

        // Delicate golden wireframe rose peaks during 1.0-3.2s then fades behind velvet blooms
        const wireIn = easeOutCubic((elapsed - 0.6) / 1.1);
        const wireOut = 1 - easeOutCubic((elapsed - 2.6) / 1.6);
        wireMat.opacity = wireIn * wireOut * 0.44;
        wireRose.scale.setScalar(0.65 + wireIn * 0.45);
        wireRose.rotation.y = elapsed * 0.55;
        wireRose.rotation.x = Math.sin(elapsed * 0.5) * 0.16;

        // Emerald sprout draws upward from spine then fades behind stems
        const drawMax = Math.floor(sproutGeo.index!.count * clamp01(elapsed / 1.9));
        sproutGeo.setDrawRange(0, drawMax);
        sproutMat.opacity = 0.82 * (1 - state.originOutro * 0.75);

        // Cyan holographic butterfly spirals upward from the open book
        const flyAng = elapsed * 1.55;
        const flyLift = 0.45 + easeOutCubic(elapsed / 3.4) * 2.25;
        holoFly.group.position.set(
          Math.cos(flyAng) * (0.42 + state.headProgress * 0.72),
          flyLift + Math.sin(elapsed * 2.8) * 0.14,
          Math.sin(flyAng) * 0.55 + 0.18,
        );
        holoFly.group.rotation.y = -flyAng + Math.PI * 0.5;
        const flap = Math.sin(elapsed * 16) * 0.95;
        holoFly.leftWing.rotation.y = flap;
        holoFly.rightWing.rotation.y = -flap;
        holoFly.mat.opacity = 0.92 * (0.55 + 0.45 * Math.sin(elapsed * 4));

        // Script dust ascends
        for (let i = 0; i < dustCount; i += 1) {
          const s = dSeed[i];
          const y = ((i / dustCount) * 2.2 + elapsed * 0.34) % 2.5 + 0.14;
          dAttr.setXYZ(
            i,
            Math.sin(s + elapsed * 0.7) * (0.35 + (y / 2.5) * 0.72),
            y,
            Math.cos(s * 1.4 + elapsed * 0.5) * 0.6 + 0.16,
          );
        }
        dAttr.needsUpdate = true;
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // ------------------------------------------------------------------
  // 1 — Royal Glass Dome (Bell Jar)
  // ------------------------------------------------------------------
  if (originId === 1) {
    const pedestalGeo = new THREE.CylinderGeometry(1.52, 1.62, 0.16, 36);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x221716,
      roughness: 0.4,
      metalness: 0.35,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = 0.04;
    group.add(pedestal);

    const trimGeo = new THREE.TorusGeometry(1.52, 0.025, 10, 48);
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xe6be63,
      emissive: 0x6b4b12,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.92,
    });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.12;
    group.add(trim);

    // Bell jar lathe profile
    const pts: THREE.Vector2[] = [];
    pts.push(new THREE.Vector2(1.48, 0.12));
    pts.push(new THREE.Vector2(1.48, 2.38));
    for (let i = 0; i <= 14; i += 1) {
      const a = (i / 14) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.cos(a) * 1.48, 2.38 + Math.sin(a) * 1.18));
    }
    const domeGeo = new THREE.LatheGeometry(pts, compact ? 28 : 42);
    const domeMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff8eb,
      roughness: 0.04,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.16,
      side: THREE.FrontSide,
      depthWrite: false,
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.renderOrder = 12;
    group.add(dome);

    // Crisp subtle rim specular ring halfway up dome for instant bell-jar readability
    const glintGeo = new THREE.TorusGeometry(1.49, 0.01, 8, 48);
    const glintMat = new THREE.MeshBasicMaterial({
      color: 0xffe8b5,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glintRing = new THREE.Mesh(glintGeo, glintMat);
    glintRing.rotation.x = Math.PI / 2;
    glintRing.position.y = 2.38;
    group.add(glintRing);

    // One glowing falling petal drifting inside the dome
    const fallingGeo = new THREE.SphereGeometry(0.11, 8, 6);
    fallingGeo.scale(1.15, 0.25, 1.5);
    const fallingMat = new THREE.MeshStandardMaterial({
      color: 0xe6486c,
      emissive: 0xff6b8b,
      emissiveIntensity: 0.65,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const fallingPetal = new THREE.Mesh(fallingGeo, fallingMat);
    group.add(fallingPetal);

    // Swirling golden stardust helix inside dome
    const dustCount = compact ? 36 : 64;
    const dPos = new Float32Array(dustCount * 3);
    const dGeo = new THREE.BufferGeometry();
    const dAttr = new THREE.BufferAttribute(dPos, 3).setUsage(THREE.DynamicDrawUsage);
    dGeo.setAttribute('position', dAttr);
    const dMat = new THREE.PointsMaterial({
      color: 0xf4c86a,
      size: 0.14,
      map: textures.bokehSprite,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stardust = new THREE.Points(dGeo, dMat);
    group.add(stardust);

    disposables.push(
      pedestalGeo,
      pedestalMat,
      trimGeo,
      trimMat,
      domeGeo,
      domeMat,
      glintGeo,
      glintMat,
      fallingGeo,
      fallingMat,
      dGeo,
      dMat,
    );

    return {
      group,
      originId,
      update: (elapsed) => {
        const domeIn = easeOutCubic(elapsed / 1.4);
        dome.scale.set(1, 0.08 + domeIn * 0.92, 1);
        glintMat.opacity = 0.16 + domeIn * 0.22;

        // Swirling golden stardust spiral inside the bell jar
        for (let i = 0; i < dustCount; i += 1) {
          const frac = i / dustCount;
          const a = frac * Math.PI * 8 + elapsed * (1.2 + frac * 0.4);
          const radius = 0.35 + Math.sin(frac * Math.PI) * 0.92;
          const y = 0.24 + ((frac * 3.0 + elapsed * 0.28) % 3.0);
          dAttr.setXYZ(i, Math.cos(a) * radius, y, Math.sin(a) * radius);
        }
        dAttr.needsUpdate = true;

        // Single glowing rose petal gently floats down from 2.2s onward (loops gracefully)
        if (elapsed < 2.2) {
          fallingPetal.visible = false;
        } else {
          fallingPetal.visible = true;
          const p = ((elapsed - 2.2) % 3.6) / 3.6;
          const fallY = p < 0.8 ? 2.15 - easeInOutQuad(p / 0.8) * 1.98 : 0.17;
          fallingPetal.position.set(
            0.38 + Math.sin(p * Math.PI * 3) * 0.28,
            fallY,
            0.48 + Math.cos(p * Math.PI * 2) * 0.2,
          );
          fallingPetal.rotation.set(p * 3.2, p * 2.1, Math.sin(p * 6) * 0.6);
        }
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // ------------------------------------------------------------------
  // 2 — Celestial Constellation Bloom
  // ------------------------------------------------------------------
  if (originId === 2) {
    const starCount = compact ? 36 : 56;
    const starCoords: THREE.Vector3[] = [];
    const sPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / starCount);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 1.4 + (i % 3) * 0.28;
      const x = Math.sin(phi) * Math.cos(theta) * r;
      const y = 1.85 + Math.cos(phi) * r * 0.82;
      const z = Math.sin(phi) * Math.sin(theta) * r;
      starCoords.push(new THREE.Vector3(x, y, z));
      sPos[i * 3] = x;
      sPos[i * 3 + 1] = y;
      sPos[i * 3 + 2] = z;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: accentColor,
      size: 0.2,
      map: textures.bokehSprite,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeo, starMat);
    group.add(stars);

    // Connect nearby stars into a glowing geometric constellation web
    const lineVerts: number[] = [];
    for (let i = 0; i < starCoords.length; i += 1) {
      for (let j = i + 1; j < starCoords.length; j += 1) {
        if (starCoords[i].distanceTo(starCoords[j]) < 1.38) {
          lineVerts.push(
            starCoords[i].x,
            starCoords[i].y,
            starCoords[i].z,
            starCoords[j].x,
            starCoords[j].y,
            starCoords[j].z,
          );
        }
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: secondaryColor,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lineMesh = new THREE.LineSegments(lineGeo, lineMat);
    group.add(lineMesh);

    const orbitGeo = new THREE.TorusGeometry(1.72, 0.012, 6, 56);
    const orbitMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const orbitRing = new THREE.Mesh(orbitGeo, orbitMat);
    orbitRing.position.y = 1.85;
    orbitRing.rotation.x = Math.PI / 2.6;
    group.add(orbitRing);

    disposables.push(starGeo, starMat, lineGeo, lineMat, orbitGeo, orbitMat);

    return {
      group,
      originId,
      getBouquetRise: (state) => easeOutCubic((state.elapsed - 1.2) / 2.8),
      update: (elapsed, state) => {
        const totalVerts = lineVerts.length / 3;
        const drawFraction = easeOutCubic(elapsed / 2.2);
        lineGeo.setDrawRange(0, Math.floor(totalVerts * drawFraction / 2) * 2);

        const spin = elapsed * 0.24;
        stars.rotation.y = spin;
        lineMesh.rotation.y = spin;
        orbitRing.rotation.z = elapsed * 0.18;

        // Condense constellation into bouquet crown while leaving shimmering outer stars
        const condense = 1 - state.originOutro * 0.18;
        lineMesh.scale.setScalar(0.88 + drawFraction * 0.14 * condense);
        lineMat.opacity = 0.85 * (1 - state.originOutro * 0.65);
        starMat.opacity = 0.65 + Math.sin(elapsed * 2.4) * 0.22;
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // ------------------------------------------------------------------
  // 3 — Golden Water-Ripple Sakura
  // ------------------------------------------------------------------
  if (originId === 3) {
    const waterGeo = new THREE.CircleGeometry(2.15, 48);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x071722,
      roughness: 0.22,
      metalness: 0.24,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const waterDisc = new THREE.Mesh(waterGeo, waterMat);
    waterDisc.rotation.x = -Math.PI / 2;
    waterDisc.position.y = 0.025;
    group.add(waterDisc);

    // 3 expanding concentric golden ripples
    const rippleRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
    const rGeo = new THREE.RingGeometry(0.92, 1.0, 48);
    for (let i = 0; i < 3; i += 1) {
      const rMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const rMesh = new THREE.Mesh(rGeo, rMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.y = 0.04;
      group.add(rMesh);
      rippleRings.push({ mesh: rMesh, mat: rMat });
      disposables.push(rMat);
    }

    // Falling golden droplet
    const dropGeo = new THREE.SphereGeometry(0.085, 10, 10);
    dropGeo.scale(0.85, 1.35, 0.85);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xffe49c });
    const droplet = new THREE.Mesh(dropGeo, dropMat);
    group.add(droplet);

    // Sculpted arching dark-bronze sakura branch
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.35, 0.04, 0.25),
      new THREE.Vector3(-0.92, 1.02, 0.14),
      new THREE.Vector3(-0.22, 1.85, -0.18),
      new THREE.Vector3(0.75, 2.38, -0.14),
      new THREE.Vector3(1.38, 2.75, 0.08),
    ]);
    const branchGeo = new THREE.TubeGeometry(branchCurve, 26, 0.046, 8, false);
    const branchMat = new THREE.MeshStandardMaterial({
      color: 0x4a2f22,
      roughness: 0.62,
      metalness: 0.32,
    });
    const branchMesh = new THREE.Mesh(branchGeo, branchMat);
    group.add(branchMesh);

    // Instanced pink sakura blossoms bursting along the bronze branch
    const blossomCount = compact ? 18 : 28;
    const bGeo = new THREE.SphereGeometry(0.08, 7, 6);
    const bMat = new THREE.MeshStandardMaterial({
      color: 0xf9b8cc,
      emissive: 0xf4729d,
      emissiveIntensity: 0.38,
      roughness: 0.48,
    });
    const blossoms = new THREE.InstancedMesh(bGeo, bMat, blossomCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < blossomCount; i += 1) {
      const u = 0.28 + (i / blossomCount) * 0.7;
      const pt = branchCurve.getPoint(u);
      dummy.position.set(
        pt.x + Math.sin(i * 4.1) * 0.18,
        pt.y + Math.cos(i * 2.7) * 0.14,
        pt.z + Math.sin(i * 3.3) * 0.16,
      );
      dummy.scale.setScalar(0.01);
      dummy.updateMatrix();
      blossoms.setMatrixAt(i, dummy.matrix);
    }
    blossoms.instanceMatrix.needsUpdate = true;
    group.add(blossoms);

    disposables.push(waterGeo, waterMat, rGeo, dropGeo, dropMat, branchGeo, branchMat, bGeo, bMat);

    return {
      group,
      originId,
      getBouquetRise: (state) => easeOutCubic((state.elapsed - 0.85) / 2.6),
      update: (elapsed) => {
        // Golden droplet plunges from y=2.6 down to mirror water at t=0.85s
        if (elapsed < 0.85) {
          droplet.visible = true;
          const p = elapsed / 0.85;
          droplet.position.set(0, 2.75 - p * p * 2.7, 0);
        } else {
          droplet.visible = false;
        }

        // Expanding golden concentric ripples looping gently after impact
        for (let i = 0; i < rippleRings.length; i += 1) {
          const r = rippleRings[i];
          const local = elapsed - 0.82 - i * 0.52;
          if (local < 0) {
            r.mat.opacity = 0;
            continue;
          }
          const cyc = (local % 2.4) / 2.4;
          r.mesh.scale.setScalar(0.18 + cyc * 2.15);
          r.mat.opacity = (1 - cyc) * 0.78;
        }

        // Bronze branch rises upward after droplet strikes water
        const branchDraw = easeOutCubic((elapsed - 0.9) / 1.9);
        const totalIdx = branchGeo.index?.count ?? 0;
        branchGeo.setDrawRange(0, Math.floor(totalIdx * branchDraw));

        // Sakura buds pop open along branch
        for (let i = 0; i < blossomCount; i += 1) {
          const u = 0.28 + (i / blossomCount) * 0.7;
          const pt = branchCurve.getPoint(u);
          const pop = easeOutCubic((elapsed - 1.5 - (i / blossomCount) * 1.4) / 0.9);
          dummy.position.set(
            pt.x + Math.sin(i * 4.1) * 0.18,
            pt.y + Math.cos(i * 2.7) * 0.14,
            pt.z + Math.sin(i * 3.3) * 0.16,
          );
          const s = Math.max(0.01, pop * (0.8 + (i % 3) * 0.22));
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          blossoms.setMatrixAt(i, dummy.matrix);
        }
        blossoms.instanceMatrix.needsUpdate = true;
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // ------------------------------------------------------------------
  // 4 — Warm-Cream Luxury Origami Unfolding
  // ------------------------------------------------------------------
  if (originId === 4) {
    const plinthGeo = new THREE.CylinderGeometry(1.42, 1.54, 0.14, 8);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0xf7f0e6,
      roughness: 0.72,
      metalness: 0.04,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.04;
    group.add(plinth);

    const bezelGeo = new THREE.TorusGeometry(1.42, 0.018, 6, 8);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0xc8a15a,
      roughness: 0.25,
      metalness: 0.88,
    });
    const bezel = new THREE.Mesh(bezelGeo, bezelMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.y = 0.11;
    group.add(bezel);

    // 8 crisp gold-trimmed triangular origami petals unfolding in 3D
    const foldShape = new THREE.BufferGeometry();
    const triVerts = new Float32Array([
      -0.38, 0, 0,
      0.38, 0, 0,
      0, 1.24, 0.14,
    ]);
    foldShape.setAttribute('position', new THREE.BufferAttribute(triVerts, 3));
    foldShape.computeVertexNormals();
    const edgeGeo = new THREE.EdgesGeometry(foldShape);
    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xfdf9f3,
      roughness: 0.58,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const goldLineMat = new THREE.LineBasicMaterial({ color: 0xc8a15a });

    const foldPivots: THREE.Group[] = [];
    const facetCount = 8;
    for (let i = 0; i < facetCount; i += 1) {
      const ang = (i / facetCount) * Math.PI * 2;
      const ringHolder = new THREE.Group();
      ringHolder.rotation.y = ang;
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.14, 0.65);

      const panel = new THREE.Mesh(foldShape, paperMat);
      const edges = new THREE.LineSegments(edgeGeo, goldLineMat);
      pivot.add(panel, edges);
      ringHolder.add(pivot);
      group.add(ringHolder);
      foldPivots.push(pivot);
    }

    disposables.push(plinthGeo, plinthMat, bezelGeo, bezelMat, foldShape, edgeGeo, paperMat, goldLineMat);

    return {
      group,
      originId,
      getBouquetRise: (state) => easeOutCubic((state.elapsed - 0.9) / 2.6),
      update: (elapsed) => {
        for (let i = 0; i < foldPivots.length; i += 1) {
          const unfold = easeOutCubic((elapsed - i * 0.09) / 2.15);
          // Starts closed inward like a sharp origami packet (-0.52 rad), unfolds gracefully outward to a sculptural crown (+0.92 rad)
          foldPivots[i].rotation.x = -0.52 + unfold * 1.48;
          foldPivots[i].position.z = 0.25 + unfold * 0.52;
        }
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // ------------------------------------------------------------------
  // 5 — Self-Weaving Champagne Silk Ribbon
  // ------------------------------------------------------------------
  if (originId === 5) {
    // Spiraling champagne-gold silk ribbon weaving around the stems
    const ribPts: THREE.Vector3[] = [];
    const turns = 4.2;
    const samples = compact ? 54 : 84;
    for (let i = 0; i <= samples; i += 1) {
      const u = i / samples;
      const a = u * Math.PI * 2 * turns;
      const r = 0.72 - u * 0.22 + Math.sin(u * Math.PI) * 0.18;
      ribPts.push(new THREE.Vector3(Math.cos(a) * r, 0.28 + u * 1.56, Math.sin(a) * r));
    }
    const ribCurve = new THREE.CatmullRomCurve3(ribPts);
    const ribGeo = new THREE.TubeGeometry(ribCurve, samples, 0.042, 6, false);
    const ribMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9b355,
      emissive: 0x8a691e,
      emissiveIntensity: 0.25,
      roughness: 0.24,
      metalness: 0.85,
      clearcoat: 0.8,
      side: THREE.DoubleSide,
    });
    const ribMesh = new THREE.Mesh(ribGeo, ribMat);
    group.add(ribMesh);

    // Sculpted double-loop silk bow that cinches neatly once ribbon finishes weaving
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, 1.12, 0.64);
    const loopGeo = new THREE.TorusGeometry(0.24, 0.045, 10, 24);
    const leftLoop = new THREE.Mesh(loopGeo, ribMat);
    leftLoop.position.set(-0.22, 0.04, 0);
    leftLoop.rotation.z = 0.3;
    const rightLoop = new THREE.Mesh(loopGeo, ribMat);
    rightLoop.position.set(0.22, 0.04, 0);
    rightLoop.rotation.z = -0.3;
    const knotGeo = new THREE.SphereGeometry(0.09, 10, 10);
    const knot = new THREE.Mesh(knotGeo, ribMat);
    bowGroup.add(leftLoop, rightLoop, knot);
    group.add(bowGroup);

    disposables.push(ribGeo, ribMat, loopGeo, knotGeo);

    return {
      group,
      originId,
      applyHeadOffset: (stemIndex, totalStems, state, outPos) => {
        // Floating flowers gently converge inward from mid-air drift into bouquet dome
        const driftOut = 1 - easeOutCubic(state.elapsed / 3.2);
        if (driftOut <= 0.001) return;
        const a = (stemIndex / Math.max(1, totalStems)) * Math.PI * 2;
        outPos.x += Math.cos(a) * driftOut * 0.95;
        outPos.y += driftOut * (0.45 + (stemIndex % 2) * 0.35);
        outPos.z += Math.sin(a) * driftOut * 0.65;
      },
      update: (elapsed) => {
        const weave = easeOutCubic((elapsed - 0.5) / 3.3);
        const totalIdx = ribGeo.index?.count ?? 0;
        ribGeo.setDrawRange(0, Math.floor(totalIdx * weave));

        const bowPop = easeOutCubic((elapsed - 3.3) / 1.1);
        bowGroup.scale.setScalar(Math.max(0.01, bowPop));
        bowGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.05;
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // ------------------------------------------------------------------
  // 6 — Luminous Bioluminescent Night Garden
  // ------------------------------------------------------------------
  if (originId === 6) {
    // Glowing midnight moss ring
    const baseRingGeo = new THREE.RingGeometry(0.55, 1.42, 42);
    const baseRingMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.025;
    group.add(baseRing);

    // Emerging translucent crystal stem core
    const crystalCoreGeo = new THREE.CylinderGeometry(0.09, 0.26, 2.0, 6);
    const crystalCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0x5eead4,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.9,
      roughness: 0.14,
      metalness: 0.1,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const crystalCore = new THREE.Mesh(crystalCoreGeo, crystalCoreMat);
    crystalCore.position.y = 1.0;
    group.add(crystalCore);

    // Orbiting cyan-emerald bioluminescent fireflies converging inward
    const flyCount = compact ? 24 : 44;
    const fPos = new Float32Array(flyCount * 3);
    const fPhase = new Float32Array(flyCount);
    for (let i = 0; i < flyCount; i += 1) {
      fPhase[i] = (i / flyCount) * Math.PI * 2;
    }
    const fGeo = new THREE.BufferGeometry();
    const fAttr = new THREE.BufferAttribute(fPos, 3).setUsage(THREE.DynamicDrawUsage);
    fGeo.setAttribute('position', fAttr);
    const fMat = new THREE.PointsMaterial({
      color: 0x5eead4,
      size: 0.22,
      map: textures.bokehSprite,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const fireflies = new THREE.Points(fGeo, fMat);
    group.add(fireflies);

    disposables.push(baseRingGeo, baseRingMat, crystalCoreGeo, crystalCoreMat, fGeo, fMat);

    return {
      group,
      originId,
      getBouquetRise: (state) => easeOutCubic((state.elapsed - 0.8) / 2.9),
      update: (elapsed, state) => {
        const coreGrow = easeOutCubic(elapsed / 2.1);
        crystalCore.scale.set(1, Math.max(0.05, coreGrow), 1);
        crystalCore.position.y = coreGrow * 1.02;
        crystalCoreMat.opacity = 0.62 * (1 - state.originOutro * 0.68);
        baseRingMat.opacity = 0.16 + Math.sin(elapsed * 2.1) * 0.08;

        const gather = easeOutCubic(elapsed / 3.0);
        for (let i = 0; i < flyCount; i += 1) {
          const ph = fPhase[i];
          const r = 1.95 - gather * 0.72 + Math.sin(elapsed * 1.3 + i) * 0.22;
          const a = ph + elapsed * (0.48 + (i % 4) * 0.12);
          const y = 0.3 + ((i / flyCount) * 2.5 + Math.sin(elapsed * 1.4 + ph) * 0.28);
          fAttr.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
        }
        fAttr.needsUpdate = true;
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // ------------------------------------------------------------------
  // 7 — Golden Stardust Vortex
  // ------------------------------------------------------------------
  const pedGeo = new THREE.CylinderGeometry(1.1, 1.38, 0.22, 32);
  const pedMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c17,
    roughness: 0.28,
    metalness: 0.78,
  });
  const ped = new THREE.Mesh(pedGeo, pedMat);
  ped.position.y = 0.08;
  group.add(ped);

  const ringGeo = new THREE.TorusGeometry(1.08, 0.022, 8, 48);
  const ringMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const vortexRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const rm = new THREE.Mesh(ringGeo, ringMat);
    rm.rotation.x = Math.PI / 2;
    rm.position.y = 0.28 + i * 0.9;
    group.add(rm);
    vortexRings.push(rm);
  }

  const vCount = compact ? 64 : 112;
  const vPos = new Float32Array(vCount * 3);
  const vGeo = new THREE.BufferGeometry();
  const vAttr = new THREE.BufferAttribute(vPos, 3).setUsage(THREE.DynamicDrawUsage);
  vGeo.setAttribute('position', vAttr);
  const vMat = new THREE.PointsMaterial({
    color: 0xf7d378,
    size: 0.16,
    map: textures.bokehSprite,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const vortexPts = new THREE.Points(vGeo, vMat);
  group.add(vortexPts);

  disposables.push(pedGeo, pedMat, ringGeo, ringMat, vGeo, vMat);

  return {
    group,
    originId,
    getBouquetRise: (state) => easeOutCubic((state.elapsed - 0.9) / 3.0),
    update: (elapsed, state) => {
      const spinRate = 2.6 - state.originOutro * 1.4;
      for (let i = 0; i < vortexRings.length; i += 1) {
        const cyc = (elapsed * 0.45 + i * 0.33) % 1;
        vortexRings[i].position.y = 0.22 + cyc * 2.55;
        vortexRings[i].scale.setScalar(0.5 + cyc * 0.92);
      }
      ringMat.opacity = 0.72 * (1 - state.originOutro * 0.52);

      for (let i = 0; i < vCount; i += 1) {
        const u = ((i / vCount) + elapsed * 0.28) % 1;
        const a = u * Math.PI * 10 + elapsed * spinRate + i * 0.15;
        const funnelR = 0.32 + u * 1.15;
        vAttr.setXYZ(i, Math.cos(a) * funnelR, 0.22 + u * 2.85, Math.sin(a) * funnelR);
      }
      vAttr.needsUpdate = true;
    },
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
