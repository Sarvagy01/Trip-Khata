import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { useTripStore } from '../../store/useTripStore';
import { type CurrencyCode, CURRENCY_CONFIGS, rupeesToPaise } from '../../core/money';

interface TripModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GRADIENT_OPTIONS = [
  { label: 'Emerald Teal', value: 'from-emerald-600 via-teal-600 to-cyan-700' },
  { label: 'Indigo Purple', value: 'from-blue-600 via-indigo-600 to-purple-700' },
  { label: 'Sunset Coral', value: 'from-amber-500 via-rose-500 to-pink-600' },
  { label: 'Ocean Blue', value: 'from-cyan-600 via-sky-600 to-blue-700' },
  { label: 'Forest Pine', value: 'from-teal-700 via-emerald-700 to-green-800' },
];

export const TripModal: React.FC<TripModalProps> = ({ isOpen, onClose }) => {
  const addTrip = useTripStore((state) => state.addTrip);

  const [name, setName] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
  );
  const [baseCurrency, setBaseCurrency] = useState<CurrencyCode>('INR');
  const [budgetRupees, setBudgetRupees] = useState('');
  const [coverGradient, setCoverGradient] = useState(GRADIENT_OPTIONS[0].value);
  const [initialMembers, setInitialMembers] = useState('You (Organizer), Rohan, Priya');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const memberNames = initialMembers
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean);

    const members = (memberNames.length > 0 ? memberNames : ['You']).map((memberName, i) => {
      const colors = ['#0D9488', '#3B82F6', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981'];
      const initials = memberName.slice(0, 2).toUpperCase();
      return {
        id: `m-${Date.now()}-${i}`,
        name: memberName,
        avatarColor: colors[i % colors.length],
        initials,
      };
    });

    addTrip({
      name: name.trim(),
      destination: destination.trim() || 'Exciting Destination',
      startDate,
      endDate,
      baseCurrency,
      budgetPaise: budgetRupees ? rupeesToPaise(budgetRupees) : undefined,
      coverGradient,
      members,
    });

    setName('');
    setDestination('');
    setBudgetRupees('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Trip ✈️"
      subtitle="Set up destination, dates, budget and add initial members"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Trip Name *
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Ladakh Bike Expedition 🏔️"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Destination
          </label>
          <input
            type="text"
            placeholder="e.g. Leh & Nubra Valley, India"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Base Currency
            </label>
            <select
              value={baseCurrency}
              onChange={(e) => setBaseCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
            >
              {Object.values(CURRENCY_CONFIGS).map((curr) => (
                <option key={curr.code} value={curr.code}>
                  {curr.symbol} {curr.code} - {curr.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Total Budget (₹)
            </label>
            <input
              type="number"
              placeholder="e.g. 50000"
              value={budgetRupees}
              onChange={(e) => setBudgetRupees(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Initial Trip Members (Comma separated)
          </label>
          <input
            type="text"
            value={initialMembers}
            onChange={(e) => setInitialMembers(e.target.value)}
            placeholder="Aman, Rohit, Priya, Sneha"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm"
          />
          <p className="text-[11px] text-slate-400 mt-1">
            You can add contact details and family groups later in the Members tab.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Theme Gradient
          </label>
          <div className="grid grid-cols-5 gap-2">
            {GRADIENT_OPTIONS.map((g) => (
              <button
                key={g.value}
                type="button"
                onClick={() => setCoverGradient(g.value)}
                className={`h-9 rounded-xl bg-gradient-to-r ${g.value} transition-all ${
                  coverGradient === g.value ? 'ring-2 ring-teal-500 ring-offset-2 scale-105' : 'opacity-70 hover:opacity-100'
                }`}
                title={g.label}
              />
            ))}
          </div>
        </div>

        <div className="pt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 text-white font-medium text-sm shadow-md transition-all hover:shadow-lg"
          >
            Create Trip
          </button>
        </div>
      </form>
    </Modal>
  );
};
