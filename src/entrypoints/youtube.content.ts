import { getCategoryMeta } from '@/lib/categories';
import { InPagePopoverManager } from '@/lib/inpage-popover';
import type {
  ContentBroadcast,
  EvaluateItem,
  RuntimeRequest,
  RuntimeResponse,
} from '@/lib/messages';
import {
  extractVideoId,
  formatHandle,
  normalizeChannelId,
  normalizeHandle,
  parseYouTubeChannelHref,
  sanitizeHttpUrl,
} from '@/lib/normalize';
import { createPhosphorSvg } from '@/lib/phosphor-svg';
import {
  formatMonetizationSummary,
  hasObservedYppSignals,
  TOPICS,
} from '@/lib/taxonomy';
import type {
  ChannelRef,
  PageStats,
  ResolvedDecision,
  UserSettings,
  YppSignalId,
} from '@/lib/types';

const CARD_SELECTOR = [
  'ytd-rich-item-renderer',
  'ytd-video-renderer',
  'ytd-compact-video-renderer',
  'ytd-grid-video-renderer',
  'ytd-playlist-video-renderer',
  'ytd-playlist-panel-video-renderer',
  'ytd-channel-renderer',
  'yt-lockup-view-model',
  'ytd-reel-item-renderer',
  'ytm-shorts-lockup-view-model',
].join(',');

const STYLE_ELEMENT_ID = 'noisegate-inpage-style';

