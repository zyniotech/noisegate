import {
  extractVideoId,
  normalizeChannelId,
  normalizeHandle,
} from './normalize';
import { normalizeObservableSignal, normalizeTopicId } from './taxonomy';
import type {
  ChannelRef,
  FilterListChannelEntry,
  FilterListV2,
  LocalRule,
  ObservableSignalId,
  TopicId,
} from './types';

export type ListExportMode = 'positive' | 'negative' | 'all';
export type ListExportFormat = 'json-v2' | 'plaintext-aislist';

function buildEvidenceUrl(ref: ChannelRef): string | undefined {
  const vid = extractVideoId(ref.videoId);
  if (vid) return `https://www.youtube.com/watch?v=${vid}`;
  const cid = normalizeChannelId(ref.channelId);
  if (cid) return `https://www.youtube.com/channel/${cid}`;
  const handle = normalizeHandle(ref.handle);
  if (handle) return `https://www.youtube.com/@${handle}`;
  return undefined;
}

export function buildChannelSnippetJsonV2(
  ref: ChannelRef,
  options?: {
    stance?: 'positive' | 'negative';
    category?: string;
    topics?: TopicId[];
    signals?: Array<ObservableSignalId | string>;
    note?: string;
  },
): string {
  const cid = normalizeChannelId(ref.channelId);
  const handle = normalizeHandle(ref.handle);
  const stance = options?.stance ?? 'negative';
  const defaultCategory =
    stance === 'positive' ? 'verified-independent' : 'ai-synthetic';
  const category = options?.category?.trim() || defaultCategory;

  const topics = Array.from(
    new Set(
      (options?.topics ?? [])
        .map((t) => normalizeTopicId(t))
        .filter((t): t is TopicId => Boolean(t)),
    ),
  );

  const signals = Array.from(
    new Set(
      (options?.signals ?? [])
        .map((s) => normalizeObservableSignal(s))
        .filter((s): s is ObservableSignalId => Boolean(s)),
    ),
  );

  const entry: FilterListChannelEntry = {
    category,
    ...(topics.length > 0 ? { topics } : {}),
    ...(signals.length > 0 ? { signals } : {}),
    ...(options?.note?.trim() ? { note: options.note.trim().slice(0, 280) } : {}),
    ...(buildEvidenceUrl(ref) ? { evidenceUrl: buildEvidenceUrl(ref) } : {}),
  };

  if (cid) {
    return JSON.stringify({ channels: { [cid]: entry } }, null, 2);
  }
  if (handle) {
    return JSON.stringify({ handles: { [`@${handle}`]: entry } }, null, 2);
  }
  return JSON.stringify({ channels: { UCxxxxxxxxxxxxxxxxxxxxxx: entry } }, null, 2);
}

export function buildChannelPlaintextLine(ref: ChannelRef): string {
  const cid = normalizeChannelId(ref.channelId);
  const handle = normalizeHandle(ref.handle);
  if (cid && handle) {
    return `${cid} ! @${handle}`;
  }
  if (cid) return cid;
  if (handle) return `@${handle}`;
  return '';
}

export function filterRulesForExport(
  rules: LocalRule[],
  mode: ListExportMode,
): LocalRule[] {
  return rules.filter((r) => {
    if (mode === 'positive') return r.action === 'allow';
    if (mode === 'negative') {
      return r.action === 'label' || r.action === 'dim' || r.action === 'hide';
    }
    return true;
  });
}

export function exportLocalRulesAsFilterList(
  rules: LocalRule[],
  options: {
    mode: ListExportMode;
    format: ListExportFormat;
    name?: string;
    description?: string;
  },
): { content: string; count: number; filename: string } {
  const filtered = filterRulesForExport(rules, options.mode);
  const stamp = new Date().toISOString().slice(0, 10);
  const defaultTitle =
    options.mode === 'positive'
      ? 'NoiseGate Community Trusted Creators'
      : options.mode === 'negative'
        ? 'NoiseGate Community Channel Filter List'
        : 'NoiseGate Community Curated Channels';
  const name = options.name?.trim() || defaultTitle;
  const description =
    options.description?.trim() ||
    (options.mode === 'positive'
      ? 'Curated positive list of trusted and independent YouTube creators.'
      : 'Curated YouTube channel list exported from NoiseGate local rules.');

  if (options.format === 'plaintext-aislist') {
    const lines = [
      `! Title: ${name}`,
      `! Description: ${description}`,
      `! Last Modified: ${stamp}`,
      `! Entries: ${filtered.length}`,
    ];
    for (const r of filtered) {
      const cid = normalizeChannelId(r.channelId ?? r.id);
      const handle = normalizeHandle(r.handle ?? r.id);
      if (cid) {
        lines.push(cid);
      } else if (handle) {
        lines.push(`@${handle}`);
      }
    }
    return {
      content: `${lines.join('\n')}\n`,
      count: filtered.length,
      filename: `noisegate-${options.mode}-list-${stamp}.txt`,
    };
  }

  const channels: Record<string, FilterListChannelEntry> = {};
  const handles: Record<string, FilterListChannelEntry> = {};

  for (const r of filtered) {
    const cid = normalizeChannelId(r.channelId ?? r.id);
    const handle = normalizeHandle(r.handle ?? r.id);
    const entry: FilterListChannelEntry = {
      category: r.category,
      ...(r.topics && r.topics.length > 0 ? { topics: r.topics } : {}),
      ...(r.note ? { note: r.note } : {}),
      evidenceUrl: cid
        ? `https://www.youtube.com/channel/${cid}`
        : handle
          ? `https://www.youtube.com/@${handle}`
          : undefined,
    };
    if (cid) {
      channels[cid] = entry;
    } else if (handle) {
      handles[`@${handle}`] = entry;
    }
  }

  const listObj: FilterListV2 = {
    schemaVersion: 2,
    listId: `noisegate-${options.mode}-${stamp}`,
    name,
    description,
    license: 'CC0-1.0',
    updatedAt: new Date().toISOString(),
    ...(Object.keys(channels).length > 0 ? { channels } : {}),
    ...(Object.keys(handles).length > 0 ? { handles } : {}),
  };

  return {
    content: JSON.stringify(listObj, null, 2),
    count: filtered.length,
    filename: `noisegate-${options.mode}-list-${stamp}.json`,
  };
}
