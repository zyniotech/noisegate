import type { CategoryId } from './types';

export type CategoryStance = 'positive' | 'negative' | 'neutral';

export interface CategoryMeta {
  id: CategoryId | string;
  label: string;
  shortLabel: string;
  description: string;
  accentColor: string;
  stance: CategoryStance;
  icon:
    | 'robot'
    | 'sparkle'
    | 'warning'
    | 'info'
    | 'shield-check'
    | 'tag'
    | 'currency-circle-dollar'
    | 'megaphone'
    | 'television';
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  'ai-synthetic': {
    id: 'ai-synthetic',
    label: 'AI / Synthetic Content',
    shortLabel: 'AI / Synthetic',
    description: 'Channel primarily publishes synthetic voice, visuals, or AI-generated video content.',
    accentColor: '#d97706',
    stance: 'negative',
    icon: 'robot',
  },
  'synthetic-mass-upload': {
    id: 'synthetic-mass-upload',
    label: 'Synthetic Mass Upload',
    shortLabel: 'Synthetic Mass Upload',
    description: 'High-volume automated or TTS uploads with recurring synthetic templates.',
    accentColor: '#ea580c',
    stance: 'negative',
    icon: 'robot',
  },
  'content-farm': {
    id: 'content-farm',
    label: 'Content Farm',
    shortLabel: 'Content Farm',
    description: 'Repetitive, low-originality mass-produced uploads optimized for clicks.',
    accentColor: '#dc2626',
    stance: 'negative',
    icon: 'warning',
  },
  'reupload-compilation': {
    id: 'reupload-compilation',
    label: 'Reupload / Compilation',
    shortLabel: 'Reupload',
    description: 'Primarily redistributes clips or compilations sourced from other creators.',
    accentColor: '#6366f1',
    stance: 'negative',
    icon: 'info',
  },
  scam: {
    id: 'scam',
    label: 'Scam / Deceptive',
    shortLabel: 'Scam',
    description: 'Deceptive schemes, fake giveaways, phishing links, or misleading financial claims.',
    accentColor: '#dc2626',
    stance: 'negative',
    icon: 'warning',
  },
  'fake-news': {
    id: 'fake-news',
    label: 'Fake News / Misinfo',
    shortLabel: 'Fake News',
    description: 'Fabricated news, manipulated stories, or recurring unverified claims.',
    accentColor: '#e11d48',
    stance: 'negative',
    icon: 'warning',
  },
  'verified-independent': {
    id: 'verified-independent',
    label: 'Independent / Trusted',
    shortLabel: 'Trusted',
    description: 'Verified or personally trusted independent creator.',
    accentColor: '#10b981',
    stance: 'positive',
    icon: 'shield-check',
  },
  'disclosure-detected': {
    id: 'disclosure-detected',
    label: 'Altered or Synthetic (YouTube Disclosure)',
    shortLabel: 'YT Synthetic Disclosure',
    description: 'Creator or YouTube disclosed altered or synthetic content on the Watch page.',
    accentColor: '#0071e3',
    stance: 'neutral',
    icon: 'sparkle',
  },
  'paid-promotion': {
    id: 'paid-promotion',
    label: 'Paid Promotion Disclosed',
    shortLabel: 'Paid Promotion',
    description: 'Creator disclosed paid product placement or sponsorship on this video.',
    accentColor: '#6e6e73',
    stance: 'neutral',
    icon: 'megaphone',
  },
  'ypp-monetized': {
    id: 'ypp-monetized',
    label: 'YPP Partner Signals Observed',
    shortLabel: 'Monetized',
    description: 'Channel shows monetization signals on YouTube.',
    accentColor: '#15803d',
    stance: 'neutral',
    icon: 'currency-circle-dollar',
  },
  'topic-match': {
    id: 'topic-match',
    label: 'Topic Filter Match',
    shortLabel: 'Topic',
    description: 'Matches a user-configured topic category preference.',
    accentColor: '#6e6e73',
    stance: 'neutral',
    icon: 'television',
  },
  custom: {
    id: 'custom',
    label: 'Custom Note',
    shortLabel: 'Note',
    description: 'Custom personal label or context note.',
    accentColor: '#6e6e73',
    stance: 'neutral',
    icon: 'tag',
  },
};

export const SELECTABLE_CATEGORIES: CategoryMeta[] = [
  CATEGORIES['ai-synthetic'],
  CATEGORIES['synthetic-mass-upload'],
  CATEGORIES['content-farm'],
  CATEGORIES['reupload-compilation'],
  CATEGORIES['scam'],
  CATEGORIES['fake-news'],
  CATEGORIES['verified-independent'],
  CATEGORIES['custom'],
];

export function getCategoryMeta(category: string): CategoryMeta {
  const safeInput = typeof category === 'string' ? category : '';
  const key = safeInput.trim().toLowerCase() as CategoryId;
  if (Object.hasOwn(CATEGORIES, key)) {
    return CATEGORIES[key];
  }
  const formatted = safeInput
    .trim()
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

  return {
    id: safeInput,
    label: formatted || 'Labeled',
    shortLabel: formatted || 'Labeled',
    description: 'Category provided by an external filter list.',
    accentColor: '#d97706',
    stance: 'neutral',
    icon: 'tag',
  };
}
