import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowsClockwise,
  ArrowSquareOut,
  CaretDown,
  Check,
  CheckCircle,
  CircleHalf,
  Copy,
  CurrencyCircleDollar,
  DownloadSimple,
  EyeSlash,
  FilmStrip,
  GitBranch,
  ListBullets,
  MagnifyingGlass,
  Plus,
  Prohibit,
  ShieldCheck,
  SlidersHorizontal,
  Sparkle,
  Tag,
  Trash,
  UploadSimple,
  Warning,
  WarningCircle,
} from '@phosphor-icons/react';
import { browser } from 'wxt/browser';
import { NoiseGateLogo } from '@/components/NoiseGateLogo';
import { TitaniumSelect, type TitaniumSelectOption } from '@/components/TitaniumSelect';
import { TitaniumSwitch } from '@/components/TitaniumSwitch';
import { getCategoryMeta, SELECTABLE_CATEGORIES } from '@/lib/categories';
import {
  buildChannelSnippetJsonV2,
  exportLocalRulesAsFilterList,
  type ListExportFormat,
  type ListExportMode,
} from '@/lib/list-export';
import type {
  RefreshListsOutcome,
  RegistrySnapshot,
  StateSnapshot,
} from '@/lib/messages';
import {
  formatHandle,
  isValidRepoSlug,
  normalizeChannelId,
  normalizeHandle,
  parseYouTubeChannelHref,
  sanitizePublicHttpsUrl,
} from '@/lib/normalize';
import { BUNDLED_REGISTRY_ENTRIES } from '@/lib/registry';
import {
  fetchSnapshot,
  formatRelativeTime,
  sendRuntimeMessage,
} from '@/lib/runtime-client';
import { BUNDLED_STARTER_LIST_ID } from '@/lib/starter-list';
import {
  buildGitHubSubmissionUrl,
  resolveSubmissionTargetList,
  TOPIC_LIST,
} from '@/lib/taxonomy';
import type {
  CategoryId,
  FilterAction,
  LocalRule,
  LocalRuleAction,
  PersonalExportV1,
  RegistryListEntry,
  SubscribedListMeta,
  ThemeMode,
  TopicId,
  TopicRuleAction,
} from '@/lib/types';

type TabKey = 'controls' | 'channels' | 'community';
type RuleStanceFilter = 'all' | 'positive' | 'negative';

const ACTION_OPTIONS: Array<TitaniumSelectOption<FilterAction>> = [
  { value: 'label', label: 'Label' },
  { value: 'dim', label: 'Dim' },
  { value: 'hide', label: 'Hide' },
];

const LIST_ACTION_OPTIONS: Array<TitaniumSelectOption<TopicRuleAction>> = [
  { value: 'pass', label: 'Pass' },
  { value: 'label', label: 'Label' },
  { value: 'dim', label: 'Dim' },
  { value: 'hide', label: 'Hide' },
];

const TOPIC_RULE_OPTIONS: Array<TitaniumSelectOption<TopicRuleAction>> = [
  { value: 'pass', label: 'Pass' },
  { value: 'label', label: 'Label' },
  { value: 'dim', label: 'Dim' },
  { value: 'hide', label: 'Hide' },
];

const LOCAL_RULE_ACTION_OPTIONS: Array<TitaniumSelectOption<LocalRuleAction>> = [
  { value: 'label', label: 'Label' },
  { value: 'dim', label: 'Dim' },
  { value: 'hide', label: 'Hide' },
  { value: 'allow', label: 'Trust' },
];

const CATEGORY_OPTIONS: Array<TitaniumSelectOption<CategoryId>> = SELECTABLE_CATEGORIES.map(
  (c) => ({ value: c.id as CategoryId, label: c.shortLabel }),
);

const AUTO_REFRESH_OPTIONS: Array<TitaniumSelectOption> = [
  { value: '6', label: 'Every 6 hours' },
  { value: '12', label: 'Every 12 hours' },
  { value: '24', label: 'Every 24 hours' },
  { value: '72', label: 'Every 3 days' },
  { value: '168', label: 'Weekly' },
];

const IMPORT_MODE_OPTIONS: Array<TitaniumSelectOption<'merge' | 'replace'>> = [
  { value: 'merge', label: 'Merge' },
  { value: 'replace', label: 'Replace' },
];

function buildDirectoryContributeUrl(entry: RegistryListEntry): string | undefined {
  const safeUrl = sanitizePublicHttpsUrl(entry.submissionUrl);
  if (!safeUrl) return undefined;
  try {
    const url = new URL(safeUrl);
    const isGitHubIssueTemplate =
      url.hostname.toLowerCase() === 'github.com' &&
      url.pathname.includes('/issues/new') &&
      url.searchParams.has('template');
    if (
      isGitHubIssueTemplate &&
      !url.searchParams.has('target_list') &&
      entry.name.trim()
    ) {
      url.searchParams.set('target_list', entry.name.trim());
    }
    return url.toString();
  } catch {
    return safeUrl;
  }
}

