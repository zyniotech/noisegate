import {
  extractVideoId,
  normalizeChannelId,
  normalizeHandle,
  sanitizeHttpUrl,
} from './normalize';
import type {
  ChannelRef,
  MonetizationStatus,
  ObservableSignalId,
  TopicId,
  YppSignalId,
} from './types';

export interface TopicMeta {
  id: TopicId;
  label: string;
  shortLabel: string;
  description: string;
  accentColor: string;
}

export const TOPICS: Record<TopicId, TopicMeta> = {
  science: {
    id: 'science',
    label: 'Science',
    shortLabel: 'Science',
    description: 'Physics, biology, mathematics, space, and scientific explainers.',
    accentColor: '#38bdf8',
  },
  technology: {
    id: 'technology',
    label: 'Tech',
    shortLabel: 'Tech',
    description: 'Hardware, gadgets, consumer tech, and engineering reviews.',
    accentColor: '#60a5fa',
  },
  'programming-ai': {
    id: 'programming-ai',
    label: 'Programming & AI',
    shortLabel: 'Programming & AI',
    description: 'Software development, coding tutorials, and AI engineering.',
    accentColor: '#3b82f6',
  },
  education: {
    id: 'education',
    label: 'Education',
    shortLabel: 'Education',
    description: 'Courses, lectures, structured how-to guides, and study material.',
    accentColor: '#34d399',
  },
  documentary: {
    id: 'documentary',
    label: 'Documentary',
    shortLabel: 'Documentary',
    description: 'Long-form essays, investigative features, and non-fiction films.',
    accentColor: '#94a3b8',
  },
  history: {
    id: 'history',
    label: 'History & Culture',
    shortLabel: 'History & Culture',
    description: 'World history, archaeology, anthropology, and cultural deep dives.',
    accentColor: '#a8a29e',
  },
  podcasts: {
    id: 'podcasts',
    label: 'Podcasts & Interviews',
    shortLabel: 'Podcasts & Interviews',
    description: 'Long-form conversations, talk shows, and interview series.',
    accentColor: '#c084fc',
  },
  'news-politics': {
    id: 'news-politics',
    label: 'News & Politics',
    shortLabel: 'News & Politics',
    description: 'Current affairs, journalism, public policy, and commentary.',
    accentColor: '#fbbf24',
  },
  'finance-business': {
    id: 'finance-business',
    label: 'Finance & Business',
    shortLabel: 'Finance',
    description: 'Economics, personal finance, markets, and company analysis.',
    accentColor: '#2dd4bf',
  },
  entertainment: {
    id: 'entertainment',
    label: 'Entertainment',
    shortLabel: 'Entertainment',
    description: 'Variety shows, creator challenges, and general entertainment.',
    accentColor: '#a78bfa',
  },
  'movies-tv': {
    id: 'movies-tv',
    label: 'Movies & TV',
    shortLabel: 'Movies & TV',
    description: 'Film criticism, animation, television breakdowns, and trailers.',
    accentColor: '#e879f9',
  },
  comedy: {
    id: 'comedy',
    label: 'Comedy',
    shortLabel: 'Comedy',
    description: 'Stand-up, sketches, satire, and comedic commentary.',
    accentColor: '#f43f5e',
  },
  gaming: {
    id: 'gaming',
    label: 'Gaming',
    shortLabel: 'Gaming',
    description: 'Video game playthroughs, esports coverage, and game analysis.',
    accentColor: '#818cf8',
  },
  music: {
    id: 'music',
    label: 'Music',
    shortLabel: 'Music',
    description: 'Performances, music production, recordings, and audio theory.',
    accentColor: '#f472b6',
  },
  'art-design': {
    id: 'art-design',
    label: 'Art & Design',
    shortLabel: 'Art & Design',
    description: 'Illustration, graphic design, 3D modeling, and visual arts.',
    accentColor: '#ec4899',
  },
  sports: {
    id: 'sports',
    label: 'Sports & Fitness',
    shortLabel: 'Sports',
    description: 'Athletics, training, workout routines, and competitive sports.',
    accentColor: '#fb923c',
  },
  'food-cooking': {
    id: 'food-cooking',
    label: 'Food & Cooking',
    shortLabel: 'Food & Cooking',
    description: 'Recipes, culinary techniques, baking, and restaurant reviews.',
    accentColor: '#f59e0b',
  },
  'travel-outdoors': {
    id: 'travel-outdoors',
    label: 'Travel & Nature',
    shortLabel: 'Travel & Nature',
    description: 'Travelogues, hiking, wildlife, and outdoor exploration.',
    accentColor: '#22c55e',
  },
  automotive: {
    id: 'automotive',
    label: 'Automotive',
    shortLabel: 'Automotive',
    description: 'Car reviews, motorsport, vehicle mechanics, and mobility.',
    accentColor: '#ef4444',
  },
  'lifestyle-vlogs': {
    id: 'lifestyle-vlogs',
    label: 'Lifestyle & Vlogs',
    shortLabel: 'Lifestyle',
    description: 'Daily vlogs, pets, home routines, and personal journals.',
    accentColor: '#cbd5e1',
  },
  'diy-crafts': {
    id: 'diy-crafts',
    label: 'DIY & Makers',
    shortLabel: 'DIY & Makers',
    description: 'Woodworking, electronics projects, crafts, and home repair.',
    accentColor: '#eab308',
  },
  'kids-family': {
    id: 'kids-family',
    label: 'Kids & Family',
    shortLabel: 'Kids & Family',
    description: 'Children programming, family entertainment, and youth learning.',
    accentColor: '#facc15',
  },
};

