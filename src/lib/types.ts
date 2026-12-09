export type FilterAction = 'label' | 'dim' | 'hide';

export type LocalRuleAction = FilterAction | 'allow';

export type TopicRuleAction = 'pass' | FilterAction;

export type ThemeMode = 'light' | 'dark' | 'system';

export type MonetizationStatus = 'monetized' | 'not-monetized' | 'unknown';

export type TopicId =
  | 'science'
  | 'technology'
  | 'programming-ai'
  | 'education'
  | 'documentary'
  | 'history'
  | 'podcasts'
  | 'news-politics'
  | 'finance-business'
  | 'entertainment'
  | 'movies-tv'
  | 'comedy'
  | 'gaming'
  | 'music'
  | 'art-design'
  | 'sports'
  | 'food-cooking'
  | 'travel-outdoors'
  | 'automotive'
  | 'lifestyle-vlogs'
  | 'diy-crafts'
  | 'kids-family';

export type YppSignalId =
  | 'ypp-partner'
  | 'ypp-memberships'
  | 'ypp-super-thanks'
  | 'ypp-super-chat'
  | 'ypp-shopping';

export type ObservableSignalId =
  | YppSignalId
  | 'yt-paid-promotion'
  | 'yt-synthetic-disclosure';

export type CategoryId =
  | 'ai-synthetic'
  | 'synthetic-mass-upload'
  | 'content-farm'
  | 'reupload-compilation'
  | 'scam'
  | 'fake-news'
  | 'verified-independent'
  | 'disclosure-detected'
  | 'paid-promotion'
  | 'ypp-monetized'
  | 'topic-match'
  | 'custom';

export interface ChannelRef {
  channelId?: string;
  handle?: string;
  channelName?: string;
  videoId?: string;
}

