import React from 'react';
import type { AvatarConfig } from '../types/nova';

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  bg: '#DC2626',
  skin: '#E0AC69',
  hair: '#18181B',
  hairStyle: 'short',
  outfit: '#09090B',
  outfitStyle: 'hoodie',
  accessory: 'none',
  expression: 'smile',
};

interface AvatarSvgProps {
  config: AvatarConfig;
  className?: string;
}

export const DigitalAvatarSvg: React.FC<AvatarSvgProps> = ({ config, className = 'w-full h-full' }) => {
  return (
    <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Digital Avatar">
      <rect width="120" height="120" fill={config.bg} />
      {/* Subtle geometric backdrop circle */}
      <circle cx="60" cy="62" r="46" fill="rgba(255,255,255,0.08)" />

      {/* Outfit / Shoulders */}
      {config.outfitStyle === 'hoodie' && (
        <path d="M18 122 C18 86, 40 78, 60 78 C80 78, 102 86, 102 122 Z" fill={config.outfit} />
      )}
      {config.outfitStyle === 'jacket' && (
        <g>
          <path d="M18 122 C18 86, 40 78, 60 78 C80 78, 102 86, 102 122 Z" fill={config.outfit} />
          <path d="M52 80 L60 122 L68 80 Z" fill="#FFFFFF" opacity="0.9" />
        </g>
      )}
      {config.outfitStyle === 'tee' && (
        <path d="M20 122 C20 88, 42 80, 60 80 C78 80, 100 88, 100 122 Z" fill={config.outfit} />
      )}
      {config.outfitStyle === 'scarf' && (
        <g>
          <path d="M18 122 C18 86, 40 78, 60 78 C80 78, 102 86, 102 122 Z" fill={config.outfit} />
          <rect x="38" y="75" width="44" height="14" rx="7" fill="#DC2626" />
          <rect x="64" y="84" width="11" height="24" rx="4" fill="#DC2626" />
        </g>
      )}

      {/* Neck */}
      <rect x="52" y="68" width="16" height="16" rx="6" fill={config.skin} />

      {/* Hair Back for long style */}
      {config.hairStyle === 'long' && (
        <path d="M31 46 C31 20, 89 20, 89 46 L92 86 L28 86 Z" fill={config.hair} />
      )}
      {config.hairStyle === 'bun' && (
        <circle cx="60" cy="18" r="12" fill={config.hair} />
      )}

      {/* Ears */}
      <circle cx="34" cy="52" r="6" fill={config.skin} />
      <circle cx="86" cy="52" r="6" fill={config.skin} />

      {/* Face */}
      <rect x="36" y="28" width="48" height="48" rx="22" fill={config.skin} />

      {/* Hair Front */}
      {config.hairStyle === 'short' && (
        <path d="M34 44 C34 22, 86 22, 86 44 C82 34, 42 34, 34 44 Z" fill={config.hair} />
      )}
      {config.hairStyle === 'curly' && (
        <g fill={config.hair}>
          <circle cx="42" cy="28" r="10" />
          <circle cx="55" cy="24" r="11" />
          <circle cx="69" cy="25" r="11" />
          <circle cx="80" cy="31" r="9" />
          <circle cx="35" cy="37" r="7" />
          <circle cx="85" cy="38" r="7" />
        </g>
      )}
      {config.hairStyle === 'fade' && (
        <path d="M36 42 C36 22, 84 22, 84 42 L84 36 C76 28, 44 28, 36 36 Z" fill={config.hair} />
      )}
      {config.hairStyle === 'long' && (
        <path d="M34 46 C34 23, 86 23, 86 46 C78 33, 42 33, 34 46 Z" fill={config.hair} />
      )}
      {config.hairStyle === 'bun' && (
        <path d="M35 45 C35 23, 85 23, 85 45 C78 34, 42 34, 35 45 Z" fill={config.hair} />
      )}

      {/* Eyes */}
      <circle cx="50" cy="51" r="3.2" fill="#09090B" />
      <circle cx="70" cy="51" r="3.2" fill="#09090B" />
      <circle cx="51" cy="49.8" r="1" fill="#FFFFFF" />
      <circle cx="71" cy="49.8" r="1" fill="#FFFFFF" />

      {/* Expression */}
      {config.expression === 'smile' && (
        <path d="M51 62 Q60 70 69 62" stroke="#09090B" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      )}
      {config.expression === 'calm' && (
        <line x1="53" y1="63" x2="67" y2="63" stroke="#09090B" strokeWidth="2.6" strokeLinecap="round" />
      )}
      {config.expression === 'confident' && (
        <path d="M52 64 Q62 67 69 60" stroke="#09090B" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      )}

      {/* Accessories */}
      {config.accessory === 'glasses' && (
        <g stroke="#09090B" strokeWidth="2.4" fill="none">
          <rect x="41" y="44" width="16" height="12" rx="4" />
          <rect x="63" y="44" width="16" height="12" rx="4" />
          <line x1="57" y1="50" x2="63" y2="50" />
        </g>
      )}
      {config.accessory === 'sunglasses' && (
        <g fill="#09090B">
          <rect x="40" y="44" width="18" height="12" rx="4" />
          <rect x="62" y="44" width="18" height="12" rx="4" />
          <rect x="57" y="48" width="6" height="2.5" />
        </g>
      )}
      {config.accessory === 'headphones' && (
        <g>
          <path d="M32 52 C32 24, 88 24, 88 52" stroke="#09090B" strokeWidth="5" fill="none" />
          <rect x="27" y="45" width="9" height="18" rx="4" fill="#DC2626" />
          <rect x="84" y="45" width="9" height="18" rx="4" fill="#DC2626" />
        </g>
      )}
      {config.accessory === 'cap' && (
        <g>
          <path d="M34 37 C34 18, 86 18, 86 37 Z" fill="#09090B" />
          <path d="M32 36 L94 36 C94 40, 88 41, 32 40 Z" fill="#09090B" />
          <circle cx="60" cy="28" r="3" fill="#DC2626" />
        </g>
      )}
    </svg>
  );
};

interface UserAvatarProps {
  name: string;
  avatarUrl?: string;
  avatarConfig?: AvatarConfig;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const AVATAR_SIZES = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
} as const;

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  avatarUrl,
  avatarConfig,
  size = 'md',
  className = '',
}) => {
  const initial = (name || 'N').trim().charAt(0).toUpperCase();
  const baseClass = `${AVATAR_SIZES[size]} rounded-full overflow-hidden shrink-0 bg-zinc-900 text-white font-bold flex items-center justify-center border border-zinc-200 dark:border-zinc-800 ${className}`;

  if (avatarUrl === 'avatar:custom' && avatarConfig) {
    return (
      <div className={baseClass}>
        <DigitalAvatarSvg config={avatarConfig} />
      </div>
    );
  }

  if (avatarUrl && !avatarUrl.startsWith('avatar:')) {
    return (
      <div className={baseClass}>
        <img
          src={avatarUrl}
          alt={name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      </div>
    );
  }

  return (
    <div className={`${baseClass} bg-red-600 text-white`}>
      <span>{initial}</span>
    </div>
  );
};
