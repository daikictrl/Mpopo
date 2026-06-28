import React from 'react';

export default function SparteLogo({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 300 95"
      role="img"
      aria-label="Sparte Robotics"
      className={`sparte-logo ${className}`}
    >
      <rect x="88" y="3" width="58" height="13" rx="1" fill="none" stroke="var(--logo-accent)" strokeWidth="1.4" />
      <rect x="101" y="12" width="58" height="13" rx="1" fill="none" stroke="var(--logo-primary)" strokeWidth="1.4" />
      <rect x="114" y="21" width="58" height="13" rx="1" fill="none" stroke="var(--logo-accent)" strokeWidth="1.4" />
      <rect x="127" y="30" width="58" height="13" rx="1" fill="none" stroke="var(--logo-primary)" strokeWidth="1.4" />

      <text
        x="18"
        y="68"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize="42"
        fontStyle="italic"
        fill="var(--logo-primary)"
      >
        Sparte
      </text>
      <text
        x="168"
        y="88"
        fontFamily="Outfit, sans-serif"
        fontSize="13"
        fontWeight="600"
        fontStyle="italic"
        fill="var(--logo-accent)"
        letterSpacing="3"
      >
        ROBOTICS
      </text>
    </svg>
  );
}
