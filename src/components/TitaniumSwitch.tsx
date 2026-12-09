import React from 'react';

interface TitaniumSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label: string;
  size?: 'sm' | 'md';
}

export const TitaniumSwitch: React.FC<TitaniumSwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  label,
  size = 'md',
}) => {
  const trackSize = size === 'sm' ? 'w-8 h-[18px]' : 'w-10 h-[22px]';
  const thumbSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-[18px] h-[18px]';
  const translateOn = size === 'sm' ? 'translate-x-[14px]' : 'translate-x-[18px]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex shrink-0 items-center rounded-full p-[2px] cursor-pointer transition-[background-color,opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:focus-visible:ring-[#0A84FF] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#1C1C1E] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.96] ${trackSize} ${
        checked
          ? 'bg-[#34C759] dark:bg-[#30D158]'
          : 'bg-[#E5E5EA] hover:bg-[#D8D8DF] dark:bg-[#3A3A3C] dark:hover:bg-[#48484A]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none block rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.22),0_0_1px_rgba(0,0,0,0.12)] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${thumbSize} ${
          checked ? translateOn : 'translate-x-0'
        }`}
      />
    </button>
  );
};
