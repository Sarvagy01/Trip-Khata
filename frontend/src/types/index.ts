import type { CurrencyCode } from '../core/money';
import type { SettleExpensePayer, SettleExpenseSplit } from '../core/settle';
import type { SplitType } from '../core/split';

export type ExpenseCategory =
  | 'food'
  | 'travel'
  | 'stay'
  | 'activities'
  | 'shopping'
  | 'fuel'
  | 'drinks'
  | 'groceries'
  | 'other';

export interface CategoryMeta {
  key: ExpenseCategory;
  label: string;
  icon: string;
  color: string;
  bgColor: string;
}

export const CATEGORY_DEFINITIONS: Record<ExpenseCategory, CategoryMeta> = {
  food: {
    key: 'food',
    label: 'Food & Dining',
    icon: 'Utensils',
    color: '#F97316',
    bgColor: '#FFF7ED',
  },
  travel: {
    key: 'travel',
    label: 'Travel & Cabs',
    icon: 'Plane',
    color: '#0284C7',
    bgColor: '#F0F9FF',
  },
  stay: {
    key: 'stay',
    label: 'Stay & Hotels',
    icon: 'Hotel',
    color: '#8B5CF6',
    bgColor: '#F5F3FF',
  },
  activities: {
    key: 'activities',
    label: 'Activities & Fun',
    icon: 'Ticket',
    color: '#EC4899',
    bgColor: '#FDF2F8',
  },
  shopping: {
    key: 'shopping',
    label: 'Shopping',
    icon: 'ShoppingBag',
    color: '#10B981',
    bgColor: '#ECFDF5',
  },
  fuel: {
    key: 'fuel',
    label: 'Fuel & Tolls',
    icon: 'Fuel',
    color: '#EAB308',
    bgColor: '#FEFCE8',
  },
  drinks: {
    key: 'drinks',
    label: 'Drinks & Nightlife',
    icon: 'Beer',
    color: '#6366F1',
    bgColor: '#EEF2FF',
  },
  groceries: {
    key: 'groceries',
    label: 'Groceries & Supplies',
    icon: 'ShoppingCart',
    color: '#14B8A6',
    bgColor: '#F0FDFA',
  },
  other: {
    key: 'other',
    label: 'Miscellaneous',
    icon: 'Sparkles',
    color: '#64748B',
    bgColor: '#F8FAFC',
  },
};

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  upiId?: string;
  avatarColor: string;
}

export interface Member {
  id: string;
  userId?: string;
  name: string;
  avatarColor: string;
  initials: string;
  phone?: string;
  email?: string;
  upiId?: string;
  upiQrImage?: string; // Base64 data URL of uploaded UPI QR code
  role?: string;
  familyGroupId?: string;
}

export interface FamilyGroup {
  id: string;
  name: string;
  memberIds: string[];
}

export interface Expense {
  id: string;
  tripId: string;
  description: string;
  category: ExpenseCategory;
  totalPaise: number;
  originalCurrency: CurrencyCode;
  originalAmount: number;
  exchangeRateToINR: number;
  date: string; // YYYY-MM-DD
  notes?: string;
  payers: SettleExpensePayer[];
  splitType: SplitType;
  splits: SettleExpenseSplit[];
  createdAt: string;
}

export interface Payment {
  id: string;
  tripId: string;
  fromMemberId: string;
  toMemberId: string;
  amountPaise: number;
  date: string; // YYYY-MM-DD
  notes?: string;
  paymentMethod: 'BANK_TRANSFER' | 'CASH' | 'CARD' | 'NET_BANKING' | 'UPI' | 'OTHER';
  createdAt: string;
}

export interface Trip {
  id: string;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  baseCurrency: CurrencyCode;
  budgetPaise?: number;
  coverGradient: string;
  inviteCode?: string;
  ownerId?: string;
  members: Member[];
  familyGroups?: FamilyGroup[];
  createdAt: string;
}