const INPAGE_CSS = `
  .ng-signal-line,
  .ng-watch-bar,
  .ng-channel-bar,
  .ng-yt-menu-item {
    --ng-surface: #ffffff;
    --ng-surface-subtle: #f5f5f7;
    --ng-bar-bg: rgba(255, 255, 255, 0.88);
    --ng-border: rgba(0, 0, 0, 0.09);
    --ng-border-strong: rgba(0, 0, 0, 0.18);
    --ng-top-highlight: rgba(255, 255, 255, 0.9);
    --ng-fg: #1d1d1f;
    --ng-fg-muted: #6e6e73;
    --ng-fg-dim: #86868b;
    --ng-btn-bg: #ffffff;
    --ng-btn-bg-hover: #f5f5f7;
    --ng-btn-border: rgba(0, 0, 0, 0.12);
    --ng-btn-fg: #1d1d1f;
    --ng-ctrl-bg: rgba(0, 0, 0, 0.055);
    --ng-ctrl-bg-hover: rgba(0, 0, 0, 0.095);
    --ng-ctrl-fg: #1d1d1f;
    --ng-menu-fg: #0f0f0f;
    --ng-menu-fg-muted: #606060;
    --ng-menu-hover: rgba(0, 0, 0, 0.05);
    --ng-menu-sep: rgba(0, 0, 0, 0.1);
    --ng-focus-ring: #0071e3;
    --ng-positive: #15803d;
    --ng-positive-bg: rgba(21, 128, 61, 0.09);
    --ng-positive-border: rgba(21, 128, 61, 0.24);
    --ng-muted-bg: #f5f5f7;
    --ng-muted-border: rgba(0, 0, 0, 0.09);
    --ng-icon-color: color-mix(in srgb, var(--ng-accent, #6e6e73) 82%, #1d1d1f);
    --ng-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  }

  html[dark] .ng-signal-line,
  html[dark] .ng-watch-bar,
  html[dark] .ng-channel-bar,
  html[dark] .ng-yt-menu-item,
  ytd-app[dark] .ng-signal-line,
  ytd-app[dark] .ng-watch-bar,
  ytd-app[dark] .ng-channel-bar,
  ytd-app[dark] .ng-yt-menu-item,
  ytm-app[dark] .ng-signal-line,
  ytm-app[dark] .ng-watch-bar,
  ytm-app[dark] .ng-channel-bar,
  ytm-app[dark] .ng-yt-menu-item,
  body[dark] .ng-signal-line,
  body[dark] .ng-watch-bar,
  body[dark] .ng-channel-bar,
  body[dark] .ng-yt-menu-item,
  [dark] .ng-signal-line,
  [dark] .ng-watch-bar,
  [dark] .ng-channel-bar,
  [dark] .ng-yt-menu-item,
  html[data-ng-theme="dark"] .ng-signal-line,
  html[data-ng-theme="dark"] .ng-watch-bar,
  html[data-ng-theme="dark"] .ng-channel-bar,
  html[data-ng-theme="dark"] .ng-yt-menu-item {
    --ng-surface: #1c1c1e;
    --ng-surface-subtle: rgba(255, 255, 255, 0.06);
    --ng-bar-bg: rgba(28, 28, 30, 0.86);
    --ng-border: rgba(255, 255, 255, 0.12);
    --ng-border-strong: rgba(255, 255, 255, 0.22);
    --ng-top-highlight: rgba(255, 255, 255, 0.07);
    --ng-fg: #f5f5f7;
    --ng-fg-muted: #a1a1a6;
    --ng-fg-dim: #8e8e93;
    --ng-btn-bg: #2c2c2e;
    --ng-btn-bg-hover: #3a3a3c;
    --ng-btn-border: rgba(255, 255, 255, 0.16);
    --ng-btn-fg: #f5f5f7;
    --ng-ctrl-bg: rgba(255, 255, 255, 0.1);
    --ng-ctrl-bg-hover: rgba(255, 255, 255, 0.16);
    --ng-ctrl-fg: #f5f5f7;
    --ng-menu-fg: #f1f1f1;
    --ng-menu-fg-muted: #aaaaaa;
    --ng-menu-hover: rgba(255, 255, 255, 0.1);
    --ng-menu-sep: rgba(255, 255, 255, 0.12);
    --ng-focus-ring: #0a84ff;
    --ng-positive: #30d158;
    --ng-positive-bg: rgba(48, 209, 88, 0.14);
    --ng-positive-border: rgba(48, 209, 88, 0.28);
    --ng-muted-bg: rgba(255, 255, 255, 0.06);
    --ng-muted-border: rgba(255, 255, 255, 0.12);
    --ng-icon-color: color-mix(in srgb, var(--ng-accent, #a1a1a6) 88%, #ffffff);
    --ng-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
  }

  html[data-ng-theme="light"] .ng-signal-line,
  html[data-ng-theme="light"] .ng-watch-bar,
  html[data-ng-theme="light"] .ng-channel-bar,
  html[data-ng-theme="light"] .ng-yt-menu-item {
    --ng-surface: #ffffff;
    --ng-surface-subtle: #f5f5f7;
    --ng-bar-bg: rgba(255, 255, 255, 0.88);
    --ng-border: rgba(0, 0, 0, 0.09);
    --ng-border-strong: rgba(0, 0, 0, 0.18);
    --ng-top-highlight: rgba(255, 255, 255, 0.9);
    --ng-fg: #1d1d1f;
    --ng-fg-muted: #6e6e73;
    --ng-fg-dim: #86868b;
    --ng-btn-bg: #ffffff;
    --ng-btn-bg-hover: #f5f5f7;
    --ng-btn-border: rgba(0, 0, 0, 0.12);
    --ng-btn-fg: #1d1d1f;
    --ng-ctrl-bg: rgba(0, 0, 0, 0.055);
    --ng-ctrl-bg-hover: rgba(0, 0, 0, 0.095);
    --ng-ctrl-fg: #1d1d1f;
    --ng-menu-fg: #0f0f0f;
    --ng-menu-fg-muted: #606060;
    --ng-menu-hover: rgba(0, 0, 0, 0.05);
    --ng-menu-sep: rgba(0, 0, 0, 0.1);
    --ng-focus-ring: #0071e3;
    --ng-positive: #15803d;
    --ng-positive-bg: rgba(21, 128, 61, 0.09);
    --ng-positive-border: rgba(21, 128, 61, 0.24);
    --ng-muted-bg: #f5f5f7;
    --ng-muted-border: rgba(0, 0, 0, 0.09);
    --ng-icon-color: color-mix(in srgb, var(--ng-accent, #6e6e73) 82%, #1d1d1f);
    --ng-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  }

  [data-ng-card="1"] {
    position: relative;
  }

  [data-ng-state="dim"] ytd-thumbnail,
  [data-ng-state="dim"] yt-thumbnail-view-model,
  [data-ng-state="dim"] #thumbnail,
  [data-ng-state="dim"] yt-decorated-avatar-view-model,
  [data-ng-state="dim"] yt-avatar-shape,
  [data-ng-state="dim"] #avatar,
  [data-ng-state="dim"] #avatar-link,
  [data-ng-state="dim"] #avatar-container,
  [data-ng-state="dim"] #channel-thumbnail,
  [data-ng-state="dim"] #avatar-section,
  [data-ng-state="dim"] .yt-lockup-metadata-view-model__avatar,
  [data-ng-state="dim"] .ytLockupMetadataViewModelAvatar,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] ytd-thumbnail,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-thumbnail-view-model,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #thumbnail,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-decorated-avatar-view-model,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-avatar-shape,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #avatar,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #avatar-link,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #avatar-container,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #channel-thumbnail,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #avatar-section,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .yt-lockup-metadata-view-model__avatar,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .ytLockupMetadataViewModelAvatar {
    opacity: 0.38;
    filter: saturate(0.45);
    transition: opacity 160ms ease, filter 160ms ease;
  }

  [data-ng-state="dim"] #video-title,
  [data-ng-state="dim"] a#video-title-link,
  [data-ng-state="dim"] yt-formatted-string#video-title,
  [data-ng-state="dim"] #metadata-line,
  [data-ng-state="dim"] .yt-lockup-metadata-view-model__title,
  [data-ng-state="dim"] .yt-lockup-metadata-view-model-wiz__title,
  [data-ng-state="dim"] .yt-lockup-metadata-view-model__heading-reset,
  [data-ng-state="dim"] .yt-lockup-metadata-view-model-wiz__heading-reset,
  [data-ng-state="dim"] yt-lockup-metadata-view-model h3,
  [data-ng-state="dim"] yt-lockup-metadata-view-model a[class*="title" i],
  [data-ng-state="dim"] [class*="LockupMetadataViewModelTitle" i],
  [data-ng-state="dim"] [class*="LockupMetadataViewModelHeadingReset" i],
  [data-ng-state="dim"] yt-content-metadata-view-model:not(:has(> .ng-signal-line)),
  [data-ng-state="dim"] yt-content-metadata-view-model:has(> .ng-signal-line) > :not(.ng-signal-line),
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #video-title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] a#video-title-link,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-formatted-string#video-title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #metadata-line,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .yt-lockup-metadata-view-model__title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .yt-lockup-metadata-view-model-wiz__title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .yt-lockup-metadata-view-model__heading-reset,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .yt-lockup-metadata-view-model-wiz__heading-reset,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-lockup-metadata-view-model h3,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-lockup-metadata-view-model a[class*="title" i],
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] [class*="LockupMetadataViewModelTitle" i],
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] [class*="LockupMetadataViewModelHeadingReset" i],
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-content-metadata-view-model:not(:has(> .ng-signal-line)),
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-content-metadata-view-model:has(> .ng-signal-line) > :not(.ng-signal-line) {
    opacity: 0.52;
    transition: opacity 160ms ease;
  }

  [data-ng-state="dim"]:hover ytd-thumbnail,
  [data-ng-state="dim"]:hover yt-thumbnail-view-model,
  [data-ng-state="dim"]:hover #thumbnail,
  [data-ng-state="dim"]:hover yt-decorated-avatar-view-model,
  [data-ng-state="dim"]:hover yt-avatar-shape,
  [data-ng-state="dim"]:hover #avatar,
  [data-ng-state="dim"]:hover #avatar-link,
  [data-ng-state="dim"]:hover #avatar-container,
  [data-ng-state="dim"]:hover #channel-thumbnail,
  [data-ng-state="dim"]:hover #avatar-section,
  [data-ng-state="dim"]:hover .yt-lockup-metadata-view-model__avatar,
  [data-ng-state="dim"]:hover .ytLockupMetadataViewModelAvatar,
  [data-ng-state="dim"]:focus-within ytd-thumbnail,
  [data-ng-state="dim"]:focus-within yt-thumbnail-view-model,
  [data-ng-state="dim"]:focus-within #thumbnail,
  [data-ng-state="dim"]:focus-within yt-decorated-avatar-view-model,
  [data-ng-state="dim"]:focus-within yt-avatar-shape,
  [data-ng-state="dim"]:focus-within #avatar,
  [data-ng-state="dim"]:focus-within #avatar-link,
  [data-ng-state="dim"]:focus-within #avatar-container,
  [data-ng-state="dim"]:focus-within #channel-thumbnail,
  [data-ng-state="dim"]:focus-within #avatar-section,
  [data-ng-state="dim"]:focus-within .yt-lockup-metadata-view-model__avatar,
  [data-ng-state="dim"]:focus-within .ytLockupMetadataViewModelAvatar,
  [data-ng-state="dim"]:hover #video-title,
  [data-ng-state="dim"]:hover a#video-title-link,
  [data-ng-state="dim"]:hover yt-formatted-string#video-title,
  [data-ng-state="dim"]:hover #metadata-line,
  [data-ng-state="dim"]:hover .yt-lockup-metadata-view-model__title,
  [data-ng-state="dim"]:hover .yt-lockup-metadata-view-model-wiz__title,
  [data-ng-state="dim"]:hover .yt-lockup-metadata-view-model__heading-reset,
  [data-ng-state="dim"]:hover .yt-lockup-metadata-view-model-wiz__heading-reset,
  [data-ng-state="dim"]:hover yt-lockup-metadata-view-model h3,
  [data-ng-state="dim"]:hover yt-lockup-metadata-view-model a[class*="title" i],
  [data-ng-state="dim"]:hover [class*="LockupMetadataViewModelTitle" i],
  [data-ng-state="dim"]:hover [class*="LockupMetadataViewModelHeadingReset" i],
  [data-ng-state="dim"]:hover yt-content-metadata-view-model:not(:has(> .ng-signal-line)),
  [data-ng-state="dim"]:hover yt-content-metadata-view-model:has(> .ng-signal-line) > :not(.ng-signal-line),
  [data-ng-state="dim"]:focus-within #video-title,
  [data-ng-state="dim"]:focus-within a#video-title-link,
  [data-ng-state="dim"]:focus-within yt-formatted-string#video-title,
  [data-ng-state="dim"]:focus-within #metadata-line,
  [data-ng-state="dim"]:focus-within .yt-lockup-metadata-view-model__title,
  [data-ng-state="dim"]:focus-within .yt-lockup-metadata-view-model-wiz__title,
  [data-ng-state="dim"]:focus-within .yt-lockup-metadata-view-model__heading-reset,
  [data-ng-state="dim"]:focus-within .yt-lockup-metadata-view-model-wiz__heading-reset,
  [data-ng-state="dim"]:focus-within yt-lockup-metadata-view-model h3,
  [data-ng-state="dim"]:focus-within yt-lockup-metadata-view-model a[class*="title" i],
  [data-ng-state="dim"]:focus-within [class*="LockupMetadataViewModelTitle" i],
  [data-ng-state="dim"]:focus-within [class*="LockupMetadataViewModelHeadingReset" i],
  [data-ng-state="dim"]:focus-within yt-content-metadata-view-model:not(:has(> .ng-signal-line)),
  [data-ng-state="dim"]:focus-within yt-content-metadata-view-model:has(> .ng-signal-line) > :not(.ng-signal-line),
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover ytd-thumbnail,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover yt-thumbnail-view-model,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover #thumbnail,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover yt-decorated-avatar-view-model,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover yt-avatar-shape,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover #avatar,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover #avatar-link,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover #avatar-container,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover #channel-thumbnail,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover #avatar-section,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover .yt-lockup-metadata-view-model__avatar,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover .ytLockupMetadataViewModelAvatar,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within ytd-thumbnail,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within yt-thumbnail-view-model,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within #thumbnail,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within yt-decorated-avatar-view-model,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within yt-avatar-shape,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within #avatar,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within #avatar-link,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within #avatar-container,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within #channel-thumbnail,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within #avatar-section,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within .yt-lockup-metadata-view-model__avatar,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within .ytLockupMetadataViewModelAvatar,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover #video-title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover a#video-title-link,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover yt-formatted-string#video-title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover #metadata-line,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover .yt-lockup-metadata-view-model__title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover .yt-lockup-metadata-view-model-wiz__title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover .yt-lockup-metadata-view-model__heading-reset,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover .yt-lockup-metadata-view-model-wiz__heading-reset,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover yt-lockup-metadata-view-model h3,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover yt-lockup-metadata-view-model a[class*="title" i],
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover [class*="LockupMetadataViewModelTitle" i],
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover [class*="LockupMetadataViewModelHeadingReset" i],
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover yt-content-metadata-view-model:not(:has(> .ng-signal-line)),
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:hover yt-content-metadata-view-model:has(> .ng-signal-line) > :not(.ng-signal-line),
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within #video-title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within a#video-title-link,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within yt-formatted-string#video-title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within #metadata-line,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within .yt-lockup-metadata-view-model__title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within .yt-lockup-metadata-view-model-wiz__title,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within .yt-lockup-metadata-view-model__heading-reset,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within .yt-lockup-metadata-view-model-wiz__heading-reset,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within yt-lockup-metadata-view-model h3,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within yt-lockup-metadata-view-model a[class*="title" i],
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within [class*="LockupMetadataViewModelTitle" i],
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within [class*="LockupMetadataViewModelHeadingReset" i],
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within yt-content-metadata-view-model:not(:has(> .ng-signal-line)),
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"]:focus-within yt-content-metadata-view-model:has(> .ng-signal-line) > :not(.ng-signal-line) {
    opacity: 1;
    filter: none;
  }

  [data-ng-state="dim"] .ng-signal-line,
  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .ng-signal-line {
    opacity: 1;
  }

  [data-ng-state="hide"] {
    display: none !important;
  }

  html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] {
    display: revert !important;
  }

  @media (prefers-reduced-motion: reduce) {
    [data-ng-state="dim"] ytd-thumbnail,
    [data-ng-state="dim"] yt-thumbnail-view-model,
    [data-ng-state="dim"] #thumbnail,
    [data-ng-state="dim"] yt-decorated-avatar-view-model,
    [data-ng-state="dim"] yt-avatar-shape,
    [data-ng-state="dim"] #avatar,
    [data-ng-state="dim"] #avatar-link,
    [data-ng-state="dim"] #avatar-container,
    [data-ng-state="dim"] #channel-thumbnail,
    [data-ng-state="dim"] #avatar-section,
    [data-ng-state="dim"] .yt-lockup-metadata-view-model__avatar,
    [data-ng-state="dim"] .ytLockupMetadataViewModelAvatar,
    [data-ng-state="dim"] #video-title,
    [data-ng-state="dim"] a#video-title-link,
    [data-ng-state="dim"] yt-formatted-string#video-title,
    [data-ng-state="dim"] #metadata-line,
    [data-ng-state="dim"] .yt-lockup-metadata-view-model__title,
    [data-ng-state="dim"] .yt-lockup-metadata-view-model-wiz__title,
    [data-ng-state="dim"] .yt-lockup-metadata-view-model__heading-reset,
    [data-ng-state="dim"] .yt-lockup-metadata-view-model-wiz__heading-reset,
    [data-ng-state="dim"] yt-lockup-metadata-view-model h3,
    [data-ng-state="dim"] yt-lockup-metadata-view-model a[class*="title" i],
    [data-ng-state="dim"] [class*="LockupMetadataViewModelTitle" i],
    [data-ng-state="dim"] [class*="LockupMetadataViewModelHeadingReset" i],
    [data-ng-state="dim"] yt-content-metadata-view-model:not(:has(> .ng-signal-line)),
    [data-ng-state="dim"] yt-content-metadata-view-model:has(> .ng-signal-line) > :not(.ng-signal-line),
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] ytd-thumbnail,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-thumbnail-view-model,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #thumbnail,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-decorated-avatar-view-model,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-avatar-shape,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #avatar,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #avatar-link,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #avatar-container,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #channel-thumbnail,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #avatar-section,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .yt-lockup-metadata-view-model__avatar,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .ytLockupMetadataViewModelAvatar,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #video-title,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] a#video-title-link,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-formatted-string#video-title,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] #metadata-line,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .yt-lockup-metadata-view-model__title,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .yt-lockup-metadata-view-model-wiz__title,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .yt-lockup-metadata-view-model__heading-reset,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] .yt-lockup-metadata-view-model-wiz__heading-reset,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-lockup-metadata-view-model h3,
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-lockup-metadata-view-model a[class*="title" i],
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] [class*="LockupMetadataViewModelTitle" i],
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] [class*="LockupMetadataViewModelHeadingReset" i],
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-content-metadata-view-model:not(:has(> .ng-signal-line)),
    html[data-ng-reveal-hidden="1"] [data-ng-state="hide"] yt-content-metadata-view-model:has(> .ng-signal-line) > :not(.ng-signal-line),
    .ng-signal-line,
    .ng-yt-menu-item,
    .ng-watch-action-btn {
      transition: none !important;
    }
  }

  @media (prefers-reduced-transparency: reduce) {
    .ng-signal-line,
    .ng-watch-bar,
    .ng-channel-bar {
      background: var(--ng-surface) !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
  }

  .ng-signal-line {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: 7px;
    width: fit-content;
    max-width: 100%;
    height: 24px;
    margin-top: 6px;
    padding: 3px 9px 3px 8px;
    border: 1px solid var(--ng-border);
    border-radius: 9px;
    background: var(--ng-bar-bg);
    backdrop-filter: blur(12px) saturate(135%);
    -webkit-backdrop-filter: blur(12px) saturate(135%);
    box-shadow: inset 0 1px 0 var(--ng-top-highlight), var(--ng-shadow);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif;
    font-size: 11.5px;
    line-height: 1.25;
    font-weight: 500;
    color: var(--ng-fg-muted);
    overflow: hidden;
    box-sizing: border-box;
    opacity: 1;
    cursor: pointer;
    transition: background-color 120ms cubic-bezier(0.23, 1, 0.32, 1), border-color 120ms cubic-bezier(0.23, 1, 0.32, 1), transform 90ms cubic-bezier(0.23, 1, 0.32, 1);
  }

  .ng-signal-line:hover {
    background: var(--ng-ctrl-bg-hover);
    border-color: var(--ng-border-strong);
  }

  .ng-signal-line:active {
    transform: scale(0.98);
  }

  .ng-signal-line:focus-visible {
    outline: 2px solid var(--ng-focus-ring);
    outline-offset: 1px;
  }

  .ng-signal-line .ng-signal-label {
    color: var(--ng-fg);
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ng-signal-line .ng-signal-divider {
    width: 1px;
    height: 11px;
    background: var(--ng-border);
    flex-shrink: 0;
  }

  .ng-signal-line .ng-signal-source {
    color: var(--ng-fg-muted);
    font-weight: 400;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }

  .ng-signal-line .ng-signal-evidence {
    flex-shrink: 0;
    color: var(--ng-fg-muted);
    display: inline-flex;
    align-items: center;
    opacity: 0.9;
    text-decoration: none;
    margin-left: 1px;
    border-radius: 3px;
  }

  .ng-signal-line .ng-signal-evidence:hover {
    color: var(--ng-fg);
    opacity: 1;
  }

  .ng-signal-line .ng-signal-evidence:focus-visible {
    outline: 2px solid var(--ng-focus-ring);
    outline-offset: 1px;
  }

  #channel-info:has(> .ng-signal-line),
  #byline-container:has(> .ng-signal-line) {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    row-gap: 4px;
  }

  #channel-info:has(> .ng-signal-line) ytd-channel-name,
  #byline-container:has(> .ng-signal-line) ytd-channel-name {
    flex: 0 1 auto;
    min-width: 0;
  }

  #channel-info > .ng-signal-line,
  #byline-container > .ng-signal-line {
    margin-top: 0;
    margin-left: 8px;
    height: 20px;
    padding: 2px 7px 2px 6px;
    border-radius: 6px;
    font-size: 11px;
    line-height: 1.2;
    gap: 5px;
    align-self: center;
    flex-shrink: 0;
  }

  #channel-info > .ng-signal-line .ng-status-dot,
  #byline-container > .ng-signal-line .ng-status-dot {
    width: 5px;
    height: 5px;
  }

  #channel-info > .ng-signal-line .ng-signal-divider,
  #byline-container > .ng-signal-line .ng-signal-divider {
    height: 10px;
  }

  #channel-info > .ng-signal-line .ng-signal-evidence svg,
  #byline-container > .ng-signal-line .ng-signal-evidence svg {
    width: 11px;
    height: 11px;
  }

  .ng-yt-menu-item {
    display: flex;
    align-items: center;
    gap: 16px;
    width: 100%;
    height: 36px;
    min-height: 36px;
    margin: 4px 0 0;
    padding: 0 16px;
    border: 0;
    border-top: 1px solid var(--ng-menu-sep);
    border-radius: 0;
    background: transparent;
    color: var(--ng-menu-fg);
    font-family: "Roboto", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif;
    font-size: 14px;
    font-weight: 400;
    line-height: 20px;
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
    box-sizing: border-box;
    transition: background-color 90ms ease;
  }

  .ng-yt-menu-item:hover,
  .ng-yt-menu-item:focus-visible {
    background: var(--ng-menu-hover);
    outline: none;
  }

  .ng-yt-menu-item:focus-visible {
    box-shadow: inset 2px 0 0 var(--ng-focus-ring);
  }

  .ng-yt-menu-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    color: var(--ng-menu-fg);
  }

  yt-sheet-view-model:has(.ng-yt-menu-item) {
    max-height: min(520px, 85vh) !important;
    min-width: 216px;
  }

  .ng-yt-menu-item[data-ng-active="1"] .ng-yt-menu-icon {
    color: var(--ng-icon-color, var(--ng-menu-fg));
  }

  .ng-yt-menu-text {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    flex: 1;
    overflow: hidden;
    white-space: nowrap;
  }

  .ng-yt-menu-title {
    font-weight: 500;
    color: var(--ng-menu-fg);
    flex-shrink: 0;
  }

  .ng-yt-menu-sub {
    color: var(--ng-menu-fg-muted);
    font-size: 13px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  html[data-ng-hide-shorts="1"] ytd-rich-shelf-renderer[is-shorts],
  html[data-ng-hide-shorts="1"] ytd-reel-shelf-renderer,
  html[data-ng-hide-shorts="1"] grid-shelf-view-model:has(ytm-shorts-lockup-view-model, ytd-reel-item-renderer, a[href^="/shorts/"], a[href^="https://www.youtube.com/shorts/"], a[href^="https://m.youtube.com/shorts/"]),
  html[data-ng-hide-shorts="1"] ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts], ytd-reel-shelf-renderer, ytm-shorts-lockup-view-model, ytd-reel-item-renderer),
  html[data-ng-hide-shorts="1"] ytd-rich-item-renderer[is-slim-media],
  html[data-ng-hide-shorts="1"] ytd-rich-item-renderer:has(ytm-shorts-lockup-view-model, ytd-reel-item-renderer, a[href^="/shorts/"], a[href^="https://www.youtube.com/shorts/"], a[href^="https://m.youtube.com/shorts/"]),
  html[data-ng-hide-shorts="1"] ytd-video-renderer:has(a[href^="/shorts/"], a[href^="https://www.youtube.com/shorts/"], a[href^="https://m.youtube.com/shorts/"]),
  html[data-ng-hide-shorts="1"] ytd-compact-video-renderer:has(a[href^="/shorts/"], a[href^="https://www.youtube.com/shorts/"], a[href^="https://m.youtube.com/shorts/"]),
  html[data-ng-hide-shorts="1"] ytd-grid-video-renderer:has(a[href^="/shorts/"], a[href^="https://www.youtube.com/shorts/"], a[href^="https://m.youtube.com/shorts/"]),
  html[data-ng-hide-shorts="1"] yt-lockup-view-model:has(a[href^="/shorts/"], a[href^="https://www.youtube.com/shorts/"], a[href^="https://m.youtube.com/shorts/"]),
  html[data-ng-hide-shorts="1"] ytd-reel-item-renderer,
  html[data-ng-hide-shorts="1"] ytm-shorts-lockup-view-model,
  html[data-ng-hide-shorts="1"] ytm-shorts-lockup-view-model-v2,
  html[data-ng-hide-shorts="1"] ytd-guide-entry-renderer:has(a[title="Shorts"], a[href="/shorts"], a[href^="/shorts?"]),
  html[data-ng-hide-shorts="1"] ytd-mini-guide-entry-renderer:has(a[title="Shorts"], a[href="/shorts"], a[href^="/shorts?"]),
  html[data-ng-hide-shorts="1"] ytm-pivot-bar-item-renderer:has(.pivot-shorts),
  html[data-ng-hide-shorts="1"] yt-tab-shape[tab-title="Shorts"],
  html[data-ng-hide-shorts="1"] [data-ng-shorts-hidden="1"] {
    display: none !important;
  }

  .ng-watch-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 12px;
    width: 100%;
    margin: 10px 0 2px;
    padding: 7px 9px 7px 12px;
    border: 1px solid var(--ng-border);
    border-radius: 12px;
    background: var(--ng-bar-bg);
    backdrop-filter: blur(14px) saturate(140%);
    -webkit-backdrop-filter: blur(14px) saturate(140%);
    box-shadow: inset 0 1px 0 var(--ng-top-highlight), var(--ng-shadow);
    color: var(--ng-fg);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif;
    font-size: 12.5px;
    line-height: 1.35;
    box-sizing: border-box;
  }

  .ng-channel-bar {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 12px;
    width: fit-content;
    max-width: 100%;
    margin: 10px 0 2px;
    padding: 6px 8px 6px 12px;
    border: 1px solid var(--ng-border);
    border-radius: 12px;
    background: var(--ng-bar-bg);
    backdrop-filter: blur(14px) saturate(140%);
    -webkit-backdrop-filter: blur(14px) saturate(140%);
    box-shadow: inset 0 1px 0 var(--ng-top-highlight), var(--ng-shadow);
    color: var(--ng-fg);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif;
    font-size: 12px;
    line-height: 1.35;
    box-sizing: border-box;
    align-self: flex-start;
  }

  .ng-channel-bar[data-ng-dock="standalone"] {
    max-width: min(1284px, calc(100% - 32px));
    margin: 8px 0 6px max(0px, calc((100% - 1284px) / 2));
  }

  .ng-watch-bar-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex-wrap: wrap;
  }

  .ng-status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--ng-accent, #86868b);
  }

  .ng-watch-bar-text {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .ng-strip-strong {
    color: var(--ng-fg);
    font-weight: 600;
  }

  .ng-strip-divider {
    width: 1px;
    height: 14px;
    background: var(--ng-border);
    flex-shrink: 0;
  }

  .ng-strip-item {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--ng-fg-muted);
    font-weight: 500;
  }

  .ng-strip-muted {
    color: var(--ng-fg-muted);
    font-size: 12px;
  }

  .ng-watch-bar-note {
    color: var(--ng-fg-muted);
    font-size: 12px;
  }

  .ng-ypp-tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 0;
    border: none;
    background: transparent;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.25;
  }

  .ng-ypp-tag.ng-ypp-positive {
    color: var(--ng-positive);
  }

  .ng-ypp-tag.ng-ypp-muted {
    color: var(--ng-fg-muted);
    font-weight: 500;
  }

  .ng-watch-action-btn {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 26px;
    padding: 0 11px;
    border-radius: 9px;
    border: none;
    background: var(--ng-ctrl-bg);
    color: var(--ng-ctrl-fg);
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    letter-spacing: -0.005em;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 120ms cubic-bezier(0.23, 1, 0.32, 1), color 120ms cubic-bezier(0.23, 1, 0.32, 1), transform 90ms cubic-bezier(0.23, 1, 0.32, 1);
  }

  .ng-watch-action-btn:hover {
    background: var(--ng-ctrl-bg-hover);
  }

  .ng-watch-action-btn:active {
    transform: scale(0.97);
  }

  .ng-watch-action-btn:focus-visible {
    outline: 2px solid var(--ng-focus-ring);
    outline-offset: 2px;
  }
`;

