import React from "react";

/**
 * Bespoke, scalable marks for the two deployment paths.
 * These are intentionally simple vector illustrations rather than emoji or
 * generic glyphs, so they remain crisp and recognizable at every breakpoint.
 */
export function ServiceChoiceMark({ size = 92 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 112 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="service-mark-bg" x1="12" y1="8" x2="101" y2="108" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF4E9" />
          <stop offset="1" stopColor="#FFD3B0" />
        </linearGradient>
        <linearGradient id="service-mark-accent" x1="23" y1="33" x2="85" y2="91" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFB36E" />
          <stop offset="1" stopColor="#F36B32" />
        </linearGradient>
        <filter id="service-mark-shadow" x="8" y="12" width="100" height="100" filterUnits="userSpaceOnUse">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      <rect x="8" y="10" width="96" height="96" rx="27" fill="#E66F35" opacity=".18" filter="url(#service-mark-shadow)" />
      <rect x="5" y="5" width="102" height="102" rx="27" fill="url(#service-mark-bg)" />
      <path d="M5 33C24 14 57 7 82 12C93 14 101 20 107 27V32H5V33Z" fill="#fff" opacity=".42" />

      <rect x="17" y="24" width="59" height="48" rx="11" fill="#1C2B40" />
      <rect x="17.75" y="24.75" width="57.5" height="46.5" rx="10.25" stroke="#52657C" strokeWidth="1.5" />
      <path d="M18 36H76" stroke="#52657C" strokeWidth="1.5" />
      <circle cx="27" cy="30.5" r="2.1" fill="#FF9C5C" />
      <circle cx="34" cy="30.5" r="2.1" fill="#F6C36A" />
      <circle cx="41" cy="30.5" r="2.1" fill="#63D7BE" />

      <path d="M29 48L37 54L29 60" stroke="#FF9A59" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M43 60H57" stroke="#FFE3CF" strokeWidth="4" strokeLinecap="round" />
      <path d="M76 49H86C91 49 94 52 94 57V67" stroke="#E8783E" strokeWidth="3" strokeLinecap="round" />
      <circle cx="94" cy="72" r="7" fill="#fff" stroke="#E8783E" strokeWidth="3" />
      <circle cx="94" cy="72" r="2.3" fill="#E8783E" />

      <path d="M48 73V81C48 85 51 88 55 88H70" stroke="#E8783E" strokeWidth="3" strokeLinecap="round" />
      <circle cx="75" cy="88" r="8" fill="url(#service-mark-accent)" stroke="#fff" strokeWidth="3" />
      <path d="M72 88H78M75 85V91" stroke="#fff" strokeWidth="2" strokeLinecap="round" />

      <path d="M20 85H35" stroke="#F5A46B" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <circle cx="20" cy="85" r="3" fill="#fff" stroke="#F5A46B" strokeWidth="2" />
    </svg>
  );
}

export function ReadyAppsChoiceMark({ size = 92 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 112 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="ready-mark-bg" x1="10" y1="8" x2="106" y2="108" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F2EDFF" />
          <stop offset=".58" stopColor="#DCD7FF" />
          <stop offset="1" stopColor="#C9F5F0" />
        </linearGradient>
        <linearGradient id="ready-mark-accent" x1="61" y1="56" x2="99" y2="100" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9A83FF" />
          <stop offset="1" stopColor="#6654D9" />
        </linearGradient>
        <filter id="ready-mark-shadow" x="8" y="12" width="100" height="100" filterUnits="userSpaceOnUse">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      <rect x="8" y="10" width="96" height="96" rx="27" fill="#7868E8" opacity=".2" filter="url(#ready-mark-shadow)" />
      <rect x="5" y="5" width="102" height="102" rx="27" fill="url(#ready-mark-bg)" />
      <path d="M5 31C25 12 58 8 85 14C94 16 102 22 107 29V34H5V31Z" fill="#fff" opacity=".5" />

      <rect x="18" y="23" width="34" height="34" rx="9" fill="#fff" />
      <rect x="22" y="27" width="26" height="26" rx="6" fill="#826FEA" />
      <path d="M30 35H40M30 40H40M30 45H37" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />

      <rect x="57" y="23" width="34" height="34" rx="9" fill="#fff" />
      <rect x="61" y="27" width="26" height="26" rx="6" fill="#43BFB1" />
      <circle cx="74" cy="40" r="7" stroke="#fff" strokeWidth="2.5" />
      <path d="M74 33V47M67 40H81" stroke="#fff" strokeWidth="2" strokeLinecap="round" />

      <rect x="18" y="62" width="34" height="34" rx="9" fill="#fff" />
      <rect x="22" y="66" width="26" height="26" rx="6" fill="#F39A58" />
      <path d="M35 71V86M29 80L35 86L41 80" stroke="#fff" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" />

      <rect x="57" y="62" width="34" height="34" rx="9" fill="#fff" />
      <rect x="61" y="66" width="26" height="26" rx="6" fill="#438BD9" />
      <path d="M68 78H80M74 72V84" stroke="#fff" strokeWidth="2.7" strokeLinecap="round" />

      <circle cx="88" cy="88" r="16" fill="url(#ready-mark-accent)" stroke="#fff" strokeWidth="3" />
      <path d="M88 78V94M82 88L88 94L94 88" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
