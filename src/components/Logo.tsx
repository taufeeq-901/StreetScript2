import { useId } from 'react';

interface LogoProps {
  /** Show only the painted tin badge on tight mobile headers */
  hideWordmarkOnMobile?: boolean;
  /** Slightly larger lockup for the landing page header */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const BADGE_SIZE: Record<NonNullable<LogoProps['size']>, string> = {
  sm: 'h-7 w-7',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
};

const WORDMARK_SIZE: Record<NonNullable<LogoProps['size']>, string> = {
  sm: 'text-base',
  md: 'text-lg',
  lg: 'text-xl sm:text-2xl',
};

/**
 * Hand-painted Hyderabad tin signboard logo mark combining Telugu ట and Latin T
 * on split terracotta and teal enamel with subtle corner rivets.
 */
export function Logo({
  hideWordmarkOnMobile = false,
  size = 'md',
  className = '',
}: LogoProps) {
  const clipId = useId();
  return (
    <span className={`inline-flex shrink-0 items-center gap-2.5 ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${BADGE_SIZE[size]} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="2" y="2" width="36" height="36" rx="5.5" />
          </clipPath>
        </defs>

        {/* Split terracotta & teal painted enamel face */}
        <g clipPath={`url(#${clipId})`}>
          <rect x="2" y="2" width="18" height="36" fill="#C84B31" />
          <rect x="20" y="2" width="18" height="36" fill="#1B6B63" />
          {/* Subtle painted inner border */}
          <rect
            x="4.5"
            y="4.5"
            width="31"
            height="31"
            rx="3.5"
            stroke="#F7F3EB"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          {/* Crisp divider seam */}
          <line x1="20" y1="2" x2="20" y2="38" stroke="#1A1918" strokeWidth="1.5" />
        </g>

        {/* Iron outer frame */}
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="6"
          stroke="#1A1918"
          strokeWidth="2.5"
        />

        {/* Four subtle corner tin rivets */}
        <circle cx="6.5" cy="6.5" r="1.25" fill="#F2E8D5" stroke="#1A1918" strokeWidth="0.6" />
        <circle cx="33.5" cy="6.5" r="1.25" fill="#F2E8D5" stroke="#1A1918" strokeWidth="0.6" />
        <circle cx="6.5" cy="33.5" r="1.25" fill="#F2E8D5" stroke="#1A1918" strokeWidth="0.6" />
        <circle cx="33.5" cy="33.5" r="1.25" fill="#F2E8D5" stroke="#1A1918" strokeWidth="0.6" />

        {/* Dual-script motif: Telugu ట | Latin T */}
        <text
          x="11.2"
          y="25.2"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="16"
          fontWeight="700"
          fontFamily="'Noto Sans Telugu', sans-serif"
        >
          ట
        </text>
        <text
          x="29"
          y="25.8"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="16.5"
          fontWeight="800"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        >
          T
        </text>
      </svg>

      <span
        className={`${WORDMARK_SIZE[size]} font-bold leading-none tracking-tight text-[#1A1918] whitespace-nowrap ${
          hideWordmarkOnMobile ? 'hidden sm:inline' : 'inline'
        }`}
      >
        Streetscript
      </span>
    </span>
  );
}