export default function App() {
  const [tab, setTab] = useState<TabKey>('controls');
  const [snapshot, setSnapshot] = useState<StateSnapshot | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [registry, setRegistry] = useState<RegistrySnapshot>({
    entries: BUNDLED_REGISTRY_ENTRIES,
    source: 'fallback',
  });
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [reloadingIndex, setReloadingIndex] = useState(false);
  const [showAdvancedDirectory, setShowAdvancedDirectory] = useState(false);

  const [listUrl, setListUrl] = useState('');
  const [listName, setListName] = useState('');
  const [listAction, setListAction] = useState<TopicRuleAction>('label');

  const [ruleSearch, setRuleSearch] = useState('');
  const [ruleFilter, setRuleFilter] = useState<RuleStanceFilter>('all');
  const [newRuleTarget, setNewRuleTarget] = useState('');
  const [newRuleAction, setNewRuleAction] = useState<LocalRuleAction>('label');
  const [newRuleCategory, setNewRuleCategory] = useState<CategoryId>('ai-synthetic');
  const [newRuleNote, setNewRuleNote] = useState('');

  const [repoInput, setRepoInput] = useState('');
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  const repoInitializedRef = useRef(false);
  const storageTimerRef = useRef<number | null>(null);

  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [exportListMode, setExportListMode] = useState<ListExportMode>('negative');
  const [exportListFormat, setExportListFormat] = useState<ListExportFormat>('json-v2');
  const [exportListTitle, setExportListTitle] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = useCallback((kind: 'ok' | 'error', text: string) => {
    setNotice({ kind, text });
  }, []);

  const reload = useCallback(async () => {
    try {
      const data = await fetchSnapshot(undefined, true);
      setSnapshot(data);
      setLoadFailed(false);
      if (!repoInitializedRef.current) {
        setRepoInput(data.settings.communitySubmissionRepo);
        repoInitializedRef.current = true;
      }
    } catch (err) {
      setLoadFailed(true);
      showNotice('error', err instanceof Error ? err.message : 'Failed to load state');
    }
  }, [showNotice]);

  const loadRegistry = useCallback(
    async (explicit = false) => {
      if (explicit) setReloadingIndex(true);
      try {
        const res = await sendRuntimeMessage<RegistrySnapshot>({ type: 'FETCH_REGISTRY' });
        setRegistry(res);
        if (explicit && res.source === 'fallback') {
          showNotice(
            'error',
            'Could not reach live community directory. Showing built-in index.',
          );
        } else if (explicit) {
          showNotice('ok', 'Community directory updated.');
        }
      } catch (err) {
        if (explicit) {
          showNotice(
            'error',
            err instanceof Error ? err.message : 'Could not reload community directory.',
          );
        }
      } finally {
        if (explicit) setReloadingIndex(false);
      }
    },
    [showNotice],
  );

  useEffect(() => {
    void reload();
    void loadRegistry(false);

    const handleStorageChange = () => {
      if (storageTimerRef.current !== null) {
        window.clearTimeout(storageTimerRef.current);
      }
      storageTimerRef.current = window.setTimeout(() => {
        storageTimerRef.current = null;
        void reload();
      }, 150);
    };

    browser.storage.onChanged.addListener(handleStorageChange);
    return () => {
      browser.storage.onChanged.removeListener(handleStorageChange);
      if (storageTimerRef.current !== null) {
        window.clearTimeout(storageTimerRef.current);
      }
    };
  }, [reload, loadRegistry]);

  const subscribedUrls = useMemo(
    () => new Set((snapshot?.subscribedLists ?? []).map((l) => l.url)),
    [snapshot?.subscribedLists],
  );

  const subscribedIds = useMemo(
    () => new Set((snapshot?.subscribedLists ?? []).map((l) => l.id)),
    [snapshot?.subscribedLists],
  );

  const coreDirectoryEntries = useMemo(
    () => registry.entries.filter((entry) => entry.tier !== 'advanced'),
    [registry.entries],
  );

  const advancedDirectoryEntries = useMemo(
    () => registry.entries.filter((entry) => entry.tier === 'advanced'),
    [registry.entries],
  );

  const renderDirectoryRow = (entry: RegistryListEntry) => {
    const alreadyAdded =
      subscribedUrls.has(entry.url) || subscribedIds.has(entry.id);
    const contributeUrl = buildDirectoryContributeUrl(entry);
    return (
      <div
        key={entry.id}
        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.03] transition-[background-color] duration-100"
      >
        <div className="min-w-0">
          <div className="text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
            {entry.name}
          </div>
          <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5">
            {entry.description}
          </div>
          <div className="text-[11.5px] text-[#86868B] dark:text-[#98989D] mt-1 flex flex-wrap items-center gap-x-3">
            <span>Maintainer: {entry.maintainer}</span>
            {contributeUrl && (
              <a
                href={contributeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0071E3] dark:text-[#0A84FF] hover:underline inline-flex items-center gap-1"
              >
                <GitBranch size={12} weight="regular" />
                <span>Contribute</span>
              </a>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={alreadyAdded || busy === `registry:${entry.url}`}
          onClick={() => handleSubscribeRegistry(entry)}
          className={`h-8 px-3.5 rounded-lg text-[12px] font-medium shrink-0 inline-flex items-center gap-1.5 transition-[background-color,transform] duration-120 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] ${
            alreadyAdded
              ? 'border border-black/[0.08] dark:border-white/[0.12] bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#A1A1A6] cursor-default'
              : 'bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white cursor-pointer'
          }`}
        >
          {alreadyAdded ? (
            <>
              <Check size={13} weight="regular" />
              <span>Subscribed</span>
            </>
          ) : (
            <>
              <Plus size={13} weight="regular" />
              <span>
                {busy === `registry:${entry.url}` ? 'Fetching...' : 'Subscribe'}
              </span>
            </>
          )}
        </button>
      </div>
    );
  };

  const hasStarterList = useMemo(
    () =>
      (snapshot?.subscribedLists ?? []).some(
        (l) => l.bundled || l.id === BUNDLED_STARTER_LIST_ID,
      ),
    [snapshot?.subscribedLists],
  );

  const activeTopicFiltersCount = useMemo(
    () =>
      Object.values(snapshot?.settings.topicRules ?? {}).filter(
        (a) => a && a !== 'pass',
      ).length,
    [snapshot?.settings.topicRules],
  );

  const filteredRules = useMemo(() => {
    const list = snapshot?.localRules ?? [];
    const q = ruleSearch.trim().toLowerCase();
    return list.filter((r) => {
      if (ruleFilter === 'positive' && r.action !== 'allow') return false;
      if (ruleFilter === 'negative' && r.action === 'allow') return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        (r.channelName ?? '').toLowerCase().includes(q) ||
        (r.handle ?? '').toLowerCase().includes(q) ||
        (r.channelId ?? '').toLowerCase().includes(q) ||
        (r.note ?? '').toLowerCase().includes(q)
      );
    });
  }, [snapshot?.localRules, ruleFilter, ruleSearch]);

  const ensureHostPermission = useCallback(async (safeUrl: string): Promise<void> => {
    try {
      const origin = `${new URL(safeUrl).origin}/*`;
      if (
        origin === 'https://raw.githubusercontent.com/*' ||
        origin === 'https://cdn.jsdelivr.net/*'
      ) {
        return;
      }
      const permApi = browser.permissions;
      if (!permApi) return;
      const already = await permApi.contains({ origins: [origin] });
      if (!already) {
        const granted = await permApi.request({ origins: [origin] });
        if (!granted) {
          throw new Error(
            `Permission denied for ${new URL(safeUrl).hostname}. External list requires host permission.`,
          );
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('Permission denied')) {
        throw err;
      }
    }
  }, []);

  const handleAddList = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = listUrl.trim();
    if (!trimmedUrl) {
      showNotice('error', 'Please enter a filter list HTTPS URL.');
      return;
    }
    const safeUrl = sanitizePublicHttpsUrl(trimmedUrl);
    if (!safeUrl) {
      showNotice('error', 'Please enter a valid public HTTPS URL.');
      return;
    }

    setBusy('add-list');
    setNotice(null);
    try {
      await ensureHostPermission(safeUrl);
      const added = await sendRuntimeMessage<SubscribedListMeta>({
        type: 'ADD_FILTER_LIST',
        url: safeUrl,
        defaultAction: listAction,
        customName: listName.trim() || undefined,
      });
      setListUrl('');
      setListName('');
      await reload();
      showNotice(
        'ok',
        `Subscribed to "${added.name}" (${added.entryCount.toLocaleString()} entries).`,
      );
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to add filter list');
    } finally {
      setBusy(null);
    }
  };

  const handleSubscribeRegistry = async (entry: RegistryListEntry) => {
    setBusy(`registry:${entry.url}`);
    setNotice(null);
    try {
      await ensureHostPermission(entry.url);
      const added = await sendRuntimeMessage<SubscribedListMeta>({
        type: 'ADD_FILTER_LIST',
        url: entry.url,
        listId: entry.id,
        defaultAction: entry.defaultAction,
        customName: entry.name,
        kind: entry.kind,
        submissionUrl: entry.submissionUrl,
        removalUrl: entry.removalUrl,
      });
      await reload();
      showNotice(
        'ok',
        `Subscribed to "${added.name}" (${added.entryCount.toLocaleString()} entries).`,
      );
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to fetch community list');
    } finally {
      setBusy(null);
    }
  };

  const handleUpdateList = async (
    listId: string,
    patch: { enabled?: boolean; defaultAction?: TopicRuleAction },
  ) => {
    setBusy(`list:${listId}`);
    try {
      await sendRuntimeMessage({ type: 'UPDATE_FILTER_LIST', listId, patch });
      await reload();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Could not update list');
    } finally {
      setBusy(null);
    }
  };

  const handleRemoveList = async (list: SubscribedListMeta) => {
    const key = `remove-list:${list.id}`;
    if (confirmKey !== key) {
      setConfirmKey(key);
      return;
    }
    setConfirmKey(null);
    setBusy(`remove:${list.id}`);
    try {
      await sendRuntimeMessage({ type: 'REMOVE_FILTER_LIST', listId: list.id });
      await reload();
      showNotice('ok', `Removed "${list.name}".`);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Could not remove list');
    } finally {
      setBusy(null);
    }
  };

  const handleRefreshLists = async (listId?: string) => {
    setBusy(listId ? `refresh:${listId}` : 'refresh-all');
    setNotice(null);
    try {
      const outcome = await sendRuntimeMessage<RefreshListsOutcome>({
        type: 'REFRESH_FILTER_LIST',
        listId,
      });
      await reload();
      if (outcome && outcome.failedCount > 0) {
        const firstErr = outcome.errors[0];
        showNotice(
          'error',
          firstErr
            ? `${outcome.failedCount} list(s) failed to refresh (${firstErr.name}: ${firstErr.error}).`
            : `${outcome.failedCount} list(s) failed to refresh.`,
        );
      } else {
        showNotice('ok', listId ? 'Filter list refreshed.' : 'All active lists refreshed.');
      }
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Refresh failed');
    } finally {
      setBusy(null);
    }
  };

  const handleRestoreStarter = async () => {
    setBusy('restore-starter');
    try {
      await sendRuntimeMessage({ type: 'RESTORE_STARTER_LIST' });
      await reload();
      showNotice('ok', 'Restored bundled starter list.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to restore starter list');
    } finally {
      setBusy(null);
    }
  };

  const handleAddLocalRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newRuleTarget.trim();
    if (!raw) return;

    const parsedHref = parseYouTubeChannelHref(raw);
    const channelId = parsedHref.channelId ?? normalizeChannelId(raw);
    let handle = parsedHref.handle;

    if (!channelId && !handle) {
      if (!raw.includes('/') && !raw.includes(':')) {
        handle = normalizeHandle(raw);
      }
    }

    if (!channelId && !handle) {
      showNotice(
        'error',
        'Enter a valid YouTube @handle, UC... channel ID, or channel URL.',
      );
      return;
    }

    setBusy('add-rule');
    setNotice(null);
    try {
      await sendRuntimeMessage({
        type: 'UPSERT_LOCAL_RULE',
        ref: { channelId, handle },
        action: newRuleAction,
        category: newRuleAction === 'allow' ? 'verified-independent' : newRuleCategory,
        note: newRuleNote.trim() || undefined,
      });
      setNewRuleTarget('');
      setNewRuleNote('');
      await reload();
      showNotice('ok', 'Channel rule saved.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Invalid channel ID or @handle');
    } finally {
      setBusy(null);
    }
  };

  const handleUpdateRuleAction = async (rule: LocalRule, action: LocalRuleAction) => {
    setBusy(`rule:${rule.id}`);
    try {
      await sendRuntimeMessage({
        type: 'UPSERT_LOCAL_RULE',
        ref: {
          channelId: rule.channelId,
          handle: rule.handle,
          channelName: rule.channelName,
        },
        action,
        category:
          action === 'allow'
            ? 'verified-independent'
            : rule.category === 'verified-independent'
              ? 'custom'
              : rule.category,
        note: rule.note,
      });
      await reload();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Could not update rule');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    setBusy(`del-rule:${ruleId}`);
    try {
      await sendRuntimeMessage({
        type: 'REMOVE_LOCAL_RULE',
        ref: { id: ruleId },
      });
      await reload();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Could not delete rule');
    } finally {
      setBusy(null);
    }
  };

  const handleCopyRuleJson = async (rule: LocalRule) => {
    const stance = rule.action === 'allow' ? 'positive' : 'negative';
    const snippet = buildChannelSnippetJsonV2(
      {
        channelId: rule.channelId,
        handle: rule.handle,
        channelName: rule.channelName,
      },
      {
        stance,
        category: rule.category,
        topics: rule.topics,
        note: rule.note,
      },
    );
    try {
      await navigator.clipboard.writeText(snippet);
      showNotice(
        'ok',
        `Copied JSON v2 entry for ${rule.channelName || formatHandle(rule.handle) || rule.id}.`,
      );
    } catch {
      showNotice('error', 'Clipboard access denied.');
    }
  };

  const handleShareListCopy = async () => {
    const result = exportLocalRulesAsFilterList(snapshot?.localRules ?? [], {
      mode: exportListMode,
      format: exportListFormat,
      name: exportListTitle,
    });
    if (result.count === 0) {
      showNotice('error', 'No local rules match the selected list type.');
      return;
    }
    try {
      await navigator.clipboard.writeText(result.content);
      showNotice(
        'ok',
        `Copied ${result.count} channel(s) as ${exportListFormat}.`,
      );
    } catch {
      showNotice('error', 'Clipboard access denied.');
    }
  };

  const handleShareListDownload = () => {
    const result = exportLocalRulesAsFilterList(snapshot?.localRules ?? [], {
      mode: exportListMode,
      format: exportListFormat,
      name: exportListTitle,
    });
    if (result.count === 0) {
      showNotice('error', 'No local rules match the selected list type.');
      return;
    }
    const blob = new Blob([result.content], {
      type:
        exportListFormat === 'json-v2'
          ? 'application/json'
          : 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showNotice('ok', `Downloaded ${result.filename} (${result.count} entries).`);
  };

  const handleSettingPatch = async (patch: Record<string, unknown>): Promise<boolean> => {
    setBusy('settings');
    if (typeof patch.theme === 'string') {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              settings: { ...prev.settings, theme: patch.theme as ThemeMode },
            }
          : prev,
      );
    }
    try {
      await sendRuntimeMessage({ type: 'UPDATE_SETTINGS', patch });
      await reload();
      return true;
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Could not save setting');
      return false;
    } finally {
      setBusy(null);
    }
  };

  const handleSaveRepoSlug = async () => {
    const cleaned = repoInput.trim() || 'zyniotech/noisegate-lists';
    if (!isValidRepoSlug(cleaned)) {
      showNotice(
        'error',
        'Repository slug must use "owner/repo" format (e.g. zyniotech/noisegate-lists).',
      );
      return;
    }
    const ok = await handleSettingPatch({ communitySubmissionRepo: cleaned });
    if (ok) {
      setRepoInput(cleaned);
      showNotice('ok', `Saved community repo: ${cleaned}`);
    }
  };

  const handleTopicRuleChange = async (topicId: TopicId, action: TopicRuleAction) => {
    if (!snapshot || busy !== null) return;
    const nextTopicRules = { ...snapshot.settings.topicRules };
    if (action === 'pass') {
      delete nextTopicRules[topicId];
    } else {
      nextTopicRules[topicId] = action;
    }
    setSnapshot((prev) =>
      prev ? { ...prev, settings: { ...prev.settings, topicRules: nextTopicRules } } : prev,
    );
    await handleSettingPatch({ topicRules: nextTopicRules });
  };

  const handleResetAllTopics = async () => {
    const ok = await handleSettingPatch({ topicRules: {} });
    if (ok) {
      showNotice('ok', 'All topic filters reset to Pass.');
    }
  };

  const handleResetAllData = async () => {
    if (confirmKey !== 'reset-all') {
      setConfirmKey('reset-all');
      return;
    }
    setConfirmKey(null);
    setBusy('reset-all');
    try {
      await sendRuntimeMessage({ type: 'RESET_ALL_DATA' });
      repoInitializedRef.current = false;
      await reload();
      showNotice('ok', 'All local rules, lists, and settings were reset.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setBusy(null);
    }
  };

  const handleExport = async () => {
    setBusy('export');
    try {
      const payload = await sendRuntimeMessage<PersonalExportV1>({ type: 'EXPORT_DATA' });
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `noisegate-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showNotice('ok', 'Exported local rules, settings, and subscribed lists.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Export failed');
    } finally {
      setBusy(null);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (
      importMode === 'replace' &&
      !window.confirm(
        'Replace mode overwrites all existing local rules, settings, and subscribed lists with the imported file. Continue?',
      )
    ) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setBusy('import');
    setNotice(null);
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const result = await sendRuntimeMessage<{
        importedRules: number;
        importedLists: number;
        failedLists?: string[];
      }>({
        type: 'IMPORT_DATA',
        payload: parsed,
        mode: importMode,
      });
      repoInitializedRef.current = false;
      await reload();
      if (result.failedLists && result.failedLists.length > 0) {
        showNotice(
          'error',
          `Imported ${result.importedRules} rules and ${result.importedLists} lists, but ${result.failedLists.length} remote list(s) failed to download.`,
        );
      } else {
        showNotice(
          'ok',
          `Imported ${result.importedRules} local rules and ${result.importedLists} filter lists (${importMode}).`,
        );
      }
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const settings = snapshot?.settings;
  const themeMode: ThemeMode = settings?.theme ?? 'system';
  const resolvedTheme: 'light' | 'dark' =
    themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    setSystemDark(media.matches);
    media.addEventListener('change', handleMediaChange);
    return () => {
      media.removeEventListener('change', handleMediaChange);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  return (
    <div className="min-h-[100dvh] bg-[#F5F5F7] dark:bg-[#000000] text-[#1D1D1F] dark:text-[#F5F5F7]">
      <header className="sticky top-0 z-30 bg-white/85 dark:bg-[#1C1C1E]/85 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.1]">
        <div className="max-w-[920px] mx-auto px-4 sm:px-6 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <NoiseGateLogo size={34} />
              <div>
                <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] leading-tight">
                  NoiseGate
                </h1>
                <p className="text-[12.5px] text-[#6E6E73] dark:text-[#A1A1A6]">
                  Channel labeling, Shorts controls, monetization status, and community lists.
                </p>
              </div>
            </div>

            {settings && (
              <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.12] bg-[#F5F5F7] dark:bg-[#2C2C2E]">
                <span className="text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {settings.enabled ? 'Active' : 'Paused'}
                </span>
                <TitaniumSwitch
                  size="sm"
                  checked={settings.enabled}
                  disabled={busy === 'settings'}
                  onChange={(checked) => handleSettingPatch({ enabled: checked })}
                  label="Enable or pause NoiseGate filtering"
                />
              </div>
            )}
          </div>

          <nav
            role="tablist"
            aria-label="NoiseGate sections"
            className="mt-3.5 inline-flex items-center p-1 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] gap-1 overflow-x-auto no-scrollbar max-w-full"
          >
            {(
              [
                {
                  key: 'controls',
                  label: 'Controls',
                  count: null,
                  Icon: SlidersHorizontal,
                },
                {
                  key: 'channels',
                  label: 'Channels & Rules',
                  count: snapshot?.localRules.length ?? 0,
                  Icon: Tag,
                },
                {
                  key: 'community',
                  label: 'Community Lists',
                  count: snapshot?.subscribedLists.length ?? 0,
                  Icon: ListBullets,
                },
              ] as const
            ).map(({ key, label, count, Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(key);
                    setNotice(null);
                    setConfirmKey(null);
                    window.scrollTo({ top: 0 });
                  }}
                  className={`h-8 px-3.5 rounded-lg text-[13px] shrink-0 inline-flex items-center gap-2 transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.08)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)]'
                      : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  <Icon size={15} weight={active ? 'fill' : 'regular'} />
                  <span>{label}</span>
                  {count !== null && (
                    <span className="text-[11.5px] text-[#86868B] dark:text-[#98989D] tabular">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="max-w-[920px] mx-auto px-4 sm:px-6 py-6" role="tabpanel">
        {notice && (
          <div
            role="alert"
            aria-live="polite"
            className={`mb-5 px-4 py-3 rounded-xl border text-[13px] flex items-start sm:items-center justify-between gap-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none ${
              notice.kind === 'error'
                ? 'border-[#FF3B30]/25 dark:border-[#FF453A]/35 bg-white dark:bg-[#1C1C1E] text-[#DC2626] dark:text-[#FF453A]'
                : 'border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7]'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              {notice.kind === 'error' ? (
                <WarningCircle
                  size={16}
                  weight="regular"
                  className="shrink-0 text-[#DC2626] dark:text-[#FF453A] mt-0.5 sm:mt-0"
                />
              ) : (
                <CheckCircle
                  size={16}
                  weight="regular"
                  className="shrink-0 text-[#34C759] dark:text-[#30D158] mt-0.5 sm:mt-0"
                />
              )}
              <span className="break-words min-w-0">{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:text-[#0062C4] dark:hover:text-[#409CFF] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] rounded px-1 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {loadFailed && !snapshot && (
          <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none p-5 flex flex-wrap items-center justify-between gap-4 mb-5">
            <div className="text-[13px] text-[#6E6E73] dark:text-[#A1A1A6]">
              Failed to load NoiseGate data from background service.
            </div>
            <button
              type="button"
              onClick={() => void reload()}
              className="h-8 px-3.5 rounded-lg bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-medium text-[12.5px] cursor-pointer"
            >
              Retry Load
            </button>
          </div>
        )}

        {tab === 'controls' && settings && (
          <div className="space-y-5">
            <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none">
              <div className="px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08]">
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  General & Monetization
                </h2>
              </div>

              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <CircleHalf
                      size={18}
                      weight="regular"
                      className="text-[#6E6E73] dark:text-[#A1A1A6] shrink-0 mt-0.5"
                    />
                    <div>
                      <div className="text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        Appearance
                      </div>
                      <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        Choose Light, Dark, or follow your system appearance automatically.
                      </div>
                    </div>
                  </div>
                  <div
                    role="group"
                    aria-label="Appearance"
                    className="inline-flex items-center p-0.5 rounded-lg bg-black/[0.06] dark:bg-white/[0.08] text-[12px] shrink-0 self-start sm:self-auto"
                  >
                    {(
                      [
                        { value: 'light', label: 'Light' },
                        { value: 'dark', label: 'Dark' },
                        { value: 'system', label: 'Auto' },
                      ] as const
                    ).map((opt) => {
                      const active = settings.theme === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          disabled={busy === 'settings'}
                          onClick={() => handleSettingPatch({ theme: opt.value })}
                          className={`h-7 px-3 rounded-md transition-[background-color,color,box-shadow] duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer ${
                            active
                              ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.08)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)]'
                              : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <FilmStrip
                      size={18}
                      weight="regular"
                      className="text-[#6E6E73] dark:text-[#A1A1A6] shrink-0 mt-0.5"
                    />
                    <div>
                      <div className="text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        Hide YouTube Shorts
                      </div>
                      <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        Removes Shorts shelves, cards, and navigation links across youtube.com.
                      </div>
                    </div>
                  </div>
                  <TitaniumSwitch
                    checked={settings.hideShorts}
                    disabled={busy === 'settings'}
                    onChange={(checked) => handleSettingPatch({ hideShorts: checked })}
                    label="Hide YouTube Shorts"
                  />
                </div>

                <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <ArrowSquareOut
                      size={18}
                      weight="regular"
                      className="text-[#6E6E73] dark:text-[#A1A1A6] shrink-0 mt-0.5"
                    />
                    <div>
                      <div className="text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        Open /shorts/ as regular videos
                      </div>
                      <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        Redirects direct /shorts/ URLs to the standard watch player.
                      </div>
                    </div>
                  </div>
                  <TitaniumSwitch
                    checked={settings.redirectShortsToWatch}
                    disabled={busy === 'settings'}
                    onChange={(checked) => handleSettingPatch({ redirectShortsToWatch: checked })}
                    label="Open /shorts/ as regular videos"
                  />
                </div>

                <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <CurrencyCircleDollar
                      size={18}
                      weight="regular"
                      className="text-[#6E6E73] dark:text-[#A1A1A6] shrink-0 mt-0.5"
                    />
                    <div>
                      <div className="text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        Show Monetized / Not Monetized status
                      </div>
                      <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        Displays Monetized or Not Monetized status on channels and videos.
                      </div>
                    </div>
                  </div>
                  <TitaniumSwitch
                    checked={settings.showMonetizationIndicator}
                    disabled={busy === 'settings'}
                    onChange={(checked) =>
                      handleSettingPatch({ showMonetizationIndicator: checked })
                    }
                    label="Show Monetized or Not Monetized status"
                  />
                </div>

                <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <CurrencyCircleDollar
                      size={18}
                      weight="regular"
                      className="text-[#6E6E73] dark:text-[#A1A1A6] shrink-0 mt-0.5"
                    />
                    <div>
                      <div className="text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        Monetized channel action
                      </div>
                      <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        Optional feed action applied to monetized channels.
                      </div>
                    </div>
                  </div>
                  <div className="w-full sm:w-44 shrink-0">
                    <TitaniumSelect
                      value={settings.monetizedAction}
                      options={TOPIC_RULE_OPTIONS}
                      disabled={busy === 'settings'}
                      onChange={(nextAction) =>
                        handleSettingPatch({ monetizedAction: nextAction })
                      }
                      ariaLabel="Monetized channel action"
                      size="sm"
                      align="right"
                    />
                  </div>
                </div>

                <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <Sparkle
                      size={18}
                      weight="regular"
                      className="text-[#6E6E73] dark:text-[#A1A1A6] shrink-0 mt-0.5"
                    />
                    <div>
                      <div className="text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        YouTube AI Disclosure action
                      </div>
                      <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        Action when YouTube marks a video as altered or synthetic content.
                      </div>
                    </div>
                  </div>
                  <div className="w-full sm:w-44 shrink-0">
                    <TitaniumSelect
                      value={settings.disclosureAction}
                      options={ACTION_OPTIONS}
                      disabled={busy === 'settings'}
                      onChange={(nextAction) =>
                        handleSettingPatch({ disclosureAction: nextAction })
                      }
                      ariaLabel="YouTube AI Disclosure action"
                      size="sm"
                      align="right"
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Topic Filters
                  </h2>
                  <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5">
                    Set feed rules by channel topic category.
                  </p>
                </div>

                {activeTopicFiltersCount > 0 && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={handleResetAllTopics}
                    className="h-8 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                  >
                    Reset All
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {TOPIC_LIST.map((topic) => {
                  const currentAction: TopicRuleAction =
                    settings.topicRules?.[topic.id] ?? 'pass';
                  return (
                    <div
                      key={topic.id}
                      className="min-w-0 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F5F7]/55 dark:bg-[#2C2C2E]/60 px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <span
                        title={topic.label}
                        className="min-w-0 flex-1 text-[13px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate"
                      >
                        {topic.shortLabel}
                      </span>

                      <div
                        role="group"
                        aria-label={`Filter action for ${topic.label}`}
                        className="inline-flex items-center p-0.5 rounded-lg bg-black/[0.06] dark:bg-white/[0.08] text-[11.5px] shrink-0"
                      >
                        {TOPIC_RULE_OPTIONS.map((opt) => {
                          const active = currentAction === opt.value;
                          const activeColorClass =
                            opt.value === 'hide'
                              ? 'text-[#DC2626] dark:text-[#FF453A]'
                              : opt.value === 'dim'
                                ? 'text-[#EA580C] dark:text-[#FF9F0A]'
                                : opt.value === 'label'
                                  ? 'text-[#D97706] dark:text-[#FF9F0A]'
                                  : 'text-[#1D1D1F] dark:text-[#F5F5F7]';
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={active}
                              disabled={busy !== null}
                              onClick={() => void handleTopicRuleChange(topic.id, opt.value)}
                              className={`h-6 px-2 rounded-md transition-[background-color,color,box-shadow] duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer ${
                                active
                                  ? `bg-white dark:bg-[#3A3A3C] ${activeColorClass} font-medium shadow-[0_1px_2px_rgba(0,0,0,0.08)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)]`
                                  : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {tab === 'channels' && (
          <div className="space-y-5">
            <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none p-5">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                Add Channel Rule
              </h2>
              <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5">
                Assign positive Trust overrides or negative Label, Dim, and Hide rules per channel.
              </p>

              <form
                onSubmit={handleAddLocalRule}
                className="grid grid-cols-1 md:grid-cols-12 gap-2.5 mt-3.5"
              >
                <input
                  type="text"
                  required
                  value={newRuleTarget}
                  onChange={(e) => setNewRuleTarget(e.target.value)}
                  aria-label="YouTube handle, UC channel ID, or channel URL"
                  placeholder="@handle, UC... ID, or channel URL"
                  className="md:col-span-4 h-9 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#98989D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/40 dark:focus-visible:ring-[#0A84FF]/45 focus-visible:border-[#0071E3] dark:focus-visible:border-[#0A84FF]"
                />
                <div className="md:col-span-2">
                  <TitaniumSelect
                    value={newRuleAction}
                    options={LOCAL_RULE_ACTION_OPTIONS}
                    onChange={setNewRuleAction}
                    ariaLabel="Channel rule action"
                  />
                </div>
                <div className="md:col-span-2">
                  <TitaniumSelect
                    value={newRuleAction === 'allow' ? 'verified-independent' : newRuleCategory}
                    options={CATEGORY_OPTIONS}
                    onChange={setNewRuleCategory}
                    disabled={newRuleAction === 'allow'}
                    ariaLabel="Channel rule category"
                  />
                </div>
                <input
                  type="text"
                  value={newRuleNote}
                  onChange={(e) => setNewRuleNote(e.target.value)}
                  aria-label="Optional note"
                  placeholder="Optional note"
                  className="md:col-span-2 h-9 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#98989D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/40 dark:focus-visible:ring-[#0A84FF]/45 focus-visible:border-[#0071E3] dark:focus-visible:border-[#0A84FF]"
                />
                <button
                  type="submit"
                  disabled={busy === 'add-rule'}
                  className="md:col-span-2 h-9 px-3 rounded-lg bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-medium text-[13px] inline-flex items-center justify-center gap-1.5 transition-[background-color,transform] duration-120 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                >
                  <Plus size={14} weight="regular" />
                  <span>Save</span>
                </button>
              </form>
            </section>

            <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none p-5">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                Share as Community List
              </h2>
              <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5">
                Export positive or negative channel rules as JSON v2 or plain-text list files.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 mt-3.5">
                <input
                  type="text"
                  value={exportListTitle}
                  onChange={(e) => setExportListTitle(e.target.value)}
                  aria-label="Community filter list title"
                  placeholder="Optional list title"
                  className="md:col-span-4 h-9 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#98989D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/40 dark:focus-visible:ring-[#0A84FF]/45 focus-visible:border-[#0071E3] dark:focus-visible:border-[#0A84FF]"
                />
                <div className="md:col-span-3">
                  <TitaniumSelect
                    value={exportListMode}
                    options={[
                      { value: 'negative', label: 'Negative (Label/Dim/Hide)' },
                      { value: 'positive', label: 'Positive (Trusted)' },
                      { value: 'all', label: 'All Rules' },
                    ]}
                    onChange={setExportListMode}
                    ariaLabel="Rules to include in exported list"
                  />
                </div>
                <div className="md:col-span-2">
                  <TitaniumSelect
                    value={exportListFormat}
                    options={[
                      { value: 'json-v2', label: 'JSON v2' },
                      { value: 'plaintext-aislist', label: 'Plain-Text' },
                    ]}
                    onChange={setExportListFormat}
                    ariaLabel="Export list format"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleShareListCopy()}
                  className="md:col-span-1 h-9 px-2.5 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C] text-[12.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center justify-center gap-1 cursor-pointer"
                  title="Copy list"
                >
                  <Copy size={14} weight="regular" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareListDownload}
                  className="md:col-span-2 h-9 px-3 rounded-lg bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-medium text-[12.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <DownloadSimple size={14} weight="regular" />
                  <span>Download</span>
                </button>
              </div>
            </section>

            <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none overflow-hidden">
              <div className="px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Saved Channel Rules
                  </h2>
                  <span className="text-[12px] text-[#86868B] dark:text-[#98989D] tabular">
                    {filteredRules.length}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <MagnifyingGlass
                      size={14}
                      weight="regular"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#86868B] dark:text-[#98989D]"
                    />
                    <input
                      type="text"
                      value={ruleSearch}
                      onChange={(e) => setRuleSearch(e.target.value)}
                      aria-label="Search saved channel rules"
                      placeholder="Search channels..."
                      className="h-8 pl-8 pr-3 w-48 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-[#F5F5F7] dark:bg-[#2C2C2E] focus:bg-white dark:focus:bg-[#1C1C1E] text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#98989D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/40 dark:focus-visible:ring-[#0A84FF]/45 focus-visible:border-[#0071E3] dark:focus-visible:border-[#0A84FF]"
                    />
                  </div>

                  <div
                    role="group"
                    aria-label="Filter rules by stance"
                    className="inline-flex items-center p-0.5 rounded-lg bg-black/[0.06] dark:bg-white/[0.08] text-[12px]"
                  >
                    {(
                      [
                        { key: 'all', label: 'All' },
                        { key: 'positive', label: 'Positive' },
                        { key: 'negative', label: 'Negative' },
                      ] as const
                    ).map(({ key, label }) => {
                      const active = ruleFilter === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setRuleFilter(key)}
                          className={`h-7 px-2.5 rounded-md transition-[background-color,color] duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] cursor-pointer ${
                            active
                              ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.08)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)]'
                              : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {filteredRules.length === 0 ? (
                  <div className="p-6 text-[13px] text-[#6E6E73] dark:text-[#A1A1A6]">
                    No saved channel rules match your filter. Add a channel above or label one
                    from YouTube.
                  </div>
                ) : (
                  <>
                    {filteredRules.slice(0, 50).map((rule) => {
                      const meta = getCategoryMeta(rule.category);
                      const repoSlug =
                        settings?.communitySubmissionRepo?.trim() ||
                        'zyniotech/noisegate-lists';
                      const submitUrl = buildGitHubSubmissionUrl(
                        `https://github.com/${repoSlug}/issues/new?template=channel-entry.yml`,
                        {
                          channelId: rule.channelId,
                          handle: rule.handle,
                          channelName: rule.channelName,
                        },
                        {
                          topics: rule.topics,
                          category: rule.category,
                          targetList: resolveSubmissionTargetList(
                            rule.category,
                            Boolean(rule.topics && rule.topics.length > 0),
                            rule.topics,
                          ),
                          note: rule.note,
                          template: 'channel-entry.yml',
                        },
                      );

                      return (
                        <div
                          key={rule.id}
                          className="px-5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-black/[0.015] dark:hover:bg-white/[0.03] transition-[background-color] duration-100"
                        >
                          <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="text-[13px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate max-w-[240px]">
                              {rule.channelName || formatHandle(rule.handle) || rule.id}
                            </span>
                            <span
                              className={`text-[12px] shrink-0 ${
                                rule.action === 'allow'
                                  ? 'text-[#15803D] dark:text-[#30D158] font-medium'
                                  : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                              }`}
                            >
                              {rule.action === 'allow' ? 'Trusted' : meta.shortLabel}
                            </span>
                            {(formatHandle(rule.handle) || rule.channelId) && (
                              <span className="text-[11.5px] font-mono text-[#86868B] dark:text-[#98989D] truncate max-w-[180px]">
                                {formatHandle(rule.handle) || rule.channelId}
                              </span>
                            )}
                            {rule.note && (
                              <span className="text-[12px] text-[#86868B] dark:text-[#98989D] truncate max-w-[200px]">
                                · {rule.note}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {(
                              [
                                {
                                  act: 'label',
                                  label: 'Label',
                                  Icon: Tag,
                                  activeCls:
                                    'bg-[#D97706]/[0.12] dark:bg-[#FF9F0A]/[0.18] text-[#D97706] dark:text-[#FF9F0A] border-[#D97706]/30 dark:border-[#FF9F0A]/40',
                                },
                                {
                                  act: 'dim',
                                  label: 'Dim',
                                  Icon: EyeSlash,
                                  activeCls:
                                    'bg-[#EA580C]/[0.12] dark:bg-[#FF9F0A]/[0.18] text-[#EA580C] dark:text-[#FF9F0A] border-[#EA580C]/30 dark:border-[#FF9F0A]/40',
                                },
                                {
                                  act: 'hide',
                                  label: 'Hide',
                                  Icon: Prohibit,
                                  activeCls:
                                    'bg-[#DC2626]/[0.12] dark:bg-[#FF453A]/[0.18] text-[#DC2626] dark:text-[#FF453A] border-[#DC2626]/30 dark:border-[#FF453A]/40',
                                },
                                {
                                  act: 'allow',
                                  label: 'Trust',
                                  Icon: ShieldCheck,
                                  activeCls:
                                    'bg-[#34C759]/[0.15] dark:bg-[#30D158]/[0.18] text-[#15803D] dark:text-[#30D158] border-[#34C759]/40 dark:border-[#30D158]/40',
                                },
                              ] as const
                            ).map(({ act, label, Icon, activeCls }) => {
                              const active = rule.action === act;
                              const channelLabel = rule.channelName || rule.id;
                              return (
                                <button
                                  key={act}
                                  type="button"
                                  title={label}
                                  aria-label={`${label} ${channelLabel}`}
                                  aria-pressed={active}
                                  disabled={busy !== null}
                                  onClick={() => handleUpdateRuleAction(rule, act)}
                                  className={`h-7 px-2 rounded-md border text-[11.5px] inline-flex items-center gap-1 transition-[background-color,border-color,color,transform] duration-100 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer ${
                                    active
                                      ? `${activeCls} font-medium`
                                      : 'border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C]'
                                  }`}
                                >
                                  <Icon size={13} weight={active ? 'fill' : 'regular'} />
                                  <span className="hidden md:inline">{label}</span>
                                </button>
                              );
                            })}

                            <button
                              type="button"
                              title="Copy JSON v2"
                              aria-label={`Copy JSON entry for ${rule.channelName || rule.id}`}
                              disabled={busy !== null}
                              onClick={() => void handleCopyRuleJson(rule)}
                              className="w-7 h-7 rounded-md border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C] flex items-center justify-center transition-[background-color,color,transform] duration-100 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                            >
                              <Copy size={13} weight="regular" />
                            </button>

                            {submitUrl && (
                              <a
                                href={submitUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Submit to GitHub"
                                aria-label={`Submit ${rule.channelName || rule.id} to GitHub`}
                                className="w-7 h-7 rounded-md border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#0071E3] dark:hover:text-[#0A84FF] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C] flex items-center justify-center transition-[background-color,color] duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF]"
                              >
                                <GitBranch size={13} weight="regular" />
                              </a>
                            )}

                            <button
                              type="button"
                              title="Delete rule"
                              aria-label={`Delete rule for ${rule.channelName || rule.id}`}
                              disabled={busy !== null}
                              onClick={() => handleDeleteRule(rule.id)}
                              className="w-7 h-7 rounded-md border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#DC2626] dark:hover:text-[#FF453A] hover:bg-[#FF3B30]/[0.08] dark:hover:bg-[#FF453A]/[0.15] flex items-center justify-center transition-[background-color,color,transform] duration-100 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] dark:focus-visible:ring-[#FF453A] disabled:opacity-50 cursor-pointer"
                            >
                              <Trash size={13} weight="regular" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {filteredRules.length > 50 && (
                      <div className="px-5 py-2.5 text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] bg-[#F5F5F7]/60 dark:bg-white/[0.03]">
                        Showing 50 of {filteredRules.length} rules. Use search to filter.
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>
        )}

        {tab === 'community' && (
          <div className="space-y-5">
            <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none overflow-hidden">
              <div className="px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Community Directory
                  </h2>
                  <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5">
                    Curated community channel lists ({registry.source === 'live' ? 'live index' : 'built-in index'}).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={reloadingIndex}
                  onClick={() => void loadRegistry(true)}
                  className="h-8 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center gap-1.5 transition-[background-color,transform] duration-120 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                >
                  <ArrowsClockwise
                    size={13}
                    weight="regular"
                    className={reloadingIndex ? 'animate-spin' : ''}
                  />
                  <span>{reloadingIndex ? 'Reloading...' : 'Reload Index'}</span>
                </button>
              </div>

              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {coreDirectoryEntries.map(renderDirectoryRow)}
              </div>

              {advancedDirectoryEntries.length > 0 && (
                <div className="border-t border-black/[0.06] dark:border-white/[0.08]">
                  <button
                    type="button"
                    aria-expanded={showAdvancedDirectory}
                    onClick={() => setShowAdvancedDirectory((prev) => !prev)}
                    className="w-full px-5 py-3 flex items-center justify-between gap-3 bg-[#F5F5F7]/60 dark:bg-white/[0.03] hover:bg-black/[0.03] dark:hover:bg-white/[0.06] text-left transition-[background-color] duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        Advanced / Upstream Lists
                      </span>
                      <span className="text-[11.5px] text-[#86868B] dark:text-[#98989D] tabular">
                        {advancedDirectoryEntries.length}
                      </span>
                    </div>
                    <CaretDown
                      size={14}
                      weight="regular"
                      className={`text-[#6E6E73] dark:text-[#A1A1A6] shrink-0 transition-transform duration-150 ${
                        showAdvancedDirectory ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {showAdvancedDirectory && (
                    <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] border-t border-black/[0.06] dark:border-white/[0.08]">
                      {advancedDirectoryEntries.map(renderDirectoryRow)}
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none">
              <div className="px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Subscribed Lists
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  {!hasStarterList && (
                    <button
                      type="button"
                      onClick={handleRestoreStarter}
                      disabled={busy === 'restore-starter'}
                      className="h-8 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                    >
                      Restore Starter List
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRefreshLists()}
                    disabled={busy === 'refresh-all'}
                    className="h-8 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center gap-1.5 transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                  >
                    <ArrowsClockwise
                      size={13}
                      weight="regular"
                      className={busy === 'refresh-all' ? 'animate-spin' : ''}
                    />
                    <span>{busy === 'refresh-all' ? 'Refreshing...' : 'Refresh All'}</span>
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleAddList}
                className="px-5 py-3 bg-[#F5F5F7]/65 dark:bg-white/[0.03] border-b border-black/[0.06] dark:border-white/[0.08] grid grid-cols-1 md:grid-cols-12 gap-2"
              >
                <input
                  type="text"
                  required
                  value={listUrl}
                  onChange={(e) => setListUrl(e.target.value)}
                  aria-label="Custom filter list HTTPS URL"
                  placeholder="Custom HTTPS URL (.json or .txt)"
                  className="md:col-span-5 h-8 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#98989D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/40 dark:focus-visible:ring-[#0A84FF]/45 focus-visible:border-[#0071E3] dark:focus-visible:border-[#0A84FF]"
                />
                <input
                  type="text"
                  value={listName}
                  onChange={(e) => setListName(e.target.value)}
                  aria-label="Optional custom list name"
                  placeholder="Name (optional)"
                  className="md:col-span-3 h-8 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#98989D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/40 dark:focus-visible:ring-[#0A84FF]/45 focus-visible:border-[#0071E3] dark:focus-visible:border-[#0A84FF]"
                />
                <div className="md:col-span-2">
                  <TitaniumSelect
                    value={listAction}
                    options={LIST_ACTION_OPTIONS}
                    onChange={setListAction}
                    ariaLabel="Default action for list"
                    size="sm"
                    align="right"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy === 'add-list'}
                  className="md:col-span-2 h-8 px-3 rounded-lg bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white font-medium text-[12.5px] inline-flex items-center justify-center gap-1.5 transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                >
                  <Plus size={14} weight="regular" />
                  <span>{busy === 'add-list' ? 'Adding...' : 'Add URL'}</span>
                </button>
              </form>

              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {(snapshot?.subscribedLists ?? []).length === 0 ? (
                  <div className="p-6 text-[13px] text-[#6E6E73] dark:text-[#A1A1A6]">
                    No filter lists subscribed yet. Subscribe from the Community Directory above or
                    add a custom HTTPS list URL.
                  </div>
                ) : (
                  (snapshot?.subscribedLists ?? []).map((list) => {
                    const confirmingRemove = confirmKey === `remove-list:${list.id}`;
                    return (
                      <div
                        key={list.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.03] transition-[background-color] duration-100"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-3">
                            <TitaniumSwitch
                              size="sm"
                              checked={list.enabled}
                              disabled={busy === `list:${list.id}`}
                              onChange={(checked) =>
                                handleUpdateList(list.id, { enabled: checked })
                              }
                              label={`Enable ${list.name}`}
                            />
                            <span
                              className={`text-[13.5px] font-medium truncate ${
                                list.enabled
                                  ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                                  : 'text-[#86868B] dark:text-[#98989D]'
                              }`}
                            >
                              {list.name}
                            </span>
                          </div>
                          <div className="mt-1 pl-11 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#6E6E73] dark:text-[#A1A1A6] tabular">
                            <span>{list.entryCount.toLocaleString()} entries</span>
                            <span>Synced {formatRelativeTime(list.lastFetchedAt)}</span>
                            {list.lastError && (
                              <span className="text-[#DC2626] dark:text-[#FF453A] inline-flex items-center gap-1">
                                <Warning size={12} weight="regular" />
                                {list.lastError}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <TitaniumSelect
                            value={list.defaultAction}
                            options={LIST_ACTION_OPTIONS}
                            disabled={busy === `list:${list.id}`}
                            onChange={(nextAction) =>
                              handleUpdateList(list.id, { defaultAction: nextAction })
                            }
                            ariaLabel={`Default action for ${list.name}`}
                            size="sm"
                            fullWidth={false}
                            align="right"
                          />

                          <button
                            type="button"
                            title="Refresh list"
                            aria-label={`Refresh ${list.name}`}
                            onClick={() => handleRefreshLists(list.id)}
                            disabled={busy === `refresh:${list.id}`}
                            className="w-8 h-8 rounded-lg border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#2C2C2E] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] flex items-center justify-center transition-[background-color,transform] duration-120 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                          >
                            <ArrowsClockwise
                              size={14}
                              weight="regular"
                              className={busy === `refresh:${list.id}` ? 'animate-spin' : ''}
                            />
                          </button>

                          {confirmingRemove ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleRemoveList(list)}
                                disabled={busy === `remove:${list.id}`}
                                className="h-8 px-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] dark:bg-[#FF453A] dark:hover:bg-[#FF6961] text-white text-[11.5px] font-medium cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmKey(null)}
                                className="h-8 px-2.5 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] text-[11.5px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              title="Remove list"
                              aria-label={`Remove ${list.name}`}
                              onClick={() => handleRemoveList(list)}
                              disabled={busy === `remove:${list.id}`}
                              className="w-8 h-8 rounded-lg border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#2C2C2E] hover:bg-[#FF3B30]/[0.08] dark:hover:bg-[#FF453A]/[0.15] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#DC2626] dark:hover:text-[#FF453A] flex items-center justify-center transition-[background-color,color,transform] duration-120 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] dark:focus-visible:ring-[#FF453A] cursor-pointer"
                            >
                              <Trash size={14} weight="regular" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {settings && (
              <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none">
                <div className="px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Preferences & Backup
                  </h2>
                </div>

                <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        Show NoiseGate in video menu (3-dot)
                      </div>
                      <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        Adds a NoiseGate action inside YouTube's video three-dot menu to label, filter, or report channels without cluttering thumbnails.
                      </div>
                    </div>
                    <TitaniumSwitch
                      checked={settings.showCardHoverButton}
                      disabled={busy === 'settings'}
                      onChange={(checked) =>
                        handleSettingPatch({ showCardHoverButton: checked })
                      }
                      label="Show NoiseGate in video three-dot menu"
                    />
                  </div>

                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        List auto-refresh interval
                      </div>
                      <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        How often subscribed lists check for updates.
                      </div>
                    </div>
                    <div className="w-full sm:w-44 shrink-0">
                      <TitaniumSelect
                        value={String(settings.autoRefreshHours)}
                        options={AUTO_REFRESH_OPTIONS}
                        disabled={busy === 'settings'}
                        ariaLabel="List auto-refresh interval"
                        size="sm"
                        align="right"
                        onChange={(val) =>
                          handleSettingPatch({ autoRefreshHours: Number(val) })
                        }
                      />
                    </div>
                  </div>

                  <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        Community GitHub repository
                      </div>
                      <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                        Target{' '}
                        <code className="font-mono text-[#1D1D1F] dark:text-[#F5F5F7]">
                          owner/repo
                        </code>{' '}
                        for channel submissions.
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                      <input
                        type="text"
                        value={repoInput}
                        onChange={(e) => setRepoInput(e.target.value)}
                        aria-label="Community GitHub repository owner/repo slug"
                        placeholder="zyniotech/noisegate-lists"
                        className="h-8 flex-1 sm:flex-none sm:w-52 px-2.5 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] text-[12px] font-mono text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#98989D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/40 dark:focus-visible:ring-[#0A84FF]/45 focus-visible:border-[#0071E3] dark:focus-visible:border-[#0A84FF]"
                      />
                      <button
                        type="button"
                        disabled={busy === 'settings'}
                        onClick={() => void handleSaveRepoSlug()}
                        className="h-8 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C] text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExport}
                        disabled={busy === 'export'}
                        className="h-8 px-3 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C] text-[12.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center gap-1.5 transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                      >
                        <DownloadSimple size={14} weight="regular" />
                        <span>Export JSON</span>
                      </button>

                      <TitaniumSelect
                        value={importMode}
                        options={IMPORT_MODE_OPTIONS}
                        onChange={setImportMode}
                        ariaLabel="Import mode"
                        size="sm"
                        fullWidth={false}
                        triggerPrefix="Mode: "
                      />

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/json,.json"
                        onChange={handleImportFile}
                        className="hidden"
                      />

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={busy === 'import'}
                        className="h-8 px-3 rounded-lg bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                      >
                        <UploadSimple size={14} weight="regular" />
                        <span>{busy === 'import' ? 'Importing...' : 'Import JSON'}</span>
                      </button>
                    </div>

                    {confirmKey === 'reset-all' ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleResetAllData()}
                          disabled={busy === 'reset-all'}
                          className="h-8 px-3 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] dark:bg-[#FF453A] dark:hover:bg-[#FF6961] text-white text-[12px] font-medium cursor-pointer"
                        >
                          {busy === 'reset-all' ? 'Resetting...' : 'Confirm Reset'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmKey(null)}
                          className="h-8 px-2.5 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] text-[12px] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleResetAllData()}
                        disabled={busy !== null}
                        className="h-8 px-3 rounded-lg border border-[#FF3B30]/30 dark:border-[#FF453A]/35 bg-white dark:bg-[#2C2C2E] hover:bg-[#FF3B30]/[0.08] dark:hover:bg-[#FF453A]/[0.16] text-[#DC2626] dark:text-[#FF453A] text-[12px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] dark:focus-visible:ring-[#FF453A] disabled:opacity-50 cursor-pointer"
                      >
                        Reset All Data
                      </button>
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
