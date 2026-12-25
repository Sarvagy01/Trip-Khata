import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { useTripStore } from '../../store/useTripStore';
import type { Member } from '../../types';
import { paiseToRupees, rupeesToPaise } from '../../core/money';
import { fireSettlementConfetti } from '../../utils/confetti';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultFromMemberId?: string;
  defaultToMemberId?: string;
  defaultAmountPaise?: number;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  defaultFromMemberId,
  defaultToMemberId,
  defaultAmountPaise,
}) => {
  const { trips, activeTripId, addPayment } = useTripStore();
  const currentTrip = trips.find((t) => t.id === activeTripId);
  const members = currentTrip?.members || [];

  const [fromMemberId, setFromMemberId] = useState(defaultFromMemberId || '');
  const [toMemberId, setToMemberId] = useState(defaultToMemberId || '');
  const [amountRupees, setAmountRupees] = useState(
    defaultAmountPaise ? paiseToRupees(defaultAmountPaise).toString() : ''
  );
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<'BANK_TRANSFER' | 'CASH' | 'CARD' | 'OTHER'>('BANK_TRANSFER');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (defaultFromMemberId) setFromMemberId(defaultFromMemberId);
      else if (members.length > 0 && !fromMemberId) setFromMemberId(members[0].id);

      if (defaultToMemberId) setToMemberId(defaultToMemberId);
      else if (members.length > 1 && !toMemberId) setToMemberId(members[1].id);

      if (defaultAmountPaise) setAmountRupees(paiseToRupees(defaultAmountPaise).toString());
    }
  }, [isOpen, defaultFromMemberId, defaultToMemberId, defaultAmountPaise, members]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTrip || !fromMemberId || !toMemberId || fromMemberId === toMemberId) return;

    const amountPaise = rupeesToPaise(amountRupees);
    if (amountPaise <= 0) return;

    addPayment({
      tripId: currentTrip.id,
      fromMemberId,
      toMemberId,
      amountPaise,
      date,
      paymentMethod,
      notes: notes.trim() || undefined,
    });

    fireSettlementConfetti();
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record Payment / Settlement 🤝"
      subtitle="Track when someone pays back their share"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Who Paid? (Debtor)
            </label>
            <select
              value={fromMemberId}
              onChange={(e) => setFromMemberId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-teal-500"
            >
              {members.map((m: Member) => (
                <option key={m.id} value={m.id} disabled={m.id === toMemberId}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Paid To? (Creditor)
            </label>
            <select
              value={toMemberId}
              onChange={(e) => setToMemberId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-teal-500"
            >
              {members.map((m: Member) => (
                <option key={m.id} value={m.id} disabled={m.id === fromMemberId}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Amount Paid (₹) *
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold text-sm">₹</span>
            <input
              type="number"
              step="any"
              required
              min="0.01"
              placeholder="0.00"
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold text-base focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Payment Mode
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as 'BANK_TRANSFER' | 'CASH' | 'CARD' | 'OTHER')}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-teal-500"
            >
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Payment Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Note (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Cleared Goa dinner share"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="pt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium shadow-md transition-all"
          >
            Record Settlement
          </button>
        </div>
      </form>
    </Modal>
  );
};
