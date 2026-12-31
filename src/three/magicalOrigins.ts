export type MagicalOriginId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const MAGICAL_ORIGIN_DURATION = 5.5;

export interface MagicalOriginConfig {
  id: MagicalOriginId;
  slug: string;
  name: string;
  shortLabel: string;
  theme: 'dark' | 'light';
  backdropCss: string;
  cardBackdropCss: string;
  floorTint: number;
  accentHex: string;
  secondaryHex: string;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  rimColor: number;
  rimIntensity: number;
  stageLabels: [string, string, string];
}

export const MAGICAL_ORIGINS: ReadonlyArray<MagicalOriginConfig> = [
  {
    id: 0,
    slug: 'storybook',
    name: 'Enchanted Golden-Script Storybook',
    shortLabel: 'Storybook',
    theme: 'dark',
    backdropCss:
      'radial-gradient(ellipse 92% 88% at 50% 44%, rgba(92, 58, 30, 0.38) 0%, #100c0a 56%, #070709 100%)',
    cardBackdropCss:
      'radial-gradient(circle at 50% 40%, rgba(92, 58, 30, 0.36) 0%, #100c0a 60%, #070709 100%)',
    floorTint: 0x241710,
    accentHex: '#F4C86A',
    secondaryHex: '#22D3EE',
    hemiSky: 0xffe9c2,
    hemiGround: 0x261812,
    hemiIntensity: 1.24,
    keyColor: 0xffe2b0,
    keyIntensity: 2.1,
    rimColor: 0x67e8f9,
    rimIntensity: 1.05,
    stageLabels: [
      'Opening golden-script storybook',
      'Wireframe rose & cyan butterfly emerging',
      'Enchanted bloom alive',
    ],
  },
  {
    id: 1,
    slug: 'glass-dome',
    name: 'Royal Glass Dome',
    shortLabel: 'Glass Dome',
    theme: 'dark',
    backdropCss:
      'radial-gradient(ellipse 92% 88% at 50% 42%, rgba(84, 62, 68, 0.34) 0%, #0d0b0d 56%, #070709 100%)',
    cardBackdropCss:
      'radial-gradient(circle at 50% 38%, rgba(84, 62, 68, 0.32) 0%, #0d0b0d 60%, #070709 100%)',
    floorTint: 0x1c1516,
    accentHex: '#E8C26D',
    secondaryHex: '#F7D894',
    hemiSky: 0xfff5e0,
    hemiGround: 0x221818,
    hemiIntensity: 1.26,
    keyColor: 0xfff0d4,
    keyIntensity: 2.15,
    rimColor: 0xf4c86a,
    rimIntensity: 1.12,
    stageLabels: [
      'Golden stardust swirling inside cloche',
      'Velvet rose blooming under crystal dome',
      'One glowing petal gently falling',
    ],
  },
  {
    id: 2,
    slug: 'constellation',
    name: 'Celestial Constellation Bloom',
    shortLabel: 'Constellation',
    theme: 'dark',
    backdropCss:
      'radial-gradient(ellipse 92% 88% at 50% 42%, rgba(44, 62, 128, 0.36) 0%, #090c18 56%, #070709 100%)',
    cardBackdropCss:
      'radial-gradient(circle at 50% 38%, rgba(44, 62, 128, 0.34) 0%, #090c18 60%, #070709 100%)',
    floorTint: 0x121936,
    accentHex: '#F2D694',
    secondaryHex: '#CBD5F5',
    hemiSky: 0xdbeafe,
    hemiGround: 0x161638,
    hemiIntensity: 1.22,
    keyColor: 0xfff4d9,
    keyIntensity: 2.08,
    rimColor: 0x93c5fd,
    rimIntensity: 1.18,
    stageLabels: [
      'Silver-gold star lines connecting',
      'Constellation morphing into crystal blooms',
      'Celestial bouquet glowing',
    ],
  },
  {
    id: 3,
    slug: 'sakura-ripple',
    name: 'Golden Water-Ripple Sakura',
    shortLabel: 'Water Ripple',
    theme: 'dark',
    backdropCss:
      'radial-gradient(ellipse 92% 88% at 50% 44%, rgba(28, 66, 82, 0.38) 0%, #081014 56%, #070709 100%)',
    cardBackdropCss:
      'radial-gradient(circle at 50% 40%, rgba(28, 66, 82, 0.36) 0%, #081014 60%, #070709 100%)',
    floorTint: 0x0a1c24,
    accentHex: '#F0C46C',
    secondaryHex: '#F7B2C4',
    hemiSky: 0xffeef4,
    hemiGround: 0x0d1f28,
    hemiIntensity: 1.28,
    keyColor: 0xfff1dc,
    keyIntensity: 2.1,
    rimColor: 0xf9a8d4,
    rimIntensity: 1.16,
    stageLabels: [
      'Golden droplet rippling dark mirror water',
      'Bronze branch bursting with sakura blossoms',
      'Mirror-water reflection serene',
    ],
  },
  {
    id: 4,
    slug: 'origami',
    name: 'Sculptural Gold-Edge Origami',
    shortLabel: 'Origami',
    theme: 'dark',
    backdropCss:
      'radial-gradient(ellipse 92% 88% at 50% 42%, rgba(120, 102, 74, 0.28) 0%, #0e0c0b 56%, #070709 100%)',
    cardBackdropCss:
      'radial-gradient(circle at 50% 38%, rgba(120, 102, 74, 0.26) 0%, #0e0c0b 60%, #070709 100%)',
    floorTint: 0x201c16,
    accentHex: '#D8B46C',
    secondaryHex: '#FAF3E8',
    hemiSky: 0xfffaf2,
    hemiGround: 0x26201a,
    hemiIntensity: 1.32,
    keyColor: 0xfff7ea,
    keyIntensity: 2.12,
    rimColor: 0xe6c88a,
    rimIntensity: 1.08,
    stageLabels: [
      'Gold-trimmed ivory folds opening',
      'Sculptural bouquet unfolding in 3D',
      'Gallery origami settled',
    ],
  },
  {
    id: 5,
    slug: 'silk-ribbon',
    name: 'Self-Weaving Champagne Silk Ribbon',
    shortLabel: 'Silk Ribbon',
    theme: 'dark',
    backdropCss:
      'radial-gradient(ellipse 92% 88% at 50% 42%, rgba(116, 76, 68, 0.3) 0%, #100b0c 56%, #070709 100%)',
    cardBackdropCss:
      'radial-gradient(circle at 50% 38%, rgba(116, 76, 68, 0.28) 0%, #100b0c 60%, #070709 100%)',
    floorTint: 0x241917,
    accentHex: '#D4AF37',
    secondaryHex: '#F3E3D6',
    hemiSky: 0xfff6f2,
    hemiGround: 0x261a18,
    hemiIntensity: 1.3,
    keyColor: 0xfff5e9,
    keyIntensity: 2.12,
    rimColor: 0xf4cf94,
    rimIntensity: 1.12,
    stageLabels: [
      'Floating blossoms drifting together',
      'Champagne gold ribbon weaving & tying bow',
      'Couture silk bouquet bound',
    ],
  },
  {
    id: 6,
    slug: 'bioluminescent',
    name: 'Luminous Bioluminescent Night Garden',
    shortLabel: 'Night Garden',
    theme: 'dark',
    backdropCss:
      'radial-gradient(ellipse 92% 88% at 50% 44%, rgba(20, 82, 114, 0.36) 0%, #07111a 56%, #070709 100%)',
    cardBackdropCss:
      'radial-gradient(circle at 50% 40%, rgba(20, 82, 114, 0.34) 0%, #07111a 60%, #070709 100%)',
    floorTint: 0x0b2230,
    accentHex: '#5EEAD4',
    secondaryHex: '#A5F3FC',
    hemiSky: 0xa5f3fc,
    hemiGround: 0x082236,
    hemiIntensity: 1.24,
    keyColor: 0xe0f2fe,
    keyIntensity: 2.08,
    rimColor: 0x2dd4bf,
    rimIntensity: 1.28,
    stageLabels: [
      'Fireflies gathering around crystal stem',
      'Translucent petals glowing layer by layer',
      'Bioluminescent garden radiant',
    ],
  },
  {
    id: 7,
    slug: 'stardust-vortex',
    name: 'Golden Stardust Vortex',
    shortLabel: 'Stardust Vortex',
    theme: 'dark',
    backdropCss:
      'radial-gradient(ellipse 92% 88% at 50% 44%, rgba(102, 78, 38, 0.34) 0%, #0f0d09 56%, #070709 100%)',
    cardBackdropCss:
      'radial-gradient(circle at 50% 40%, rgba(102, 78, 38, 0.32) 0%, #0f0d09 60%, #070709 100%)',
    floorTint: 0x20180e,
    accentHex: '#F3CC73',
    secondaryHex: '#FFF0C2',
    hemiSky: 0xfff0cc,
    hemiGround: 0x22180c,
    hemiIntensity: 1.26,
    keyColor: 0xffe6b0,
    keyIntensity: 2.18,
    rimColor: 0xf4c86a,
    rimIntensity: 1.18,
    stageLabels: [
      'Champagne-gold vortex spiraling upward',
      'Stardust crystallizing petal by petal',
      'Radiant bouquet floating above pedestal',
    ],
  },
];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - (1 - c) ** 3;
}