interface WatchBridgeDetail {
  videoId?: string;
  channelId?: string;
  handle?: string;
  channelName?: string;
  hasOfficialDisclosure: boolean;
  disclosureSource?: 'watch-data';
  youtubeCategory?: string;
  hasPaidPromotion?: boolean;
  yppSignals?: YppSignalId[];
  monetizationInspected?: boolean;
  monetizationDetected?: boolean;
}

interface ChannelBridgeDetail {
  urlPath?: string;
  channelId?: string;
  handle?: string;
  channelName?: string;
  yppSignals?: YppSignalId[];
  monetizationInspected?: boolean;
  monetizationDetected?: boolean;
}

interface CardRecord {
  ref: ChannelRef;
  decision: ResolvedDecision;
  signature: string;
}

function detectYouTubeDarkMode(): boolean {
  if (
    document.documentElement.hasAttribute('dark') ||
    Boolean(document.querySelector('ytd-app[dark], ytm-app[dark], body[dark]'))
  ) {
    return true;
  }
  if (document.documentElement.hasAttribute('light')) {
    return false;
  }
  if (document.querySelector('ytd-app, ytm-app')) {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function syncThemeAttribute(): void {
  const next = detectYouTubeDarkMode() ? 'dark' : 'light';
  if (document.documentElement.dataset.ngTheme !== next) {
    document.documentElement.dataset.ngTheme = next;
  }
}

function parseBridgeDetail<T>(raw: unknown): T | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') {
    return raw as T;
  }
  return null;
}

async function sendRuntime<T>(request: RuntimeRequest): Promise<T> {
  const response = (await browser.runtime.sendMessage(request)) as
    | RuntimeResponse<T>
    | undefined;
  if (!response || !response.ok) {
    throw new Error(response?.error ?? 'Extension communication failed');
  }
  return response.data;
}

function findChannelBarMount(browseRoot: Element): {
  host: HTMLElement;
  position: 'append' | 'afterend';
  dockVariant: 'inline' | 'column' | 'standalone';
} | null {
  const headlineInfo = browseRoot.querySelector<HTMLElement>(
    [
      'yt-page-header-view-model .yt-page-header-view-model__page-header-headline-info',
      'yt-page-header-view-model .yt-page-header-view-model-wiz__page-header-headline-info',
    ].join(', '),
  );
  if (headlineInfo) {
    const viewModel = headlineInfo.closest<HTMLElement>(
      'yt-page-header-view-model, yt-page-header-view-model-wiz',
    );
    const actions = viewModel?.querySelector<HTMLElement>(
      'yt-flexible-actions-view-model',
    );
    if (actions && !headlineInfo.contains(actions) && viewModel) {
      return { host: viewModel, position: 'append', dockVariant: 'column' };
    }
    return { host: headlineInfo, position: 'append', dockVariant: 'inline' };
  }

  const pageHeaderViewModel = browseRoot.querySelector<HTMLElement>(
    'yt-page-header-view-model, yt-page-header-view-model-wiz',
  );
  if (pageHeaderViewModel) {
    return { host: pageHeaderViewModel, position: 'append', dockVariant: 'column' };
  }

  const legacyMeta = browseRoot.querySelector<HTMLElement>(
    'ytd-c4-tabbed-header-renderer #inner-header-container #meta',
  );
  if (legacyMeta) {
    return { host: legacyMeta, position: 'append', dockVariant: 'inline' };
  }

  const legacyInner = browseRoot.querySelector<HTMLElement>(
    'ytd-c4-tabbed-header-renderer #inner-header-container',
  );
  if (legacyInner) {
    return { host: legacyInner, position: 'afterend', dockVariant: 'standalone' };
  }

  const pageHeaderFallback = browseRoot.querySelector<HTMLElement>('#page-header');
  if (pageHeaderFallback) {
    return { host: pageHeaderFallback, position: 'afterend', dockVariant: 'standalone' };
  }

  return null;
}

interface ActiveMenuContext {
  card: HTMLElement;
  anchorEl: HTMLElement;
  ref: ChannelRef;
  decision: ResolvedDecision;
  timestamp: number;
}

const MENU_CONTEXT_TTL_MS = 4000;

const CARD_MENU_TRIGGER_SELECTOR = [
  'ytd-menu-renderer button',
  'ytd-menu-renderer yt-icon-button',
  '#menu button',
  '#menu yt-icon-button',
  'button-view-model button',
  'yt-button-shape button',
  '.yt-lockup-metadata-view-model__menu-button button',
  '.yt-lockup-metadata-view-model-wiz__menu-button button',
  '.shortsLockupViewModelHostOutsideMetadataMenu button',
  '[class*="menuButton" i] button',
  '[class*="menu-button" i] button',
  'yt-icon-button.dropdown-trigger',
  'button[aria-label*="Action menu" i]',
  'button[aria-label*="Weitere Aktionen" i]',
  'button[aria-label*="Mehr Aktionen" i]',
  'button[aria-label*="More actions" i]',
  'button[aria-haspopup="true"]',
  'button[aria-haspopup="menu"]',
].join(', ');

const THUMBNAIL_OVERLAY_SELECTOR = [
  'ytd-thumbnail',
  'yt-thumbnail-view-model',
  '#thumbnail',
  '#video-preview',
  '#overlays',
  '#hover-overlays',
  'ytd-thumbnail-overlay-toggle-button-renderer',
  '[class*="ThumbnailHoverOverlay" i]',
  '.ng-signal-line',
].join(', ');

function findOutermostCard(el: Element): HTMLElement | null {
  let current = el.closest<HTMLElement>(CARD_SELECTOR);
  while (current?.parentElement) {
    const parentCard = current.parentElement.closest<HTMLElement>(CARD_SELECTOR);
    if (!parentCard) break;
    current = parentCard;
  }
  return current;
}

const POPUP_DROPDOWN_SELECTOR = [
  'ytd-popup-container tp-yt-iron-dropdown',
  'ytm-popup-container tp-yt-iron-dropdown',
  'tp-yt-iron-dropdown.ytd-popup-container',
].join(', ');

const MENU_LIST_SELECTOR = [
  'ytd-menu-popup-renderer tp-yt-paper-listbox#items',
  'tp-yt-paper-listbox#items',
  'ytd-menu-popup-renderer #items',
  'yt-sheet-view-model yt-list-view-model',
  'yt-list-view-model',
  '[role="listbox"]',
  '[role="menu"]',
].join(', ');

function createEmptyDecision(): ResolvedDecision {
  return {
    action: 'none',
    origin: 'none',
    category: '',
    primaryLabel: '',
    sourceName: '',
    listMatches: [],
    hasOfficialDisclosure: false,
    disclosureVideoCount: 0,
    overrodeListCount: 0,
    topics: [],
    observedYppSignals: [],
    monetizationInspected: false,
    monetizationStatus: 'unknown',
    hasPaidPromotion: false,
  };
}

function resolveEventTargetElement(e: Event): Element | null {
  if (typeof e.composedPath === 'function') {
    const path = e.composedPath();
    for (let i = 0; i < path.length; i++) {
      const node = path[i];
      if (node instanceof Element) {
        return node;
      }
    }
  }
  return e.target instanceof Element ? e.target : null;
}

function getCandidateDropdowns(): HTMLElement[] {
  const ironDropdowns = Array.from(
    document.querySelectorAll<HTMLElement>(POPUP_DROPDOWN_SELECTOR),
  );
  if (ironDropdowns.length > 0) {
    return ironDropdowns;
  }
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      'ytd-popup-container ytd-menu-popup-renderer, ytd-popup-container yt-sheet-view-model, ytm-popup-container ytd-menu-popup-renderer, ytm-popup-container yt-sheet-view-model',
    ),
  );
}

