import { getCategoryMeta, SELECTABLE_CATEGORIES } from './categories';
import { buildChannelSnippetJsonV2 } from './list-export';
import { formatHandle, isValidRepoSlug, sanitizeHttpUrl } from './normalize';
import { createPhosphorSvg } from './phosphor-svg';
import {
  DEFAULT_APPEAL_ISSUE_URL,
  DEFAULT_CORRECTION_ISSUE_URL,
  DEFAULT_SUBMISSION_ISSUE_URL,
} from './registry';
import {
  buildGitHubSubmissionUrl,
  formatMonetizationSummary,
  hasObservedYppSignals,
  resolveSubmissionTargetList,
  TOPIC_LIST,
  TOPICS,
} from './taxonomy';
import type {
  CategoryId,
  ChannelRef,
  LocalRuleAction,
  ObservableSignalId,
  ResolvedDecision,
  TopicId,
} from './types';

export interface PopoverContext {
  anchor: HTMLElement;
  ref: ChannelRef;
  decision: ResolvedDecision;
  submissionRepo?: string;
  onSave: (payload: {
    ref: ChannelRef;
    action: LocalRuleAction;
    category: CategoryId;
    note?: string;
  }) => Promise<void>;
  onUpdateTopics: (ref: ChannelRef, topics: TopicId[] | undefined) => Promise<void>;
  onClear: (ref: ChannelRef) => Promise<void>;
}

const POPOVER_HOST_ID = 'noisegate-popover-host';