export const TOPIC_LIST: TopicMeta[] = Object.values(TOPICS);

const TOPIC_SET = new Set<string>(Object.keys(TOPICS));

export function normalizeTopicId(raw?: string | null): TopicId | undefined {
  if (!raw) return undefined;
  const key = raw.trim().toLowerCase();
  if (TOPIC_SET.has(key)) {
    return key as TopicId;
  }
  return undefined;
}

const YOUTUBE_CATEGORY_TO_TOPIC: Record<string, TopicId> = {
  'science & technology': 'science',
  'wissenschaft & technik': 'science',
  science: 'science',
  wissenschaft: 'science',
  technology: 'technology',
  tech: 'technology',
  technik: 'technology',
  programming: 'programming-ai',
  'programming & ai': 'programming-ai',
  'programmierung & ki': 'programming-ai',
  education: 'education',
  bildung: 'education',
  documentary: 'documentary',
  dokumentation: 'documentary',
  'nonprofits & activism': 'documentary',
  'gemeinnützigkeit & aktivismus': 'documentary',
  history: 'history',
  geschichte: 'history',
  'history & culture': 'history',
  'geschichte & kultur': 'history',
  podcasts: 'podcasts',
  'podcasts & interviews': 'podcasts',
  'news & politics': 'news-politics',
  'nachrichten & politik': 'news-politics',
  'finance & business': 'finance-business',
  'finanzen & wirtschaft': 'finance-business',
  entertainment: 'entertainment',
  unterhaltung: 'entertainment',
  'film & animation': 'movies-tv',
  'film & fernsehen': 'movies-tv',
  'movies & tv': 'movies-tv',
  'movies & shows': 'movies-tv',
  shows: 'movies-tv',
  trailers: 'movies-tv',
  comedy: 'comedy',
  komödie: 'comedy',
  gaming: 'gaming',
  spiele: 'gaming',
  music: 'music',
  musik: 'music',
  'art & design': 'art-design',
  'kunst & design': 'art-design',
  sports: 'sports',
  sport: 'sports',
  'sports & fitness': 'sports',
  'food & cooking': 'food-cooking',
  'essen & trinken': 'food-cooking',
  cooking: 'food-cooking',
  kochen: 'food-cooking',
  'travel & events': 'travel-outdoors',
  'reisen & events': 'travel-outdoors',
  'travel & nature': 'travel-outdoors',
  'travel & outdoors': 'travel-outdoors',
  'reisen & natur': 'travel-outdoors',
  'autos & vehicles': 'automotive',
  'autos & fahrzeuge': 'automotive',
  automotive: 'automotive',
  'people & blogs': 'lifestyle-vlogs',
  'menschen & blogs': 'lifestyle-vlogs',
  'pets & animals': 'lifestyle-vlogs',
  tiere: 'lifestyle-vlogs',
  'lifestyle & vlogs': 'lifestyle-vlogs',
  'howto & style': 'diy-crafts',
  'praktische tipps & styling': 'diy-crafts',
  'diy & makers': 'diy-crafts',
  'diy & crafts': 'diy-crafts',
  'heimwerken & basteln': 'diy-crafts',
  'kids & family': 'kids-family',
  'kinder & familie': 'kids-family',
  family: 'kids-family',
};

