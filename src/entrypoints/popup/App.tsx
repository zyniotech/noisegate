import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowSquareOut,
  CurrencyCircleDollar,
  Eye,
  EyeSlash,
  FilmStrip,
  ListChecks,
  Moon,
  SlidersHorizontal,
  Sun,
} from '@phosphor-icons/react';
import { browser } from 'wxt/browser';
import { NoiseGateLogo } from '@/components/NoiseGateLogo';
import { TitaniumSwitch } from '@/components/TitaniumSwitch';
import type { StateSnapshot } from '@/lib/messages';
import { fetchSnapshot, sendRuntimeMessage } from '@/lib/runtime-client';
import type {
  SubscribedListMeta,
  ThemeMode,
  TopicRuleAction,
  UserSettings,
} from '@/lib/types';

function formatListActionLabel(action: TopicRuleAction): string {
  if (action === 'label') return 'Label';
  if (action === 'dim') return 'Dim';
  if (action === 'hide') return 'Hide';
  return 'Topics';
}

function getNextCommunityAction(current: TopicRuleAction): TopicRuleAction {
  if (current === 'label') return 'dim';
  if (current === 'dim') return 'hide';
  return 'label';
}

function getListActionClass(action: TopicRuleAction): string {
  if (action === 'label') return 'text-[#B45309] dark:text-[#FF9F0A]';
  if (action === 'dim') return 'text-[#C2410C] dark:text-[#FF9F0A]';
  if (action === 'hide') return 'text-[#DC2626] dark:text-[#FF453A]';
  return 'text-[#0071E3] dark:text-[#0A84FF]';
}

function isYouTubeUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'www.youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube.com'
    );
  } catch {
    return false;
  }
}