const POPOVER_CSS = `
  :host {
    all: initial;
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    pointer-events: none;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
  }

  * {
    box-sizing: border-box;
  }

  button,
  input {
    font-family: inherit;
  }

  .ng-panel,
  .ng-pop-menu {
    scrollbar-width: thin;
    scrollbar-color: var(--ng-scroll-thumb) transparent;
  }

  .ng-panel::-webkit-scrollbar,
  .ng-pop-menu::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  .ng-panel::-webkit-scrollbar-track,
  .ng-pop-menu::-webkit-scrollbar-track {
    background: transparent;
  }

  .ng-panel::-webkit-scrollbar-thumb,
  .ng-pop-menu::-webkit-scrollbar-thumb {
    border-radius: 999px;
    border: 1.5px solid transparent;
    background-clip: padding-box;
    background: var(--ng-scroll-thumb);
  }

  .ng-panel::-webkit-scrollbar-thumb:hover,
  .ng-pop-menu::-webkit-scrollbar-thumb:hover {
    background: var(--ng-scroll-thumb-hover);
    border: 1.5px solid transparent;
    background-clip: padding-box;
  }

  .ng-backdrop {
    position: fixed;
    inset: 0;
    pointer-events: auto;
    background: transparent;
  }

  .ng-panel {
    position: fixed;
    width: 348px;
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 24px);
    overflow-y: auto;
    border-radius: 12px;
    border: 1px solid var(--ng-border);
    background: var(--ng-bg-translucent);
    backdrop-filter: blur(20px) saturate(160%);
    -webkit-backdrop-filter: blur(20px) saturate(160%);
    color: var(--ng-fg);
    box-shadow:
      inset 0 1px 0 var(--ng-top-highlight),
      0 20px 44px -12px var(--ng-drop-shadow),
      0 4px 12px var(--ng-drop-shadow-sm);
    pointer-events: auto;
    transform-origin: var(--ng-origin, top right);
    animation: ng-enter 140ms cubic-bezier(0.23, 1, 0.32, 1) forwards;
  }

  .ng-panel[data-closing="true"] {
    pointer-events: none;
    animation: ng-exit 100ms cubic-bezier(0.23, 1, 0.32, 1) forwards;
  }

  @keyframes ng-enter {
    from {
      opacity: 0;
      transform: scale(0.96);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  @keyframes ng-exit {
    from {
      opacity: 1;
      transform: scale(1);
    }
    to {
      opacity: 0;
      transform: scale(0.97);
    }
  }

  @media (prefers-reduced-transparency: reduce) {
    .ng-panel,
    .ng-pop-menu {
      background: var(--ng-bg-solid);
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
    }
  }

  @media (prefers-contrast: more) {
    .ng-panel,
    .ng-pop-menu {
      background: var(--ng-bg-solid);
      border-color: var(--ng-border-focus);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ng-panel,
    .ng-panel[data-closing="true"],
    .ng-pop-menu,
    .ng-pop-select-btn,
    .ng-pop-option,
    .ng-close-btn,
    .ng-seg-btn,
    .ng-mini-btn,
    .ng-stance-btn,
    .ng-clear-btn,
    .ng-input {
      animation: none !important;
      transition: none !important;
    }
  }

  .ng-panel[data-theme="light"],
  .ng-pop-menu[data-theme="light"] {
    --ng-bg-solid: #ffffff;
    --ng-bg-translucent: rgba(255, 255, 255, 0.96);
    --ng-bg-subtle: #f5f5f7;
    --ng-bg-hover: #ebebef;
    --ng-segment-track: #ececef;
    --ng-segment-active: #ffffff;
    --ng-border: rgba(0, 0, 0, 0.09);
    --ng-border-subtle: rgba(0, 0, 0, 0.06);
    --ng-top-highlight: rgba(255, 255, 255, 0.9);
    --ng-border-focus: #0071e3;
    --ng-accent: #0071e3;
    --ng-accent-hover: #0077ed;
    --ng-accent-fg: #ffffff;
    --ng-drop-shadow: rgba(0, 0, 0, 0.14);
    --ng-drop-shadow-sm: rgba(0, 0, 0, 0.06);
    --ng-fg: #1d1d1f;
    --ng-fg-muted: #6e6e73;
    --ng-fg-dim: #86868b;
    --ng-link: #0071e3;
    --ng-danger: #d93025;
    --ng-positive: #15803d;
    --ng-positive-bg: rgba(21, 128, 61, 0.09);
    --ng-positive-border: rgba(21, 128, 61, 0.24);
    --ng-input-bg: #ffffff;
    --ng-scroll-thumb: rgba(0, 0, 0, 0.2);
    --ng-scroll-thumb-hover: rgba(0, 0, 0, 0.36);
  }

  .ng-panel[data-theme="dark"],
  .ng-pop-menu[data-theme="dark"] {
    --ng-bg-solid: #1c1c1e;
    --ng-bg-translucent: rgba(28, 28, 30, 0.95);
    --ng-bg-subtle: rgba(255, 255, 255, 0.06);
    --ng-bg-hover: rgba(255, 255, 255, 0.11);
    --ng-segment-track: rgba(0, 0, 0, 0.36);
    --ng-segment-active: #2c2c2e;
    --ng-border: rgba(255, 255, 255, 0.12);
    --ng-border-subtle: rgba(255, 255, 255, 0.08);
    --ng-top-highlight: rgba(255, 255, 255, 0.07);
    --ng-border-focus: #0a84ff;
    --ng-accent: #0a84ff;
    --ng-accent-hover: #409cff;
    --ng-accent-fg: #ffffff;
    --ng-drop-shadow: rgba(0, 0, 0, 0.55);
    --ng-drop-shadow-sm: rgba(0, 0, 0, 0.28);
    --ng-fg: #f5f5f7;
    --ng-fg-muted: #a1a1a6;
    --ng-fg-dim: #8e8e93;
    --ng-link: #0a84ff;
    --ng-danger: #ff453a;
    --ng-positive: #30d158;
    --ng-positive-bg: rgba(48, 209, 88, 0.14);
    --ng-positive-border: rgba(48, 209, 88, 0.28);
    --ng-input-bg: #2c2c2e;
    --ng-scroll-thumb: rgba(255, 255, 255, 0.22);
    --ng-scroll-thumb-hover: rgba(255, 255, 255, 0.38);
  }

  .ng-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    padding: 11px 14px 9px;
    border-bottom: 1px solid var(--ng-border);
  }

  .ng-title-group {
    min-width: 0;
    flex: 1;
  }

  .ng-title-row {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }

  .ng-channel-name {
    font-size: 13.5px;
    font-weight: 600;
    letter-spacing: -0.015em;
    line-height: 1.3;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ng-channel-meta {
    margin-top: 2px;
    font-size: 11px;
    color: var(--ng-fg-muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ng-close-btn {
    flex-shrink: 0;
    width: 26px;
    height: 26px;
    border: 1px solid transparent;
    border-radius: 6px;
    background: transparent;
    color: var(--ng-fg-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 110ms ease, color 110ms ease, border-color 110ms ease, transform 90ms ease-out;
  }

  .ng-close-btn:hover {
    background: var(--ng-bg-hover);
    border-color: var(--ng-border-subtle);
    color: var(--ng-fg);
  }

  .ng-close-btn:active {
    transform: scale(0.97);
  }

  .ng-close-btn:focus-visible,
  .ng-pop-select-btn:focus-visible,
  .ng-clear-btn:focus-visible,
  .ng-evidence-link:focus-visible,
  .ng-community-link:focus-visible,
  .ng-mini-btn:focus-visible,
  .ng-stance-btn:focus-visible,
  .ng-seg-btn:focus-visible {
    outline: 2px solid var(--ng-border-focus);
    outline-offset: 1px;
  }

  .ng-body {
    padding: 11px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .ng-group-box {
    border: 1px solid var(--ng-border);
    border-radius: 8px;
    background: var(--ng-bg-subtle);
    padding: 8px 10px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .ng-profile-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 11.5px;
    line-height: 1.35;
  }

  .ng-profile-left {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--ng-fg);
    font-weight: 500;
    min-width: 0;
  }

  .ng-profile-left svg {
    color: var(--ng-fg-muted);
  }

  .ng-profile-left span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ng-pop-select-root {
    position: relative;
    min-width: 0;
  }

  .ng-pop-select-root[data-variant="form"] {
    width: 100%;
  }

  .ng-pop-select-root[data-variant="compact"] {
    flex-shrink: 0;
    max-width: 178px;
  }

  .ng-pop-select-btn {
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    border-radius: 6px;
    border: 1px solid var(--ng-border);
    background: var(--ng-input-bg);
    color: var(--ng-fg);
    font-size: 11.5px;
    font-weight: 500;
    line-height: 1.2;
    text-align: left;
    cursor: pointer;
    outline: none;
    transition: border-color 120ms ease, background-color 120ms ease;
  }

  .ng-pop-select-btn[data-variant="compact"] {
    height: 26px;
    min-width: 138px;
    max-width: 178px;
    padding: 0 7px 0 9px;
  }

  .ng-pop-select-btn[data-variant="form"] {
    height: 29px;
    width: 100%;
    padding: 0 8px 0 9px;
  }

  .ng-pop-select-btn:hover:not(:disabled) {
    background: var(--ng-bg-hover);
  }

  .ng-pop-select-btn[aria-expanded="true"] {
    border-color: var(--ng-border-focus);
  }

  .ng-pop-select-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .ng-pop-select-label {
    min-width: 0;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ng-pop-select-caret {
    flex-shrink: 0;
    color: var(--ng-fg-muted);
    display: inline-flex;
    align-items: center;
  }

  .ng-pop-menu {
    position: fixed;
    z-index: 20;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 4px;
    border-radius: 10px;
    border: 1px solid var(--ng-border);
    background: var(--ng-bg-translucent);
    backdrop-filter: blur(20px) saturate(160%);
    -webkit-backdrop-filter: blur(20px) saturate(160%);
    color: var(--ng-fg);
    box-shadow:
      inset 0 1px 0 var(--ng-top-highlight),
      0 14px 32px -8px var(--ng-drop-shadow),
      0 3px 10px var(--ng-drop-shadow-sm);
    pointer-events: auto;
    outline: none;
    transform-origin: var(--ng-menu-origin, top left);
    animation: ng-enter 110ms cubic-bezier(0.23, 1, 0.32, 1) forwards;
  }

  .ng-pop-option {
    appearance: none;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 27px;
    padding: 5px 8px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--ng-fg);
    font-size: 11.5px;
    font-weight: 400;
    line-height: 1.3;
    text-align: left;
    cursor: pointer;
    transition: background-color 90ms ease;
  }

  .ng-pop-option[data-highlighted="true"],
  .ng-pop-option:hover {
    background: var(--ng-bg-hover);
  }

  .ng-pop-option[aria-selected="true"] {
    font-weight: 600;
  }

  .ng-pop-option-label {
    min-width: 0;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ng-pop-option-check {
    flex-shrink: 0;
    width: 13px;
    height: 13px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--ng-accent);
    opacity: 0;
  }

  .ng-pop-option[aria-selected="true"] .ng-pop-option-check {
    opacity: 1;
  }

  .ng-monetize-status {
    display: inline-flex;
    align-items: center;
    height: 22px;
    padding: 0 8px;
    border-radius: 5px;
    border: 1px solid var(--ng-border);
    background: var(--ng-input-bg);
    color: var(--ng-fg-muted);
    font-size: 11px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
  }

  .ng-monetize-status[data-status="monetized"] {
    border-color: var(--ng-positive-border);
    background: var(--ng-positive-bg);
    color: var(--ng-positive);
  }

  .ng-monetize-status[data-status="unknown"] {
    color: var(--ng-fg-dim);
    font-weight: 500;
  }

  .ng-signals {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding-top: 6px;
    border-top: 1px solid var(--ng-border-subtle);
  }

  .ng-signal-item {
    border-left: 2px solid var(--item-accent, #86868b);
    padding: 2px 0 2px 8px;
    font-size: 11px;
    line-height: 1.35;
  }

  .ng-signal-head {
    display: flex;
    align-items: center;
    gap: 5px;
    font-weight: 600;
    color: var(--ng-fg);
  }

  .ng-signal-source {
    color: var(--ng-fg-muted);
    font-weight: 400;
  }

  .ng-signal-note {
    margin-top: 2px;
    color: var(--ng-fg-muted);
  }

  .ng-evidence-link {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-top: 2px;
    color: var(--ng-link);
    text-decoration: none;
    font-size: 11px;
    font-weight: 500;
    border-radius: 4px;
  }

  .ng-evidence-link:hover {
    text-decoration: underline;
  }

  .ng-section-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 5px;
  }

  .ng-section-label {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--ng-fg-dim);
  }

  .ng-kbd-hint {
    font-size: 10px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    color: var(--ng-fg-dim);
  }

  .ng-segmented-bar {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 2px;
    padding: 3px;
    border-radius: 8px;
    border: 1px solid var(--ng-border);
    background: var(--ng-segment-track);
  }

  .ng-seg-btn {
    appearance: none;
    border: 1px solid transparent;
    border-radius: 6px;
    background: transparent;
    color: var(--ng-fg-muted);
    padding: 6px 2px;
    font-size: 11px;
    font-weight: 500;
    line-height: 1.1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 110ms ease, border-color 110ms ease, color 110ms ease, transform 90ms ease-out;
  }

  .ng-seg-btn:hover:not(:disabled) {
    background: var(--ng-bg-hover);
    color: var(--ng-fg);
  }

  .ng-seg-btn:disabled,
  .ng-clear-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .ng-seg-btn:active:not(:disabled) {
    transform: scale(0.97);
  }

  .ng-seg-btn[data-active="true"] {
    border-color: var(--btn-accent, var(--ng-border));
    background: var(--ng-segment-active);
    color: var(--btn-accent-fg, var(--ng-fg));
    font-weight: 600;
    box-shadow: inset 0 1px 0 var(--ng-top-highlight), 0 1px 2px var(--ng-drop-shadow-sm);
  }

  .ng-field-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .ng-field {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .ng-field-label {
    font-size: 10.5px;
    font-weight: 500;
    color: var(--ng-fg-muted);
  }

  .ng-input {
    width: 100%;
    height: 29px;
    padding: 0 8px;
    border-radius: 6px;
    border: 1px solid var(--ng-border);
    background: var(--ng-input-bg);
    color: var(--ng-fg);
    font-size: 11.5px;
    outline: none;
    transition: border-color 120ms ease;
  }

  .ng-input::placeholder {
    color: var(--ng-fg-dim);
    opacity: 1;
  }

  .ng-input:focus {
    border-color: var(--ng-border-focus);
  }

  .ng-community-row {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    border-radius: 10px;
    border: 1px solid var(--ng-border);
    background: var(--ng-bg-subtle);
    font-size: 11px;
  }

  .ng-community-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .ng-community-title {
    font-size: 10px;
    font-weight: 600;
    color: var(--ng-fg-dim);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .ng-stance-group {
    display: inline-grid;
    grid-template-columns: 1fr 1fr;
    align-items: center;
    gap: 2px;
    padding: 2px;
    border-radius: 7px;
    border: 1px solid var(--ng-border);
    background: var(--ng-segment-track);
  }

  .ng-stance-btn {
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--ng-fg-muted);
    font-size: 11px;
    font-weight: 500;
    height: 24px;
    padding: 0 9px;
    border-radius: 5px;
    cursor: pointer;
    transition: background-color 110ms ease, border-color 110ms ease, color 110ms ease, transform 90ms ease-out;
  }

  .ng-stance-btn:hover:not([data-active="true"]) {
    color: var(--ng-fg);
  }

  .ng-stance-btn:active {
    transform: scale(0.97);
  }

  .ng-stance-dot {
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: var(--ng-fg-dim);
    opacity: 0.55;
    flex-shrink: 0;
    transition: background-color 110ms ease, opacity 110ms ease;
  }

  .ng-stance-btn[data-active="true"] {
    background: var(--ng-segment-active);
    border-color: var(--ng-border-subtle);
    color: var(--ng-fg);
    font-weight: 600;
    box-shadow: inset 0 1px 0 var(--ng-top-highlight), 0 1px 2px var(--ng-drop-shadow-sm);
  }

  .ng-stance-btn[data-stance="positive"][data-active="true"] .ng-stance-dot {
    background: var(--ng-positive);
    opacity: 1;
  }

  .ng-stance-btn[data-stance="negative"][data-active="true"] .ng-stance-dot {
    background: var(--ng-danger);
    opacity: 1;
  }

  .ng-community-target {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 10.5px;
    color: var(--ng-fg-muted);
    line-height: 1.3;
    min-width: 0;
  }

  .ng-community-target-text {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ng-community-target strong {
    color: var(--ng-fg);
    font-weight: 600;
  }

  .ng-community-actions {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 6px;
  }

  .ng-mini-btn {
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 29px;
    padding: 0 10px;
    border-radius: 7px;
    border: 1px solid var(--ng-border);
    background: var(--ng-input-bg);
    color: var(--ng-fg);
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    text-decoration: none;
    white-space: nowrap;
    transition: background-color 110ms ease, border-color 110ms ease, transform 90ms ease-out;
  }

  .ng-mini-btn:hover:not(:disabled) {
    background: var(--ng-bg-hover);
    border-color: var(--ng-border-focus);
  }

  .ng-mini-btn:active:not(:disabled) {
    transform: scale(0.97);
  }

  .ng-mini-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .ng-mini-btn.is-primary {
    background: var(--ng-accent);
    border-color: transparent;
    color: var(--ng-accent-fg);
    font-weight: 600;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 1px 2px var(--ng-drop-shadow-sm);
  }

  .ng-mini-btn.is-primary:hover:not(:disabled) {
    background: var(--ng-accent-hover);
    border-color: transparent;
  }

  .ng-community-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-top: 7px;
    border-top: 1px solid var(--ng-border-subtle);
    font-size: 10.5px;
    color: var(--ng-fg-muted);
  }

  .ng-community-link {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--ng-link);
    text-decoration: none;
    font-size: 11px;
    font-weight: 500;
    border-radius: 4px;
    white-space: nowrap;
  }

  .ng-community-link:hover {
    text-decoration: underline;
  }

  .ng-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-top: 7px;
    border-top: 1px solid var(--ng-border);
  }

  .ng-status-text {
    font-size: 11px;
    color: var(--ng-fg-muted);
  }

  .ng-clear-btn {
    appearance: none;
    border: 1px solid transparent;
    background: transparent;
    color: var(--ng-danger);
    font-size: 11px;
    font-weight: 500;
    padding: 3px 7px;
    border-radius: 5px;
    cursor: pointer;
    transition: background-color 110ms ease, transform 90ms ease-out;
  }

  .ng-clear-btn:hover:not(:disabled) {
    background: var(--ng-bg-hover);
  }

  .ng-clear-btn:active:not(:disabled) {
    transform: scale(0.97);
  }
`;

