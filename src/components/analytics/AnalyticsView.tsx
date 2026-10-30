import React, { useMemo } from 'react';
import { useTripStore } from '../../store/useTripStore';
import { CATEGORY_DEFINITIONS, type ExpenseCategory } from '../../types';
import { formatINR, paiseToRupees } from '../../core/money';
import { computeNetBalances } from '../../core/settle';
import { Avatar } from '../common/Avatar';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { AlertTriangle, IndianRupee, Award } from 'lucide-react';

export const AnalyticsView: React.FC = () => {
  const { trips, activeTripId, expenses, payments, isDarkMode } = useTripStore();
  const currentTrip = trips.find((t) => t.id === activeTripId);

  const tripExpenses = useMemo(() => {
    return expenses.filter((e) => e.tripId === activeTripId);
  }, [expenses, activeTripId]);

  const tripPayments = useMemo(() => {
    return payments.filter((p) => p.tripId === activeTripId);
  }, [payments, activeTripId]);

  const memberIds = useMemo(() => {
    return currentTrip?.members.map((m) => m.id) || [];
  }, [currentTrip]);

  // Total spent
  const totalSpentPaise = useMemo(() => {
    return tripExpenses.reduce((acc, curr) => acc + curr.totalPaise, 0);
  }, [tripExpenses]);

  // Budget calculations
  const budgetPaise = currentTrip?.budgetPaise || 0;
  const hasBudget = budgetPaise > 0;
  const budgetPercent = hasBudget ? Math.round((totalSpentPaise / budgetPaise) * 100) : 0;
  const isOverBudget = hasBudget && totalSpentPaise > budgetPaise;

  // Category breakdown
  const categoryData = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    tripExpenses.forEach((e) => {
      map.set(e.category, (map.get(e.category) || 0) + e.totalPaise);
    });

    return Array.from(map.entries())
      .map(([cat, amountPaise]) => {
        const meta = CATEGORY_DEFINITIONS[cat] || CATEGORY_DEFINITIONS.other;
        return {
          name: meta.label,
          category: cat,
          amountPaise,
          rupees: paiseToRupees(amountPaise),
          color: meta.color,
          percentage: totalSpentPaise > 0 ? Math.round((amountPaise / totalSpentPaise) * 100) : 0,
        };
      })
      .sort((a, b) => b.amountPaise - a.amountPaise);
  }, [tripExpenses, totalSpentPaise]);

  // Net Balances for member breakdown
  const netBalances = useMemo(() => {
    return computeNetBalances(memberIds, tripExpenses, tripPayments);
  }, [memberIds, tripExpenses, tripPayments]);

  // Member Paid vs Owed data
  const memberComparisonData = useMemo(() => {
    if (!currentTrip) return [];
    return currentTrip.members.map((m) => {
      const bal = netBalances.get(m.id);
      return {
        name: m.name.split(' ')[0], // First name for clean axis
        fullName: m.name,
        Paid: bal ? paiseToRupees(bal.totalPaidPaise) : 0,
        Share: bal ? paiseToRupees(bal.totalOwedPaise) : 0,
        avatarColor: m.avatarColor,
      };
    });
  }, [currentTrip, netBalances]);

  // Top Spender
  const topSpender = useMemo(() => {
    if (!currentTrip || currentTrip.members.length === 0) return null;
    let highestPaidPaise = -1;
    let winner = currentTrip.members[0];

    currentTrip.members.forEach((m) => {
      const bal = netBalances.get(m.id);
      const paid = bal?.totalPaidPaise || 0;
      if (paid > highestPaidPaise) {
        highestPaidPaise = paid;
        winner = m;
      }
    });

    return {
      member: winner,
      amountPaise: highestPaidPaise,
    };
  }, [currentTrip, netBalances]);

  // Daily Spending Trend
  const dailyData = useMemo(() => {
    const dayMap = new Map<string, number>();
    tripExpenses.forEach((e) => {
      dayMap.set(e.date, (dayMap.get(e.date) || 0) + e.totalPaise);
    });

    return Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amountPaise]) => ({
        date: date.slice(5), // MM-DD
        fullDate: date,
        Rupees: paiseToRupees(amountPaise),
      }));
  }, [tripExpenses]);

  return (
    <div className="space-y-6">
      {/* Budget & Spend Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Total Spent */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Total Outflow</span>
            <IndianRupee className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-white mt-2">
            {formatINR(totalSpentPaise)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Across {tripExpenses.length} transactions
          </div>
        </div>

        {/* Budget Progress */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
              <span>Budget Health</span>
              {isOverBudget && (
                <span className="text-rose-500 text-xs font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Over Budget
                </span>
              )}
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {hasBudget ? `${budgetPercent}% of Budget` : 'No Budget Set'}
            </div>
          </div>

          {hasBudget ? (
            <div className="space-y-1.5 mt-2">
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    isOverBudget
                      ? 'bg-rose-500'
                      : budgetPercent > 80
                      ? 'bg-amber-500'
                      : 'bg-teal-500'
                  }`}
                  style={{ width: `${Math.min(budgetPercent, 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Spent: {formatINR(totalSpentPaise)}</span>
                <span>Budget: {formatINR(budgetPaise)}</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 mt-2">
              Add a budget in trip settings to track spending pace.
            </p>
          )}
        </div>

        {/* Top Spender */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <span>Primary Financier</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>

          {topSpender ? (
            <div className="flex items-center gap-3 mt-2">
              <Avatar
                name={topSpender.member.name}
                avatarColor={topSpender.member.avatarColor}
                initials={topSpender.member.initials}
                size="md"
              />
              <div className="min-w-0">
                <div className="font-bold text-slate-900 dark:text-white text-sm truncate">
                  {topSpender.member.name}
                </div>
                <div className="text-xs text-emerald-600 dark:text-emerald-400 font-extrabold">
                  Paid {formatINR(topSpender.amountPaise)}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400">No data</div>
          )}
          <div className="text-[11px] text-slate-400 mt-2">
            Paid highest upfront expense for the group
          </div>
        </div>
      </div>

      {/* Category Breakdown Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Donut Chart */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
              Expense by Category
            </h4>
            <span className="text-xs text-slate-400">Distribution %</span>
          </div>

          {categoryData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              No expenses to chart
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="rupees"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={3}
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: any) => [`₹${value.toLocaleString('en-IN')}`, 'Spent']}
                      contentStyle={{
                        borderRadius: '12px',
                        backgroundColor: isDarkMode ? '#1e293b' : '#ffffff',
                        borderColor: isDarkMode ? '#334155' : '#e2e8f0',
                        color: isDarkMode ? '#ffffff' : '#0f172a',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Category Legend list */}
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {categoryData.map((item) => (
                  <div
                    key={item.category}
                    className="flex items-center justify-between text-xs p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {item.name}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatINR(item.amountPaise)}
                      </span>
                      <span className="text-slate-400 ml-1">({item.percentage}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Member Comparison Chart: Paid vs Share */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
              Member Paid vs Consumption Share
            </h4>
            <span className="text-xs text-slate-400">In ₹ (Rupees)</span>
          </div>

          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={memberComparisonData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip
                  formatter={(value: any) => [`₹${value.toLocaleString('en-IN')}`]}
                  contentStyle={{
                    borderRadius: '12px',
                    backgroundColor: isDarkMode ? '#1e293b' : '#ffffff',
                    borderColor: isDarkMode ? '#334155' : '#e2e8f0',
                    color: isDarkMode ? '#ffffff' : '#0f172a',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Bar dataKey="Paid" fill="#0D9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Share" fill="#6366F1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Daily Spending Trend (if multiple days) */}
      {dailyData.length > 1 && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
              Daily Expense Timeline
            </h4>
            <span className="text-xs text-slate-400">Spending by Date</span>
          </div>

          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip
                  formatter={(value: any) => [`₹${value.toLocaleString('en-IN')}`, 'Spent']}
                  labelFormatter={(label, payload) => payload?.[0]?.payload?.fullDate || label}
                  contentStyle={{
                    borderRadius: '12px',
                    backgroundColor: isDarkMode ? '#1e293b' : '#ffffff',
                    borderColor: isDarkMode ? '#334155' : '#e2e8f0',
                    color: isDarkMode ? '#ffffff' : '#0f172a',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Rupees" fill="#14B8A6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
