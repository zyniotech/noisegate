import { describe, expect, it } from 'vitest';
import { getCategoryMeta, SELECTABLE_CATEGORIES } from '../categories';
import {
  buildGitHubSubmissionUrl,
  formatMonetizationSummary,
  hasObservedYppSignals,
  mapYouTubeCategoryToTopic,
  normalizeObservableSignal,
  normalizeTopicId,
  normalizeYppSignal,
  resolveSubmissionTargetList,
  TOPIC_LIST,
  TOPICS,
  YPP_SIGNAL_LABELS,
} from '../taxonomy';

describe('taxonomy, monetization formatting & GitHub deep-links', () => {
  it('exposes all 22 clean YouTube topic filters', () => {
    expect(TOPIC_LIST).toHaveLength(22);
    expect(TOPICS.technology.label).toBe('Tech');
    expect(TOPICS['programming-ai'].label).toBe('Programming & AI');
    expect(TOPICS['finance-business'].label).toBe('Finance & Business');
    expect(TOPICS['finance-business'].shortLabel).toBe('Finance');
    expect(TOPICS.sports.shortLabel).toBe('Sports');
    expect(TOPICS['lifestyle-vlogs'].shortLabel).toBe('Lifestyle');
    expect(normalizeTopicId('programming-ai')).toBe('programming-ai');
    expect(normalizeTopicId('movies-tv')).toBe('movies-tv');
    expect(normalizeTopicId('food-cooking')).toBe('food-cooking');
    expect(normalizeTopicId('travel-outdoors')).toBe('travel-outdoors');
    expect(normalizeTopicId('diy-crafts')).toBe('diy-crafts');
  });

  it('maps English and German YouTube categories to neutral topic IDs', () => {
    expect(mapYouTubeCategoryToTopic('Science & Technology')).toBe('science');
    expect(mapYouTubeCategoryToTopic('Wissenschaft & Technik')).toBe('science');
    expect(mapYouTubeCategoryToTopic('Gaming')).toBe('gaming');
    expect(mapYouTubeCategoryToTopic('Entertainment')).toBe('entertainment');
    expect(mapYouTubeCategoryToTopic('Unterhaltung')).toBe('entertainment');
    expect(mapYouTubeCategoryToTopic('Film & Animation')).toBe('movies-tv');
    expect(mapYouTubeCategoryToTopic('Film & Fernsehen')).toBe('movies-tv');
    expect(mapYouTubeCategoryToTopic('Comedy')).toBe('comedy');
    expect(mapYouTubeCategoryToTopic('Komödie')).toBe('comedy');
    expect(mapYouTubeCategoryToTopic('Autos & Vehicles')).toBe('automotive');
    expect(mapYouTubeCategoryToTopic('Autos & Fahrzeuge')).toBe('automotive');
    expect(mapYouTubeCategoryToTopic('Travel & Events')).toBe('travel-outdoors');
    expect(mapYouTubeCategoryToTopic('Reisen & Events')).toBe('travel-outdoors');
    expect(mapYouTubeCategoryToTopic('Howto & Style')).toBe('diy-crafts');
    expect(mapYouTubeCategoryToTopic('Praktische Tipps & Styling')).toBe('diy-crafts');
    expect(mapYouTubeCategoryToTopic('People & Blogs')).toBe('lifestyle-vlogs');
    expect(mapYouTubeCategoryToTopic('Menschen & Blogs')).toBe('lifestyle-vlogs');
  });

  it('resolves submission target list labels cleanly', () => {
    expect(resolveSubmissionTargetList('verified-creators')).toBe(
      'Verified Creators',
    );
    expect(resolveSubmissionTargetList('verified-education')).toBe(
      'Verified Education & Science',
    );
    expect(resolveSubmissionTargetList('topic-match')).toBe(
      'Channel Topics',
    );
    expect(resolveSubmissionTargetList('verified-independent')).toBe(
      'Verified Creators',
    );
    expect(resolveSubmissionTargetList('verified-independent', true, ['gaming'])).toBe(
      'Verified Creators',
    );
    expect(resolveSubmissionTargetList('verified-independent', true, ['education'])).toBe(
      'Verified Education & Science',
    );
    expect(resolveSubmissionTargetList('verified-independent', true, ['science'])).toBe(
      'Verified Education & Science',
    );
    expect(resolveSubmissionTargetList('disclosure-detected')).toBe(
      'Community Watchlist & Disputed Claims',
    );
    expect(resolveSubmissionTargetList('ai-synthetic')).toBe(
      'Community Watchlist & Disputed Claims',
    );
    expect(resolveSubmissionTargetList('synthetic-mass-upload')).toBe(
      'Community Watchlist & Disputed Claims',
    );
    expect(resolveSubmissionTargetList('content-farm')).toBe(
      'Community Watchlist & Disputed Claims',
    );
    expect(resolveSubmissionTargetList('reupload-compilation')).toBe(
      'Community Watchlist & Disputed Claims',
    );
    expect(resolveSubmissionTargetList('scam')).toBe(
      'Community Watchlist & Disputed Claims',
    );
    expect(resolveSubmissionTargetList('fake-news')).toBe(
      'Community Watchlist & Disputed Claims',
    );
    expect(resolveSubmissionTargetList('paid-promotion')).toBe(
      'Channel Topics',
    );
    expect(resolveSubmissionTargetList('custom', true)).toBe(
      'Channel Topics',
    );
    expect(resolveSubmissionTargetList(undefined, false)).toBe(
      'Channel Topics',
    );
  });

  it('normalizes ypp-partner alongside concrete YPP signals', () => {
    expect(YPP_SIGNAL_LABELS['ypp-partner']).toBe('Partner (Monetized)');
    expect(normalizeYppSignal('ypp-partner')).toBe('ypp-partner');
    expect(normalizeYppSignal(' YPP-MEMBERSHIPS ')).toBe('ypp-memberships');
    expect(normalizeObservableSignal('ypp-partner')).toBe('ypp-partner');
    expect(hasObservedYppSignals([])).toBe(false);
    expect(hasObservedYppSignals(undefined)).toBe(false);
    expect(hasObservedYppSignals(['ypp-partner'])).toBe(true);
    expect(hasObservedYppSignals(['ypp-memberships'])).toBe(true);
  });

  it('formats monetization status simply as Monetized, Not Monetized, Not Verified, or Unchecked', () => {
    expect(formatMonetizationSummary([], false)).toBe('Unchecked');
    expect(formatMonetizationSummary([], true)).toBe('Not Verified');
    expect(formatMonetizationSummary([], false, 'unknown')).toBe('Unchecked');
    expect(formatMonetizationSummary([], true, 'unknown')).toBe('Not Verified');
    expect(formatMonetizationSummary([], true, 'not-monetized')).toBe('Not Monetized');
    expect(formatMonetizationSummary([], true, 'monetized')).toBe('Monetized');
    expect(formatMonetizationSummary(['ypp-partner'], true)).toBe('Monetized');
    expect(formatMonetizationSummary(['ypp-memberships', 'ypp-super-thanks'], true)).toBe(
      'Monetized',
    );
    expect(
      formatMonetizationSummary(['ypp-partner', 'ypp-super-thanks', 'ypp-memberships'], true),
    ).toBe('Monetized');
    expect(
      formatMonetizationSummary(['ypp-memberships', 'ypp-memberships', 'ypp-shopping'], true),
    ).toBe('Monetized');
  });

  it('builds valid prefilled GitHub Issue submission URLs including target_list', () => {
    const url = buildGitHubSubmissionUrl(
      'https://github.com/zyniotech/noisegate-lists/issues/new?template=channel-entry.yml',
      {
        channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
        handle: 'GoogleDevelopers',
        channelName: 'Google for Developers',
        videoId: 'dQw4w9WgXcQ',
      },
      {
        topics: ['technology', 'programming-ai'],
        yppSignals: ['ypp-partner', 'ypp-memberships'],
        targetList: resolveSubmissionTargetList('verified-independent'),
      },
    );

    expect(url).toBeDefined();
    const parsed = new URL(url!);
    expect(parsed.searchParams.get('title')).toBe('[Entry] Google for Developers (@GoogleDevelopers)');
    expect(parsed.searchParams.get('channel_id')).toBe('UC_x5XG1OV2P6uZZ5FSM9Ttw');
    expect(parsed.searchParams.get('channel_handle')).toBe('@GoogleDevelopers');
    expect(parsed.searchParams.get('topics')).toBe('technology, programming-ai');
    expect(parsed.searchParams.get('signals')).toBe('ypp-partner, ypp-memberships');
    expect(parsed.searchParams.get('target_list')).toBe(
      'Verified Creators',
    );
  });

  it('supports appeal.yml template generation for fixed lists', () => {
    const url = buildGitHubSubmissionUrl(
      'https://github.com/zyniotech/noisegate-lists/issues/new?template=correction.yml',
      {
        channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
        handle: 'GoogleDevelopers',
      },
      {
        topics: ['education'],
        yppSignals: ['ypp-partner'],
        template: 'appeal.yml',
      },
    );
    expect(url).toBeDefined();
    const parsed = new URL(url!);
    expect(parsed.searchParams.get('template')).toBe('appeal.yml');
    expect(parsed.searchParams.get('title')).toBe('[Appeal] @GoogleDevelopers');
    expect(parsed.searchParams.get('channel_id')).toBe('UC_x5XG1OV2P6uZZ5FSM9Ttw');
    expect(parsed.searchParams.get('topics')).toBe('education');
    expect(parsed.searchParams.get('signals')).toBe('ypp-partner');
  });

  it('overwrites wrong template params, uses handle evidence fallback, and maps raw categories cleanly', () => {
    const url = buildGitHubSubmissionUrl(
      'https://github.com/zyniotech/noisegate-lists/issues/new?template=correction.yml',
      {
        handle: 'mkbhd',
        channelName: 'Marques Brownlee',
      },
      {
        rawYouTubeCategory: 'Wissenschaft & Technik',
        yppSignals: ['yt-paid-promotion', 'ypp-shopping'],
        template: 'channel-entry.yml',
      },
    );
    expect(url).toBeDefined();
    const parsed = new URL(url!);
    expect(parsed.searchParams.get('template')).toBe('channel-entry.yml');
    expect(parsed.searchParams.get('title')).toBe('[Entry] Marques Brownlee (@mkbhd)');
    expect(parsed.searchParams.get('evidence_url')).toBe('https://www.youtube.com/@mkbhd');
    expect(parsed.searchParams.get('topics')).toBe('science');
    expect(parsed.searchParams.get('signals')).toBe('yt-paid-promotion, ypp-shopping');
    expect(parsed.searchParams.get('target_list')).toBeNull();
  });

  it('includes Scam and Fake News categories in selectable categories', () => {
    const ids = SELECTABLE_CATEGORIES.map((c) => c.id);
    expect(ids).toContain('scam');
    expect(ids).toContain('fake-news');
    expect(getCategoryMeta('scam').shortLabel).toBe('Scam');
    expect(getCategoryMeta('fake-news').shortLabel).toBe('Fake News');
    expect(getCategoryMeta('scam').stance).toBe('negative');
    expect(getCategoryMeta('fake-news').stance).toBe('negative');
  });
});
