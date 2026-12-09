import { describe, expect, it } from 'vitest';
import {
  buildChannelSnippetJsonV2,
  exportLocalRulesAsFilterList,
} from '../list-export';
import { parseJsonFilterList } from '../schema';
import type { LocalRule } from '../types';

const SAMPLE_RULES: LocalRule[] = [
  {
    id: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
    channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
    handle: 'googledevelopers',
    action: 'allow',
    category: 'verified-independent',
    topics: ['technology', 'education'],
    note: 'Official developer channel',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: '@supercatleague',
    handle: 'supercatleague',
    action: 'hide',
    category: 'ai-synthetic',
    note: 'Synthetic clips',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
];

describe('community list contribution and export helpers', () => {
  it('builds positive and negative JSON v2 channel snippets', () => {
    const pos = JSON.parse(
      buildChannelSnippetJsonV2(
        { channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw', videoId: 'K5Oe80hwAkU' },
        { stance: 'positive', topics: ['science'], note: 'Verified human creator' },
      ),
    );
    expect(pos.channels.UC_x5XG1OV2P6uZZ5FSM9Ttw.category).toBe('verified-independent');
    expect(pos.channels.UC_x5XG1OV2P6uZZ5FSM9Ttw.topics).toEqual(['science']);
    expect(pos.channels.UC_x5XG1OV2P6uZZ5FSM9Ttw.evidenceUrl).toBe(
      'https://www.youtube.com/watch?v=K5Oe80hwAkU',
    );

    const neg = JSON.parse(
      buildChannelSnippetJsonV2(
        { handle: 'slopchannel' },
        { stance: 'negative', category: 'content-farm' },
      ),
    );
    expect(neg.handles['@slopchannel'].category).toBe('content-farm');
  });

  it('exports positive and negative local rules into valid JSON v2 and plaintext filter lists', () => {
    const posExport = exportLocalRulesAsFilterList(SAMPLE_RULES, {
      mode: 'positive',
      format: 'json-v2',
      name: 'Trusted Tech Creators',
    });
    expect(posExport.count).toBe(1);
    const parsed = parseJsonFilterList(JSON.parse(posExport.content));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.list.entries).toHaveLength(1);
      expect(parsed.list.entries[0]?.category).toBe('verified-independent');
    }

    const negPlain = exportLocalRulesAsFilterList(SAMPLE_RULES, {
      mode: 'negative',
      format: 'plaintext-aislist',
      name: 'My Blocklist',
    });
    expect(negPlain.count).toBe(1);
    expect(negPlain.content).toContain('! Title: My Blocklist');
    expect(negPlain.content).toContain('@supercatleague');
    expect(negPlain.content).not.toContain('UC_x5XG1OV2P6uZZ5FSM9Ttw');
  });
});
