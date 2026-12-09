import React from 'react';

interface NoiseGateLogoProps {
  size?: number;
  className?: string;
}

export const NoiseGateLogo: React.FC<NoiseGateLogoProps> = ({
  size = 28,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        strokeWidth="1"
        className="fill-white dark:fill-[#1C1C1E] stroke-black/15 dark:stroke-white/15"
      />
      <rect
        x="6.5"
        y="7.5"
        width="3"
        height="17"
        rx="1.5"
        className="fill-[#1D1D1F] dark:fill-[#F5F5F7]"
      />
      <rect
        x="21.5"
        y="7.5"
        width="3"
        height="17"
        rx="1.5"
        className="fill-[#1D1D1F] dark:fill-[#F5F5F7]"
      />
      <path
        d="M11.5 16H12.8L14.6 10.7L16.6 21.3L18.5 13.2L19.6 16H20.5"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-[#0071E3] dark:stroke-[#0A84FF]"
      />
    </svg>
  );
};
