import type { RegistryListEntry } from './types';

export const COMMUNITY_REGISTRY_URL =
  'https://cdn.jsdelivr.net/gh/zyniotech/noisegate-lists@main/registry.json';

export const COMMUNITY_REGISTRY_FALLBACK_URL =
  'https://raw.githubusercontent.com/zyniotech/noisegate-lists/main/registry.json';

export const DEFAULT_SUBMISSION_ISSUE_URL =
  'https://github.com/zyniotech/noisegate-lists/issues/new?template=channel-entry.yml';

export const DEFAULT_CORRECTION_ISSUE_URL =
  'https://github.com/zyniotech/noisegate-lists/issues/new?template=correction.yml';

export const DEFAULT_APPEAL_ISSUE_URL =
  'https://github.com/zyniotech/noisegate-lists/issues/new?template=appeal.yml';

export const BUNDLED_REGISTRY_ENTRIES: RegistryListEntry[] = [
  {
    id: 'open-channel-topics',
    name: 'Channel Topics',
    description:
      'Community directory categorizing YouTube channels by neutral content topics.',
    url: 'https://raw.githubusercontent.com/zyniotech/noisegate-lists/main/lists/starter-topics.json',
    homepage: 'https://github.com/zyniotech/noisegate-lists',
    submissionUrl: DEFAULT_SUBMISSION_ISSUE_URL,
    removalUrl: DEFAULT_CORRECTION_ISSUE_URL,
    defaultAction: 'pass',
    kind: 'topics',
    maintainer: 'zyniotech / Community',
    tier: 'core',
  },
  {
    id: 'ai-slop-blocklist',
    name: 'AI Slop Blocklist',
    description:
      'Confirmed high-confidence AI slop, synthetic mass-upload, and content-farm channels.',
    url: 'https://raw.githubusercontent.com/zyniotech/noisegate-lists/main/lists/ai-slop-blocklist.json',
    homepage: 'https://github.com/zyniotech/noisegate-lists',
    submissionUrl: DEFAULT_SUBMISSION_ISSUE_URL,
    removalUrl: DEFAULT_APPEAL_ISSUE_URL,
    defaultAction: 'dim',
    kind: 'community',
    maintainer: 'zyniotech / Community',
    tier: 'core',
  },
  {
    id: 'verified-creators',
    name: 'Verified Creators',
    description:
      'Human-verified independent creators across commentary, tech, gaming, and entertainment.',
    url: 'https://raw.githubusercontent.com/zyniotech/noisegate-lists/main/lists/verified-creators.json',
    homepage: 'https://github.com/zyniotech/noisegate-lists',
    submissionUrl: DEFAULT_SUBMISSION_ISSUE_URL,
    removalUrl: DEFAULT_APPEAL_ISSUE_URL,
    defaultAction: 'label',
    kind: 'community',
    maintainer: 'zyniotech / Human Review',
    tier: 'core',
  },
  {
    id: 'verified-education',
    name: 'Verified Education & Science',
    description:
      'Human-verified educational, science, documentary, and academic YouTube channels.',
    url: 'https://raw.githubusercontent.com/zyniotech/noisegate-lists/main/lists/verified-education.json',
    homepage: 'https://github.com/zyniotech/noisegate-lists',
    submissionUrl: DEFAULT_SUBMISSION_ISSUE_URL,
    removalUrl: DEFAULT_APPEAL_ISSUE_URL,
    defaultAction: 'label',
    kind: 'community',
    maintainer: 'zyniotech / Human Review',
    tier: 'core',
  },
  {
    id: 'community-warnings',
    name: 'Community Watchlist & Disputed Claims',
    description:
      'Community-reported watchlist for disputed claims, unverified signals, and pending reviews.',
    url: 'https://raw.githubusercontent.com/zyniotech/noisegate-lists/main/lists/community-warnings.json',
    homepage: 'https://github.com/zyniotech/noisegate-lists',
    submissionUrl: DEFAULT_SUBMISSION_ISSUE_URL,
    removalUrl: DEFAULT_CORRECTION_ISSUE_URL,
    defaultAction: 'label',
    kind: 'community',
    maintainer: 'zyniotech / Community',
    tier: 'core',
  },
  {
    id: 'aislist-blocklist',
    name: 'AiSList: Full Blocklist (~70k Channels)',
    description: 'High-confidence AI channels maintained upstream by Override92/AiSList.',
    url: 'https://raw.githubusercontent.com/Override92/AiSList/main/AiSList/aislist_blocklist.txt',
    homepage: 'https://github.com/Override92/AiSList',
    defaultAction: 'dim',
    kind: 'community',
    maintainer: 'Override92',
    tier: 'advanced',
  },
];
