import { useEffect, useState } from 'react';
import { useTripStore } from './store/useTripStore';
import { Navbar } from './components/layout/Navbar';
import { TripHeader } from './components/layout/TripHeader';
import { ExpenseList } from './components/expenses/ExpenseList';
import { ExpenseModal } from './components/expenses/ExpenseModal';
import { SettlementView } from './components/settlement/SettlementView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { MembersView } from './components/members/MembersView';
import { TripModal } from './components/trips/TripModal';
import { AuthModal } from './components/auth/AuthModal';
import { JoinTripModal } from './components/auth/JoinTripModal';
import { usePWA } from './utils/usePWA';
import { PwaStatusBanner } from './components/common/PwaStatusBanner';
import type { Expense } from './types';
import { AlertCircle, Plus, Sparkles, X } from 'lucide-react';

function App() {
  const {
    activeTab,
    trips,
    user,
    syncError,
    clearSyncError,
    hydrateFromBackend,
    loadSampleData,
  } = useTripStore();
  const { isOnline, showOnlineToast, isInstallable, isInstalled, installApp } = usePWA();

  const [isTripModalOpen, setIsTripModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [expenseToEdit, setExpenseToEdit] = useState<Expense | undefined>(undefined);

  useEffect(() => {
    void hydrateFromBackend();
    const params = new URLSearchParams(window.location.search);
    const code = params.get('invite');
    if (code) {
      setInviteCode(code.trim().toUpperCase());
    }
  }, [hydrateFromBackend]);

  const handleCloseInviteModal = () => {
    setInviteCode(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    window.history.replaceState({}, '', url.toString());
  };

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
      {/* Offline & PWA Install Banner */}
      <PwaStatusBanner
        isOnline={isOnline}
        showOnlineToast={showOnlineToast}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        onInstall={installApp}
      />

      {/* Top Navigation */}
      <Navbar
        onOpenNewTripModal={() => setIsTripModalOpen(true)}
        onOpenAddExpenseModal={handleOpenAddExpense}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
      />

      {/* Backend Sync Error Toast */}
      {syncError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{syncError}</span>
            </div>
            <button
              type="button"
              onClick={clearSyncError}
              className="p-1 hover:bg-rose-100 dark:hover:bg-rose-900 rounded-lg"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {trips.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-10 text-center max-w-xl mx-auto my-12 shadow-sm space-y-4">
            <h2 className="text-xl font-black text-slate-900 dark:text-white">
              Welcome{user ? `, ${user.name}` : ''}! Start your first TripKhata
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Create a new trip ledger or import the sample Goa road trip to explore splits and settlements.
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap pt-2">
              <button
                type="button"
                onClick={() => setIsTripModalOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>Create First Trip</span>
              </button>
              <button
                type="button"
                onClick={() => void loadSampleData()}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Sparkles className="w-4 h-4 text-teal-600" />
                <span>Import Sample Goa Trip</span>
              </button>
            </div>
          </div>
        ) : (
          <>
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
          </>
        )}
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
            <span>Zero Floating-Point Precision Group Ledger</span>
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

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      <JoinTripModal
        inviteCode={inviteCode}
        onClose={handleCloseInviteModal}
        onRequireAuth={() => setIsAuthModalOpen(true)}
      />
    </div>
  );
}

export default App;
