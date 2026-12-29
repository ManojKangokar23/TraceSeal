import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  tone?: 'dark' | 'light';
}

const sizeMap = {
  sm: 28,
  md: 34,
  lg: 48,
};

const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showWordmark = true,
  tone = 'dark',
}) => {
  const px = sizeMap[size];
  const textColor = tone === 'light' ? 'text-white' : 'text-slate-900';
  const accentText = tone === 'light' ? 'text-emerald-400' : 'text-emerald-600';

  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width={px}
        height={px}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer Hexagonal Seal */}
        <path
          d="M24 2.5L42.6 13.25V34.75L24 45.5L5.4 34.75V13.25L24 2.5Z"
          fill="#0F172A"
          stroke="#10B981"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Inner Faceted Lattice Ring */}
        <path
          d="M24 8.5L37.4 16.25V31.75L24 39.5L10.6 31.75V16.25L24 8.5Z"
          stroke="#334155"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        {/* QR Corner Brackets (Provenance Matrix) */}
        <path
          d="M15.5 20V16.5H19M29 16.5H32.5V20M15.5 28V31.5H19"
          stroke="#94A3B8"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Cryptographic Verification Chevron */}
        <path
          d="M18.5 24.5L22.5 28.5L30.5 19.5"
          stroke="#10B981"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Chain Anchor Node */}
        <circle cx="31.5" cy="30.5" r="2.2" fill="#34D399" />
      </svg>

      {showWordmark && (
        <span
          className={`font-display font-extrabold tracking-tight ${
            size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-xl'
          } ${textColor}`}
        >
          Trace<span className={accentText}>Seal</span>
        </span>
      )}
    </span>
  );
};

export default BrandLogo;
