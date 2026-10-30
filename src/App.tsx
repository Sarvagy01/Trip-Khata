import { useState } from 'react';
import { useTripStore } from './store/useTripStore';
import { Navbar } from './components/layout/Navbar';
import { TripHeader } from './components/layout/TripHeader';
import { ExpenseList } from './components/expenses/ExpenseList';
import { ExpenseModal } from './components/expenses/ExpenseModal';
import { SettlementView } from './components/settlement/SettlementView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { MembersView } from './components/members/MembersView';
import { TripModal } from './components/trips/TripModal';
import type { Expense } from './types';

function App() {
  const { activeTab } = useTripStore();

  const [isTripModalOpen, setIsTripModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseToEdit, setExpenseToEdit] = useState<Expense | undefined>(undefined);

  const handleOpenAddExpense = () => {
    setExpenseToEdit(undefined);
    setIsExpenseModalOpen(true);
  };

  const handleOpenEditExpense = (expense: Expense) => {
    setExpenseToEdit(expense);
    setIsExpenseModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors">
      {/* Top Navigation */}
      <Navbar
        onOpenNewTripModal={() => setIsTripModalOpen(true)}
        onOpenAddExpenseModal={handleOpenAddExpense}
      />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Trip Banner */}
        <TripHeader />

        {/* Tab Views */}
        <div className="transition-opacity duration-200">
          {activeTab === 'expenses' && (
            <ExpenseList
              onAddExpense={handleOpenAddExpense}
              onEditExpense={handleOpenEditExpense}
            />
          )}

          {activeTab === 'settlement' && <SettlementView />}

          {activeTab === 'analytics' && <AnalyticsView />}

          {activeTab === 'members' && <MembersView />}
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-slate-200/80 dark:border-slate-800/80 py-8 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 font-medium">
            <span>TripKhata</span>
            <span>•</span>
            <span>Smart Vacation & Group Split Ledger</span>
          </div>

          <div className="flex items-center gap-1">
            <span>Built with Indian UPI & Zero Floating-Point Precision</span>
            <span>🇮🇳</span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <TripModal
        isOpen={isTripModalOpen}
        onClose={() => setIsTripModalOpen(false)}
      />

      <ExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => {
          setIsExpenseModalOpen(false);
          setExpenseToEdit(undefined);
        }}
        expenseToEdit={expenseToEdit}
      />
    </div>
  );
}

export default App;
