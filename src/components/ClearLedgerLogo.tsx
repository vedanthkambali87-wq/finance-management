import React from 'react';

interface ClearLedgerLogoProps {
  className?: string;
}

export const ClearLedgerLogo: React.FC<ClearLedgerLogoProps> = ({ className = 'w-7 h-7' }) => {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#0F766E" />
      <rect x="7" y="9" width="12" height="2.6" rx="1.3" fill="#FFFFFF" />
      <rect x="7" y="14.7" width="8.5" height="2.6" rx="1.3" fill="#CCFBF1" />
      <rect x="7" y="20.4" width="14" height="2.6" rx="1.3" fill="#5EEAD4" />
      <path
        d="M19.5 14.2L22 16.7L26.2 11.5"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