export interface LocalRule {
  id: string;
  channelId?: string;
  handle?: string;
  channelName?: string;
  action: LocalRuleAction;
  category: CategoryId;
  topics?: TopicId[];
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FilterListChannelEntry {
  category?: string;
  topics?: string[];
  signals?: string[];
  note?: string;
  evidenceUrl?: string;
}

export interface FilterListV1 {
  schemaVersion: 1;
  listId: string;
  name: string;
  description?: string;
  homepage?: string;
  submissionUrl?: string;
  removalUrl?: string;
  license?: string;
  updatedAt: string;
  channels?: Record<string, FilterListChannelEntry>;
  handles?: Record<string, FilterListChannelEntry>;
}

export interface FilterListV2 {
  schemaVersion: 2;
  listId: string;
  name: string;
  description?: string;
  homepage?: string;
  submissionUrl?: string;
  removalUrl?: string;
  license?: string;
  updatedAt: string;
  channels?: Record<string, FilterListChannelEntry>;
  handles?: Record<string, FilterListChannelEntry>;
}

export interface ParsedListEntry {
  keyType: 'channelId' | 'handle';
  key: string;
  category: string;
  topics: TopicId[];
  signals: string[];
  note?: string;
  evidenceUrl?: string;
}

export type FilterListFormat = 'json-v1' | 'json-v2' | 'plaintext-aislist';

export interface ParsedFilterList {
  format: FilterListFormat;
  listId: string;
  name: string;
  description?: string;
  homepage?: string;
  submissionUrl?: string;
  removalUrl?: string;
  license?: string;
  updatedAt: string;
  entries: ParsedListEntry[];
}

export interface SubscribedListMeta {
  id: string;
  name: string;
  description?: string;
  homepage?: string;
  submissionUrl?: string;
  removalUrl?: string;
  url: string;
  kind?: 'topics' | 'signals' | 'community';
  bundled?: boolean;
  enabled: boolean;
  defaultAction: TopicRuleAction;
  entryCount: number;
  format: FilterListFormat;
  etag?: string;
  lastFetchedAt?: string;
  sourceUpdatedAt?: string;
  lastError?: string;
}

export interface DisclosureRecord {
  videoId: string;
  channelId?: string;
  handle?: string;
  channelName?: string;
  detectedAt: string;
  source: 'watch-data' | 'watch-dom';
}

export interface ChannelDisclosureStats {
  channelKey: string;
  channelId?: string;
  handle?: string;
  channelName?: string;
  videoIds: string[];
  lastDetectedAt: string;
}

export interface ChannelProfile {
  channelKey: string;
  channelId?: string;
  handle?: string;
  channelName?: string;
  observedYouTubeCategories: Record<string, number>;
  observedTopics: TopicId[];
  manualTopics?: TopicId[];
  yppSignals: YppSignalId[];
  monetizationInspected: boolean;
  monetizationStatus?: MonetizationStatus;
  paidPromotionVideoIds: string[];
  lastObservedAt: string;
}

export interface UserSettings {
  enabled: boolean;
  theme: ThemeMode;
  disclosureAction: FilterAction;
  propagateChannelDisclosure: boolean;
  paidPromotionAction: TopicRuleAction;
  monetizedAction: TopicRuleAction;
  showMonetizationIndicator: boolean;
  showTopicIndicator: boolean;
  topicRules: Partial<Record<TopicId, TopicRuleAction>>;
  autoRefreshHours: number;
  showCardHoverButton: boolean;
  communitySubmissionRepo: string;
  hideShorts: boolean;
  redirectShortsToWatch: boolean;
}

export interface ListMatchSource {
  listId: string;
  listName: string;
  action: TopicRuleAction;
  category: string;
  topics: TopicId[];
  signals: string[];
  note?: string;
  evidenceUrl?: string;
  submissionUrl?: string;
  removalUrl?: string;
}

export interface ResolvedDecision {
  action: FilterAction | 'allow' | 'none';
  origin: 'local' | 'list' | 'disclosure' | 'topic' | 'signal' | 'none';
  category: string;
  primaryLabel: string;
  sourceName: string;
  note?: string;
  evidenceUrl?: string;
  listMatches: ListMatchSource[];
  hasOfficialDisclosure: boolean;
  disclosureVideoCount: number;
  overrodeListCount: number;
  topics: TopicId[];
  rawYouTubeCategory?: string;
  observedYppSignals: YppSignalId[];
  monetizationInspected: boolean;
  monetizationStatus: MonetizationStatus;
  hasPaidPromotion: boolean;
  matchedTopic?: TopicId;
}

export interface PageStats {
  url: string;
  scannedCards: number;
  labeledCount: number;
  dimmedCount: number;
  hiddenCount: number;
  hiddenShortsCount?: number;
  disclosureCount: number;
  trustedCount: number;
  revealHidden: boolean;
  updatedAt: number;
  visibleChannels: Array<{
    channelId?: string;
    handle?: string;
    channelName: string;
    decision: ResolvedDecision;
  }>;
}

export interface RegistryListEntry {
  id: string;
  name: string;
  description: string;
  url: string;
  homepage?: string;
  submissionUrl?: string;
  removalUrl?: string;
  defaultAction: TopicRuleAction;
  kind: 'topics' | 'signals' | 'community';
  maintainer: string;
  tier?: 'core' | 'advanced';
}

export interface PersonalExportV1 {
  schemaVersion: 1;
  exportedAt: string;
  app: 'NoiseGate';
  settings: UserSettings;
  localRules: LocalRule[];
  subscribedLists: Array<{
    id: string;
    name: string;
    url: string;
    enabled: boolean;
    defaultAction: TopicRuleAction;
    kind?: 'topics' | 'signals' | 'community';
    submissionUrl?: string;
    removalUrl?: string;
    bundled?: boolean;
  }>;
  manualChannelTopics?: Array<{
    channelKey: string;
    channelId?: string;
    handle?: string;
    channelName?: string;
    topics: TopicId[];
  }>;
}
