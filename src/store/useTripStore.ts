import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Trip, Expense, Payment, Member, FamilyGroup } from '../types';
import { SAMPLE_TRIPS, SAMPLE_EXPENSES, SAMPLE_PAYMENTS } from '../data/sampleTrips';

export type ActiveTab = 'expenses' | 'settlement' | 'analytics' | 'members';

interface TripStoreState {
  trips: Trip[];
  activeTripId: string;
  expenses: Expense[];
  payments: Payment[];
  isDarkMode: boolean;
  activeTab: ActiveTab;

  // Actions
  setActiveTrip: (tripId: string) => void;
  setActiveTab: (tab: ActiveTab) => void;
  toggleDarkMode: () => void;

  // Trip operations
  addTrip: (tripData: Omit<Trip, 'id' | 'createdAt'>) => string;
  updateTrip: (id: string, tripData: Partial<Trip>) => void;
  deleteTrip: (id: string) => void;

  // Member operations
  addMember: (tripId: string, member: Omit<Member, 'id' | 'initials'>) => void;
  updateMember: (tripId: string, memberId: string, data: Partial<Member>) => void;
  deleteMember: (tripId: string, memberId: string) => void;

  // Family groups
  addFamilyGroup: (tripId: string, group: Omit<FamilyGroup, 'id'>) => void;
  removeFamilyGroup: (tripId: string, groupId: string) => void;