function isDropdownVisible(dropdown: HTMLElement): boolean {
  if (!dropdown.isConnected) return false;
  const ariaHidden = dropdown.getAttribute('aria-hidden');
  if (ariaHidden !== null && ariaHidden !== 'false') return false;
  if (dropdown.hasAttribute('hidden')) return false;
  const style = window.getComputedStyle(dropdown);
  if (style.display === 'none' || style.visibility === 'hidden') {
    return false;
  }
  const rect = dropdown.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function dismissNativeDropdown(dropdown: HTMLElement): void {
  const activeEl = document.activeElement;
  if (activeEl instanceof HTMLElement && dropdown.contains(activeEl)) {
    activeEl.blur();
  }
  const ironDropdown = dropdown as HTMLElement & {
    opened?: boolean;
    close?: () => void;
    cancel?: () => void;
  };
  if (typeof ironDropdown.cancel === 'function') {
    try {
      ironDropdown.cancel();
    } catch {
    }
  } else if (typeof ironDropdown.close === 'function') {
    try {
      ironDropdown.close();
    } catch {
    }
  }
  if ('opened' in ironDropdown) {
    try {
      ironDropdown.opened = false;
    } catch {
    }
  }
  dropdown.setAttribute('aria-hidden', 'true');
  dropdown.style.display = 'none';
  delete dropdown.dataset.ngMenuBoundAt;
  dropdown.querySelectorAll('.ng-yt-menu-item').forEach((el) => el.remove());
  document.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'Escape',
      code: 'Escape',
      keyCode: 27,
      bubbles: true,
      cancelable: true,
    }),
  );
}

interface VisibleOwnerSummary {
  channelId?: string;
  handle?: string;
  channelName: string;
  decision: ResolvedDecision;
}

interface VisibleChannelEntry extends VisibleOwnerSummary {
  isPageOwner: boolean;
  inViewport: boolean;
  top: number;
  left: number;
}