export function mapYouTubeCategoryToTopic(rawCategory?: string | null): TopicId | undefined {
  if (!rawCategory) return undefined;
  const cleaned = rawCategory.trim().toLowerCase();
  if (!cleaned) return undefined;
  if (Object.hasOwn(YOUTUBE_CATEGORY_TO_TOPIC, cleaned)) {
    return YOUTUBE_CATEGORY_TO_TOPIC[cleaned];
  }
  return normalizeTopicId(cleaned);
}

export const YPP_SIGNAL_LABELS: Record<YppSignalId, string> = {
  'ypp-partner': 'Partner (Monetized)',
  'ypp-memberships': 'Memberships',
  'ypp-super-thanks': 'Super Thanks',
  'ypp-super-chat': 'Super Chat',
  'ypp-shopping': 'Shopping',
};

const VALID_YPP_SIGNALS = new Set<string>(Object.keys(YPP_SIGNAL_LABELS));
const VALID_OBSERVABLE_SIGNALS = new Set<string>([
  ...VALID_YPP_SIGNALS,
  'yt-paid-promotion',
  'yt-synthetic-disclosure',
]);

export function normalizeYppSignal(raw?: string | null): YppSignalId | undefined {
  if (!raw) return undefined;
  const key = raw.trim().toLowerCase();
  return VALID_YPP_SIGNALS.has(key) ? (key as YppSignalId) : undefined;
}

export function normalizeObservableSignal(raw?: string | null): ObservableSignalId | undefined {
  if (!raw) return undefined;
  const key = raw.trim().toLowerCase();
  return VALID_OBSERVABLE_SIGNALS.has(key) ? (key as ObservableSignalId) : undefined;
}

export function hasObservedYppSignals(signals?: readonly YppSignalId[] | null): boolean {
  if (!Array.isArray(signals) || signals.length === 0) return false;
  return signals.some((s) => Boolean(normalizeYppSignal(s)));
}

export function formatMonetizationSummary(
  signals: readonly YppSignalId[],
  inspected: boolean,
  status?: MonetizationStatus,
): string {
  if (status === 'monetized' || hasObservedYppSignals(signals)) {
    return 'Monetized';
  }
  if (status === 'not-monetized') {
    return 'Not Monetized';
  }
  if (inspected) {
    return 'Not Verified';
  }
  return 'Unchecked';
}

export function getTopObservedCategory(
  counts: Record<string, number> | undefined,
): string | undefined {
  if (!counts) return undefined;
  let bestKey: string | undefined;
  let bestCount = 0;
  for (const [k, count] of Object.entries(counts)) {
    if (count > bestCount) {
      bestCount = count;
      bestKey = k;
    }
  }
  return bestKey;
}

export function resolveSubmissionTargetList(
  category?: string,
  hasTopics?: boolean,
  topics?: TopicId[],
): string {
  const normalized = category?.trim().toLowerCase();
  if (normalized === 'verified-education') {
    return 'Verified Education & Science';
  }
  if (normalized === 'verified-creators') {
    return 'Verified Creators';
  }
  if (normalized === 'topic-only' || normalized === 'topic-match') {
    return 'Channel Topics';
  }
  if (normalized === 'verified-independent') {
    if (topics?.includes('education') || topics?.includes('science')) {
      return 'Verified Education & Science';
    }
    return 'Verified Creators';
  }
  if (
    normalized === 'ai-synthetic' ||
    normalized === 'synthetic-mass-upload' ||
    normalized === 'content-farm' ||
    normalized === 'reupload-compilation' ||
    normalized === 'scam' ||
    normalized === 'fake-news' ||
    normalized === 'disclosure-detected'
  ) {
    return 'Community Watchlist & Disputed Claims';
  }
  if (hasTopics) {
    return 'Channel Topics';
  }
  return 'Channel Topics';
}

