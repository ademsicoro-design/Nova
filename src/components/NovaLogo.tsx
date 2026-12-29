import React from 'react';

interface NovaLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-10 h-10 rounded-xl',
  lg: 'w-14 h-14 rounded-2xl',
  xl: 'w-24 h-24 rounded-3xl',
} as const;

export const NovaLogo: React.FC<NovaLogoProps> = ({
  size = 'md',
  showWordmark = false,
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <div
        className={`${SIZE_MAP[size]} overflow-hidden bg-red-600 shrink-0 flex items-center justify-center shadow-sm`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 512 512"
          className="w-full h-full"
          aria-label="NOVA"
          role="img"
        >
          <rect width="512" height="512" fill="#DC2626" />
          <path
            fill="#FFFFFF"
            d="M132 378V134h66l118 166V134h64v244h-62L196 206v172h-64z"
          />
          <circle cx="378" cy="126" r="24" fill="#09090B" />
          <circle cx="378" cy="126" r="10" fill="#FFFFFF" />
        </svg>
      </div>
      {showWordmark && (
        <span className="font-extrabold tracking-[0.06em] text-zinc-950 dark:text-white whitespace-nowrap shrink-0 text-xl">
          NOVA
        </span>
      )}
    </div>
  );
};
