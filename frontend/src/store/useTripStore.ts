import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthUser, Trip, Expense, Payment, Member, FamilyGroup } from '../types';
import { SAMPLE_TRIPS, SAMPLE_EXPENSES, SAMPLE_PAYMENTS } from '../data/sampleTrips';
import {
  authApi,
  expensesApi,
  getStoredTokens,
  paymentsApi,
  setStoredTokens,
  tripsApi,
} from '../api/client';

export type ActiveTab = 'expenses' | 'settlement' | 'analytics' | 'members';

interface TripStoreState {
  trips: Trip[];
  activeTripId: string;
  expenses: Expense[];
  payments: Payment[];
  isDarkMode: boolean;
  activeTab: ActiveTab;

  // Backend Auth & Sync State
  user: AuthUser | null;
  isSyncing: boolean;
  syncError: string | null;

  // Actions
  setActiveTrip: (tripId: string) => void;
  setActiveTab: (tab: ActiveTab) => void;
  toggleDarkMode: () => void;
  clearSyncError: () => void;

  // Auth & Backend Sync
  hydrateFromBackend: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    upiId?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  syncTrips: () => Promise<void>;
  joinTripByInvite: (inviteCode: string, claimMemberId?: string) => Promise<void>;

  // Trip operations
  addTrip: (tripData: Omit<Trip, 'id' | 'createdAt'>) => Promise<string>;
  updateTrip: (id: string, tripData: Partial<Trip>) => Promise<void>;
  deleteTrip: (id: string) => Promise<void>;

  // Member operations
  addMember: (tripId: string, member: Omit<Member, 'id' | 'initials'>) => Promise<void>;
  updateMember: (tripId: string, memberId: string, data: Partial<Member>) => Promise<void>;
  deleteMember: (tripId: string, memberId: string) => Promise<void>;

  // Family groups
  addFamilyGroup: (tripId: string, group: Omit<FamilyGroup, 'id'>) => Promise<void>;
  removeFamilyGroup: (tripId: string, groupId: string) => Promise<void>;