export function buildGitHubSubmissionUrl(
  baseSubmissionUrl: string,
  ref: ChannelRef,
  options?: {
    topics?: TopicId[];
    yppSignals?: Array<ObservableSignalId | string>;
    rawYouTubeCategory?: string;
    category?: string;
    targetList?: string;
    note?: string;
    template?: 'channel-entry.yml' | 'correction.yml' | 'appeal.yml';
  },
): string | undefined {
  const safeBase = sanitizeHttpUrl(baseSubmissionUrl);
  if (!safeBase) return undefined;

  try {
    const url = new URL(safeBase);
    if (options?.template) {
      url.searchParams.set('template', options.template);
    }

    const cid = normalizeChannelId(ref.channelId);
    if (cid) {
      url.searchParams.set('channel_id', cid);
    }

    const normHandle = normalizeHandle(ref.handle);
    let displayHandle: string | undefined;
    if (normHandle) {
      const rawTrimmed = ref.handle?.trim() ?? '';
      const rawStripped = rawTrimmed.startsWith('@') ? rawTrimmed.slice(1) : rawTrimmed;
      displayHandle =
        rawStripped && rawStripped.toLowerCase() === normHandle
          ? `@${rawStripped}`
          : `@${normHandle}`;
      url.searchParams.set('channel_handle', displayHandle);
    }

    const cleanChannelName = ref.channelName?.trim().slice(0, 120);
    if (cleanChannelName) {
      url.searchParams.set('channel_name', cleanChannelName);
    }

    const effectiveTemplate = options?.template ?? (url.searchParams.get('template') || undefined);
    const titlePrefix =
      effectiveTemplate === 'appeal.yml'
        ? '[Appeal]'
        : effectiveTemplate === 'correction.yml'
          ? '[Correction]'
          : '[Entry]';
    const titleSubject =
      cleanChannelName &&
      displayHandle &&
      cleanChannelName.toLowerCase() !== displayHandle.toLowerCase()
        ? `${cleanChannelName} (${displayHandle})`
        : cleanChannelName || displayHandle || cid;
    if (titleSubject) {
      url.searchParams.set('title', `${titlePrefix} ${titleSubject}`.slice(0, 120));
    }

    const vid = extractVideoId(ref.videoId);
    if (vid) {
      url.searchParams.set('evidence_url', `https://www.youtube.com/watch?v=${vid}`);
    } else if (cid) {
      url.searchParams.set('evidence_url', `https://www.youtube.com/channel/${cid}`);
    } else if (displayHandle) {
      url.searchParams.set('evidence_url', `https://www.youtube.com/${displayHandle}`);
    }

    const validTopics = (options?.topics ?? [])
      .map((t) => normalizeTopicId(t))
      .filter((t): t is TopicId => Boolean(t));
    const uniqueTopics = Array.from(new Set(validTopics));

    if (uniqueTopics.length > 0) {
      url.searchParams.set('topics', uniqueTopics.join(', '));
    } else if (options?.rawYouTubeCategory) {
      const mapped = mapYouTubeCategoryToTopic(options.rawYouTubeCategory);
      if (mapped) {
        url.searchParams.set('topics', mapped);
      }
    }

    const validSignals = (options?.yppSignals ?? [])
      .map((s) => normalizeObservableSignal(s))
      .filter((s): s is ObservableSignalId => Boolean(s));
    const uniqueSignals = Array.from(new Set(validSignals));
    if (uniqueSignals.length > 0) {
      url.searchParams.set('signals', uniqueSignals.join(', '));
    }

    if (options?.category?.trim()) {
      url.searchParams.set('category', options.category.trim().slice(0, 64));
    }

    if (options?.targetList?.trim()) {
      url.searchParams.set('target_list', options.targetList.trim());
    }

    if (options?.note?.trim()) {
      url.searchParams.set('note', options.note.trim().slice(0, 220));
    }

    return url.toString();
  } catch {
    return undefined;
  }
}
