import { describe, expect, it } from 'vitest';
import { resolveDecision } from '../resolver';
import type {
  ChannelProfile,
  ListMatchSource,
  LocalRule,
  UserSettings,
} from '../types';

const BASE_SETTINGS: UserSettings = {
  enabled: true,
  theme: 'light',
  disclosureAction: 'label',
  propagateChannelDisclosure: true,
  paidPromotionAction: 'label',
  monetizedAction: 'pass',
  showMonetizationIndicator: true,
  showTopicIndicator: true,
  topicRules: {},
  autoRefreshHours: 24,
  showCardHoverButton: true,
  communitySubmissionRepo: 'zyniotech/noisegate-lists',
  hideShorts: false,
  redirectShortsToWatch: false,
};

const LIST_LABEL: ListMatchSource = {
  listId: 'warnlist',
  listName: 'Warnlist',
  action: 'label',
  category: 'ai-synthetic',
  topics: [],
  signals: [],
};

const LIST_HIDE: ListMatchSource = {
  listId: 'blocklist',
  listName: 'Blocklist',
  action: 'hide',
  category: 'content-farm',
  topics: [],
  signals: [],
};

describe('3-layer & topic/signal conflict resolver', () => {
  it('picks strictest action across multiple community lists (Hide > Dim > Label)', () => {
    const decision = resolveDecision({
      ref: { handle: 'supercatleague' },
      settings: BASE_SETTINGS,
      listMatches: [LIST_LABEL, LIST_HIDE],
    });

    expect(decision.action).toBe('hide');
    expect(decision.origin).toBe('list');
    expect(decision.sourceName).toBe('Blocklist (+1)');
    expect(decision.listMatches).toHaveLength(2);
  });

  it('allows local Trust/Allow rule to override community lists and topic filters', () => {
    const localAllow: LocalRule = {
      id: '@supercatleague',
      handle: 'supercatleague',
      action: 'allow',
      category: 'verified-independent',
      createdAt: '2026-11-23T00:00:00Z',
      updatedAt: '2026-11-23T00:00:00Z',
    };

    const profile: ChannelProfile = {
      channelKey: '@supercatleague',
      observedYouTubeCategories: { Gaming: 2 },
      observedTopics: ['gaming'],
      yppSignals: ['ypp-memberships'],
      monetizationInspected: true,
      paidPromotionVideoIds: [],
      lastObservedAt: '2026-11-23T00:00:00Z',
    };

    const decision = resolveDecision({
      ref: { handle: 'supercatleague' },
      settings: { ...BASE_SETTINGS, topicRules: { gaming: 'hide' } },
      localRule: localAllow,
      listMatches: [LIST_HIDE],
      channelProfile: profile,
    });

    expect(decision.action).toBe('allow');
    expect(decision.origin).toBe('local');
    expect(decision.overrodeListCount).toBe(1);
    expect(decision.topics).toEqual(['gaming']);
    expect(decision.observedYppSignals).toEqual(['ypp-memberships']);
  });

  it('applies user-configured Topic Rule Matrix without framing', () => {
    const profile: ChannelProfile = {
      channelKey: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
      observedYouTubeCategories: { Gaming: 4 },
      observedTopics: ['gaming'],
      yppSignals: [],
      monetizationInspected: true,
      paidPromotionVideoIds: [],
      lastObservedAt: '2026-11-23T00:00:00Z',
    };

    const decision = resolveDecision({
      ref: { channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw' },
      settings: {
        ...BASE_SETTINGS,
        topicRules: { gaming: 'dim', science: 'pass' },
      },
      listMatches: [],
      channelProfile: profile,
    });

    expect(decision.action).toBe('dim');
    expect(decision.origin).toBe('topic');
    expect(decision.matchedTopic).toBe('gaming');
    expect(decision.primaryLabel).toBe('Gaming');
  });

  it('keeps observed YPP monetization neutral (action=none) by default, while surfacing metadata', () => {
    const profile: ChannelProfile = {
      channelKey: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
      observedYouTubeCategories: { 'Science & Technology': 1 },
      observedTopics: ['science'],
      yppSignals: ['ypp-memberships', 'ypp-super-thanks'],
      monetizationInspected: true,
      paidPromotionVideoIds: [],
      lastObservedAt: '2026-11-23T00:00:00Z',
    };

    const decision = resolveDecision({
      ref: { channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw' },
      settings: BASE_SETTINGS,
      listMatches: [],
      channelProfile: profile,
    });

    expect(decision.action).toBe('none');
    expect(decision.monetizationInspected).toBe(true);
    expect(decision.observedYppSignals).toEqual(['ypp-memberships', 'ypp-super-thanks']);
  });

  it('supports ypp-partner signal neutrally by default and applies monetizedAction when enabled', () => {
    const profile: ChannelProfile = {
      channelKey: 'UCHenwyTestChannel00000001',
      observedYouTubeCategories: { Gaming: 2 },
      observedTopics: ['gaming'],
      yppSignals: ['ypp-partner'],
      monetizationInspected: true,
      paidPromotionVideoIds: [],
      lastObservedAt: '2026-11-23T00:00:00Z',
    };

    const neutral = resolveDecision({
      ref: { channelId: 'UCHenwyTestChannel00000001', handle: 'henwy' },
      settings: BASE_SETTINGS,
      listMatches: [],
      channelProfile: profile,
    });
    expect(neutral.action).toBe('none');
    expect(neutral.observedYppSignals).toEqual(['ypp-partner']);

    const labeled = resolveDecision({
      ref: { channelId: 'UCHenwyTestChannel00000001', handle: 'henwy' },
      settings: { ...BASE_SETTINGS, monetizedAction: 'label' },
      listMatches: [],
      channelProfile: profile,
    });
    expect(labeled.action).toBe('label');
    expect(labeled.origin).toBe('signal');
    expect(labeled.category).toBe('ypp-monetized');
    expect(labeled.primaryLabel).toBe('Monetized');
    expect(labeled.sourceName).toBe('YouTube Monetization');
    expect(labeled.monetizationStatus).toBe('monetized');
  });

  it('labels or dims Paid Promotion when present on the video', () => {
    const profile: ChannelProfile = {
      channelKey: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
      observedYouTubeCategories: {},
      observedTopics: [],
      yppSignals: [],
      monetizationInspected: true,
      paidPromotionVideoIds: ['dQw4w9WgXcQ'],
      lastObservedAt: '2026-11-23T00:00:00Z',
    };

    const decision = resolveDecision({
      ref: { videoId: 'dQw4w9WgXcQ', channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw' },
      settings: { ...BASE_SETTINGS, paidPromotionAction: 'label' },
      listMatches: [],
      channelProfile: profile,
    });

    expect(decision.action).toBe('label');
    expect(decision.origin).toBe('signal');
    expect(decision.hasPaidPromotion).toBe(true);
  });

  it('applies Layer 1 official YouTube disclosure when no stricter rule matches', () => {
    const decision = resolveDecision({
      ref: { videoId: 'dQw4w9WgXcQ', channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw' },
      settings: { ...BASE_SETTINGS, disclosureAction: 'dim' },
      listMatches: [],
      videoDisclosure: {
        videoId: 'dQw4w9WgXcQ',
        channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
        detectedAt: '2026-11-23T00:00:00Z',
        source: 'watch-data',
      },
    });

    expect(decision.action).toBe('dim');
    expect(decision.origin).toBe('disclosure');
    expect(decision.hasOfficialDisclosure).toBe(true);
  });

  it('returns none when extension is globally paused', () => {
    const decision = resolveDecision({
      ref: { handle: 'supercatleague' },
      settings: { ...BASE_SETTINGS, enabled: false },
      listMatches: [LIST_HIDE],
    });

    expect(decision.action).toBe('none');
  });

  it('lets metadata-only (pass) topic directories feed topics and signals without flagging', () => {
    const topicDirectoryMatch: ListMatchSource = {
      listId: 'open-channel-topics',
      listName: 'Open Channel Directory',
      action: 'pass',
      category: 'topic-match',
      topics: ['science', 'education'],
      signals: ['ypp-memberships'],
    };

    const neutral = resolveDecision({
      ref: { channelId: 'UCYO_jab_esuFRV4b17AJtAw' },
      settings: BASE_SETTINGS,
      listMatches: [topicDirectoryMatch],
    });
    expect(neutral.action).toBe('none');
    expect(neutral.topics).toEqual(['science', 'education']);
    expect(neutral.observedYppSignals).toEqual(['ypp-memberships']);

    const dimmedByTopic = resolveDecision({
      ref: { channelId: 'UCYO_jab_esuFRV4b17AJtAw' },
      settings: { ...BASE_SETTINGS, topicRules: { science: 'dim' } },
      listMatches: [topicDirectoryMatch],
    });
    expect(dimmedByTopic.action).toBe('dim');
    expect(dimmedByTopic.origin).toBe('topic');
  });

  it('keeps Paid Promotion strictly scoped to the sponsored video ID', () => {
    const profile: ChannelProfile = {
      channelKey: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
      observedYouTubeCategories: {},
      observedTopics: [],
      yppSignals: [],
      monetizationInspected: true,
      paidPromotionVideoIds: ['dQw4w9WgXcQ'],
      lastObservedAt: '2026-11-23T00:00:00Z',
    };

    const otherVideo = resolveDecision({
      ref: { videoId: '9bZkp7q19f0', channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw' },
      settings: { ...BASE_SETTINGS, paidPromotionAction: 'label' },
      listMatches: [],
      channelProfile: profile,
    });

    expect(otherVideo.action).toBe('none');
    expect(otherVideo.hasPaidPromotion).toBe(false);
  });

  it('guards against Object.prototype keys in local rules and topic maps', () => {
    const profile: ChannelProfile = {
      channelKey: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
      observedYouTubeCategories: {},
      observedTopics: ['constructor' as unknown as 'science'],
      yppSignals: [],
      monetizationInspected: false,
      paidPromotionVideoIds: [],
      lastObservedAt: '2026-11-23T00:00:00Z',
    };

    const decision = resolveDecision({
      ref: { handle: 'constructor', channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw' },
      settings: BASE_SETTINGS,
      listMatches: [],
      channelProfile: profile,
    });
    expect(decision.action).toBe('none');
    expect(decision.monetizationStatus).toBe('unknown');
  });

  it('computes monetizationStatus as monetized, not-monetized, or unknown and triggers monetizedAction', () => {
    const monetizedProfile: ChannelProfile = {
      channelKey: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
      observedYouTubeCategories: {},
      observedTopics: [],
      yppSignals: [],
      monetizationInspected: true,
      monetizationStatus: 'monetized',
      paidPromotionVideoIds: [],
      lastObservedAt: '2026-12-07T00:00:00Z',
    };

    const monetizedDecision = resolveDecision({
      ref: { channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw' },
      settings: { ...BASE_SETTINGS, monetizedAction: 'dim' },
      listMatches: [],
      channelProfile: monetizedProfile,
    });
    expect(monetizedDecision.monetizationStatus).toBe('monetized');
    expect(monetizedDecision.action).toBe('dim');
    expect(monetizedDecision.origin).toBe('signal');
    expect(monetizedDecision.primaryLabel).toBe('Monetized');
    expect(monetizedDecision.sourceName).toBe('YouTube Monetization');

    const notMonetizedProfile: ChannelProfile = {
      channelKey: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
      observedYouTubeCategories: {},
      observedTopics: [],
      yppSignals: [],
      monetizationInspected: true,
      monetizationStatus: 'not-monetized',
      paidPromotionVideoIds: [],
      lastObservedAt: '2026-12-07T00:00:00Z',
    };

    const notMonetizedDecision = resolveDecision({
      ref: { channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw' },
      settings: { ...BASE_SETTINGS, monetizedAction: 'label' },
      listMatches: [],
      channelProfile: notMonetizedProfile,
    });
    expect(notMonetizedDecision.monetizationStatus).toBe('not-monetized');
    expect(notMonetizedDecision.action).toBe('none');

    const unknownDecision = resolveDecision({
      ref: { channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw' },
      settings: { ...BASE_SETTINGS, monetizedAction: 'label' },
      listMatches: [],
    });
    expect(unknownDecision.monetizationStatus).toBe('unknown');
    expect(unknownDecision.action).toBe('none');
  });
});
