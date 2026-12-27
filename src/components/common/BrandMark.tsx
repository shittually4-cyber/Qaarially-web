interface BrandMarkProps {
  /** Optional path to the official logo asset file once provided */
  logoSrc?: string;
  size?: number;
  variant?: 'light' | 'dark';
}

/**
 * QAARI Ally Institute geometric crest mark.
 * Uses an octagram star and open Mushaf motif in Royal Blue and Academic Gold.
 */
export function BrandMark({ logoSrc, size = 36, variant = 'dark' }: BrandMarkProps) {
  if (logoSrc) {
    return (
      <img
        src={logoSrc}
        alt="QAARI Ally Institute official crest"
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className="object-contain shrink-0"
      />
    );
  }

  const outerStroke = variant === 'light' ? '#DDB54D' : '#163A70';
  const fillBg = variant === 'light' ? '#163A70' : '#0F274B';
  const innerAccent = '#DDB54D';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Octagram emblem */}
      <rect x="9" y="9" width="30" height="30" rx="2" fill={fillBg} stroke={outerStroke} strokeWidth="1.5" />
      <rect
        x="9"
        y="9"
        width="30"
        height="30"
        rx="2"
        transform="rotate(45 24 24)"
        fill={fillBg}
        stroke={innerAccent}
        strokeWidth="1.4"
      />
      {/* Open Mushaf book symbol */}
      <path
        d="M24 29.5C21.2 27.6 17.6 27.2 14.5 28V18.2C17.6 17.4 21.2 17.8 24 19.7C26.8 17.8 30.4 17.4 33.5 18.2V28C30.4 27.2 26.8 27.6 24 29.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M24 19.7V29.5" stroke="#DDB54D" strokeWidth="1.4" />
    </svg>
  );
}