function detectYouTubeDarkMode(): boolean {
  const ngTheme = document.documentElement.dataset.ngTheme;
  if (ngTheme === 'dark') {
    return true;
  }
  if (ngTheme === 'light') {
    return false;
  }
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

interface PopoverSelectOption {
  value: string;
  label: string;
}

interface PopoverSelectHandle {
  root: HTMLDivElement;
  button: HTMLButtonElement;
  listbox: HTMLDivElement;
  get value(): string;
  set value(nextValue: string);
  get disabled(): boolean;
  set disabled(nextDisabled: boolean);
  updateOptionLabel: (value: string, label: string) => void;
  setOptions: (nextOptions: PopoverSelectOption[], nextValue?: string) => void;
  closeMenu: (restoreFocus?: boolean) => void;
  isMenuOpen: () => boolean;
  addEventListener: (type: 'change', listener: () => void) => void;
}

function createPopoverSelect(config: {
  id?: string;
  ariaLabel?: string;
  variant: 'compact' | 'form';
  theme: 'light' | 'dark';
  shadow: ShadowRoot;
  options: PopoverSelectOption[];
  initialValue: string;
  onBeforeOpen?: (self: PopoverSelectHandle) => void;
}): PopoverSelectHandle {
  const options: PopoverSelectOption[] = config.options.map((opt) => ({
    value: opt.value,
    label: opt.label,
  }));
  let currentValue = options.some((o) => o.value === config.initialValue)
    ? config.initialValue
    : options[0]?.value ?? '';
  let isOpen = false;
  let highlightedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === currentValue),
  );
  const changeListeners = new Set<() => void>();

  const root = document.createElement('div');
  root.className = 'ng-pop-select-root';
  root.dataset.variant = config.variant;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ng-pop-select-btn';
  button.dataset.variant = config.variant;
  if (config.id) button.id = config.id;
  if (config.ariaLabel) button.setAttribute('aria-label', config.ariaLabel);
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');

  const labelEl = document.createElement('span');
  labelEl.className = 'ng-pop-select-label';
  const caretEl = document.createElement('span');
  caretEl.className = 'ng-pop-select-caret';
  caretEl.appendChild(createPhosphorSvg('caret-up-down', 12));
  button.append(labelEl, caretEl);
  root.appendChild(button);

  const listbox = document.createElement('div');
  listbox.className = 'ng-pop-menu';
  listbox.dataset.theme = config.theme;
  listbox.setAttribute('role', 'listbox');
  if (config.ariaLabel) listbox.setAttribute('aria-label', config.ariaLabel);
  listbox.tabIndex = -1;

  let optionEls: HTMLButtonElement[] = [];

  const syncButtonDisplay = () => {
    const matched = options.find((o) => o.value === currentValue) ?? options[0];
    const displayText = matched?.label ?? '';
    labelEl.textContent = displayText;
    button.title = displayText;
  };

  const syncHighlightState = () => {
    for (let i = 0; i < optionEls.length; i++) {
      optionEls[i]!.dataset.highlighted = i === highlightedIndex ? 'true' : 'false';
    }
  };

  const closeMenu = (restoreFocus = false) => {
    if (!isOpen && !listbox.parentElement) return;
    isOpen = false;
    listbox.remove();
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus && button.isConnected) {
      button.focus({ preventScroll: true });
    }
  };

  const selectIndex = (index: number) => {
    const opt = options[index];
    if (!opt) return;
    const changed = opt.value !== currentValue;
    currentValue = opt.value;
    syncButtonDisplay();
    closeMenu(true);
    if (changed) {
      for (const listener of changeListeners) {
        listener();
      }
    }
  };

  const buildOptions = () => {
    optionEls = [];
    const nodes: HTMLButtonElement[] = [];
    for (let i = 0; i < options.length; i++) {
      const opt = options[i]!;
      const optBtn = document.createElement('button');
      optBtn.type = 'button';
      optBtn.className = 'ng-pop-option';
      optBtn.setAttribute('role', 'option');
      optBtn.tabIndex = -1;
      const selected = opt.value === currentValue;
      optBtn.setAttribute('aria-selected', selected ? 'true' : 'false');
      optBtn.dataset.highlighted = i === highlightedIndex ? 'true' : 'false';

      const optLabel = document.createElement('span');
      optLabel.className = 'ng-pop-option-label';
      optLabel.textContent = opt.label;

      const optCheck = document.createElement('span');
      optCheck.className = 'ng-pop-option-check';
      optCheck.appendChild(createPhosphorSvg('check', 13));

      optBtn.append(optLabel, optCheck);
      optBtn.addEventListener('mouseenter', () => {
        highlightedIndex = i;
        syncHighlightState();
      });
      optBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectIndex(i);
      });

      optionEls.push(optBtn);
      nodes.push(optBtn);
    }
    listbox.replaceChildren(...nodes);
  };

  const openMenu = () => {
    if (button.disabled || isOpen) return;
    config.onBeforeOpen?.(handle);
    isOpen = true;
    highlightedIndex = Math.max(
      0,
      options.findIndex((o) => o.value === currentValue),
    );
    buildOptions();

    listbox.style.visibility = 'hidden';
    listbox.style.top = '0px';
    listbox.style.left = '0px';
    config.shadow.appendChild(listbox);

    const btnRect = button.getBoundingClientRect();
    const menuWidth = Math.min(window.innerWidth - 24, Math.max(btnRect.width, 190));
    let left = btnRect.left;
    if (left + menuWidth > window.innerWidth - 12) {
      left = Math.max(12, btnRect.right - menuWidth);
    }
    left = Math.max(12, left);

    listbox.style.width = `${Math.round(menuWidth)}px`;
    listbox.style.maxHeight = '220px';

    const spaceBelow = Math.max(0, window.innerHeight - btnRect.bottom - 12);
    const spaceAbove = Math.max(0, btnRect.top - 12);
    const naturalHeight = Math.min(220, listbox.scrollHeight + 2);

    if (naturalHeight <= spaceBelow || spaceBelow >= spaceAbove) {
      const maxHeight = Math.max(100, Math.min(220, spaceBelow));
      const top = Math.max(
        12,
        Math.min(
          btnRect.bottom + 4,
          window.innerHeight - Math.min(naturalHeight, maxHeight) - 12,
        ),
      );
      listbox.style.top = `${Math.round(top)}px`;
      listbox.style.maxHeight = `${Math.round(maxHeight)}px`;
      listbox.style.setProperty('--ng-menu-origin', 'top left');
    } else {
      const maxHeight = Math.max(100, Math.min(220, spaceAbove));
      const usedHeight = Math.min(naturalHeight, maxHeight);
      const top = Math.max(12, btnRect.top - usedHeight - 4);
      listbox.style.top = `${Math.round(top)}px`;
      listbox.style.maxHeight = `${Math.round(maxHeight)}px`;
      listbox.style.setProperty('--ng-menu-origin', 'bottom left');
    }

    listbox.style.left = `${Math.round(left)}px`;
    listbox.style.visibility = '';
    button.setAttribute('aria-expanded', 'true');

    optionEls[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
    listbox.focus({ preventScroll: true });
  };

  button.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isOpen) {
      closeMenu(false);
    } else {
      openMenu();
    }
  });

  button.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      if (!isOpen) {
        openMenu();
      }
    }
  });

  listbox.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  listbox.addEventListener('keydown', (e) => {
    if (options.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      highlightedIndex = (highlightedIndex + 1) % options.length;
      syncHighlightState();
      optionEls[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      highlightedIndex = (highlightedIndex - 1 + options.length) % options.length;
      syncHighlightState();
      optionEls[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (e.key === 'Home') {
      e.preventDefault();
      e.stopPropagation();
      highlightedIndex = 0;
      syncHighlightState();
      optionEls[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (e.key === 'End') {
      e.preventDefault();
      e.stopPropagation();
      highlightedIndex = options.length - 1;
      syncHighlightState();
      optionEls[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      selectIndex(highlightedIndex);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
      return;
    }
    if (e.key === 'Tab') {
      closeMenu(false);
    }
  });

  syncButtonDisplay();

  const handle: PopoverSelectHandle = {
    root,
    button,
    listbox,
    get value() {
      return currentValue;
    },
    set value(nextValue: string) {
      if (!options.some((o) => o.value === nextValue)) return;
      currentValue = nextValue;
      syncButtonDisplay();
      if (isOpen) {
        highlightedIndex = Math.max(
          0,
          options.findIndex((o) => o.value === currentValue),
        );
        buildOptions();
      }
    },
    get disabled() {
      return button.disabled;
    },
    set disabled(nextDisabled: boolean) {
      button.disabled = nextDisabled;
      if (nextDisabled && isOpen) {
        closeMenu(false);
      }
    },
    updateOptionLabel(value: string, label: string) {
      const target = options.find((o) => o.value === value);
      if (!target) return;
      target.label = label;
      syncButtonDisplay();
      if (isOpen) {
        buildOptions();
      }
    },
    setOptions(nextOptions: PopoverSelectOption[], nextValue?: string) {
      options.length = 0;
      for (const opt of nextOptions) {
        options.push({ value: opt.value, label: opt.label });
      }
      if (nextValue !== undefined && options.some((o) => o.value === nextValue)) {
        currentValue = nextValue;
      } else if (!options.some((o) => o.value === currentValue)) {
        currentValue = options[0]?.value ?? '';
      }
      highlightedIndex = Math.max(
        0,
        options.findIndex((o) => o.value === currentValue),
      );
      syncButtonDisplay();
      if (isOpen) {
        buildOptions();
      }
    },
    closeMenu,
    isMenuOpen: () => isOpen,
    addEventListener(_type: 'change', listener: () => void) {
      changeListeners.add(listener);
    },
  };

  return handle;
}

export class InPagePopoverManager {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private keydownHandler: ((e: KeyboardEvent) => void) | null = null;
  private scrollHandler: ((e: Event) => void) | null = null;
  private resizeHandler: (() => void) | null = null;
  private fullscreenHandler: (() => void) | null = null;
  private closeOpenSelects: (() => void) | null = null;
  private closeTimer: number | null = null;
  private lastAnchor: HTMLElement | null = null;
  private openToken = 0;

  private getMountRoot(): HTMLElement {
    if (document.fullscreenElement instanceof HTMLElement) {
      return document.fullscreenElement;
    }
    return document.body || document.documentElement;
  }

  private ensureHost(): ShadowRoot {
    const mountRoot = this.getMountRoot();
    if (this.host && this.shadow && this.host.parentElement === mountRoot) {
      return this.shadow;
    }

    const existing = document.getElementById(POPOVER_HOST_ID);
    if (existing) existing.remove();

    const host = document.createElement('div');
    host.id = POPOVER_HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = POPOVER_CSS;
    shadow.appendChild(style);

    mountRoot.appendChild(host);
    this.host = host;
    this.shadow = shadow;
    return shadow;
  }

  private removeListeners(): void {
    if (this.keydownHandler) {
      window.removeEventListener('keydown', this.keydownHandler, true);
      this.keydownHandler = null;
    }
    if (this.scrollHandler) {
      window.removeEventListener('scroll', this.scrollHandler, true);
      this.scrollHandler = null;
    }
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.fullscreenHandler) {
      document.removeEventListener('fullscreenchange', this.fullscreenHandler);
      this.fullscreenHandler = null;
    }
  }

  private clearDomImmediate(): void {
    if (this.closeTimer !== null) {
      window.clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
    this.closeOpenSelects = null;
    this.removeListeners();
    if (this.shadow) {
      const style = this.shadow.querySelector('style');
      this.shadow.replaceChildren();
      if (style) this.shadow.appendChild(style);
    }
  }

  public close(restoreFocus = false): void {
    this.openToken++;
    this.closeOpenSelects?.();
    if (this.closeTimer !== null) {
      window.clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
    this.removeListeners();

    const anchorToRestore = restoreFocus ? this.lastAnchor : null;
    this.lastAnchor = null;

    const panel = this.shadow?.querySelector<HTMLElement>('.ng-panel');
    if (!panel) {
      this.clearDomImmediate();
      if (anchorToRestore && anchorToRestore.isConnected) {
        anchorToRestore.focus();
      }
      return;
    }
    panel.dataset.closing = 'true';
    this.closeTimer = window.setTimeout(() => {
      this.clearDomImmediate();
      if (anchorToRestore && anchorToRestore.isConnected) {
        anchorToRestore.focus();
      }
    }, 105);
  }

  public open(ctx: PopoverContext): void {
    this.clearDomImmediate();
    const myToken = ++this.openToken;
    this.lastAnchor = ctx.anchor;

    const shadow = this.ensureHost();
    const isDark = detectYouTubeDarkMode();
    const themeName: 'light' | 'dark' = isDark ? 'dark' : 'light';
    const selectHandles: PopoverSelectHandle[] = [];
    this.closeOpenSelects = () => {
      for (const h of selectHandles) h.closeMenu(false);
    };
    const closeOtherSelects = (except: PopoverSelectHandle) => {
      for (const h of selectHandles) {
        if (h !== except) h.closeMenu(false);
      }
    };

    const backdrop = document.createElement('div');
    backdrop.className = 'ng-backdrop';
    backdrop.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close(false);
    });

    const panel = document.createElement('div');
    panel.className = 'ng-panel';
    panel.dataset.theme = themeName;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'NoiseGate Channel Controls');
    panel.tabIndex = -1;
    panel.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetNode = e.target as Node | null;
      for (const h of selectHandles) {
        if (
          h.isMenuOpen() &&
          (!targetNode || (!h.root.contains(targetNode) && !h.listbox.contains(targetNode)))
        ) {
          h.closeMenu(false);
        }
      }
    });
    panel.addEventListener('scroll', () => {
      for (const h of selectHandles) h.closeMenu(false);
    });

    const header = document.createElement('div');
    header.className = 'ng-header';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'ng-title-group';

    const titleRow = document.createElement('div');
    titleRow.className = 'ng-title-row';

    const nameEl = document.createElement('div');
    nameEl.className = 'ng-channel-name';
    nameEl.textContent =
      ctx.ref.channelName ||
      formatHandle(ctx.ref.handle) ||
      ctx.ref.channelId ||
      'YouTube Channel';
    titleRow.appendChild(nameEl);

    const metaParts: string[] = [];
    const dispHandle = formatHandle(ctx.ref.handle);
    if (dispHandle) metaParts.push(dispHandle);
    if (ctx.ref.channelId) metaParts.push(ctx.ref.channelId);

    const metaEl = document.createElement('div');
    metaEl.className = 'ng-channel-meta';
    metaEl.textContent = metaParts.join(' · ') || 'Channel ID pending';

    titleGroup.appendChild(titleRow);
    titleGroup.appendChild(metaEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ng-close-btn';
    closeBtn.title = 'Close (Esc)';
    closeBtn.setAttribute('aria-label', 'Close channel menu');
    closeBtn.appendChild(createPhosphorSvg('x', 14));
    closeBtn.addEventListener('click', () => this.close(true));

    header.appendChild(titleGroup);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    const body = document.createElement('div');
    body.className = 'ng-body';

    const statusGroup = document.createElement('div');
    statusGroup.className = 'ng-group-box';

    const topicRow = document.createElement('div');
    topicRow.className = 'ng-profile-row';
    const topicLeft = document.createElement('div');
    topicLeft.className = 'ng-profile-left';
    topicLeft.appendChild(createPhosphorSvg('television', 13));
    const topicTxt = document.createElement('span');
    topicTxt.textContent = ctx.decision.rawYouTubeCategory
      ? `Topic (${ctx.decision.rawYouTubeCategory})`
      : 'Channel Topic';
    topicLeft.appendChild(topicTxt);

    const autoLabel = ctx.decision.topics[0]
      ? `Auto (${TOPICS[ctx.decision.topics[0]]?.shortLabel ?? ctx.decision.topics[0]})`
      : 'Auto / None';
    const currentTopic = ctx.decision.topics[0] ?? '';
    const topicSelect = createPopoverSelect({
      ariaLabel: 'Assign channel topic locally',
      variant: 'compact',
      theme: themeName,
      shadow,
      options: [
        { value: '', label: autoLabel },
        ...TOPIC_LIST.map((topic) => ({ value: topic.id, label: topic.label })),
      ],
      initialValue: currentTopic,
      onBeforeOpen: closeOtherSelects,
    });
    selectHandles.push(topicSelect);

    topicRow.appendChild(topicLeft);
    topicRow.appendChild(topicSelect.root);
    statusGroup.appendChild(topicRow);

    const monetizeRow = document.createElement('div');
    monetizeRow.className = 'ng-profile-row';
    const monetizeLeft = document.createElement('div');
    monetizeLeft.className = 'ng-profile-left';
    monetizeLeft.appendChild(createPhosphorSvg('currency-circle-dollar', 13));
    const monetizeLabel = document.createElement('span');
    monetizeLabel.textContent = 'Monetization';
    monetizeLeft.appendChild(monetizeLabel);

    const isMonetized =
      ctx.decision.monetizationStatus === 'monetized' ||
      hasObservedYppSignals(ctx.decision.observedYppSignals);
    const isNotMonetized =
      !isMonetized && ctx.decision.monetizationStatus === 'not-monetized';
    const monetizeSummary = formatMonetizationSummary(
      ctx.decision.observedYppSignals,
      ctx.decision.monetizationInspected,
      ctx.decision.monetizationStatus,
    );

    const monetizeBadge = document.createElement('span');
    monetizeBadge.className = 'ng-monetize-status';
    monetizeBadge.dataset.status = isMonetized
      ? 'monetized'
      : isNotMonetized
        ? 'not-monetized'
        : 'unknown';
    monetizeBadge.textContent = monetizeSummary;

    monetizeRow.appendChild(monetizeLeft);
    monetizeRow.appendChild(monetizeBadge);
    statusGroup.appendChild(monetizeRow);

    if (
      ctx.decision.listMatches.length > 0 ||
      ctx.decision.hasOfficialDisclosure
    ) {
      const signalsWrap = document.createElement('div');
      signalsWrap.className = 'ng-signals';

      if (ctx.decision.hasOfficialDisclosure) {
        const item = document.createElement('div');
        item.className = 'ng-signal-item';
        item.style.setProperty('--item-accent', isDark ? '#0a84ff' : '#0071e3');

        const head = document.createElement('div');
        head.className = 'ng-signal-head';
        head.appendChild(createPhosphorSvg('sparkle', 13));
        const txt = document.createElement('span');
        txt.textContent =
          ctx.decision.disclosureVideoCount > 1
            ? `Official YT Synthetic Disclosure (${ctx.decision.disclosureVideoCount} videos)`
            : 'Official YT Synthetic Disclosure';
        head.appendChild(txt);
        item.appendChild(head);
        signalsWrap.appendChild(item);
      }

      for (const match of ctx.decision.listMatches) {
        const meta = getCategoryMeta(match.category);
        const item = document.createElement('div');
        item.className = 'ng-signal-item';
        item.style.setProperty('--item-accent', meta.accentColor);

        const head = document.createElement('div');
        head.className = 'ng-signal-head';
        head.appendChild(createPhosphorSvg(meta.icon, 13));
        const labelSpan = document.createElement('span');
        labelSpan.textContent = meta.shortLabel;
        const srcSpan = document.createElement('span');
        srcSpan.className = 'ng-signal-source';
        srcSpan.textContent = `· ${match.listName} (${match.action === 'pass' ? 'meta' : match.action})`;
        head.appendChild(labelSpan);
        head.appendChild(srcSpan);
        item.appendChild(head);

        if (match.note) {
          const noteEl = document.createElement('div');
          noteEl.className = 'ng-signal-note';
          noteEl.textContent = match.note;
          item.appendChild(noteEl);
        }

        const safeEvidence = sanitizeHttpUrl(match.evidenceUrl);
        if (safeEvidence) {
          const link = document.createElement('a');
          link.className = 'ng-evidence-link';
          link.href = safeEvidence;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.appendChild(createPhosphorSvg('arrow-square-out', 12));
          link.appendChild(document.createTextNode('View source evidence'));
          item.appendChild(link);
        }

        signalsWrap.appendChild(item);
      }

      if (signalsWrap.childElementCount > 0) {
        statusGroup.appendChild(signalsWrap);
      }
    }

    body.appendChild(statusGroup);

    const NEGATIVE_REPORT_CATEGORIES = SELECTABLE_CATEGORIES.filter(
      (c) => c.stance === 'negative' || c.id === 'custom',
    );
    const POSITIVE_REPORT_OPTIONS: PopoverSelectOption[] = [
      { value: 'verified-creators', label: 'Verified Creator' },
      { value: 'verified-education', label: 'Education & Science' },
      { value: 'topic-match', label: 'Channel Topics Only' },
    ];
    const NEGATIVE_REPORT_OPTIONS: PopoverSelectOption[] =
      NEGATIVE_REPORT_CATEGORIES.map((cat) => ({
        value: cat.id,
        label:
          cat.id === 'scam' || cat.id === 'fake-news'
            ? `${cat.label} (Local)`
            : cat.label,
      }));

    const initialCatMeta = getCategoryMeta(ctx.decision.category);
    const hasNegativeDecision =
      initialCatMeta.stance === 'negative' ||
      ctx.decision.listMatches.some(
        (m) =>
          m.listId === 'ai-slop-blocklist' ||
          m.listId === 'community-warnings' ||
          m.listId === 'aislist-blocklist',
      );
    const hasPositiveDecision =
      !hasNegativeDecision &&
      (ctx.decision.action === 'allow' ||
        initialCatMeta.stance === 'positive' ||
        ctx.decision.listMatches.some(
          (m) =>
            m.listId === 'verified-creators' ||
            m.listId === 'verified-education',
        ));

    let activeStance: 'positive' | 'negative' = hasPositiveDecision
      ? 'positive'
      : 'negative';

    const initialPositiveValue =
      ctx.decision.listMatches.some((m) => m.listId === 'verified-education') ||
      ctx.decision.topics.includes('education') ||
      ctx.decision.topics.includes('science')
        ? 'verified-education'
        : 'verified-creators';

    const initialNegativeValue = NEGATIVE_REPORT_CATEGORIES.some(
      (c) => c.id === ctx.decision.category,
    )
      ? ctx.decision.category
      : 'ai-synthetic';

    const fieldGrid = document.createElement('div');
    fieldGrid.className = 'ng-field-grid';

    const catField = document.createElement('div');
    catField.className = 'ng-field';
    const catLabel = document.createElement('label');
    catLabel.className = 'ng-field-label';
    catLabel.htmlFor = 'ng-pop-category';
    catLabel.textContent =
      activeStance === 'positive' ? 'Suggestion' : 'Report Reason';
    const catSelect = createPopoverSelect({
      id: 'ng-pop-category',
      ariaLabel: 'Classification',
      variant: 'form',
      theme: themeName,
      shadow,
      options:
        activeStance === 'positive'
          ? POSITIVE_REPORT_OPTIONS
          : NEGATIVE_REPORT_OPTIONS,
      initialValue:
        activeStance === 'positive'
          ? initialPositiveValue
          : initialNegativeValue,
      onBeforeOpen: closeOtherSelects,
    });
    selectHandles.push(catSelect);
    catField.appendChild(catLabel);
    catField.appendChild(catSelect.root);

    const noteField = document.createElement('div');
    noteField.className = 'ng-field';
    const noteLabel = document.createElement('label');
    noteLabel.className = 'ng-field-label';
    noteLabel.htmlFor = 'ng-pop-note';
    noteLabel.textContent = 'Note';
    const noteInput = document.createElement('input');
    noteInput.id = 'ng-pop-note';
    noteInput.type = 'text';
    noteInput.className = 'ng-input';
    noteInput.placeholder = 'Optional note';
    noteInput.maxLength = 180;
    noteInput.value = ctx.decision.origin === 'local' ? ctx.decision.note ?? '' : '';
    noteField.appendChild(noteLabel);
    noteField.appendChild(noteInput);

    fieldGrid.appendChild(catField);
    fieldGrid.appendChild(noteField);

    const actionsSection = document.createElement('div');
    const secRow = document.createElement('div');
    secRow.className = 'ng-section-row';
    const secLabel = document.createElement('div');
    secLabel.className = 'ng-section-label';
    secLabel.textContent = '1-Click Local Rule';
    const kbdHint = document.createElement('div');
    kbdHint.className = 'ng-kbd-hint';
    kbdHint.textContent = '0-4 · Esc';
    secRow.appendChild(secLabel);
    secRow.appendChild(kbdHint);
    actionsSection.appendChild(secRow);

    const segmentedBar = document.createElement('div');
    segmentedBar.className = 'ng-segmented-bar';
    segmentedBar.setAttribute('role', 'group');
    segmentedBar.setAttribute('aria-label', '1-Click Local Rule');

    const statusText = document.createElement('span');
    statusText.className = 'ng-status-text';
    statusText.textContent =
      ctx.decision.origin === 'local'
        ? `Local rule active (${ctx.decision.action === 'allow' ? 'Trust' : ctx.decision.action})`
        : 'Local rules always override lists';

    const currentLocalAction =
      ctx.decision.origin === 'local' ? ctx.decision.action : undefined;

    let isSubmitting = false;
    const actionButtons: HTMLButtonElement[] = [];
    let clearBtn: HTMLButtonElement | null = null;

    const setBusyState = (busy: boolean) => {
      isSubmitting = busy;
      for (const b of actionButtons) b.disabled = busy;
      if (clearBtn) clearBtn.disabled = busy;
    };

    const resolveLocalCategoryForSave = (action: LocalRuleAction): CategoryId => {
      if (action === 'allow') {
        return 'verified-independent';
      }
      if (activeStance === 'positive') {
        return catSelect.value === 'verified-creators' ||
          catSelect.value === 'verified-education'
          ? action === 'label'
            ? 'verified-independent'
            : 'custom'
          : 'custom';
      }
      const val = catSelect.value as CategoryId;
      return SELECTABLE_CATEGORIES.some((c) => c.id === val) ? val : 'custom';
    };

    const triggerSave = async (action: LocalRuleAction) => {
      if (isSubmitting) return;
      setBusyState(true);
      statusText.textContent = 'Saving...';
      try {
        const chosenCat = resolveLocalCategoryForSave(action);
        await ctx.onSave({
          ref: ctx.ref,
          action,
          category: chosenCat,
          note: noteInput.value.trim() || undefined,
        });
        if (this.openToken === myToken) {
          this.close(true);
        }
      } catch {
        if (this.openToken === myToken) {
          statusText.textContent = 'Could not save rule';
          setBusyState(false);
        }
      }
    };

    const triggerClear = async () => {
      if (isSubmitting) return;
      if (ctx.decision.origin !== 'local') {
        if (ctx.decision.action === 'none') {
          this.close(true);
        } else {
          statusText.textContent = 'Active via list or signal; choose Trust to override';
        }
        return;
      }
      setBusyState(true);
      statusText.textContent = 'Removing...';
      try {
        await ctx.onClear(ctx.ref);
        if (this.openToken === myToken) {
          this.close(true);
        }
      } catch {
        if (this.openToken === myToken) {
          statusText.textContent = 'Could not remove rule';
          setBusyState(false);
        }
      }
    };

    const segmentDefs: Array<{
      id: 'pass' | LocalRuleAction;
      label: string;
      icon: 'check' | 'tag' | 'eye-slash' | 'prohibit' | 'shield-check';
      accentDark: string;
      accentLight: string;
    }> = [
      { id: 'pass', label: 'Pass', icon: 'check', accentDark: '#f5f5f7', accentLight: '#1d1d1f' },
      { id: 'label', label: 'Label', icon: 'tag', accentDark: '#fbbf24', accentLight: '#b45309' },
      { id: 'dim', label: 'Dim', icon: 'eye-slash', accentDark: '#fb923c', accentLight: '#c2410c' },
      { id: 'hide', label: 'Hide', icon: 'prohibit', accentDark: '#ff453a', accentLight: '#d93025' },
      { id: 'allow', label: 'Trust', icon: 'shield-check', accentDark: '#30d158', accentLight: '#15803d' },
    ];

    for (const def of segmentDefs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ng-seg-btn';
      btn.style.setProperty('--btn-accent', isDark ? def.accentDark : def.accentLight);
      btn.style.setProperty('--btn-accent-fg', isDark ? def.accentDark : def.accentLight);

      const isActive =
        def.id === 'pass'
          ? ctx.decision.origin !== 'local' && ctx.decision.action === 'none'
          : currentLocalAction === def.id;

      if (isActive) {
        btn.dataset.active = 'true';
      }
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      btn.appendChild(createPhosphorSvg(def.icon, 14));
      const span = document.createElement('span');
      span.textContent = def.label;
      btn.appendChild(span);

      if (def.id === 'pass') {
        btn.addEventListener('click', () => void triggerClear());
      } else {
        const localAction = def.id;
        btn.addEventListener('click', () => void triggerSave(localAction));
      }
      actionButtons.push(btn);
      segmentedBar.appendChild(btn);
    }

    actionsSection.appendChild(segmentedBar);
    body.appendChild(actionsSection);

    const allObservableSignals: ObservableSignalId[] = [...ctx.decision.observedYppSignals];
    if (ctx.decision.hasPaidPromotion) {
      allObservableSignals.push('yt-paid-promotion');
    }
    if (ctx.decision.hasOfficialDisclosure) {
      allObservableSignals.push('yt-synthetic-disclosure');
    }

    const firstListSubmission = ctx.decision.listMatches.find((m) => m.submissionUrl)?.submissionUrl;
    const firstListRemoval = ctx.decision.listMatches.find((m) => m.removalUrl)?.removalUrl;
    const hasConfiguredSlug = isValidRepoSlug(ctx.submissionRepo);
    const repoBase = hasConfiguredSlug
      ? `https://github.com/${ctx.submissionRepo!.trim()}/issues/new?template=channel-entry.yml`
      : DEFAULT_SUBMISSION_ISSUE_URL;
    const correctionBase = hasConfiguredSlug
      ? `https://github.com/${ctx.submissionRepo!.trim()}/issues/new?template=correction.yml`
      : DEFAULT_CORRECTION_ISSUE_URL;

    const appealBase = hasConfiguredSlug
      ? `https://github.com/${ctx.submissionRepo!.trim()}/issues/new?template=appeal.yml`
      : DEFAULT_APPEAL_ISSUE_URL;

    let suggestLink: HTMLAnchorElement | null = null;
    let suggestLinkText: Text | null = null;
    let targetListStrong: HTMLElement | null = null;
    let targetSuffixText: Text | null = null;

    const computeActiveTopics = () => {
      const selectedTopic = topicSelect.value as TopicId | '';
      return selectedTopic ? [selectedTopic] : ctx.decision.topics;
    };

    const computeSubmissionCategory = () => {
      if (activeStance === 'positive') {
        return catSelect.value === 'topic-match'
          ? 'topic-match'
          : 'verified-independent';
      }
      return catSelect.value === 'scam' || catSelect.value === 'fake-news'
        ? 'ai-synthetic'
        : catSelect.value;
    };

    const computeTargetList = (activeTopics: TopicId[]) => {
      if (activeStance === 'positive') {
        return resolveSubmissionTargetList(
          catSelect.value,
          true,
          activeTopics,
        );
      }
      if (catSelect.value === 'custom') {
        return 'Community Watchlist & Disputed Claims';
      }
      return resolveSubmissionTargetList(
        catSelect.value,
        activeTopics.length > 0 || Boolean(ctx.decision.rawYouTubeCategory),
        activeTopics,
      );
    };

    const computeSuggestHref = (activeTopics: TopicId[]) => {
      return buildGitHubSubmissionUrl(firstListSubmission ?? repoBase, ctx.ref, {
        topics: activeTopics,
        yppSignals: allObservableSignals,
        rawYouTubeCategory: ctx.decision.rawYouTubeCategory,
        category: computeSubmissionCategory(),
        targetList: computeTargetList(activeTopics),
        note: noteInput.value.trim() || undefined,
        template: 'channel-entry.yml',
      });
    };

    const syncCommunityLinks = () => {
      const activeTopics = computeActiveTopics();
      const targetList = computeTargetList(activeTopics);
      if (suggestLink) {
        const updatedHref = computeSuggestHref(activeTopics);
        if (updatedHref) suggestLink.href = updatedHref;
      }
      if (suggestLinkText) {
        suggestLinkText.textContent =
          activeStance === 'positive' ? 'Suggest on GitHub' : 'Report on GitHub';
      }
      if (targetListStrong) {
        targetListStrong.textContent = targetList;
      }
      if (targetSuffixText) {
        targetSuffixText.textContent =
          catSelect.value === 'scam' || catSelect.value === 'fake-news'
            ? ' (Local category only)'
            : '';
      }
    };

    const suggestHref = computeSuggestHref(computeActiveTopics());

    const FIXED_APPEAL_LIST_IDS = new Set([
      'ai-slop-blocklist',
      'verified-creators',
      'verified-education',
    ]);
    const isAppealList = ctx.decision.listMatches.some(
      (m) =>
        FIXED_APPEAL_LIST_IDS.has(m.listId) ||
        Boolean(m.removalUrl?.includes('appeal.yml')),
    );

    const correctionTarget =
      firstListRemoval ??
      (isAppealList
        ? appealBase
        : ctx.decision.listMatches.some((m) => m.submissionUrl)
          ? correctionBase
          : undefined);

    const correctionTemplate: 'appeal.yml' | 'correction.yml' = isAppealList
      ? 'appeal.yml'
      : 'correction.yml';

    const correctionHref = correctionTarget
      ? buildGitHubSubmissionUrl(correctionTarget, ctx.ref, {
          topics: computeActiveTopics(),
          yppSignals: allObservableSignals,
          template: correctionTemplate,
        })
      : undefined;

    if (suggestHref) {
      const commBox = document.createElement('div');
      commBox.className = 'ng-community-row';

      const commHead = document.createElement('div');
      commHead.className = 'ng-community-head';

      const commTitle = document.createElement('span');
      commTitle.className = 'ng-community-title';
      commTitle.textContent = 'Community & Reports';

      const stanceGroup = document.createElement('div');
      stanceGroup.className = 'ng-stance-group';
      stanceGroup.setAttribute('role', 'group');
      stanceGroup.setAttribute('aria-label', 'Report stance');

      const posBtn = document.createElement('button');
      posBtn.type = 'button';
      posBtn.className = 'ng-stance-btn';
      posBtn.dataset.stance = 'positive';
      const posDot = document.createElement('span');
      posDot.className = 'ng-stance-dot';
      posDot.setAttribute('aria-hidden', 'true');
      posBtn.append(posDot, document.createTextNode('Positive'));

      const negBtn = document.createElement('button');
      negBtn.type = 'button';
      negBtn.className = 'ng-stance-btn';
      negBtn.dataset.stance = 'negative';
      const negDot = document.createElement('span');
      negDot.className = 'ng-stance-dot';
      negDot.setAttribute('aria-hidden', 'true');
      negBtn.append(negDot, document.createTextNode('Negative'));

      let lastPositiveValue = initialPositiveValue;
      let lastNegativeValue = initialNegativeValue;

      const syncStanceUI = () => {
        posBtn.dataset.active = activeStance === 'positive' ? 'true' : 'false';
        posBtn.setAttribute(
          'aria-pressed',
          activeStance === 'positive' ? 'true' : 'false',
        );
        negBtn.dataset.active = activeStance === 'negative' ? 'true' : 'false';
        negBtn.setAttribute(
          'aria-pressed',
          activeStance === 'negative' ? 'true' : 'false',
        );
        catLabel.textContent =
          activeStance === 'positive' ? 'Suggestion' : 'Report Reason';
        syncCommunityLinks();
      };

      posBtn.addEventListener('click', () => {
        if (activeStance !== 'positive') {
          lastNegativeValue = catSelect.value;
          activeStance = 'positive';
          catSelect.setOptions(POSITIVE_REPORT_OPTIONS, lastPositiveValue);
        }
        syncStanceUI();
      });

      negBtn.addEventListener('click', () => {
        if (activeStance !== 'negative') {
          lastPositiveValue = catSelect.value;
          activeStance = 'negative';
          catSelect.setOptions(NEGATIVE_REPORT_OPTIONS, lastNegativeValue);
        }
        syncStanceUI();
      });

      stanceGroup.appendChild(posBtn);
      stanceGroup.appendChild(negBtn);
      commHead.appendChild(commTitle);
      commHead.appendChild(stanceGroup);
      commBox.appendChild(commHead);

      commBox.appendChild(fieldGrid);

      const targetLine = document.createElement('div');
      targetLine.className = 'ng-community-target';
      targetLine.appendChild(createPhosphorSvg('tag', 11));
      const targetTextWrap = document.createElement('span');
      targetTextWrap.className = 'ng-community-target-text';
      targetTextWrap.appendChild(document.createTextNode('List: '));
      targetListStrong = document.createElement('strong');
      targetSuffixText = document.createTextNode('');
      targetTextWrap.append(targetListStrong, targetSuffixText);
      targetLine.appendChild(targetTextWrap);
      commBox.appendChild(targetLine);

      const commActions = document.createElement('div');
      commActions.className = 'ng-community-actions';

      suggestLink = document.createElement('a');
      suggestLink.className = 'ng-mini-btn is-primary';
      suggestLink.href = suggestHref;
      suggestLink.target = '_blank';
      suggestLink.rel = 'noopener noreferrer';
      suggestLink.appendChild(createPhosphorSvg('git-branch', 12));
      suggestLinkText = document.createTextNode(
        activeStance === 'positive' ? 'Suggest on GitHub' : 'Report on GitHub',
      );
      suggestLink.appendChild(suggestLinkText);
      commActions.appendChild(suggestLink);

      const copyJsonBtn = document.createElement('button');
      copyJsonBtn.type = 'button';
      copyJsonBtn.className = 'ng-mini-btn';
      copyJsonBtn.appendChild(createPhosphorSvg('copy', 12));
      const copyJsonLabel = document.createElement('span');
      copyJsonLabel.textContent = 'Copy JSON';
      copyJsonBtn.appendChild(copyJsonLabel);
      copyJsonBtn.addEventListener('click', async () => {
        const snippet = buildChannelSnippetJsonV2(ctx.ref, {
          stance: activeStance,
          category:
            activeStance === 'positive'
              ? computeSubmissionCategory()
              : catSelect.value,
          topics: computeActiveTopics(),
          signals: allObservableSignals,
          note: noteInput.value.trim() || undefined,
        });
        try {
          await navigator.clipboard.writeText(snippet);
          copyJsonLabel.textContent = 'Copied!';
          window.setTimeout(() => {
            if (this.openToken === myToken) {
              copyJsonLabel.textContent = 'Copy JSON';
            }
          }, 1500);
        } catch {
          statusText.textContent = 'Clipboard unavailable';
        }
      });
      commActions.appendChild(copyJsonBtn);
      commBox.appendChild(commActions);

      if (correctionHref && ctx.decision.listMatches.length > 0) {
        const commFooter = document.createElement('div');
        commFooter.className = 'ng-community-footer';
        const footerNote = document.createElement('span');
        footerNote.textContent =
          ctx.decision.listMatches[0]?.listName || 'Listed in directory';
        const corrLink = document.createElement('a');
        corrLink.className = 'ng-community-link';
        corrLink.href = correctionHref;
        corrLink.target = '_blank';
        corrLink.rel = 'noopener noreferrer';
        corrLink.appendChild(
          document.createTextNode(isAppealList ? 'Appeal / Correction' : 'Correction'),
        );
        corrLink.appendChild(createPhosphorSvg('arrow-square-out', 11));
        commFooter.append(footerNote, corrLink);
        commBox.appendChild(commFooter);
      }

      body.appendChild(commBox);

      catSelect.addEventListener('change', () => {
        if (activeStance === 'positive') {
          lastPositiveValue = catSelect.value;
        } else {
          lastNegativeValue = catSelect.value;
        }
        syncCommunityLinks();
      });
      noteInput.addEventListener('input', syncCommunityLinks);
      syncStanceUI();
    } else {
      body.appendChild(fieldGrid);
    }

    topicSelect.addEventListener('change', async () => {
      const val = topicSelect.value as TopicId | '';
      const nextTopics: TopicId[] | undefined = val ? [val] : undefined;
      topicSelect.disabled = true;
      statusText.textContent = 'Updating topic...';
      try {
        await ctx.onUpdateTopics(ctx.ref, nextTopics);
        if (this.openToken === myToken) {
          if (val && Object.hasOwn(TOPICS, val)) {
            topicSelect.updateOptionLabel('', `Auto (${TOPICS[val].shortLabel})`);
          }
          syncCommunityLinks();
          statusText.textContent = val ? 'Topic set locally' : 'Topic set to auto';
        }
      } catch {
        if (this.openToken === myToken) {
          statusText.textContent = 'Could not update topic';
        }
      } finally {
        if (this.openToken === myToken) {
          topicSelect.disabled = false;
        }
      }
    });

    const footer = document.createElement('div');
    footer.className = 'ng-footer';
    footer.appendChild(statusText);

    if (ctx.decision.origin === 'local') {
      clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'ng-clear-btn';
      clearBtn.textContent = 'Remove rule';
      clearBtn.addEventListener('click', () => void triggerClear());
      footer.appendChild(clearBtn);
    }

    body.appendChild(footer);
    panel.appendChild(body);

    panel.style.visibility = 'hidden';
    shadow.appendChild(backdrop);
    shadow.appendChild(panel);

    const rect = ctx.anchor.getBoundingClientRect();
    const measured = panel.getBoundingClientRect();
    const panelWidth = Math.max(260, measured.width || 348);
    const panelHeight = Math.max(200, measured.height || 360);

    let originX: 'left' | 'right' = 'right';
    let left = rect.right - panelWidth;
    if (left < 12) {
      left = Math.max(12, rect.left);
      originX = 'left';
    }
    if (left + panelWidth > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - panelWidth - 12);
      originX = 'right';
    }

    const spaceBelow = Math.max(0, window.innerHeight - rect.bottom - 18);
    const spaceAbove = Math.max(0, rect.top - 18);

    let originY: 'top' | 'bottom' = 'top';
    let top: number;
    let maxHeight: number;

    if (panelHeight <= spaceBelow || spaceBelow >= spaceAbove) {
      originY = 'top';
      top = Math.max(
        12,
        Math.min(
          rect.bottom + 6,
          window.innerHeight - Math.min(panelHeight, window.innerHeight - 24) - 12,
        ),
      );
      maxHeight = Math.max(180, window.innerHeight - top - 12);
    } else {
      originY = 'bottom';
      const usedHeight = Math.min(panelHeight, spaceAbove);
      top = Math.max(12, rect.top - usedHeight - 6);
      maxHeight = Math.max(180, rect.top - top - 6);
    }

    panel.style.left = `${Math.round(left)}px`;
    panel.style.top = `${Math.round(top)}px`;
    panel.style.maxHeight = `${Math.round(maxHeight)}px`;
    panel.style.setProperty('--ng-origin', `${originY} ${originX}`);
    panel.style.visibility = '';

    closeBtn.focus();

    this.scrollHandler = (e: Event) => {
      const target = e.target as Node | null;
      if (target && (panel.contains(target) || shadow.contains(target))) {
        return;
      }
      this.close(false);
    };
    window.addEventListener('scroll', this.scrollHandler, true);

    this.resizeHandler = () => {
      this.close(false);
    };
    window.addEventListener('resize', this.resizeHandler);

    this.fullscreenHandler = () => {
      this.close(false);
    };
    document.addEventListener('fullscreenchange', this.fullscreenHandler);

    this.keydownHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const openSelect = selectHandles.find((h) => h.isMenuOpen());
        if (openSelect) {
          e.preventDefault();
          e.stopPropagation();
          openSelect.closeMenu(true);
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        this.close(true);
        return;
      }

      if (e.key === 'Tab') {
        const openSelect = selectHandles.find((h) => h.isMenuOpen());
        if (openSelect) {
          openSelect.closeMenu(true);
        }
        const focusables = Array.from(
          panel.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), a[href]',
          ),
        );
        if (focusables.length > 0) {
          const first = focusables[0]!;
          const last = focusables[focusables.length - 1]!;
          const active = shadow.activeElement;
          if (e.shiftKey) {
            if (!active || active === first || !panel.contains(active)) {
              e.preventDefault();
              last.focus();
            }
          } else {
            if (!active || active === last || !panel.contains(active)) {
              e.preventDefault();
              first.focus();
            }
          }
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (selectHandles.some((h) => h.isMenuOpen())) {
        return;
      }

      const activeInShadow = shadow.activeElement;
      if (activeInShadow instanceof HTMLInputElement) {
        return;
      }
      if (e.key === '0') {
        e.preventDefault();
        e.stopPropagation();
        void triggerClear();
        return;
      }
      const keyMap: Record<string, LocalRuleAction> = {
        '1': 'label',
        '2': 'dim',
        '3': 'hide',
        '4': 'allow',
      };
      const mapped = keyMap[e.key];
      if (mapped) {
        e.preventDefault();
        e.stopPropagation();
        void triggerSave(mapped);
      }
    };
    window.addEventListener('keydown', this.keydownHandler, true);
  }
}