  // Expense operations
  addExpense: (expenseData: Omit<Expense, 'id' | 'createdAt'>) => Promise<void>;
  updateExpense: (id: string, expenseData: Partial<Expense>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  // Payment operations
  addPayment: (paymentData: Omit<Payment, 'id' | 'createdAt'>) => Promise<void>;
  deletePayment: (id: string) => Promise<void>;

  // Utilities
  loadSampleData: () => Promise<void>;
  resetToEmpty: () => void;
}

export function generateInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_PALETTE = [
  '#0D9488',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#F59E0B',
  '#10B981',
  '#E11D48',
  '#6366F1',
  '#0284C7',
  '#D97706',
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
      user: null,
      isSyncing: false,
      syncError: null,

      setActiveTrip: (tripId: string) => {
        set({ activeTripId: tripId });
      },

      setActiveTab: (tab: ActiveTab) => {
        set({ activeTab: tab });
      },

      clearSyncError: () => set({ syncError: null }),

      toggleDarkMode: () => {
        const nextDark = !get().isDarkMode;
        set({ isDarkMode: nextDark });
        if (nextDark) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      },

      hydrateFromBackend: async () => {
        if (!getStoredTokens()) return;
        set({ isSyncing: true, syncError: null });
        try {
          const { user } = await authApi.me();
          set({ user });
          await get().syncTrips();
        } catch {
          setStoredTokens(null);
          set({ user: null });
        } finally {
          set({ isSyncing: false });
        }
      },

      syncTrips: async () => {
        if (!get().user) return;
        set({ isSyncing: true, syncError: null });
        try {
          const data = await tripsApi.list();
          set((state) => {
            const hasCurrentActive = data.trips.some(
              (t) => t.id === state.activeTripId
            );
            return {
              trips: data.trips,
              expenses: data.expenses,
              payments: data.payments,
              activeTripId: hasCurrentActive
                ? state.activeTripId
                : data.trips[0]?.id || '',
            };
          });
        } catch (err) {
          set({
            syncError:
              err instanceof Error ? err.message : 'Failed to sync trips from server',
          });
        } finally {
          set({ isSyncing: false });
        }
      },

      login: async (email, password) => {
        const res = await authApi.login({ email, password });
        set({ user: res.user, syncError: null });
        await get().syncTrips();
      },

      register: async (payload) => {
        const res = await authApi.register(payload);
        set({ user: res.user, syncError: null });
        await get().syncTrips();
      },

      logout: async () => {
        try {
          await authApi.logout();
        } finally {
          set({
            user: null,
            trips: SAMPLE_TRIPS,
            activeTripId: SAMPLE_TRIPS[0].id,
            expenses: SAMPLE_EXPENSES,
            payments: SAMPLE_PAYMENTS,
            syncError: null,
          });
        }
      },

      joinTripByInvite: async (inviteCode, claimMemberId) => {
        const { trip } = await tripsApi.joinInvite(inviteCode, claimMemberId);
        await get().syncTrips();
        set({ activeTripId: trip.id });
      },

      addTrip: async (tripData) => {
        if (get().user) {
          try {
            const { trip } = await tripsApi.create(tripData);
            set((state) => ({
              trips: [trip, ...state.trips],
              activeTripId: trip.id,
              syncError: null,
            }));
            return trip.id;
          } catch (err) {
            set({
              syncError: err instanceof Error ? err.message : 'Failed to create trip',
            });
            throw err;
          }
        }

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

      updateTrip: async (id, tripData) => {
        if (get().user) {
          try {
            const { trip } = await tripsApi.update(id, tripData);
            set((state) => ({
              trips: state.trips.map((t) => (t.id === id ? trip : t)),
              syncError: null,
            }));
            return;
          } catch (err) {
            set({
              syncError: err instanceof Error ? err.message : 'Failed to update trip',
            });
            return;
          }
        }

        set((state) => ({
          trips: state.trips.map((t) => (t.id === id ? { ...t, ...tripData } : t)),
        }));
      },

      deleteTrip: async (id) => {
        if (get().user) {
          try {
            await tripsApi.delete(id);
          } catch (err) {
            set({
              syncError: err instanceof Error ? err.message : 'Failed to delete trip',
            });
            return;
          }
        }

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

      addMember: async (tripId, memberData) => {
        if (get().user) {
          try {
            const { member } = await tripsApi.addMember(tripId, memberData);
            set((state) => ({
              trips: state.trips.map((t) =>
                t.id === tripId ? { ...t, members: [...t.members, member] } : t
              ),
              syncError: null,
            }));
            return;
          } catch (err) {
            set({
              syncError: err instanceof Error ? err.message : 'Failed to add member',
            });
            return;
          }
        }

        const newMember: Member = {
          ...memberData,
          id: `m-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          initials: generateInitials(memberData.name),
          avatarColor: memberData.avatarColor || getAvatarColorForIndex(Date.now()),
        };
        set((state) => ({
          trips: state.trips.map((t) =>
            t.id === tripId ? { ...t, members: [...t.members, newMember] } : t
          ),
        }));
      },

      updateMember: async (tripId, memberId, data) => {
        if (get().user) {
          try {
            const { member } = await tripsApi.updateMember(tripId, memberId, data);
            set((state) => ({
              trips: state.trips.map((t) =>
                t.id === tripId
                  ? {
                      ...t,
                      members: t.members.map((m) => (m.id === memberId ? member : m)),
                    }
                  : t
              ),
              syncError: null,
            }));
            return;
          } catch (err) {
            set({
              syncError: err instanceof Error ? err.message : 'Failed to update member',
            });
            return;
          }
        }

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

      deleteMember: async (tripId, memberId) => {
        if (get().user) {
          try {
            await tripsApi.deleteMember(tripId, memberId);
          } catch (err) {
            set({
              syncError: err instanceof Error ? err.message : 'Failed to remove member',
            });
            return;
          }
        }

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

      addFamilyGroup: async (tripId, groupData) => {
        if (get().user) {
          try {
            const { familyGroup } = await tripsApi.addFamilyGroup(tripId, groupData);
            set((state) => ({
              trips: state.trips.map((t) =>
                t.id === tripId
                  ? {
                      ...t,
                      familyGroups: [...(t.familyGroups || []), familyGroup],
                      members: t.members.map((m) =>
                        familyGroup.memberIds.includes(m.id)
                          ? { ...m, familyGroupId: familyGroup.id }
                          : m
                      ),
                    }
                  : t
              ),
              syncError: null,
            }));
            return;
          } catch (err) {
            set({
              syncError:
                err instanceof Error ? err.message : 'Failed to create family group',
            });
            return;
          }
        }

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

      removeFamilyGroup: async (tripId, groupId) => {
        if (get().user) {
          try {
            await tripsApi.deleteFamilyGroup(tripId, groupId);
          } catch (err) {
            set({
              syncError:
                err instanceof Error ? err.message : 'Failed to delete family group',
            });
            return;
          }
        }

        set((state) => ({
          trips: state.trips.map((t) => {
            if (t.id !== tripId) return t;
            return {
              ...t,
              familyGroups: t.familyGroups?.filter((g) => g.id !== groupId) || [],
              members: t.members.map((m) =>
                m.familyGroupId === groupId ? { ...m, familyGroupId: undefined } : m
              ),
            };
          }),
        }));
      },

      addExpense: async (expenseData) => {
        if (get().user) {
          try {
            const { tripId, ...payload } = expenseData;
            const { expense } = await expensesApi.create(tripId, payload);
            set((state) => ({
              expenses: [expense, ...state.expenses],
              syncError: null,
            }));
            return;
          } catch (err) {
            set({
              syncError: err instanceof Error ? err.message : 'Failed to save expense',
            });
            return;
          }
        }

        const newExpense: Expense = {
          ...expenseData,
          id: `exp-${Date.now()}`,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          expenses: [newExpense, ...state.expenses],
        }));
      },

      updateExpense: async (id, expenseData) => {
        if (get().user) {
          const existing = get().expenses.find((e) => e.id === id);
          if (!existing) return;
          const merged = { ...existing, ...expenseData };
          try {
            const { expense } = await expensesApi.update(existing.tripId, id, {
              description: merged.description,
              category: merged.category,
              totalPaise: merged.totalPaise,
              originalCurrency: merged.originalCurrency,
              originalAmount: merged.originalAmount,
              exchangeRateToINR: merged.exchangeRateToINR,
              date: merged.date,
              notes: merged.notes,
              payers: merged.payers,
              splitType: merged.splitType,
              splits: merged.splits,
            });
            set((state) => ({
              expenses: state.expenses.map((e) => (e.id === id ? expense : e)),
              syncError: null,
            }));
            return;
          } catch (err) {
            set({
              syncError: err instanceof Error ? err.message : 'Failed to update expense',
            });
            return;
          }
        }

        set((state) => ({
          expenses: state.expenses.map((e) => (e.id === id ? { ...e, ...expenseData } : e)),
        }));
      },

      deleteExpense: async (id) => {
        if (get().user) {
          const existing = get().expenses.find((e) => e.id === id);
          if (!existing) return;
          try {
            await expensesApi.delete(existing.tripId, id);
          } catch (err) {
            set({
              syncError: err instanceof Error ? err.message : 'Failed to delete expense',
            });
            return;
          }
        }

        set((state) => ({
          expenses: state.expenses.filter((e) => e.id !== id),
        }));
      },

      addPayment: async (paymentData) => {
        if (get().user) {
          try {
            const { tripId, ...payload } = paymentData;
            const { payment } = await paymentsApi.create(tripId, payload);
            set((state) => ({
              payments: [payment, ...state.payments],
              syncError: null,
            }));
            return;
          } catch (err) {
            set({
              syncError: err instanceof Error ? err.message : 'Failed to record payment',
            });
            return;
          }
        }

        const newPayment: Payment = {
          ...paymentData,
          id: `pay-${Date.now()}`,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          payments: [newPayment, ...state.payments],
        }));
      },

      deletePayment: async (id) => {
        if (get().user) {
          const existing = get().payments.find((p) => p.id === id);
          if (!existing) return;
          try {
            await paymentsApi.delete(existing.tripId, id);
          } catch (err) {
            set({
              syncError: err instanceof Error ? err.message : 'Failed to delete payment',
            });
            return;
          }
        }

        set((state) => ({
          payments: state.payments.filter((p) => p.id !== id),
        }));
      },

      loadSampleData: async () => {
        if (get().user) {
          try {
            const data = await tripsApi.seedSample();
            set((state) => ({
              trips: [data.trip, ...state.trips],
              activeTripId: data.trip.id,
              expenses: [...data.expenses, ...state.expenses],
              payments: [...data.payments, ...state.payments],
              syncError: null,
            }));
            return;
          } catch (err) {
            set({
              syncError:
                err instanceof Error ? err.message : 'Failed to import sample trip',
            });
            return;
          }
        }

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
      partialize: (state) => ({
        trips: state.trips,
        activeTripId: state.activeTripId,
        expenses: state.expenses,
        payments: state.payments,
        isDarkMode: state.isDarkMode,
        activeTab: state.activeTab,
      }),
    }
  )
);
