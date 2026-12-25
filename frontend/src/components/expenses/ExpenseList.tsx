import React, { useState, useMemo } from 'react';
import { useTripStore } from '../../store/useTripStore';
import { type Expense, CATEGORY_DEFINITIONS } from '../../types';
import { formatINR } from '../../core/money';
import { CategoryIcon } from '../common/CategoryIcon';
import { Avatar } from '../common/Avatar';
import {
  Search,
  Trash2,
  Edit2,
  Plus,
  Receipt,
  Users,
  Calendar,
  IndianRupee,
} from 'lucide-react';

interface ExpenseListProps {
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
}

export const ExpenseList: React.FC<ExpenseListProps> = ({
  onAddExpense,
  onEditExpense,
}) => {
  const { trips, activeTripId, expenses, deleteExpense } = useTripStore();
  const currentTrip = trips.find((t) => t.id === activeTripId);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Filter trip expenses
  const tripExpenses = useMemo(() => {
    return expenses.filter((e) => e.tripId === activeTripId);
  }, [expenses, activeTripId]);

  // Filter by search & category
  const filteredExpenses = useMemo(() => {
    return tripExpenses.filter((e) => {
      const matchesSearch =
        e.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (e.notes && e.notes.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCategory =
        selectedCategory === 'all' || e.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [tripExpenses, searchQuery, selectedCategory]);

  // Aggregate stats
  const totalSpentPaise = useMemo(() => {
    return tripExpenses.reduce((acc, curr) => acc + curr.totalPaise, 0);
  }, [tripExpenses]);

  const memberCount = currentTrip?.members.length || 1;
  const avgPerPersonPaise = Math.round(totalSpentPaise / memberCount);

  // Calculate trip duration days
  const tripDays = useMemo(() => {
    if (!currentTrip?.startDate || !currentTrip?.endDate) return 1;
    const start = new Date(currentTrip.startDate).getTime();
    const end = new Date(currentTrip.endDate).getTime();
    const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    return diff > 0 ? diff : 1;
  }, [currentTrip]);

  const avgPerDayPaise = Math.round(totalSpentPaise / tripDays);

  return (
    <div className="space-y-6">
      {/* Metrics Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-teal-500" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Trip Spend
            </span>
            <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
            {formatINR(totalSpentPaise)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Across {tripExpenses.length} logged expense{tripExpenses.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-indigo-500" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Avg Per Person
            </span>
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
            {formatINR(avgPerPersonPaise)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {memberCount} active explorer{memberCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-amber-500" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Daily Run Rate
            </span>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
            {formatINR(avgPerDayPaise)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Across {tripDays} day{tripDays === 1 ? '' : 's'} itinerary
          </div>
        </div>
      </div>

      {/* Controls: Search, Category Filters & Add Button */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search expenses by title or note..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={onAddExpense}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 text-white font-semibold text-sm shadow-sm hover:shadow transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-none">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
            selectedCategory === 'all'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
          }`}
        >
          All Categories ({tripExpenses.length})
        </button>

        {Object.values(CATEGORY_DEFINITIONS).map((cat) => {
          const count = tripExpenses.filter((e) => e.category === cat.key).length;
          if (count === 0 && selectedCategory !== cat.key) return null;

          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setSelectedCategory(cat.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                selectedCategory === cat.key
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
              }`}
            >
              <span>{cat.label}</span>
              <span className="text-[10px] opacity-75">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Expense Item Cards */}
      {filteredExpenses.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-12 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 flex items-center justify-center">
            <Receipt className="w-7 h-7" />
          </div>
          <div className="font-bold text-slate-800 dark:text-slate-200">
            {searchQuery || selectedCategory !== 'all'
              ? 'No matching expenses found'
              : 'No expenses logged for this trip yet'}
          </div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {searchQuery || selectedCategory !== 'all'
              ? 'Try adjusting your search query or category filter.'
              : 'Start by logging your flight tickets, hotel stay, food bills, or cab rides!'}
          </p>
          <button
            type="button"
            onClick={onAddExpense}
            className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-semibold shadow transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Expense</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredExpenses.map((expense) => {
            const payerMembers = expense.payers
              .map((p) => {
                const member = currentTrip?.members.find((m) => m.id === p.memberId);
                return {
                  ...p,
                  name: member?.name || 'Unknown',
                  avatarColor: member?.avatarColor,
                  initials: member?.initials,
                };
              })
              .filter(Boolean);

            const isMultiPayer = payerMembers.length > 1;

            return (
              <div
                key={expense.id}
                className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
              >
                {/* Left side: Category icon & details */}
                <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                  <CategoryIcon category={expense.category} size="md" />

                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-slate-900 dark:text-white text-base truncate">
                        {expense.description}
                      </h4>

                      {expense.originalCurrency !== 'INR' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                          {expense.originalAmount} {expense.originalCurrency}
                        </span>
                      )}

                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        {expense.splitType.toLowerCase()}
                      </span>
                    </div>

                    {/* Payers and date info */}
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                      <span>{expense.date}</span>
                      <span>•</span>
                      <div className="flex items-center gap-1.5">
                        <span>Paid by</span>
                        {isMultiPayer ? (
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {payerMembers.length} people
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <Avatar
                              name={payerMembers[0]?.name || 'Unknown'}
                              avatarColor={payerMembers[0]?.avatarColor}
                              initials={payerMembers[0]?.initials}
                              size="xs"
                            />
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {payerMembers[0]?.name}
                            </span>
                          </div>
                        )}
                      </div>

                      {expense.notes && (
                        <>
                          <span>•</span>
                          <span className="italic truncate max-w-[200px]">
                            "{expense.notes}"
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right side: Amount and actions */}
                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                  <div className="text-left sm:text-right">
                    <div className="text-lg font-black text-slate-900 dark:text-white">
                      {formatINR(expense.totalPaise)}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Split amongst{' '}
                      {expense.splits.filter((s) => s.isIncluded !== false).length} people
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => onEditExpense(expense)}
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Edit Expense"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete "${expense.description}"?`)) {
                          deleteExpense(expense.id);
                        }
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      title="Delete Expense"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