/**
 * Deterministic 1-based template ID -> origin index (0..7).
 * Guarantees consecutive templates ("001", "002", "003", ...) cycle cleanly
 * through all 8 distinct visual origins with zero adjacent repeats.
 */
export function getTemplateOriginIndex(templateId: string | number): MagicalOriginId {
  const parsed =
    typeof templateId === 'number'
      ? Math.floor(templateId)
      : Number.parseInt(String(templateId).replace(/[^\d]/g, ''), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 0;
  }
  return (((parsed - 1) % 8) + 8) % 8 as MagicalOriginId;
}

export function getMagicalOriginConfig(templateIdOrIndex: string | number): MagicalOriginConfig {
  const idx =
    typeof templateIdOrIndex === 'number' &&
    Number.isInteger(templateIdOrIndex) &&
    templateIdOrIndex >= 0 &&
    templateIdOrIndex <= 7
      ? (templateIdOrIndex as MagicalOriginId)
      : getTemplateOriginIndex(templateIdOrIndex);
  return MAGICAL_ORIGINS[idx];
}

export interface OriginStageState {
  originId: MagicalOriginId;
  elapsed: number;
  totalProgress: number;
  originIntro: number;
  stemProgress: number;
  headProgress: number;
  petalProgress: number;
  originOutro: number;
  phase: 'stems' | 'petals' | 'sway';
  stageIndex: 0 | 1 | 2;
  stageLabel: string;
  settled: boolean;
}

