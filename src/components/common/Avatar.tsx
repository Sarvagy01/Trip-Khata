import React from 'react';
import { generateInitials } from '../../store/useTripStore';

interface AvatarProps {
  name: string;
  avatarColor?: string;
  initials?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showName?: boolean;
}

const SIZE_CLASSES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm font-semibold',
  lg: 'w-12 h-12 text-base font-bold',
  xl: 'w-16 h-16 text-xl font-bold',
};

export const Avatar: React.FC<AvatarProps> = ({
  name,
  avatarColor = '#0D9488',
  initials,
  size = 'md',
  className = '',
  showName = false,
}) => {
  const displayInitials = initials || generateInitials(name);

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <div
        className={`${SIZE_CLASSES[size]} rounded-full flex items-center justify-center text-white shrink-0 shadow-sm select-none transition-transform hover:scale-105`}
        style={{ backgroundColor: avatarColor }}
        title={name}
      >
        {displayInitials}
      </div>
      {showName && (
        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
          {name}
        </span>
      )}
    </div>
  );
};
