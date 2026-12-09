import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CaretDown, Check } from '@phosphor-icons/react';

export interface TitaniumSelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface TitaniumSelectProps<T extends string = string> {
  value: T;
  options: Array<TitaniumSelectOption<T>>;
  onChange: (value: T) => void;
  disabled?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  align?: 'left' | 'right';
  triggerPrefix?: string;
  className?: string;
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  minWidth: number;
}

export function TitaniumSelect<T extends string = string>({
  value,
  options,
  onChange,
  disabled = false,
  ariaLabel,
  ariaLabelledBy,
  size = 'md',
  fullWidth = true,
  align = 'left',
  triggerPrefix = '',
  className = '',
}: TitaniumSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [menuCoords, setMenuCoords] = useState<MenuCoords | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );
  const selectedOption = options[selectedIndex];

  const computeCoords = useCallback((): MenuCoords | null => {
    const trigger = triggerRef.current;
    if (!trigger) return null;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const openUpward = window.innerHeight - rect.bottom < 220 && rect.top > 220;
    const coords: MenuCoords = {
      minWidth: rect.width,
    };
    if (openUpward) {
      coords.bottom = Math.max(8, window.innerHeight - rect.top + gap);
    } else {
      coords.top = Math.max(8, rect.bottom + gap);
    }
    if (align === 'right') {
      coords.right = Math.max(8, window.innerWidth - rect.right);
    } else {
      coords.left = Math.max(8, rect.left);
    }
    return coords;
  }, [align]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current?.contains(target) ||
        portalRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleScroll = (event: Event) => {
      if (portalRef.current && portalRef.current.contains(event.target as Node)) {
        return;
      }
      const trigger = triggerRef.current;
      if (!trigger) {
        setOpen(false);
        return;
      }
      const rect = trigger.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setOpen(false);
        return;
      }
      const next = computeCoords();
      if (next) setMenuCoords(next);
    };
    const handleResize = () => {
      const next = computeCoords();
      if (next) {
        setMenuCoords(next);
      } else {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [open, computeCoords]);

  const openMenu = () => {
    if (disabled || options.length === 0) return;
    const next = computeCoords();
    if (next) setMenuCoords(next);
    setHighlightedIndex(selectedIndex);
    setOpen(true);
  };

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
    } else {
      openMenu();
    }
  };

  const commitValue = (nextValue: T) => {
    setOpen(false);
    if (nextValue !== value) {
      onChange(nextValue);
    }
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (disabled || options.length === 0) return;

    if (!open) {
      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Enter' ||
        event.key === ' '
      ) {
        event.preventDefault();
        openMenu();
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % options.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + options.length) % options.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setHighlightedIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setHighlightedIndex(options.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const target = options[highlightedIndex];
      if (target) commitValue(target.value);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  const sizeClass =
    size === 'sm'
      ? 'h-8 pl-2.5 pr-2 text-[12px] text-[#1D1D1F] dark:text-[#F5F5F7]'
      : 'h-9 pl-3 pr-2.5 text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7]';

  return (
    <div
      ref={containerRef}
      onKeyDown={handleKeyDown}
      className={`relative ${fullWidth ? 'w-full' : 'inline-block'} ${className}`}
    >
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        disabled={disabled}
        onClick={toggleMenu}
        className={`flex items-center justify-between gap-2 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.28)] transition-[border-color,box-shadow,background-color] duration-120 hover:border-black/[0.2] dark:hover:border-white/[0.24] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/40 dark:focus-visible:ring-[#0A84FF]/45 focus-visible:border-[#0071E3] dark:focus-visible:border-[#0A84FF] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed ${sizeClass} ${
          fullWidth ? 'w-full' : ''
        }`}
      >
        <span className="truncate">
          {triggerPrefix}
          {selectedOption?.label ?? ''}
        </span>
        <CaretDown
          size={size === 'sm' ? 12 : 13}
          weight="regular"
          aria-hidden="true"
          className={`shrink-0 text-[#86868B] dark:text-[#98989D] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        menuCoords &&
        createPortal(
          <div
            ref={portalRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            onKeyDown={handleKeyDown}
            style={{
              position: 'fixed',
              top: menuCoords.top,
              bottom: menuCoords.bottom,
              left: menuCoords.left,
              right: menuCoords.right,
              minWidth: menuCoords.minWidth,
              maxWidth: 'min(320px, calc(100vw - 16px))',
            }}
            className="z-[9999] w-max max-h-60 overflow-y-auto rounded-xl border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#2C2C2E] p-1 shadow-[0_10px_28px_rgba(0,0,0,0.12),0_1px_3px_rgba(0,0,0,0.06)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.55),0_1px_3px_rgba(0,0,0,0.3)]"
          >
            {options.map((opt, index) => {
              const isSelected = opt.value === value;
              const isHighlighted = index === highlightedIndex;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  onClick={() => commitValue(opt.value)}
                  className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-[12.5px] cursor-pointer transition-colors duration-100 ${
                    isSelected
                      ? 'bg-[#0071E3]/[0.08] dark:bg-[#0A84FF]/[0.18] text-[#0071E3] dark:text-[#0A84FF] font-medium'
                      : isHighlighted
                        ? 'bg-black/[0.04] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]'
                        : 'text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.08]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && (
                    <Check
                      size={13}
                      weight="regular"
                      className="shrink-0 text-[#0071E3] dark:text-[#0A84FF]"
                    />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