/**
 * Computes synchronized 5.5-second creation timeline scalars across all 8 origins.
 */
export function computeOriginStageState(
  originIndex: MagicalOriginId,
  elapsedSec: number,
): OriginStageState {
  const elapsed = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const totalProgress = clamp01(elapsed / MAGICAL_ORIGIN_DURATION);

  const originIntro = easeOutCubic(elapsed / 1.85);
  const stemProgress = easeOutCubic((elapsed - 0.55) / 2.2);
  const headProgress = easeOutCubic((elapsed - 1.55) / 2.25);
  const petalProgress = easeOutCubic((elapsed - 2.15) / 2.95);
  const originOutro = easeOutCubic((elapsed - 3.95) / 1.55);

  const phase: 'stems' | 'petals' | 'sway' =
    elapsed < 2.0 ? 'stems' : elapsed < 4.5 ? 'petals' : 'sway';
  const stageIndex: 0 | 1 | 2 = elapsed < 1.9 ? 0 : elapsed < 5.0 ? 1 : 2;
  const cfg = MAGICAL_ORIGINS[originIndex] ?? MAGICAL_ORIGINS[0];

  return {
    originId: originIndex,
    elapsed,
    totalProgress,
    originIntro,
    stemProgress,
    headProgress,
    petalProgress,
    originOutro,
    phase,
    stageIndex,
    stageLabel: cfg.stageLabels[stageIndex],
    settled: elapsed >= MAGICAL_ORIGIN_DURATION,
  };
}