  // Expense operations
  addExpense: (expenseData: Omit<Expense, 'id' | 'createdAt'>) => void;
  updateExpense: (id: string, expenseData: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;

  // Payment operations
  addPayment: (paymentData: Omit<Payment, 'id' | 'createdAt'>) => void;
  deletePayment: (id: string) => void;

  // Utilities
  loadSampleData: () => void;
  resetToEmpty: () => void;
}

export function generateInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_PALETTE = [
  '#0D9488', // Teal
  '#3B82F6', // Blue
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#F59E0B', // Amber
  '#10B981', // Emerald
  '#E11D48', // Rose
  '#6366F1', // Indigo
  '#0284C7', // Sky
  '#D97706', // Ochre
];

export function getAvatarColorForIndex(index: number): string {
  return AVATAR_PALETTE[index % AVATAR_PALETTE.length];
}

export const useTripStore = create<TripStoreState>()(
  persist(
    (set, get) => ({
      trips: SAMPLE_TRIPS,
      activeTripId: SAMPLE_TRIPS[0].id,
      expenses: SAMPLE_EXPENSES,
      payments: SAMPLE_PAYMENTS,
      isDarkMode: false,
      activeTab: 'expenses',

      setActiveTrip: (tripId: string) => {
        set({ activeTripId: tripId });
      },

      setActiveTab: (tab: ActiveTab) => {
        set({ activeTab: tab });
      },

      toggleDarkMode: () => {
        const nextDark = !get().isDarkMode;
        set({ isDarkMode: nextDark });
        if (nextDark) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      },

      addTrip: (tripData) => {
        const newId = `trip-${Date.now()}`;
        const newTrip: Trip = {
          ...tripData,
          id: newId,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          trips: [newTrip, ...state.trips],
          activeTripId: newId,
        }));
        return newId;
      },

      updateTrip: (id, tripData) => {
        set((state) => ({
          trips: state.trips.map((t) => (t.id === id ? { ...t, ...tripData } : t)),
        }));
      },

      deleteTrip: (id) => {
        set((state) => {
          const remainingTrips = state.trips.filter((t) => t.id !== id);
          const nextActiveId = remainingTrips.length > 0 ? remainingTrips[0].id : '';
          return {
            trips: remainingTrips,
            activeTripId: nextActiveId,
            expenses: state.expenses.filter((e) => e.tripId !== id),
            payments: state.payments.filter((p) => p.tripId !== id),
          };
        });
      },

      addMember: (tripId, memberData) => {
        const newMember: Member = {
          ...memberData,
          id: `m-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          initials: generateInitials(memberData.name),
          avatarColor: memberData.avatarColor || getAvatarColorForIndex(Date.now()),
        };
        set((state) => ({
          trips: state.trips.map((t) => {
            if (t.id !== tripId) return t;
            return {
              ...t,
              members: [...t.members, newMember],
            };
          }),
        }));
      },

      updateMember: (tripId, memberId, data) => {
        set((state) => ({
          trips: state.trips.map((t) => {
            if (t.id !== tripId) return t;
            return {
              ...t,
              members: t.members.map((m) => {
                if (m.id !== memberId) return m;
                const updated = { ...m, ...data };
                if (data.name) {
                  updated.initials = generateInitials(data.name);
                }
                return updated;
              }),
            };
          }),
        }));
      },

      deleteMember: (tripId, memberId) => {
        set((state) => ({
          trips: state.trips.map((t) => {
            if (t.id !== tripId) return t;
            return {
              ...t,
              members: t.members.filter((m) => m.id !== memberId),
              familyGroups: t.familyGroups?.map((fg) => ({
                ...fg,
                memberIds: fg.memberIds.filter((id) => id !== memberId),
              })),
            };
          }),
        }));
      },

      addFamilyGroup: (tripId, groupData) => {
        const newGroup: FamilyGroup = {
          ...groupData,
          id: `fg-${Date.now()}`,
        };
        set((state) => ({
          trips: state.trips.map((t) => {
            if (t.id !== tripId) return t;
            return {
              ...t,
              familyGroups: [...(t.familyGroups || []), newGroup],
            };
          }),
        }));
      },

      removeFamilyGroup: (tripId, groupId) => {
        set((state) => ({
          trips: state.trips.map((t) => {
            if (t.id !== tripId) return t;
            return {
              ...t,
              familyGroups: t.familyGroups?.filter((g) => g.id !== groupId) || [],
            };
          }),
        }));
      },

      addExpense: (expenseData) => {
        const newExpense: Expense = {
          ...expenseData,
          id: `exp-${Date.now()}`,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          expenses: [newExpense, ...state.expenses],
        }));
      },

      updateExpense: (id, expenseData) => {
        set((state) => ({
          expenses: state.expenses.map((e) => (e.id === id ? { ...e, ...expenseData } : e)),
        }));
      },

      deleteExpense: (id) => {
        set((state) => ({
          expenses: state.expenses.filter((e) => e.id !== id),
        }));
      },

      addPayment: (paymentData) => {
        const newPayment: Payment = {
          ...paymentData,
          id: `pay-${Date.now()}`,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          payments: [newPayment, ...state.payments],
        }));
      },

      deletePayment: (id) => {
        set((state) => ({
          payments: state.payments.filter((p) => p.id !== id),
        }));
      },

      loadSampleData: () => {
        set({
          trips: SAMPLE_TRIPS,
          activeTripId: SAMPLE_TRIPS[0].id,
          expenses: SAMPLE_EXPENSES,
          payments: SAMPLE_PAYMENTS,
        });
      },

      resetToEmpty: () => {
        const defaultTrip: Trip = {
          id: `trip-${Date.now()}`,
          name: 'My New Trip ✈️',
          destination: 'Select Destination',
          startDate: new Date().toISOString().slice(0, 10),
          endDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
          baseCurrency: 'INR',
          coverGradient: 'from-teal-600 to-indigo-700',
          members: [
            {
              id: 'm-me',
              name: 'You (Organizer)',
              avatarColor: '#0D9488',
              initials: 'YO',
            },
          ],
          createdAt: new Date().toISOString(),
        };
        set({
          trips: [defaultTrip],
          activeTripId: defaultTrip.id,
          expenses: [],
          payments: [],
        });
      },
    }),
    {
      name: 'tripkhata-storage-v1',
    }
  )
);
