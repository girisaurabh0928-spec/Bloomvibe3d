export type CategoryId =
  | 'uncatchable-no'
  | 'i-love-you'
  | 'blooming-bouquets'
  | 'crush-proposal'
  | 'anniversary-forever'
  | 'cute-apology'
  | 'miss-you'
  | 'birthday-special'
  | 'morning-night'
  | 'love-letters';

export type TemplateKind = 'uncatchable' | 'bouquet' | 'letter';

export type FlowerType =
  | 'rose'
  | 'tulip'
  | 'sakura'
  | 'sunflower'
  | 'lily'
  | 'lavender'
  | 'peony'
  | 'orchid'
  | 'daisy'
  | 'lotus'
  | 'camellia'
  | 'heart';

export interface TemplatePalette {
  primary: string;
  secondary: string;
  accent: string;
  stem: string;
  bgFrom: string;
  bgTo: string;
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
  count: number;
}

export interface BloomTemplate {
  id: string; // "001" .. "131"
  name: string;
  categoryId: CategoryId;
  categoryLabel: string;
  kind: TemplateKind;
  flowerType: FlowerType;
  palette: TemplatePalette;
  headline: string;
  subtitle: string;
  defaultMessage: string;
  tags: string[];
  yesLabel?: string;
  noLabel?: string;
  evasionMessages?: string[];
  petalCount: number;
  stemCount: number;
}

export interface SharePayload {
  templateId: string;
  toName: string;
  message: string;
  fromName: string;
}

export interface ClientInquiry {
  id: string;
  name: string;
  email: string;
  contact: string;
  packageTier: string;
  notes: string;
  createdAt: string;
}
