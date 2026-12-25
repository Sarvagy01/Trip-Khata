import React, { useState } from 'react';
import { useTripStore, type ActiveTab } from '../../store/useTripStore';
import {
  Plus,
  Moon,
  Sun,
  ChevronDown,
  Receipt,
  HandCoins,
  BarChart3,
  Users,
  RotateCcw,
  Sparkles,
  BookOpen,
  LogIn,
  LogOut,
  Cloud,
  RefreshCw,
} from 'lucide-react';

interface NavbarProps {
  onOpenNewTripModal: () => void;
  onOpenAddExpenseModal: () => void;
  onOpenAuthModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenNewTripModal,
  onOpenAddExpenseModal,
  onOpenAuthModal,
}) => {
  const {
    trips,
    activeTripId,
    setActiveTrip,
    activeTab,
    setActiveTab,
    isDarkMode,
    toggleDarkMode,
    loadSampleData,
    resetToEmpty,
    user,
    logout,
    syncTrips,
    isSyncing,
  } = useTripStore();

  const [isTripMenuOpen, setIsTripMenuOpen] = useState(false);
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);

  const currentTrip = trips.find((t) => t.id === activeTripId) || trips[0];

  const TABS: { id: ActiveTab; label: string; icon: React.ElementType }[] = [
    { id: 'expenses', label: 'Expenses', icon: Receipt },
    { id: 'settlement', label: 'Settlement', icon: HandCoins },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'members', label: 'Members', icon: Users },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Logo & Trip Selector */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-teal-500/20">
                <BookOpen className="w-5 h-5" />
              </div>
              <span className="font-black text-lg tracking-tight bg-gradient-to-r from-teal-600 to-indigo-600 bg-clip-text text-transparent hidden sm:inline">
                TripKhata
              </span>
            </div>

            {/* Trip Selector Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsTripMenuOpen(!isTripMenuOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold transition-all max-w-[180px] sm:max-w-[260px]"
              >
                <span className="truncate">{currentTrip?.name || 'Create a Trip'}</span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              </button>

              {isTripMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setIsTripMenuOpen(false)}
                  />
                  <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl py-2 z-20">
                    <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      {user ? 'Synced Cloud Trips' : 'Local Demo Trips'}
                    </div>
                    {trips.map((trip) => (
                      <button
                        key={trip.id}
                        type="button"
                        onClick={() => {
                          setActiveTrip(trip.id);
                          setIsTripMenuOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between transition-colors ${
                          trip.id === activeTripId
                            ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="truncate font-bold">{trip.name}</div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {trip.destination}
                          </div>
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {trip.members.length} explorers
                        </span>
                      </button>
                    ))}

                    <div className="border-t border-slate-100 dark:border-slate-800 mt-2 pt-1 px-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsTripMenuOpen(false);
                          onOpenNewTripModal();
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-opacity hover:opacity-90 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create New Trip</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Navigation Tabs (Desktop) */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 dark:bg-slate-800/60 p-1 rounded-2xl border border-slate-200/50 dark:border-slate-800">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {currentTrip && (
              <button
                type="button"
                onClick={onOpenAddExpenseModal}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 text-white font-bold text-xs shadow-md shadow-teal-500/20 flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Add Expense</span>
              </button>
            )}

            {/* Account / Cloud Sync Button */}
            {user ? (
              <button
                type="button"
                onClick={() => void syncTrips()}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-xs font-bold"
                title={`Signed in as ${user.email}. Click to refresh from server.`}
              >
                {isSyncing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Cloud className="w-3.5 h-3.5" />
                )}
                <span className="max-w-[90px] truncate">{user.name.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                title="Sign in to sync trips across devices"
              >
                <LogIn className="w-3.5 h-3.5 text-teal-600" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Toggle Dark Mode"
            >
              {isDarkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {/* Settings & Account dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsSettingsMenuOpen(!isSettingsMenuOpen)}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs font-semibold"
                title="Options"
              >
                •••
              </button>

              {isSettingsMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setIsSettingsMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-2 z-20 text-xs">
                    {user && (
                      <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                        <div className="font-bold text-slate-900 dark:text-white truncate">
                          {user.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {user.email}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        void loadSampleData();
                        setIsSettingsMenuOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                      <span>{user ? 'Import Sample Goa Trip' : 'Load Sample Trips'}</span>
                    </button>

                    {!user ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm('Reset local demo to an empty trip?')) {
                              resetToEmpty();
                            }
                            setIsSettingsMenuOpen(false);
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-rose-50 text-rose-600 dark:hover:bg-rose-950/40 flex items-center gap-2 font-medium"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reset to Empty</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSettingsMenuOpen(false);
                            onOpenAuthModal();
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-teal-600 font-semibold"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>Sign In / Sync Cloud</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsSettingsMenuOpen(false);
                          void logout();
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-rose-50 text-rose-600 dark:hover:bg-rose-950/40 flex items-center gap-2 font-medium"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Navigation Tabs */}
        <div className="flex md:hidden items-center justify-around py-2 border-t border-slate-100 dark:border-slate-800/80">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-bold transition-all ${
                  isActive
                    ? 'text-teal-600 dark:text-teal-400'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