export default function App() {
  const [snapshot, setSnapshot] = useState<StateSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTabId, setActiveTabId] = useState<number | undefined>(undefined);
  const [activeTabUrl, setActiveTabUrl] = useState<string>('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  const refreshTimerRef = useRef<number | null>(null);

  const themeMode: ThemeMode = snapshot?.settings.theme ?? 'system';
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

  const load = useCallback(async () => {
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      const tabId = tab?.id;
      setActiveTabId(tabId);
      setActiveTabUrl(tab?.url ?? '');
      const data = await fetchSnapshot(tabId, false);
      setSnapshot(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load NoiseGate state');
    } finally {
      setLoading(false);
    }
  }, []);

  const scheduleDelayedLoad = useCallback(
    (delayMs = 200) => {
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
      refreshTimerRef.current = window.setTimeout(() => {
        refreshTimerRef.current = null;
        void load();
      }, delayMs);
    },
    [load],
  );

  useEffect(() => {
    void load();

    const handleStorageChange = () => {
      scheduleDelayedLoad(120);
    };
    browser.storage.onChanged.addListener(handleStorageChange);

    return () => {
      browser.storage.onChanged.removeListener(handleStorageChange);
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
    };
  }, [load, scheduleDelayedLoad]);

  const isYouTubeTab = isYouTubeUrl(activeTabUrl);

  const handleToggleEnabled = async (nextEnabled: boolean) => {
    if (!snapshot) return;
    setBusyAction('toggle');
    try {
      await sendRuntimeMessage({
        type: 'UPDATE_SETTINGS',
        patch: { enabled: nextEnabled },
      });
      await load();
      scheduleDelayedLoad(220);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update toggle state');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSettingPatch = async (patch: Partial<UserSettings>) => {
    if (!snapshot) return;
    setBusyAction('settings');
    if (patch.theme) {
      setSnapshot((prev) =>
        prev ? { ...prev, settings: { ...prev.settings, theme: patch.theme! } } : prev,
      );
    }
    try {
      await sendRuntimeMessage({
        type: 'UPDATE_SETTINGS',
        patch,
      });
      await load();
      scheduleDelayedLoad(240);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update setting');
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleTheme = () => {
    const nextTheme: ThemeMode = resolvedTheme === 'dark' ? 'light' : 'dark';
    void handleSettingPatch({ theme: nextTheme });
  };

  const handleToggleReveal = async () => {
    if (!snapshot?.pageStats || typeof activeTabId !== 'number') return;
    setBusyAction('reveal');
    try {
      await sendRuntimeMessage({
        type: 'TOGGLE_REVEAL_HIDDEN',
        tabId: activeTabId,
        reveal: !snapshot.pageStats.revealHidden,
      });
      scheduleDelayedLoad(220);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not toggle reveal state');
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleList = async (listId: string, nextEnabled: boolean) => {
    if (!snapshot) return;
    setBusyAction(`list:${listId}`);
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            subscribedLists: prev.subscribedLists.map((item) =>
              item.id === listId ? { ...item, enabled: nextEnabled } : item,
            ),
          }
        : prev,
    );
    try {
      await sendRuntimeMessage({
        type: 'UPDATE_FILTER_LIST',
        listId,
        patch: { enabled: nextEnabled },
      });
      await load();
      scheduleDelayedLoad(220);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update list state');
      await load();
    } finally {
      setBusyAction(null);
    }
  };

  const handleCycleListAction = async (list: SubscribedListMeta) => {
    if (!snapshot) return;
    const nextAction = getNextCommunityAction(list.defaultAction);
    setBusyAction(`list-action:${list.id}`);
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            subscribedLists: prev.subscribedLists.map((item) =>
              item.id === list.id ? { ...item, defaultAction: nextAction } : item,
            ),
          }
        : prev,
    );
    try {
      await sendRuntimeMessage({
        type: 'UPDATE_FILTER_LIST',
        listId: list.id,
        patch: { defaultAction: nextAction },
      });
      await load();
      scheduleDelayedLoad(220);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update list action');
      await load();
    } finally {
      setBusyAction(null);
    }
  };

  const openOptions = () => {
    void browser.runtime.openOptionsPage();
  };

  const openSampleTestSearch = (handle: string) => {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(handle)}`;
    void browser.tabs.create({ url });
  };

  const stats = snapshot?.pageStats;
  const subscribedLists = snapshot?.subscribedLists ?? [];
  const enabledListsCount = subscribedLists.filter((item) => item.enabled).length;

  return (
    <div className="min-h-[200px] flex flex-col bg-[#F5F5F7] dark:bg-[#000000] text-[#1D1D1F] dark:text-[#F5F5F7] select-none">
      <header className="sticky top-0 z-20 flex items-center justify-between px-3.5 py-2.5 bg-white/85 dark:bg-[#1C1C1E]/85 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.1]">
        <div className="flex items-center gap-2.5">
          <NoiseGateLogo size={28} />
          <div>
            <h1 className="text-[14px] font-semibold tracking-[-0.015em] leading-none text-[#1D1D1F] dark:text-[#F5F5F7]">
              NoiseGate
            </h1>
            <p className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] mt-1 leading-none">
              {loading
                ? 'Loading...'
                : snapshot?.settings.enabled
                  ? 'Active'
                  : 'Paused'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <TitaniumSwitch
            size="sm"
            checked={snapshot ? snapshot.settings.enabled : false}
            disabled={!snapshot || busyAction === 'toggle'}
            onChange={handleToggleEnabled}
            label="Toggle NoiseGate filtering"
          />

          <button
            type="button"
            onClick={handleToggleTheme}
            disabled={!snapshot || busyAction === 'settings'}
            title={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={
              resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
            }
            className="w-7 h-7 rounded-lg border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:border-black/[0.16] dark:hover:border-white/[0.22] shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none flex items-center justify-center transition-[color,border-color,background-color,transform] duration-120 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-45 cursor-pointer"
          >
            {resolvedTheme === 'dark' ? (
              <Sun size={15} weight="regular" />
            ) : (
              <Moon size={15} weight="regular" />
            )}
          </button>

          <button
            type="button"
            onClick={openOptions}
            title="Open Settings"
            aria-label="Open Settings"
            className="w-7 h-7 rounded-lg border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:border-black/[0.16] dark:hover:border-white/[0.22] shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none flex items-center justify-center transition-[color,border-color,background-color,transform] duration-120 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] cursor-pointer"
          >
            <SlidersHorizontal size={15} weight="regular" />
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="px-3.5 py-2 text-[11.5px] text-[#DC2626] dark:text-[#FF453A] border-b border-[#FF3B30]/20 dark:border-[#FF453A]/30 bg-[#FF3B30]/[0.08] dark:bg-[#FF453A]/[0.14] break-words"
        >
          {error}
        </div>
      )}

      <main className="p-3 space-y-2.5">
        {snapshot && (
          <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
            <div className="px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FilmStrip
                  size={15}
                  weight="regular"
                  className="text-[#6E6E73] dark:text-[#A1A1A6] shrink-0"
                />
                <span className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                  Hide YouTube Shorts
                </span>
                {isYouTubeTab && stats && (stats.hiddenShortsCount ?? 0) > 0 && (
                  <span className="text-[11px] text-[#86868B] dark:text-[#98989D] tabular shrink-0">
                    {stats.hiddenShortsCount}
                  </span>
                )}
              </div>
              <TitaniumSwitch
                size="sm"
                checked={snapshot.settings.hideShorts}
                disabled={!snapshot.settings.enabled || busyAction !== null}
                onChange={(checked) => void handleSettingPatch({ hideShorts: checked })}
                label="Hide YouTube Shorts"
              />
            </div>

            <div className="px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CurrencyCircleDollar
                  size={15}
                  weight="regular"
                  className="text-[#6E6E73] dark:text-[#A1A1A6] shrink-0"
                />
                <span className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                  Show Monetization Status
                </span>
              </div>
              <TitaniumSwitch
                size="sm"
                checked={snapshot.settings.showMonetizationIndicator}
                disabled={!snapshot.settings.enabled || busyAction !== null}
                onChange={(checked) =>
                  void handleSettingPatch({ showMonetizationIndicator: checked })
                }
                label="Show Monetization Status"
              />
            </div>
          </section>
        )}

        <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none p-3">
          {loading && !snapshot ? (
            <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] py-1">
              Reading local rules...
            </div>
          ) : isYouTubeTab && stats ? (
            <>
              <div className="grid grid-cols-4 divide-x divide-black/[0.06] dark:divide-white/[0.08]">
                <div className="pr-2">
                  <div className="text-[10.5px] text-[#86868B] dark:text-[#98989D]">
                    Scanned
                  </div>
                  <div className="text-[16px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular mt-0.5 leading-tight">
                    {stats.scannedCards}
                  </div>
                </div>
                <div className="px-2.5">
                  <div className="text-[10.5px] text-[#86868B] dark:text-[#98989D]">
                    Labeled
                  </div>
                  <div
                    className={`text-[16px] font-semibold tabular mt-0.5 leading-tight ${
                      stats.labeledCount > 0
                        ? 'text-[#D97706] dark:text-[#FF9F0A]'
                        : 'text-[#86868B] dark:text-[#98989D]'
                    }`}
                  >
                    {stats.labeledCount}
                  </div>
                </div>
                <div className="px-2.5">
                  <div className="text-[10.5px] text-[#86868B] dark:text-[#98989D]">
                    Dimmed
                  </div>
                  <div
                    className={`text-[16px] font-semibold tabular mt-0.5 leading-tight ${
                      stats.dimmedCount > 0
                        ? 'text-[#EA580C] dark:text-[#FF9F0A]'
                        : 'text-[#86868B] dark:text-[#98989D]'
                    }`}
                  >
                    {stats.dimmedCount}
                  </div>
                </div>
                <div className="pl-2.5">
                  <div className="text-[10.5px] text-[#86868B] dark:text-[#98989D]">
                    Hidden
                  </div>
                  <div
                    className={`text-[16px] font-semibold tabular mt-0.5 leading-tight ${
                      stats.hiddenCount > 0
                        ? 'text-[#DC2626] dark:text-[#FF453A]'
                        : 'text-[#86868B] dark:text-[#98989D]'
                    }`}
                  >
                    {stats.hiddenCount}
                  </div>
                </div>
              </div>

              {stats.hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={handleToggleReveal}
                  disabled={busyAction !== null}
                  className="mt-2.5 w-full h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.12] bg-[#F5F5F7] dark:bg-[#2C2C2E] hover:bg-black/[0.06] dark:hover:bg-[#3A3A3C] text-[11.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center justify-center gap-1.5 transition-[background-color,transform] duration-120 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer"
                >
                  {stats.revealHidden ? (
                    <>
                      <EyeSlash size={14} weight="regular" />
                      <span>Re-hide filtered videos</span>
                    </>
                  ) : (
                    <>
                      <Eye size={14} weight="regular" />
                      <span>Reveal {stats.hiddenCount} hidden</span>
                    </>
                  )}
                </button>
              )}
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] leading-relaxed">
                {isYouTubeTab
                  ? 'Scroll or reload YouTube to scan feed cards.'
                  : 'Open YouTube to inspect channels, topics, and monetization.'}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openSampleTestSearch('@SuperCatLeague')}
                  className="h-7 px-2.5 rounded-lg bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white text-[11.5px] font-medium flex items-center gap-1.5 transition-[background-color,transform] duration-120 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] cursor-pointer"
                >
                  <ArrowSquareOut size={13} weight="regular" />
                  <span>Test Sample</span>
                </button>
                <button
                  type="button"
                  onClick={() => openSampleTestSearch('@MakeTechFuture')}
                  className="h-7 px-2.5 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] hover:bg-[#F5F5F7] dark:hover:bg-[#3A3A3C] text-[11.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-1.5 transition-[background-color,transform] duration-120 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] cursor-pointer"
                >
                  <ArrowSquareOut size={13} weight="regular" />
                  <span>Test Warnlist</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {snapshot && (
          <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none overflow-hidden">
            <div className="px-3 py-2 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
              <div className="flex items-center gap-1.5">
                <ListChecks
                  size={13}
                  weight="regular"
                  className="text-[#6E6E73] dark:text-[#A1A1A6] shrink-0"
                />
                <span>Community Lists</span>
              </div>
              <span className="tabular text-[#86868B] dark:text-[#98989D]">
                {enabledListsCount}/{subscribedLists.length} active
              </span>
            </div>

            {subscribedLists.length === 0 ? (
              <div className="px-3 py-3 flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
                  No community lists added yet.
                </span>
                <button
                  type="button"
                  onClick={openOptions}
                  className="h-7 px-2.5 rounded-lg bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white text-[11.5px] font-medium shrink-0 transition-[background-color,transform] duration-120 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] cursor-pointer"
                >
                  Browse Lists
                </button>
              </div>
            ) : (
              <div className="max-h-[300px] overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {subscribedLists.map((list) => {
                  const isTopicsList =
                    list.kind === 'topics' || list.defaultAction === 'pass';
                  const nextAction = getNextCommunityAction(list.defaultAction);
                  return (
                    <div
                      key={list.id}
                      className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.03] transition-[background-color] duration-100"
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-[12.5px] font-medium truncate transition-opacity duration-150 ${
                            list.enabled
                              ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                              : 'text-[#86868B] dark:text-[#98989D]'
                          }`}
                          title={list.name}
                        >
                          {list.name}
                        </div>
                        <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] flex items-center gap-1.5 mt-0.5 min-w-0">
                          {isTopicsList ? (
                            <span
                              className={`font-medium shrink-0 leading-none ${
                                list.enabled
                                  ? getListActionClass('pass')
                                  : 'text-[#86868B] dark:text-[#98989D]'
                              }`}
                            >
                              Topics
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={
                                busyAction === `list:${list.id}` ||
                                busyAction === `list-action:${list.id}`
                              }
                              onClick={() => void handleCycleListAction(list)}
                              title={`Action: ${formatListActionLabel(list.defaultAction)}. Click to switch to ${formatListActionLabel(nextAction)}.`}
                              aria-label={`${list.name} action: ${formatListActionLabel(list.defaultAction)}. Click to switch to ${formatListActionLabel(nextAction)}.`}
                              className={`-mx-1 px-1 py-0.5 rounded inline-flex items-center font-medium shrink-0 leading-none transition-[background-color,color,transform] duration-100 hover:bg-black/[0.06] dark:hover:bg-white/[0.1] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] disabled:opacity-50 cursor-pointer ${
                                list.enabled
                                  ? getListActionClass(list.defaultAction)
                                  : 'text-[#86868B] dark:text-[#98989D]'
                              }`}
                            >
                              {formatListActionLabel(list.defaultAction)}
                            </button>
                          )}
                          <span className="text-[#86868B] dark:text-[#98989D] shrink-0">
                            ·
                          </span>
                          <span className="tabular truncate">
                            {list.entryCount.toLocaleString()} channels
                          </span>
                          {list.lastError && (
                            <>
                              <span className="text-[#86868B] dark:text-[#98989D] shrink-0">
                                ·
                              </span>
                              <span className="text-[#DC2626] dark:text-[#FF453A] shrink-0">
                                Sync issue
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <TitaniumSwitch
                        size="sm"
                        checked={list.enabled}
                        disabled={
                          busyAction === `list:${list.id}` ||
                          busyAction === `list-action:${list.id}`
                        }
                        onChange={(checked) => void handleToggleList(list.id, checked)}
                        label={`Toggle ${list.name}`}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={openOptions}
              className="w-full px-3 py-2 border-t border-black/[0.06] dark:border-white/[0.08] bg-[#F5F5F7]/60 dark:bg-white/[0.03] hover:bg-black/[0.04] dark:hover:bg-white/[0.07] text-left text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF] transition-[background-color] duration-100 cursor-pointer"
            >
              Manage or add lists in Settings
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
