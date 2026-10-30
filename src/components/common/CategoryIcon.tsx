import React from 'react';
import {
  Utensils,
  Plane,
  Hotel,
  Ticket,
  ShoppingBag,
  Fuel,
  Beer,
  ShoppingCart,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { type ExpenseCategory, CATEGORY_DEFINITIONS } from '../../types';

const ICON_COMPONENTS: Record<ExpenseCategory, LucideIcon> = {
  food: Utensils,
  travel: Plane,
  stay: Hotel,
  activities: Ticket,
  shopping: ShoppingBag,
  fuel: Fuel,
  drinks: Beer,
  groceries: ShoppingCart,
  other: Sparkles,
};

interface CategoryIconProps {
  category: ExpenseCategory;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showBg?: boolean;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  category,
  size = 'md',
  className = '',
  showBg = true,
}) => {
  const meta = CATEGORY_DEFINITIONS[category] || CATEGORY_DEFINITIONS.other;
  const IconComponent = ICON_COMPONENTS[category] || Sparkles;

  const sizeClasses = {
    sm: 'w-7 h-7 p-1.5 text-xs',
    md: 'w-10 h-10 p-2.5 text-sm',
    lg: 'w-12 h-12 p-3 text-base',
  };

  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
  };

  if (!showBg) {
    return <IconComponent className={`${iconSizes[size]} ${className}`} style={{ color: meta.color }} />;
  }

  return (
    <div
      className={`rounded-xl flex items-center justify-center shrink-0 ${sizeClasses[size]} ${className}`}
      style={{
        backgroundColor: `${meta.color}15`,
        color: meta.color,
      }}
      title={meta.label}
    >
      <IconComponent className={iconSizes[size]} />
    </div>
  );
};