export default defineContentScript({
  matches: ['*://www.youtube.com/*', '*://m.youtube.com/*'],
  runAt: 'document_idle',
  main(ctx) {
    const popover = new InPagePopoverManager();
    let cardRecords = new WeakMap<HTMLElement, CardRecord>();
    const reportedDisclosures = new Set<string>();
    const reportedTelemetrySignatures = new Set<string>();

    let revealHidden = false;
    let scanTimer: number | null = null;
    let navFallbackTimer: number | null = null;
    let scrollStatsTimer: number | null = null;
    let scanInFlight = false;
    let rescanQueued = false;
    let hydratingFromScan = false;
    let lastWatchBridgeInfo: WatchBridgeDetail | null = null;
    let lastChannelBridgeInfo: ChannelBridgeDetail | null = null;
    let lastWatchVisible: VisibleOwnerSummary | null = null;
    let lastChannelVisible: VisibleOwnerSummary | null = null;
    let lastHiddenShortsCount = 0;
    let activeMenuContext: ActiveMenuContext | null = null;
    let observedPopupContainer: Element | null = null;
    let menuObserver: MutationObserver | null = null;
    let lastReportedStatsSig = '';
    let isInvalidated = false;

    let cachedEnabled = true;
    let cachedShowTriggers = true;
    let cachedShowMonetization = true;
    let cachedShowTopic = true;
    let cachedSubmissionRepo = 'zyniotech/noisegate-lists';
    let cachedHideShorts = false;
    let cachedRedirectShorts = false;

    const SHORTS_LINK_SELECTOR =
      'a[href^="/shorts/"], a[href^="https://www.youtube.com/shorts/"], a[href^="https://m.youtube.com/shorts/"]';

    function isShortsCard(card: HTMLElement): boolean {
      if (
        card.matches(
          'ytd-reel-item-renderer, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, ytd-rich-item-renderer[is-slim-media]',
        )
      ) {
        return true;
      }
      if (card.closest('ytd-rich-shelf-renderer[is-shorts], ytd-reel-shelf-renderer')) {
        return true;
      }
      return Boolean(
        card.querySelector(
          `ytd-reel-item-renderer, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, ${SHORTS_LINK_SELECTOR}`,
        ),
      );
    }

    function maybeRedirectShortsToWatch(): boolean {
      if (!cachedEnabled || !cachedRedirectShorts) return false;
      const match = location.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]{11})(?:\/|$)/);
      if (!match?.[1]) return false;
      window.location.replace(`/watch?v=${match[1]}`);
      return true;
    }

    function syncShortsVisibility(active: boolean): number {
      if (!active) {
        delete document.documentElement.dataset.ngHideShorts;
        document.querySelectorAll<HTMLElement>('[data-ng-shorts-hidden="1"]').forEach((el) => {
          delete el.dataset.ngShortsHidden;
        });
        return 0;
      }

      document.documentElement.dataset.ngHideShorts = '1';

      const hiddenContainers = new Set<HTMLElement>();

      document
        .querySelectorAll<HTMLElement>(
          'ytd-rich-shelf-renderer[is-shorts], ytd-reel-shelf-renderer, grid-shelf-view-model',
        )
        .forEach((shelf) => {
          if (
            shelf.matches('ytd-rich-shelf-renderer[is-shorts], ytd-reel-shelf-renderer') ||
            shelf.querySelector(
              `ytm-shorts-lockup-view-model, ytd-reel-item-renderer, ${SHORTS_LINK_SELECTOR}`,
            )
          ) {
            shelf.dataset.ngShortsHidden = '1';
            const richSection = shelf.closest<HTMLElement>('ytd-rich-section-renderer');
            if (richSection) {
              richSection.dataset.ngShortsHidden = '1';
            }
            hiddenContainers.add(shelf);
          }
        });

      document.querySelectorAll<HTMLElement>('ytd-shelf-renderer').forEach((shelf) => {
        const titleText = shelf
          .querySelector<HTMLElement>('#title, #title-container')
          ?.textContent?.trim()
          .toLowerCase();
        const hasShortsLink = Boolean(
          shelf.querySelector(
            `ytd-reel-item-renderer, ytm-shorts-lockup-view-model, ${SHORTS_LINK_SELECTOR}`,
          ),
        );
        if (titleText === 'shorts' || hasShortsLink) {
          const allItemsAreShorts =
            titleText === 'shorts' ||
            Array.from(shelf.querySelectorAll<HTMLElement>('ytd-video-renderer, yt-lockup-view-model')).every(
              (item) => Boolean(item.querySelector(SHORTS_LINK_SELECTOR)),
            );
          if (allItemsAreShorts) {
            shelf.dataset.ngShortsHidden = '1';
            hiddenContainers.add(shelf);
          }
        }
      });

      document
        .querySelectorAll<HTMLElement>(
          'ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer, ytm-pivot-bar-item-renderer',
        )
        .forEach((entry) => {
          const link = entry.querySelector<HTMLAnchorElement>('a');
          const href = link?.getAttribute('href') ?? '';
          const title = link?.getAttribute('title')?.trim().toLowerCase() ?? '';
          const label = entry.textContent?.trim().toLowerCase() ?? '';
          if (
            title === 'shorts' ||
            label === 'shorts' ||
            href === '/shorts' ||
            href.startsWith('/shorts?') ||
            Boolean(entry.querySelector('.pivot-shorts'))
          ) {
            entry.dataset.ngShortsHidden = '1';
          }
        });

      document
        .querySelectorAll<HTMLElement>('yt-tab-shape, tp-yt-paper-tab')
        .forEach((tabEl) => {
          const tabTitle = tabEl.getAttribute('tab-title')?.trim().toLowerCase();
          const label = tabEl.textContent?.trim().toLowerCase();
          if (tabTitle === 'shorts' || label === 'shorts') {
            tabEl.dataset.ngShortsHidden = '1';
          }
        });

      document
        .querySelectorAll<HTMLElement>('yt-chip-cloud-chip-renderer')
        .forEach((chip) => {
          const label = chip.textContent?.trim().toLowerCase();
          if (label === 'shorts') {
            chip.dataset.ngShortsHidden = '1';
          }
        });

      let standaloneShortsCards = 0;
      document.querySelectorAll<HTMLElement>(CARD_SELECTOR).forEach((card) => {
        if (isShortsCard(card)) {
          if (!card.closest('[data-ng-shorts-hidden="1"], ytd-rich-shelf-renderer[is-shorts], ytd-reel-shelf-renderer')) {
            standaloneShortsCards++;
          }
          card.dataset.ngShortsHidden = '1';
          delete card.dataset.ngState;
          delete card.dataset.ngHasSignal;
          card.style.removeProperty('--ng-accent');
          card.querySelector('.ng-signal-line')?.remove();
        }
      });

      return hiddenContainers.size + standaloneShortsCards;
    }

    let observedThemeApp: Element | null = null;
    const handleThemeChange = (): void => {
      if (cachedEnabled) {
        syncThemeAttribute();
      }
    };
    const themeObserver = new MutationObserver(() => {
      handleThemeChange();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['dark', 'light'],
    });
    const darkColorSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    darkColorSchemeQuery.addEventListener('change', handleThemeChange);

    function injectStyles(): void {
      const ytAppNode = document.querySelector('ytd-app, ytm-app');
      if (ytAppNode && ytAppNode !== observedThemeApp) {
        observedThemeApp = ytAppNode;
        themeObserver.observe(ytAppNode, {
          attributes: true,
          attributeFilter: ['dark'],
        });
      }
      syncThemeAttribute();
      if (document.getElementById(STYLE_ELEMENT_ID)) return;
      const style = document.createElement('style');
      style.id = STYLE_ELEMENT_ID;
      style.textContent = INPAGE_CSS;
      (document.head || document.documentElement).appendChild(style);
    }

    function requestBridgeHydration(): void {
      hydratingFromScan = true;
      try {
        document.dispatchEvent(new CustomEvent('noisegate:hydrate'));
      } finally {
        hydratingFromScan = false;
      }
    }

    function openPopoverFor(
      anchor: HTMLElement,
      ref: ChannelRef,
      decision: ResolvedDecision,
    ): void {
      popover.open({
        anchor,
        ref,
        decision,
        submissionRepo: cachedSubmissionRepo,
        onSave: async (payload) => {
          await sendRuntime({
            type: 'UPSERT_LOCAL_RULE',
            ref: payload.ref,
            action: payload.action,
            category: payload.category,
            note: payload.note,
          });
          scheduleScan(true);
        },
        onUpdateTopics: async (targetRef, topics) => {
          await sendRuntime({
            type: 'SET_CHANNEL_TOPICS',
            ref: targetRef,
            topics,
          });
          scheduleScan(true);
        },
        onClear: async (targetRef) => {
          await sendRuntime({
            type: 'REMOVE_LOCAL_RULE',
            ref: targetRef,
          });
          scheduleScan(true);
        },
      });
    }

    function extractCardRef(card: HTMLElement): ChannelRef {
      let channelId = normalizeChannelId(card.dataset.ngChannelId);
      let handle = normalizeHandle(card.dataset.ngHandle);
      let channelName = card.dataset.ngChannelName?.trim() || undefined;
      let videoId = extractVideoId(card.dataset.ngVideoId);

      if (!channelId || !handle || !channelName) {
        const channelAnchors = card.querySelectorAll<HTMLAnchorElement>(
          'a[href*="/@"], a[href*="/channel/UC"], ytd-channel-name a',
        );
        for (let i = 0; i < channelAnchors.length; i++) {
          const anchor = channelAnchors[i]!;
          const href = anchor.getAttribute('href');
          const parsed = parseYouTubeChannelHref(href);
          if (!channelId && parsed.channelId) channelId = parsed.channelId;
          if (!handle && parsed.handle) handle = parsed.handle;
          const text = anchor.textContent?.trim();
          if (!channelName && text && !text.startsWith('@') && text.length < 100) {
            channelName = text;
          }
          if (channelId && handle && channelName) break;
        }
      }

      if (!channelName) {
        const nameNode = card.querySelector<HTMLElement>(
          [
            'ytd-channel-name yt-formatted-string',
            '#channel-name yt-formatted-string',
            '#channel-title yt-formatted-string',
            '.yt-content-metadata-view-model__metadata-row:first-child span',
            '.yt-content-metadata-view-model-wiz__metadata-row:first-child span',
          ].join(', '),
        );
        const text = nameNode?.textContent?.trim();
        if (text) channelName = text;
      }

      if (!videoId) {
        const videoAnchor = card.querySelector<HTMLAnchorElement>(
          'a[href*="/watch?v="], a[href*="/shorts/"]',
        );
        if (videoAnchor) {
          videoId = extractVideoId(videoAnchor.getAttribute('href'));
        }
      }

      return { channelId, handle, channelName, videoId };
    }

    function findMetadataHost(card: HTMLElement): HTMLElement | null {
      if (
        card.matches(
          'ytd-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer',
        )
      ) {
        const channelInfo = card.querySelector<HTMLElement>('#channel-info');
        if (channelInfo) return channelInfo;
        const byline = card.querySelector<HTMLElement>(
          'ytd-video-meta-block #byline-container',
        );
        if (byline) return byline;
      }
      const candidates = [
        'ytd-video-meta-block #metadata',
        'ytd-video-meta-block',
        '#info-section',
        '#meta',
        '#channel-info',
        '.yt-lockup-metadata-view-model__text-container',
        '.ytLockupMetadataViewModelTextContainer',
        'yt-content-metadata-view-model',
        '.yt-content-metadata-view-model',
        '.yt-lockup-metadata-view-model-wiz__text-container',
        '.yt-content-metadata-view-model-wiz',
        'yt-lockup-metadata-view-model',
        '.shortsLockupViewModelHostMetadataContainer',
        '#details',
      ];
      for (const selector of candidates) {
        const el = card.querySelector<HTMLElement>(selector);
        if (el) return el;
      }
      return card;
    }

    function renderSignalLine(card: HTMLElement, decision: ResolvedDecision): void {
      const existing = card.querySelector<HTMLElement>('.ng-signal-line');

      const shouldShowLine =
        decision.action === 'label' ||
        decision.action === 'dim' ||
        (decision.action === 'hide' && revealHidden);

      if (!shouldShowLine) {
        existing?.remove();
        return;
      }

      const renderSig = `${decision.action}|${decision.category}|${decision.primaryLabel}|${decision.sourceName}|${decision.evidenceUrl ?? ''}|${decision.note ?? ''}`;
      if (existing && existing.dataset.ngRenderSig === renderSig) {
        return;
      }

      const meta = getCategoryMeta(decision.category);
      const accent =
        decision.category === 'topic-match' && decision.matchedTopic
          ? TOPICS[decision.matchedTopic]?.accentColor ?? meta.accentColor
          : meta.accentColor;

      const line = existing ?? document.createElement('div');
      line.className = 'ng-signal-line';
      line.dataset.ngRenderSig = renderSig;
      line.style.setProperty('--ng-accent', accent);
      line.setAttribute('role', 'button');
      line.tabIndex = 0;

      const openSignalPopover = (e: Event) => {
        if ((e.target as Element | null)?.closest('.ng-signal-evidence')) return;
        e.preventDefault();
        e.stopPropagation();
        const record = cardRecords.get(card);
        const ref = record?.ref ?? extractCardRef(card);
        const currentDecision = record?.decision ?? decision;
        openPopoverFor(line, ref, currentDecision);
      };

      line.onclick = openSignalPopover;
      line.onkeydown = (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          openSignalPopover(e);
        }
      };

      const dot = document.createElement('span');
      dot.className = 'ng-status-dot';
      dot.setAttribute('aria-hidden', 'true');

      const labelSpan = document.createElement('span');
      labelSpan.className = 'ng-signal-label';
      labelSpan.textContent =
        decision.action === 'hide'
          ? `Hidden: ${decision.primaryLabel}`
          : decision.primaryLabel;

      const children: Node[] = [dot, labelSpan];

      if (decision.sourceName) {
        const divider = document.createElement('span');
        divider.className = 'ng-signal-divider';
        divider.setAttribute('aria-hidden', 'true');

        const sourceSpan = document.createElement('span');
        sourceSpan.className = 'ng-signal-source';
        sourceSpan.textContent = decision.sourceName;

        children.push(divider, sourceSpan);
      }

      const safeEvidence = sanitizeHttpUrl(decision.evidenceUrl);
      if (safeEvidence) {
        const link = document.createElement('a');
        link.className = 'ng-signal-evidence';
        link.href = safeEvidence;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.title = decision.note || 'Open source evidence';
        link.setAttribute('aria-label', 'Open source evidence');
        link.appendChild(createPhosphorSvg('arrow-square-out', 12));
        link.addEventListener('click', (e) => e.stopPropagation());
        children.push(link);
      }

      line.replaceChildren(...children);

      if (decision.note) {
        line.title = `${decision.primaryLabel} (${decision.sourceName}) - ${decision.note}`;
      } else {
        line.title = `${decision.primaryLabel} (${decision.sourceName})`;
      }

      const host = findMetadataHost(card);
      if (host && line.parentElement !== host) {
        host.appendChild(line);
      }
    }

    function applyCardDecision(
      card: HTMLElement,
      _ref: ChannelRef,
      decision: ResolvedDecision,
    ): void {
      card.dataset.ngCard = '1';

      if (decision.action === 'label' || decision.action === 'dim' || decision.action === 'hide') {
        const meta = getCategoryMeta(decision.category);
        const accent =
          decision.category === 'topic-match' && decision.matchedTopic
            ? TOPICS[decision.matchedTopic]?.accentColor ?? meta.accentColor
            : meta.accentColor;
        card.dataset.ngState = decision.action;
        card.dataset.ngHasSignal = '1';
        card.style.setProperty('--ng-accent', accent);
      } else if (decision.action === 'allow') {
        delete card.dataset.ngState;
        card.dataset.ngHasSignal = '1';
        card.style.setProperty('--ng-accent', '#10b981');
      } else {
        delete card.dataset.ngState;
        delete card.dataset.ngHasSignal;
        card.style.removeProperty('--ng-accent');
      }

      renderSignalLine(card, decision);
    }

    function cleanupNativeCardMenus(): void {
      document.querySelectorAll('.ng-yt-menu-item').forEach((el) => el.remove());
      document.querySelectorAll<HTMLElement>('[data-ng-menu-bound-at]').forEach((el) => {
        delete el.dataset.ngMenuBoundAt;
      });
    }

    function buildMenuStatusSuffix(decision: ResolvedDecision): string {
      const isMonetized =
        decision.monetizationStatus === 'monetized' ||
        hasObservedYppSignals(decision.observedYppSignals);
      const isNotMonetized =
        !isMonetized && decision.monetizationStatus === 'not-monetized';

      if (decision.action === 'allow') {
        return 'Trusted · Edit rule';
      }
      if (decision.action !== 'none') {
        return `${decision.primaryLabel} · Edit rule`;
      }
      if (decision.hasOfficialDisclosure) {
        return 'YT Disclosure · Edit rule';
      }
      if (cachedShowMonetization && isMonetized) {
        return 'Monetized';
      }
      if (cachedShowMonetization && isNotMonetized) {
        return 'Not Monetized';
      }
      return 'Label, filter or report';
    }

    function buildOrUpdateMenuItem(
      listEl: HTMLElement,
      dropdown: HTMLElement,
      menuCtx: ActiveMenuContext,
    ): void {
      const latestRecord = cardRecords.get(menuCtx.card);
      const decision = latestRecord?.decision ?? menuCtx.decision;
      const suffix = buildMenuStatusSuffix(decision);
      const accent =
        decision.action === 'allow'
          ? '#10b981'
          : decision.action !== 'none'
            ? decision.category === 'topic-match' && decision.matchedTopic
              ? TOPICS[decision.matchedTopic]?.accentColor ?? getCategoryMeta(decision.category).accentColor
              : getCategoryMeta(decision.category).accentColor
            : '';

      const menuSig = [
        String(menuCtx.timestamp),
        decision.action,
        decision.category,
        decision.primaryLabel,
        suffix,
        accent,
      ].join('|');

      let item = listEl.querySelector<HTMLButtonElement>(':scope > .ng-yt-menu-item');
      if (!item) {
        item = document.createElement('button');
        item.type = 'button';
        item.className = 'ng-yt-menu-item';
        item.setAttribute('role', 'menuitem');
      }

      if (item.dataset.ngMenuSig !== menuSig) {
        item.dataset.ngMenuSig = menuSig;
        if (accent) {
          item.dataset.ngActive = '1';
          item.style.setProperty('--ng-accent', accent);
        } else {
          delete item.dataset.ngActive;
          item.style.removeProperty('--ng-accent');
        }

        const iconWrap = document.createElement('span');
        iconWrap.className = 'ng-yt-menu-icon';
        iconWrap.appendChild(createPhosphorSvg('waveform', 18));

        const textWrap = document.createElement('span');
        textWrap.className = 'ng-yt-menu-text';

        const titleEl = document.createElement('span');
        titleEl.className = 'ng-yt-menu-title';
        titleEl.textContent = 'NoiseGate';

        const dotEl = document.createElement('span');
        dotEl.className = 'ng-yt-menu-sub';
        dotEl.textContent = '·';
        dotEl.setAttribute('aria-hidden', 'true');
        dotEl.style.flexShrink = '0';

        const subEl = document.createElement('span');
        subEl.className = 'ng-yt-menu-sub';
        subEl.textContent = suffix;

        textWrap.append(titleEl, dotEl, subEl);
        item.replaceChildren(iconWrap, textWrap);
      }

      item.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const targetAnchor =
          menuCtx.anchorEl.isConnected && menuCtx.anchorEl.getBoundingClientRect().width > 0
            ? menuCtx.anchorEl
            : menuCtx.card;
        const freshRecord = cardRecords.get(menuCtx.card);
        const ref = freshRecord?.ref ?? menuCtx.ref;
        const currentDecision = freshRecord?.decision ?? menuCtx.decision;
        dismissNativeDropdown(dropdown);
        activeMenuContext = null;
        openPopoverFor(targetAnchor, ref, currentDecision);
      };

      if (listEl.lastElementChild !== item) {
        listEl.appendChild(item);
      }
    }

    function syncNativeCardMenu(): void {
      if (!cachedEnabled || !cachedShowTriggers) {
        cleanupNativeCardMenus();
        return;
      }

      ensureMenuObserver();

      const dropdowns = getCandidateDropdowns();
      for (const dropdown of dropdowns) {
        if (!isDropdownVisible(dropdown)) {
          delete dropdown.dataset.ngMenuBoundAt;
          dropdown.querySelectorAll('.ng-yt-menu-item').forEach((el) => el.remove());
          continue;
        }

        if (
          dropdown.querySelector(
            'ytd-multi-page-menu-renderer, ytd-account-menu, ytd-notification-renderer',
          )
        ) {
          delete dropdown.dataset.ngMenuBoundAt;
          dropdown.querySelectorAll('.ng-yt-menu-item').forEach((el) => el.remove());
          continue;
        }

        const listEl = dropdown.querySelector<HTMLElement>(MENU_LIST_SELECTOR);
        if (!listEl) continue;

        const menuCtx = activeMenuContext;
        const isBoundToCtx = Boolean(
          menuCtx &&
            dropdown.dataset.ngMenuBoundAt === String(menuCtx.timestamp) &&
            menuCtx.card.isConnected,
        );
        const isFreshCtx = Boolean(
          menuCtx &&
            Date.now() - menuCtx.timestamp <= MENU_CONTEXT_TTL_MS &&
            menuCtx.card.isConnected,
        );

        if (!isBoundToCtx && !isFreshCtx) {
          delete dropdown.dataset.ngMenuBoundAt;
          listEl.querySelectorAll('.ng-yt-menu-item').forEach((el) => el.remove());
          continue;
        }

        const hasNativeItems = Array.from(listEl.children).some(
          (child) => !child.classList.contains('ng-yt-menu-item'),
        );
        if (!hasNativeItems) continue;

        dropdown.dataset.ngMenuBoundAt = String(menuCtx!.timestamp);
        buildOrUpdateMenuItem(listEl, dropdown, menuCtx!);
      }
    }

    function ensureMenuObserver(): void {
      if (isInvalidated || !cachedEnabled || !cachedShowTriggers) return;
      const popupContainer =
        document.querySelector('ytd-popup-container, ytm-popup-container') ??
        document.body;
      if (!popupContainer) return;
      if (observedPopupContainer === popupContainer && menuObserver) return;

      menuObserver?.disconnect();
      observedPopupContainer = popupContainer;
      menuObserver = new MutationObserver(() => {
        syncNativeCardMenu();
      });
      menuObserver.observe(popupContainer, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-hidden', 'style', 'hidden', 'opened', 'class'],
      });
    }

    function handleMenuTriggerCapture(e: Event): void {
      if (isInvalidated) return;
      if (e.type === 'pointerdown') {
        if (e instanceof PointerEvent && e.button !== 0) {
          return;
        }
      }
      if (e.type === 'keydown') {
        if (!(e instanceof KeyboardEvent) || (e.key !== 'Enter' && e.key !== ' ')) {
          return;
        }
      }

      if (!cachedEnabled || !cachedShowTriggers) {
        activeMenuContext = null;
        cleanupNativeCardMenus();
        return;
      }

      const target = resolveEventTargetElement(e);
      if (!target) return;

      if (
        target.closest(
          '.ng-yt-menu-item, ytd-popup-container, ytm-popup-container, #noisegate-popover-host',
        )
      ) {
        return;
      }

      const card = findOutermostCard(target);

      if (card && !card.closest('ytd-masthead, #masthead-container')) {
        if (target.closest(THUMBNAIL_OVERLAY_SELECTOR)) {
          return;
        }

        let menuTrigger = target.closest<HTMLElement>(CARD_MENU_TRIGGER_SELECTOR);
        if (!menuTrigger) {
          const menuContainer = target.closest<HTMLElement>(
            'ytd-menu-renderer, .yt-lockup-metadata-view-model__menu-button, .yt-lockup-metadata-view-model-wiz__menu-button, .shortsLockupViewModelHostOutsideMetadataMenu, [class*="menuButton" i], [class*="menu-button" i]',
          );
          if (menuContainer && card.contains(menuContainer)) {
            menuTrigger =
              menuContainer.querySelector<HTMLElement>('button, yt-icon-button') ??
              menuContainer;
          }
        }

        if (
          menuTrigger &&
          card.contains(menuTrigger) &&
          !menuTrigger.closest(THUMBNAIL_OVERLAY_SELECTOR)
        ) {
          const record = cardRecords.get(card);
          const ref = record?.ref ?? extractCardRef(card);
          const decision = record?.decision ?? createEmptyDecision();
          const anchorEl = menuTrigger.closest<HTMLElement>('button') ?? menuTrigger;

          activeMenuContext = {
            card,
            anchorEl,
            ref,
            decision,
            timestamp: Date.now(),
          };
          ensureMenuObserver();
          queueMicrotask(() => {
            if (!isInvalidated) syncNativeCardMenu();
          });
          for (const delay of [30, 120, 250]) {
            window.setTimeout(() => {
              if (!isInvalidated) syncNativeCardMenu();
            }, delay);
          }
          return;
        }
      }

      if (
        target.closest(
          'button, yt-icon-button, ytd-menu-renderer, ytd-topbar-menu-button-renderer, ytd-notification-topbar-button-renderer, [aria-haspopup]',
        )
      ) {
        activeMenuContext = null;
        cleanupNativeCardMenus();
      }
    }

    function collectTopLevelCards(): HTMLElement[] {
      const all = Array.from(document.querySelectorAll<HTMLElement>(CARD_SELECTOR));
      return all.filter((el) => {
        const parent = el.parentElement;
        if (!parent) return true;
        return !parent.closest(CARD_SELECTOR);
      });
    }

    function detectWatchDomDisclosure(): boolean {
      if (!location.pathname.startsWith('/watch')) return false;

      const watchFlexy = document.querySelector('ytd-watch-flexy:not([hidden])');
      const scope = watchFlexy ?? document;
      const howMade = scope.querySelector('how-this-was-made-section-view-model');
      if (howMade && (howMade.textContent?.trim().length ?? 0) > 10) {
        return true;
      }

      return false;
    }

    function readWatchBridgeDetail(urlVideoId?: string): WatchBridgeDetail | null {
      const candidate =
        lastWatchBridgeInfo ??
        parseBridgeDetail<WatchBridgeDetail>(document.documentElement.dataset.ngWatchInfo);
      if (!candidate) return null;
      if (candidate.videoId && urlVideoId && candidate.videoId !== urlVideoId) {
        return null;
      }
      return candidate;
    }

    function extractWatchPageRef(): ChannelRef {
      const videoId = extractVideoId(location.href);
      const bridgeInfo = readWatchBridgeDetail(videoId);
      let channelId = normalizeChannelId(bridgeInfo?.channelId);
      let handle = normalizeHandle(bridgeInfo?.handle);
      let channelName = bridgeInfo?.channelName;

      const owner = document.querySelector(
        'ytd-watch-flexy:not([hidden]) ytd-watch-metadata ytd-video-owner-renderer',
      );
      if (owner) {
        const link = owner.querySelector<HTMLAnchorElement>(
          'ytd-channel-name a, a[href*="/@"], a[href*="/channel/UC"]',
        );
        if (link) {
          const parsedHref = parseYouTubeChannelHref(link.getAttribute('href'));
          if (!channelId && parsedHref.channelId) channelId = parsedHref.channelId;
          if (!handle && parsedHref.handle) handle = parsedHref.handle;
          if (!channelName && link.textContent?.trim()) {
            channelName = link.textContent.trim();
          }
        }
      }

      return { videoId, channelId, handle, channelName };
    }

    function appendSegmentSep(container: HTMLElement): void {
      if (container.childElementCount > 0) {
        const sep = document.createElement('span');
        sep.className = 'ng-strip-divider';
        sep.setAttribute('aria-hidden', 'true');
        container.appendChild(sep);
      }
    }

    function appendYppIndicator(
      container: HTMLElement,
      decision: ResolvedDecision,
    ): void {
      const isMonetized =
        decision.monetizationStatus === 'monetized' ||
        hasObservedYppSignals(decision.observedYppSignals);
      const isNotMonetized =
        !isMonetized && decision.monetizationStatus === 'not-monetized';

      if (!isMonetized && !isNotMonetized) {
        return;
      }

      const label = formatMonetizationSummary(
        decision.observedYppSignals,
        decision.monetizationInspected,
        decision.monetizationStatus,
      );

      appendSegmentSep(container);
      const tag = document.createElement('span');
      tag.className = isMonetized
        ? 'ng-ypp-tag ng-ypp-positive'
        : 'ng-ypp-tag ng-ypp-muted';
      tag.title = label;
      tag.appendChild(
        createPhosphorSvg(
          isMonetized ? 'check-circle' : 'currency-circle-dollar',
          13,
        ),
      );
      const text = document.createElement('span');
      text.textContent = label;
      tag.appendChild(text);
      container.appendChild(tag);
    }

    async function processWatchPage(): Promise<{
      channelId?: string;
      handle?: string;
      channelName: string;
      decision: ResolvedDecision;
    } | null> {
      if (!location.pathname.startsWith('/watch')) {
        document.querySelectorAll('.ng-watch-bar').forEach((el) => el.remove());
        return null;
      }

      const ref = extractWatchPageRef();
      const videoId = ref.videoId;
      const bridgeInfo = readWatchBridgeDetail(videoId);

      const bridgeDisclosure = Boolean(bridgeInfo?.hasOfficialDisclosure);
      const domDisclosure = detectWatchDomDisclosure();

      if (videoId && (bridgeDisclosure || domDisclosure) && !reportedDisclosures.has(videoId)) {
        reportedDisclosures.add(videoId);
        try {
          await sendRuntime({
            type: 'REPORT_DISCLOSURE',
            videoId,
            channelId: ref.channelId,
            handle: ref.handle,
            channelName: ref.channelName,
            source: bridgeDisclosure ? 'watch-data' : 'watch-dom',
          });
        } catch {
        }
      }

      if ((ref.channelId || ref.handle) && bridgeInfo) {
        const yppSignals = bridgeInfo.yppSignals ?? [];
        const telSig = [
          ref.channelId ?? '',
          ref.handle ?? '',
          videoId ?? '',
          bridgeInfo.youtubeCategory ?? '',
          bridgeInfo.hasPaidPromotion ? '1' : '0',
          yppSignals.join(','),
          bridgeInfo.monetizationInspected ? '1' : '0',
          bridgeInfo.monetizationDetected === true
            ? '1'
            : bridgeInfo.monetizationDetected === false
              ? '0'
              : 'u',
        ].join('|');

        if (!reportedTelemetrySignatures.has(telSig)) {
          reportedTelemetrySignatures.add(telSig);
          try {
            await sendRuntime({
              type: 'REPORT_CHANNEL_TELEMETRY',
              ref,
              youtubeCategory: bridgeInfo.youtubeCategory,
              yppSignals,
              monetizationInspected: Boolean(bridgeInfo.monetizationInspected),
              monetizationDetected: bridgeInfo.monetizationDetected,
              hasPaidPromotion: Boolean(bridgeInfo.hasPaidPromotion),
            });
          } catch {
          }
        }
      }

      if (!ref.channelId && !ref.handle && !ref.videoId) {
        document.querySelectorAll('.ng-watch-bar').forEach((el) => el.remove());
        return null;
      }

      let decision: ResolvedDecision | undefined;
      try {
        const evalMap = await sendRuntime<Record<string, ResolvedDecision>>({
          type: 'EVALUATE_BATCH',
          items: [
            {
              requestId: 'watch',
              channelId: ref.channelId,
              handle: ref.handle,
              channelName: ref.channelName,
              videoId: ref.videoId,
            },
          ],
          handleMappings:
            ref.channelId && ref.handle
              ? [{ channelId: ref.channelId, handle: ref.handle }]
              : undefined,
        });
        decision = evalMap.watch;
      } catch {
        return null;
      }

      if (!decision) return null;

      const watchFlexy = document.querySelector('ytd-watch-flexy:not([hidden])');
      const watchMeta = watchFlexy?.querySelector<HTMLElement>('ytd-watch-metadata') ?? null;
      const topRow = watchMeta?.querySelector<HTMLElement>('#top-row') ?? null;
      const bottomRow = watchMeta?.querySelector<HTMLElement>('#bottom-row') ?? null;
      const fallbackMount =
        watchMeta?.querySelector<HTMLElement>('#owner') ??
        watchMeta?.querySelector<HTMLElement>('#title') ??
        null;
      const mountTarget = topRow ?? bottomRow ?? fallbackMount;

      const existingBar = watchFlexy?.querySelector<HTMLElement>('.ng-watch-bar') ?? null;

      const hasActionOrDisclosure =
        decision.action === 'label' ||
        decision.action === 'dim' ||
        decision.action === 'hide' ||
        decision.action === 'allow' ||
        decision.hasOfficialDisclosure;

      const isMonetized =
        decision.monetizationStatus === 'monetized' ||
        hasObservedYppSignals(decision.observedYppSignals);
      const isNotMonetized =
        !isMonetized && decision.monetizationStatus === 'not-monetized';
      const hasMonetizationMeta =
        cachedShowMonetization && (isMonetized || isNotMonetized);
      const topicMeta = decision.topics[0] ? TOPICS[decision.topics[0]] : undefined;
      const topicShort = topicMeta?.shortLabel ?? decision.rawYouTubeCategory;
      const topicFull = topicMeta?.label ?? decision.rawYouTubeCategory;

      const hasNeutralMeta =
        hasMonetizationMeta ||
        (cachedShowTopic && Boolean(topicShort));

      if ((!hasActionOrDisclosure && !hasNeutralMeta) || !mountTarget) {
        existingBar?.remove();
        return {
          channelId: ref.channelId,
          handle: ref.handle,
          channelName:
            ref.channelName || formatHandle(ref.handle) || ref.channelId || 'Channel',
          decision,
        };
      }

      const meta = hasActionOrDisclosure
        ? getCategoryMeta(
            decision.category ||
              (decision.hasOfficialDisclosure ? 'disclosure-detected' : 'custom'),
          )
        : null;

      const barAccent =
        decision.action === 'allow'
          ? '#10b981'
          : decision.category === 'topic-match' && decision.matchedTopic
            ? TOPICS[decision.matchedTopic]?.accentColor ?? '#86868b'
            : meta?.accentColor ?? '#86868b';

      const barSig = [
        ref.channelId ?? '',
        ref.handle ?? '',
        decision.action,
        decision.category,
        decision.primaryLabel,
        decision.sourceName,
        decision.note ?? '',
        cachedShowTopic ? topicShort ?? '' : '',
        cachedShowMonetization ? decision.monetizationStatus : '',
        cachedShowMonetization && isMonetized ? '1' : '0',
        barAccent,
      ].join('::');

      const bar = existingBar ?? document.createElement('div');
      bar.className = 'ng-watch-bar';

      if (bar.dataset.ngBarSig !== barSig) {
        bar.dataset.ngBarSig = barSig;
        bar.style.setProperty('--ng-accent', barAccent);

        const left = document.createElement('div');
        left.className = 'ng-watch-bar-left';

        const dot = document.createElement('span');
        dot.className = 'ng-status-dot';
        dot.setAttribute('aria-hidden', 'true');
        left.appendChild(dot);

        const textWrap = document.createElement('div');
        textWrap.className = 'ng-watch-bar-text';

        const strong = document.createElement('strong');
        strong.className = 'ng-strip-strong';
        strong.textContent = hasActionOrDisclosure
          ? decision.action === 'allow'
            ? 'Trusted'
            : decision.action !== 'none'
              ? decision.primaryLabel
              : 'YouTube Synthetic Disclosure Detected'
          : 'NoiseGate';
        textWrap.appendChild(strong);

        if (hasActionOrDisclosure) {
          if (decision.action !== 'none' && decision.sourceName) {
            appendSegmentSep(textWrap);
            const src = document.createElement('span');
            src.className = 'ng-strip-muted';
            src.textContent = decision.sourceName;
            textWrap.appendChild(src);
          }

          if (decision.note) {
            appendSegmentSep(textWrap);
            const noteSpan = document.createElement('span');
            noteSpan.className = 'ng-watch-bar-note';
            noteSpan.textContent = decision.note;
            textWrap.appendChild(noteSpan);
          }
        }

        if (cachedShowTopic && topicShort) {
          appendSegmentSep(textWrap);
          const topicEl = document.createElement('span');
          topicEl.className = 'ng-strip-item';
          if (topicFull) topicEl.title = `Topic: ${topicFull}`;
          topicEl.appendChild(createPhosphorSvg('television', 13));
          const topicText = document.createElement('span');
          topicText.textContent = topicShort;
          topicEl.appendChild(topicText);
          textWrap.appendChild(topicEl);
        }

        if (cachedShowMonetization) {
          appendYppIndicator(textWrap, decision);
        }

        left.appendChild(textWrap);

        const actionWrap = document.createElement('div');
        actionWrap.style.display = 'inline-flex';
        actionWrap.style.alignItems = 'center';
        actionWrap.style.gap = '6px';

        const manageBtn = document.createElement('button');
        manageBtn.type = 'button';
        manageBtn.className = 'ng-watch-action-btn';
        manageBtn.dataset.ngManage = '1';
        manageBtn.appendChild(createPhosphorSvg('sliders-horizontal', 13));
        const btnText = document.createElement('span');
        btnText.textContent = 'Channel Controls';
        manageBtn.appendChild(btnText);
        manageBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openPopoverFor(manageBtn, ref, decision!);
        });
        actionWrap.appendChild(manageBtn);

        bar.replaceChildren(left, actionWrap);
      } else {
        const manageBtn = bar.querySelector<HTMLButtonElement>('[data-ng-manage="1"]');
        if (manageBtn) {
          manageBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            openPopoverFor(manageBtn, ref, decision!);
          };
        }
      }

      if (topRow) {
        if (bar.previousElementSibling !== topRow || bar.parentElement !== topRow.parentElement) {
          topRow.insertAdjacentElement('afterend', bar);
        }
      } else if (bottomRow) {
        if (bar.nextElementSibling !== bottomRow || bar.parentElement !== bottomRow.parentElement) {
          bottomRow.insertAdjacentElement('beforebegin', bar);
        }
      } else if (fallbackMount) {
        if (
          bar.previousElementSibling !== fallbackMount ||
          bar.parentElement !== fallbackMount.parentElement
        ) {
          fallbackMount.insertAdjacentElement('afterend', bar);
        }
      }

      return {
        channelId: ref.channelId,
        handle: ref.handle,
        channelName:
          ref.channelName || formatHandle(ref.handle) || ref.channelId || 'Channel',
        decision,
      };
    }

    async function processChannelPage(): Promise<{
      channelId?: string;
      handle?: string;
      channelName: string;
      decision: ResolvedDecision;
    } | null> {
      const isChannelPath =
        location.pathname.startsWith('/@') ||
        location.pathname.startsWith('/channel/') ||
        location.pathname.startsWith('/c/') ||
        location.pathname.startsWith('/user/');

      if (!isChannelPath) {
        document.querySelectorAll('.ng-channel-bar').forEach((el) => el.remove());
        return null;
      }

      let chInfo = lastChannelBridgeInfo;
      if (!chInfo && document.documentElement.dataset.ngChannelInfo) {
        chInfo = parseBridgeDetail<ChannelBridgeDetail>(
          document.documentElement.dataset.ngChannelInfo,
        );
      }

      if (chInfo?.urlPath && chInfo.urlPath !== location.pathname) {
        chInfo = null;
      }

      if (!chInfo || (!chInfo.channelId && !chInfo.handle)) {
        document.querySelectorAll('.ng-channel-bar').forEach((el) => el.remove());
        return null;
      }

      const ref: ChannelRef = {
        channelId: normalizeChannelId(chInfo.channelId),
        handle: normalizeHandle(chInfo.handle),
        channelName: chInfo.channelName,
      };

      const yppSignals = chInfo.yppSignals ?? [];
      const chSig = [
        'ch',
        ref.channelId ?? '',
        ref.handle ?? '',
        yppSignals.join(','),
        chInfo.monetizationInspected ? '1' : '0',
        chInfo.monetizationDetected === true
          ? '1'
          : chInfo.monetizationDetected === false
            ? '0'
            : 'u',
      ].join('|');
      if (!reportedTelemetrySignatures.has(chSig)) {
        reportedTelemetrySignatures.add(chSig);
        try {
          await sendRuntime({
            type: 'REPORT_CHANNEL_TELEMETRY',
            ref,
            yppSignals,
            monetizationInspected: Boolean(chInfo.monetizationInspected),
            monetizationDetected: chInfo.monetizationDetected,
          });
        } catch {
        }
      }

      let decision: ResolvedDecision | undefined;
      try {
        const evalMap = await sendRuntime<Record<string, ResolvedDecision>>({
          type: 'EVALUATE_BATCH',
          items: [
            {
              requestId: 'channel',
              channelId: ref.channelId,
              handle: ref.handle,
              channelName: ref.channelName,
            },
          ],
          handleMappings:
            ref.channelId && ref.handle
              ? [{ channelId: ref.channelId, handle: ref.handle }]
              : undefined,
        });
        decision = evalMap.channel;
      } catch {
        return null;
      }

      if (!decision) return null;

      const browseRoot = document.querySelector(
        'ytd-browse[page-subtype="channels"]:not([hidden])',
      );
      if (!browseRoot) return null;

      const mount = findChannelBarMount(browseRoot);
      if (!mount) return null;

      const accentColor =
        decision.action === 'allow'
          ? '#10b981'
          : decision.action !== 'none'
            ? decision.category === 'topic-match' && decision.matchedTopic
              ? TOPICS[decision.matchedTopic]?.accentColor ?? getCategoryMeta(decision.category).accentColor
              : getCategoryMeta(decision.category).accentColor
            : '#86868b';

      const topicMeta = decision.topics[0] ? TOPICS[decision.topics[0]] : undefined;
      const topicShort = topicMeta?.shortLabel ?? decision.rawYouTubeCategory;
      const topicFull = topicMeta?.label ?? decision.rawYouTubeCategory;
      const isMonetized =
        decision.monetizationStatus === 'monetized' ||
        hasObservedYppSignals(decision.observedYppSignals);
      const isNotMonetized =
        !isMonetized && decision.monetizationStatus === 'not-monetized';
      const hasMonetizationMeta =
        cachedShowMonetization && (isMonetized || isNotMonetized);

      const chBarSig = [
        ref.channelId ?? '',
        ref.handle ?? '',
        accentColor,
        decision.action,
        decision.category,
        decision.primaryLabel,
        decision.sourceName,
        cachedShowTopic ? topicShort ?? '' : '',
        cachedShowMonetization ? decision.monetizationStatus : '',
        cachedShowMonetization && isMonetized ? '1' : '0',
      ].join('::');

      const allBars = Array.from(document.querySelectorAll<HTMLElement>('.ng-channel-bar'));
      let existingBar: HTMLElement | null = null;
      for (const candidate of allBars) {
        if (!existingBar && browseRoot.contains(candidate)) {
          existingBar = candidate;
        } else {
          candidate.remove();
        }
      }

      const bar = existingBar ?? document.createElement('div');
      bar.className = 'ng-channel-bar';
      bar.dataset.ngDock = mount.dockVariant;

      if (bar.dataset.ngBarSig !== chBarSig) {
        bar.dataset.ngBarSig = chBarSig;
        bar.style.setProperty('--ng-accent', accentColor);

        const left = document.createElement('div');
        left.className = 'ng-watch-bar-left';

        const dot = document.createElement('span');
        dot.className = 'ng-status-dot';
        dot.setAttribute('aria-hidden', 'true');
        left.appendChild(dot);

        const segments = document.createElement('div');
        segments.className = 'ng-watch-bar-text';

        const statusStrong = document.createElement('strong');
        statusStrong.className = 'ng-strip-strong';
        statusStrong.textContent =
          decision.action === 'allow'
            ? 'Trusted'
            : decision.action !== 'none'
              ? decision.primaryLabel
              : 'NoiseGate';
        segments.appendChild(statusStrong);

        if (decision.action !== 'none' && decision.sourceName) {
          appendSegmentSep(segments);
          const srcSpan = document.createElement('span');
          srcSpan.className = 'ng-strip-muted';
          srcSpan.textContent = decision.sourceName;
          segments.appendChild(srcSpan);
        }

        if (cachedShowTopic && topicShort) {
          appendSegmentSep(segments);
          const topicEl = document.createElement('span');
          topicEl.className = 'ng-strip-item';
          if (topicFull) topicEl.title = `Topic: ${topicFull}`;
          topicEl.appendChild(createPhosphorSvg('television', 13));
          const topicText = document.createElement('span');
          topicText.textContent = topicShort;
          topicEl.appendChild(topicText);
          segments.appendChild(topicEl);
        }

        if (cachedShowMonetization) {
          appendYppIndicator(segments, decision);
        }

        if (decision.action === 'none' && !topicShort && !hasMonetizationMeta) {
          appendSegmentSep(segments);
          const readyEl = document.createElement('span');
          readyEl.className = 'ng-strip-muted';
          readyEl.textContent = 'Ready';
          segments.appendChild(readyEl);
        }

        left.appendChild(segments);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ng-watch-action-btn';
        btn.appendChild(createPhosphorSvg('sliders-horizontal', 13));
        const btnText = document.createElement('span');
        btnText.textContent = 'Controls';
        btn.appendChild(btnText);
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openPopoverFor(btn, ref, decision!);
        });

        bar.replaceChildren(left, btn);
      } else {
        const btn = bar.querySelector<HTMLButtonElement>('.ng-watch-action-btn');
        if (btn) {
          btn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            openPopoverFor(btn, ref, decision!);
          };
        }
      }

      if (mount.position === 'append') {
        if (bar.parentElement !== mount.host) {
          mount.host.appendChild(bar);
        }
      } else if (
        bar.previousElementSibling !== mount.host ||
        bar.parentElement !== mount.host.parentElement
      ) {
        mount.host.insertAdjacentElement('afterend', bar);
      }

      return {
        channelId: ref.channelId,
        handle: ref.handle,
        channelName:
          ref.channelName || formatHandle(ref.handle) || ref.channelId || 'Channel',
        decision,
      };
    }

    function teardownDisabledUi(): void {
      if (scrollStatsTimer !== null) {
        window.clearTimeout(scrollStatsTimer);
        scrollStatsTimer = null;
      }
      popover.close(false);
      activeMenuContext = null;
      cleanupNativeCardMenus();
      menuObserver?.disconnect();
      menuObserver = null;
      observedPopupContainer = null;
      lastWatchVisible = null;
      lastChannelVisible = null;
      lastHiddenShortsCount = 0;
      syncShortsVisibility(false);
      delete document.documentElement.dataset.ngRevealHidden;
      delete document.documentElement.dataset.ngTheme;
      document
        .querySelectorAll(
          '.ng-signal-line, .ng-watch-bar, .ng-channel-bar, .ng-yt-menu-item, #noisegate-popover-host, #noisegate-inpage-style',
        )
        .forEach((el) => el.remove());
      document
        .querySelectorAll<HTMLElement>('[data-ng-card], [data-ng-state], [data-ng-has-signal]')
        .forEach((el) => {
          delete el.dataset.ngCard;
          delete el.dataset.ngState;
          delete el.dataset.ngHasSignal;
          el.style.removeProperty('--ng-accent');
        });
      cardRecords = new WeakMap<HTMLElement, CardRecord>();
      lastReportedStatsSig = '';
    }

    async function reportPageStats(
      evalCards: HTMLElement[],
      hiddenShortsCount: number,
      watchVisible: VisibleOwnerSummary | null,
      channelVisible: VisibleOwnerSummary | null,
    ): Promise<void> {
      let labeledCount = 0;
      let dimmedCount = 0;
      let hiddenCount = 0;
      let disclosureCount = 0;
      let trustedCount = 0;

      const visibleChannelsMap = new Map<string, VisibleChannelEntry>();

      for (const ownerItem of [watchVisible, channelVisible]) {
        if (!ownerItem) continue;
        const key = ownerItem.channelId ?? ownerItem.handle;
        if (key && !visibleChannelsMap.has(key)) {
          visibleChannelsMap.set(key, {
            ...ownerItem,
            isPageOwner: true,
            inViewport: true,
            top: -Infinity,
            left: -Infinity,
          });
        }
      }

      const viewportHeight = window.innerHeight;
      for (const card of evalCards) {
        const rec = cardRecords.get(card);
        if (!rec) continue;
        const d = rec.decision;
        if (d.action === 'label') labeledCount++;
        else if (d.action === 'dim') dimmedCount++;
        else if (d.action === 'hide') hiddenCount++;
        else if (d.action === 'allow') trustedCount++;
        if (d.hasOfficialDisclosure) disclosureCount++;

        const key = rec.ref.channelId ?? rec.ref.handle;
        if (!key) continue;

        const rect = card.getBoundingClientRect();
        const inViewport =
          rect.width > 0 &&
          rect.height > 0 &&
          rect.bottom > 0 &&
          rect.top < viewportHeight;

        const channelName =
          rec.ref.channelName || formatHandle(rec.ref.handle) || rec.ref.channelId || 'Channel';
        const existing = visibleChannelsMap.get(key);

        if (!existing) {
          visibleChannelsMap.set(key, {
            channelId: rec.ref.channelId,
            handle: rec.ref.handle,
            channelName,
            decision: d,
            isPageOwner: false,
            inViewport,
            top: rect.top,
            left: rect.left,
          });
        } else if (!existing.isPageOwner) {
          if (inViewport && !existing.inViewport) {
            existing.inViewport = true;
            existing.top = rect.top;
            existing.left = rect.left;
          } else if (inViewport && existing.inViewport) {
            if (
              rect.top < existing.top - 2 ||
              (Math.abs(rect.top - existing.top) <= 2 && rect.left < existing.left)
            ) {
              existing.top = rect.top;
              existing.left = rect.left;
            }
          } else if (!inViewport && !existing.inViewport) {
            if (Math.abs(rect.top) < Math.abs(existing.top)) {
              existing.top = rect.top;
              existing.left = rect.left;
            }
          }
        }
      }

      const score = (act: ResolvedDecision['action']) =>
        act === 'hide' ? 4 : act === 'dim' ? 3 : act === 'label' ? 2 : act === 'allow' ? 1 : 0;

      const sortedVisible = Array.from(visibleChannelsMap.values()).sort((a, b) => {
        if (a.isPageOwner !== b.isPageOwner) {
          return a.isPageOwner ? -1 : 1;
        }
        if (a.inViewport !== b.inViewport) {
          return a.inViewport ? -1 : 1;
        }
        if (a.inViewport && b.inViewport) {
          const topDiff = a.top - b.top;
          if (Math.abs(topDiff) > 2) {
            return topDiff;
          }
          if (a.left !== b.left) {
            return a.left - b.left;
          }
        }
        const actionDiff = score(b.decision.action) - score(a.decision.action);
        if (actionDiff !== 0) {
          return actionDiff;
        }
        return Math.abs(a.top) - Math.abs(b.top);
      });

      const visibleChannels: VisibleOwnerSummary[] = sortedVisible
        .slice(0, 18)
        .map(({ channelId, handle, channelName, decision }) => ({
          channelId,
          handle,
          channelName,
          decision,
        }));

      const stats: PageStats = {
        url: location.href,
        scannedCards: evalCards.length,
        labeledCount,
        dimmedCount,
        hiddenCount,
        hiddenShortsCount,
        disclosureCount,
        trustedCount,
        revealHidden,
        updatedAt: Date.now(),
        visibleChannels,
      };

      const statsSig = [
        stats.url,
        stats.scannedCards,
        stats.labeledCount,
        stats.dimmedCount,
        stats.hiddenCount,
        stats.hiddenShortsCount ?? 0,
        stats.disclosureCount,
        stats.trustedCount,
        stats.revealHidden ? '1' : '0',
        stats.visibleChannels
          .map(
            (c) =>
              `${c.channelId ?? c.handle ?? ''}:${c.decision.action}:${c.decision.topics[0] ?? ''}:${c.decision.monetizationStatus}`,
          )
          .join(','),
      ].join('|');

      if (statsSig !== lastReportedStatsSig) {
        lastReportedStatsSig = statsSig;
        await sendRuntime({
          type: 'UPDATE_PAGE_STATS',
          stats,
        });
      }
    }

    async function runScan(forceAll = false): Promise<void> {
      if (scanInFlight) {
        rescanQueued = true;
        return;
      }
      scanInFlight = true;

      try {
        try {
          const settingsRes = await browser.storage.local.get('ng_settings');
          const s = settingsRes.ng_settings as Partial<UserSettings> | undefined;
          cachedEnabled = s?.enabled ?? true;
          cachedShowTriggers = s?.showCardHoverButton ?? true;
          cachedShowMonetization = s?.showMonetizationIndicator ?? true;
          cachedShowTopic = s?.showTopicIndicator ?? true;
          cachedSubmissionRepo = s?.communitySubmissionRepo || 'zyniotech/noisegate-lists';
          cachedHideShorts = s?.hideShorts ?? false;
          cachedRedirectShorts = s?.redirectShortsToWatch ?? false;
        } catch {
        }

        if (!cachedEnabled) {
          teardownDisabledUi();
          await sendRuntime({
            type: 'UPDATE_PAGE_STATS',
            stats: {
              url: location.href,
              scannedCards: 0,
              labeledCount: 0,
              dimmedCount: 0,
              hiddenCount: 0,
              hiddenShortsCount: 0,
              disclosureCount: 0,
              trustedCount: 0,
              revealHidden: false,
              updatedAt: Date.now(),
              visibleChannels: [],
            },
          });
          return;
        }

        injectStyles();
        requestBridgeHydration();

        if (!cachedShowTriggers) {
          activeMenuContext = null;
          cleanupNativeCardMenus();
          menuObserver?.disconnect();
          menuObserver = null;
          observedPopupContainer = null;
        } else {
          ensureMenuObserver();
        }

        if (maybeRedirectShortsToWatch()) {
          return;
        }

        const shortsActive = cachedEnabled && cachedHideShorts;
        const hiddenShortsCount = syncShortsVisibility(shortsActive);

        const cards = collectTopLevelCards();
        const evalCards = shortsActive ? cards.filter((c) => !isShortsCard(c)) : cards;
        const batchItems: EvaluateItem[] = [];
        const batchCardMap = new Map<string, { card: HTMLElement; ref: ChannelRef; sig: string }>();
        const handleMappings: Array<{ handle?: string; channelId?: string }> = [];

        let idx = 0;
        for (const card of evalCards) {
          const ref = extractCardRef(card);
          if (!ref.channelId && !ref.handle && !ref.videoId) continue;

          if (ref.channelId && ref.handle) {
            handleMappings.push({ channelId: ref.channelId, handle: ref.handle });
          }

          const sig = `${ref.channelId ?? ''}|${ref.handle ?? ''}|${ref.videoId ?? ''}`;
          const prev = cardRecords.get(card);

          if (!forceAll && prev && prev.signature === sig) {
            if (prev.decision.action === 'hide') {
              renderSignalLine(card, prev.decision);
            }
            continue;
          }

          const reqId = `c${idx++}`;
          batchItems.push({
            requestId: reqId,
            channelId: ref.channelId,
            handle: ref.handle,
            channelName: ref.channelName,
            videoId: ref.videoId,
          });
          batchCardMap.set(reqId, { card, ref, sig });
        }

        if (batchItems.length > 0) {
          const decisions = await sendRuntime<Record<string, ResolvedDecision>>({
            type: 'EVALUATE_BATCH',
            items: batchItems,
            handleMappings: handleMappings.length > 0 ? handleMappings : undefined,
          });

          for (const [reqId, entry] of batchCardMap.entries()) {
            const decision = decisions[reqId];
            if (!decision) continue;
            cardRecords.set(entry.card, {
              ref: entry.ref,
              decision,
              signature: entry.sig,
            });
            applyCardDecision(entry.card, entry.ref, decision);
          }
        }

        const [watchVisible, channelVisible] = await Promise.all([
          processWatchPage(),
          processChannelPage(),
        ]);

        lastWatchVisible = watchVisible;
        lastChannelVisible = channelVisible;
        lastHiddenShortsCount = hiddenShortsCount;

        await reportPageStats(
          evalCards,
          hiddenShortsCount,
          watchVisible,
          channelVisible,
        );
      } catch {
      } finally {
        scanInFlight = false;
        if (rescanQueued) {
          rescanQueued = false;
          scheduleScan(false);
        }
      }
    }

    function scheduleScan(forceAll = false, delayMs = 150): void {
      if (scanTimer !== null) {
        window.clearTimeout(scanTimer);
      }
      scanTimer = window.setTimeout(() => {
        scanTimer = null;
        void runScan(forceAll);
      }, delayMs);
    }

    const handleWatchInfo = (evt: Event): void => {
      const parsed = parseBridgeDetail<WatchBridgeDetail>((evt as CustomEvent).detail);
      if (parsed) {
        lastWatchBridgeInfo = parsed;
        if (!hydratingFromScan) {
          scheduleScan(false, 120);
        }
      }
    };

    const handleChannelInfo = (evt: Event): void => {
      const parsed = parseBridgeDetail<ChannelBridgeDetail>((evt as CustomEvent).detail);
      if (parsed) {
        lastChannelBridgeInfo = parsed;
        if (!hydratingFromScan) {
          scheduleScan(false, 120);
        }
      }
    };

    const handleNavigateStart = (): void => {
      popover.close(false);
      activeMenuContext = null;
      cleanupNativeCardMenus();
      lastWatchBridgeInfo = null;
      lastChannelBridgeInfo = null;
      lastWatchVisible = null;
      lastChannelVisible = null;
      lastHiddenShortsCount = 0;
      if (scrollStatsTimer !== null) {
        window.clearTimeout(scrollStatsTimer);
        scrollStatsTimer = null;
      }
      if (navFallbackTimer !== null) {
        window.clearTimeout(navFallbackTimer);
        navFallbackTimer = null;
      }
      document.querySelectorAll('.ng-watch-bar').forEach((el) => el.remove());
      document.querySelectorAll('.ng-channel-bar').forEach((el) => el.remove());
    };

    const handlePopstate = (): void => {
      popover.close(false);
      activeMenuContext = null;
      cleanupNativeCardMenus();
      lastWatchBridgeInfo = null;
      lastChannelBridgeInfo = null;
      lastWatchVisible = null;
      lastChannelVisible = null;
      lastHiddenShortsCount = 0;
      if (scrollStatsTimer !== null) {
        window.clearTimeout(scrollStatsTimer);
        scrollStatsTimer = null;
      }
      maybeRedirectShortsToWatch();
      scheduleScan(true, 180);
    };

    const handleNavigateFinish = (): void => {
      popover.close(false);
      activeMenuContext = null;
      cleanupNativeCardMenus();
      lastWatchVisible = null;
      lastChannelVisible = null;
      lastHiddenShortsCount = 0;
      if (scrollStatsTimer !== null) {
        window.clearTimeout(scrollStatsTimer);
        scrollStatsTimer = null;
      }
      if (maybeRedirectShortsToWatch()) return;
      lastWatchBridgeInfo = parseBridgeDetail<WatchBridgeDetail>(
        document.documentElement.dataset.ngWatchInfo,
      );
      lastChannelBridgeInfo = parseBridgeDetail<ChannelBridgeDetail>(
        document.documentElement.dataset.ngChannelInfo,
      );
      if (navFallbackTimer !== null) {
        window.clearTimeout(navFallbackTimer);
      }
      scheduleScan(true, 180);
      navFallbackTimer = window.setTimeout(() => {
        navFallbackTimer = null;
        scheduleScan(false, 50);
      }, 900);
    };

    const handlePageDataUpdated = (): void => {
      scheduleScan(false, 200);
    };

    const handleRuntimeMessage = (message: unknown): void => {
      const msg = message as ContentBroadcast | undefined;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'NOISEGATE_STATE_UPDATED') {
        scheduleScan(true, 60);
      } else if (msg.type === 'NOISEGATE_SET_REVEAL_HIDDEN') {
        revealHidden = Boolean(msg.reveal);
        if (cachedEnabled && revealHidden) {
          document.documentElement.dataset.ngRevealHidden = '1';
        } else {
          delete document.documentElement.dataset.ngRevealHidden;
        }
        scheduleScan(true, 40);
      }
    };

    const handleStorageChanged: Parameters<typeof browser.storage.onChanged.addListener>[0] = (
      changes,
      areaName,
    ) => {
      if (areaName !== 'local' || !Object.hasOwn(changes, 'ng_settings')) return;
      const nextSettings = changes.ng_settings?.newValue as Partial<UserSettings> | undefined;
      if (nextSettings && typeof nextSettings === 'object') {
        cachedEnabled = nextSettings.enabled ?? true;
        cachedShowTriggers = nextSettings.showCardHoverButton ?? true;
        cachedShowMonetization = nextSettings.showMonetizationIndicator ?? true;
        cachedShowTopic = nextSettings.showTopicIndicator ?? true;
        cachedSubmissionRepo =
          nextSettings.communitySubmissionRepo || 'zyniotech/noisegate-lists';
        cachedHideShorts = nextSettings.hideShorts ?? false;
        cachedRedirectShorts = nextSettings.redirectShortsToWatch ?? false;
      }
      if (!cachedEnabled) {
        teardownDisabledUi();
      }
      scheduleScan(true, 40);
    };

    const handleWindowScroll = (): void => {
      if (isInvalidated || !cachedEnabled) return;
      if (scrollStatsTimer !== null) return;
      scrollStatsTimer = window.setTimeout(() => {
        scrollStatsTimer = null;
        if (isInvalidated || !cachedEnabled || scanInFlight) return;
        const shortsActive = cachedEnabled && cachedHideShorts;
        const cards = collectTopLevelCards();
        const evalCards = shortsActive ? cards.filter((c) => !isShortsCard(c)) : cards;
        void reportPageStats(
          evalCards,
          lastHiddenShortsCount,
          lastWatchVisible,
          lastChannelVisible,
        );
      }, 350);
    };

    document.addEventListener('pointerdown', handleMenuTriggerCapture, true);
    document.addEventListener('click', handleMenuTriggerCapture, true);
    document.addEventListener('keydown', handleMenuTriggerCapture, true);
    document.addEventListener('noisegate:watch-info', handleWatchInfo);
    document.addEventListener('noisegate:channel-info', handleChannelInfo);
    window.addEventListener('yt-navigate-start', handleNavigateStart);
    window.addEventListener('popstate', handlePopstate);
    window.addEventListener('yt-navigate-finish', handleNavigateFinish);
    window.addEventListener('yt-page-data-updated', handlePageDataUpdated);
    window.addEventListener('scroll', handleWindowScroll, { passive: true });
    browser.runtime.onMessage.addListener(handleRuntimeMessage);
    browser.storage.onChanged.addListener(handleStorageChanged);

    const targetRoot = document.querySelector('ytd-app') ?? document.body;
    const observer = new MutationObserver((mutations) => {
      if (!cachedEnabled) return;
      let relevant = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i]!;
        if (m.addedNodes.length > 0) {
          for (let j = 0; j < m.addedNodes.length; j++) {
            const node = m.addedNodes[j];
            if (node instanceof HTMLElement) {
              if (
                node.closest(
                  '.ng-signal-line, .ng-watch-bar, .ng-channel-bar, .ng-yt-menu-item, #noisegate-popover-host',
                )
              ) {
                continue;
              }
              relevant = true;
              break;
            }
          }
        }
        if (relevant) break;
      }

      if (relevant) {
        scheduleScan(false, 180);
      }
    });

    observer.observe(targetRoot, { childList: true, subtree: true });

    ctx.onInvalidated(() => {
      isInvalidated = true;
      if (scanTimer !== null) {
        window.clearTimeout(scanTimer);
        scanTimer = null;
      }
      if (navFallbackTimer !== null) {
        window.clearTimeout(navFallbackTimer);
        navFallbackTimer = null;
      }
      observer.disconnect();
      themeObserver.disconnect();
      darkColorSchemeQuery.removeEventListener('change', handleThemeChange);
      document.removeEventListener('pointerdown', handleMenuTriggerCapture, true);
      document.removeEventListener('click', handleMenuTriggerCapture, true);
      document.removeEventListener('keydown', handleMenuTriggerCapture, true);
      document.removeEventListener('noisegate:watch-info', handleWatchInfo);
      document.removeEventListener('noisegate:channel-info', handleChannelInfo);
      window.removeEventListener('yt-navigate-start', handleNavigateStart);
      window.removeEventListener('popstate', handlePopstate);
      window.removeEventListener('yt-navigate-finish', handleNavigateFinish);
      window.removeEventListener('yt-page-data-updated', handlePageDataUpdated);
      window.removeEventListener('scroll', handleWindowScroll);
      browser.runtime.onMessage.removeListener(handleRuntimeMessage);
      browser.storage.onChanged.removeListener(handleStorageChanged);
      teardownDisabledUi();
    });

    scheduleScan(true, 80);
  },
});
