import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { useTripStore } from '../../store/useTripStore';
import { type Expense, type ExpenseCategory, CATEGORY_DEFINITIONS } from '../../types';
import { type CurrencyCode, CURRENCY_CONFIGS, rupeesToPaise, paiseToRupees, formatINR } from '../../core/money';
import { type SplitType, calculateSplits, validateSplits, type SplitInputItem } from '../../core/split';
import { Avatar } from '../common/Avatar';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface ExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  expenseToEdit?: Expense;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  onClose,
  expenseToEdit,
}) => {
  const { trips, activeTripId, addExpense, updateExpense } = useTripStore();
  const currentTrip = trips.find((t) => t.id === activeTripId);
  const members = currentTrip?.members || [];

  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [currencyAmount, setCurrencyAmount] = useState('');
  const [exchangeRate, setExchangeRate] = useState(1);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  // Payers state
  const [payerMode, setPayerMode] = useState<'single' | 'multiple'>('single');
  const [singlePayerId, setSinglePayerId] = useState('');
  const [multiPayers, setMultiPayers] = useState<Record<string, string>>({});

  // Split state
  const [splitType, setSplitType] = useState<SplitType>('EQUAL');
  const [includedMembers, setIncludedMembers] = useState<Record<string, boolean>>({});
  const [sharesWeights, setSharesWeights] = useState<Record<string, number>>({});
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({});
  const [percentages, setPercentages] = useState<Record<string, string>>({});

  // Total paise calculated in INR
  const totalPaiseINR = Math.round(
    rupeesToPaise(currencyAmount) * (currency === 'INR' ? 1 : exchangeRate)
  );

  useEffect(() => {
    if (isOpen) {
      if (expenseToEdit) {
        setDescription(expenseToEdit.description);
        setCategory(expenseToEdit.category);
        setCurrency(expenseToEdit.originalCurrency);
        setCurrencyAmount(expenseToEdit.originalAmount.toString());
        setExchangeRate(expenseToEdit.exchangeRateToINR);
        setDate(expenseToEdit.date);
        setNotes(expenseToEdit.notes || '');
        setSplitType(expenseToEdit.splitType);

        if (expenseToEdit.payers.length === 1) {
          setPayerMode('single');
          setSinglePayerId(expenseToEdit.payers[0].memberId);
        } else {
          setPayerMode('multiple');
          const payersMap: Record<string, string> = {};
          expenseToEdit.payers.forEach((p) => {
            payersMap[p.memberId] = paiseToRupees(p.amountPaise).toString();
          });
          setMultiPayers(payersMap);
        }

        const incMap: Record<string, boolean> = {};
        const weightsMap: Record<string, number> = {};
        const exactMap: Record<string, string> = {};
        const percentMap: Record<string, string> = {};

        members.forEach((m) => {
          const split = expenseToEdit.splits.find((s) => s.memberId === m.id);
          incMap[m.id] = split ? split.isIncluded !== false : false;
          if (split) {
            exactMap[m.id] = paiseToRupees(split.amountPaise).toString();
          }
        });
        setIncludedMembers(incMap);
        setSharesWeights(weightsMap);
        setExactAmounts(exactMap);
        setPercentages(percentMap);
      } else {
        setDescription('');
        setCategory('food');
        setCurrency('INR');
        setCurrencyAmount('');
        setExchangeRate(1);
        setDate(new Date().toISOString().slice(0, 10));
        setNotes('');
        setSplitType('EQUAL');
        setPayerMode('single');
        if (members.length > 0) {
          setSinglePayerId(members[0].id);
        }

        const incMap: Record<string, boolean> = {};
        const weightsMap: Record<string, number> = {};
        const exactMap: Record<string, string> = {};
        const percentMap: Record<string, string> = {};
        members.forEach((m) => {
          incMap[m.id] = true;
          weightsMap[m.id] = 1;
          exactMap[m.id] = '';
          percentMap[m.id] = '';
        });
        setIncludedMembers(incMap);
        setSharesWeights(weightsMap);
        setExactAmounts(exactMap);
        setPercentages(percentMap);
      }
    }
  }, [isOpen, expenseToEdit, members]);

  // When currency changes, update exchange rate default
  const handleCurrencyChange = (curr: CurrencyCode) => {
    setCurrency(curr);
    setExchangeRate(CURRENCY_CONFIGS[curr].rateToINR);
  };

  // Build split items for calculation
  const splitInputItems: SplitInputItem[] = members.map((m) => ({
    memberId: m.id,
    isIncluded: includedMembers[m.id] !== false,
    weight: sharesWeights[m.id] || 1,
    exactPaise: exactAmounts[m.id] ? rupeesToPaise(exactAmounts[m.id]) : 0,
    percentage: percentages[m.id] ? parseFloat(percentages[m.id]) : 0,
  }));

  const splitResults = calculateSplits(totalPaiseINR, splitType, splitInputItems);
  const validation = validateSplits(totalPaiseINR, splitType, splitResults);

  // Payers validation
  let totalPayerPaise = 0;
  if (payerMode === 'single') {
    totalPayerPaise = totalPaiseINR;
  } else {
    Object.values(multiPayers).forEach((val) => {
      totalPayerPaise += rupeesToPaise(val);
    });
  }
  const isPayerBalanced = payerMode === 'single' || totalPayerPaise === totalPaiseINR;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTrip || !description.trim() || totalPaiseINR <= 0) return;
    if (!validation.isValid || !isPayerBalanced) return;

    // Prepare payers list
    const payersList =
      payerMode === 'single'
        ? [{ memberId: singlePayerId, amountPaise: totalPaiseINR }]
        : members
            .map((m) => ({
              memberId: m.id,
              amountPaise: rupeesToPaise(multiPayers[m.id] || 0),
            }))
            .filter((p) => p.amountPaise > 0);

    const splitsList = splitResults.map((sr) => ({
      memberId: sr.memberId,
      amountPaise: sr.amountPaise,
      isIncluded: sr.isIncluded,
    }));

    if (expenseToEdit) {
      updateExpense(expenseToEdit.id, {
        description: description.trim(),
        category,
        totalPaise: totalPaiseINR,
        originalCurrency: currency,
        originalAmount: parseFloat(currencyAmount) || 0,
        exchangeRateToINR: exchangeRate,
        date,
        notes: notes.trim() || undefined,
        payers: payersList,
        splitType,
        splits: splitsList,
      });
    } else {
      addExpense({
        tripId: currentTrip.id,
        description: description.trim(),
        category,
        totalPaise: totalPaiseINR,
        originalCurrency: currency,
        originalAmount: parseFloat(currencyAmount) || 0,
        exchangeRateToINR: exchangeRate,
        date,
        notes: notes.trim() || undefined,
        payers: payersList,
        splitType,
        splits: splitsList,
      });
    }

    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={expenseToEdit ? 'Edit Expense 📝' : 'Add New Expense 💸'}
      subtitle={currentTrip?.name}
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Description & Category */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Description *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Seafood Dinner at Brittos"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Category
            </label>
            <div className="relative">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-teal-500"
              >
                {Object.values(CATEGORY_DEFINITIONS).map((cat) => (
                  <option key={cat.key} value={cat.key}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Amount & Currency */}
        <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Currency
              </label>
              <select
                value={currency}
                onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              >
                {Object.values(CURRENCY_CONFIGS).map((curr) => (
                  <option key={curr.code} value={curr.code}>
                    {curr.symbol} {curr.code} ({curr.name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Amount ({CURRENCY_CONFIGS[currency].symbol}) *
              </label>
              <input
                type="number"
                step="any"
                required
                min="0.01"
                placeholder="0.00"
                value={currencyAmount}
                onChange={(e) => setCurrencyAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-base focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {currency !== 'INR' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Exchange Rate (1 {currency} = ₹)
                </label>
                <input
                  type="number"
                  step="any"
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(parseFloat(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Expense Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>
            )}
          </div>

          {currency !== 'INR' && (
            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200 dark:border-slate-700">
              <span className="text-slate-500">Converted Amount:</span>
              <span className="font-extrabold text-teal-600 dark:text-teal-400 text-sm">
                ≈ {formatINR(totalPaiseINR)}
              </span>
            </div>
          )}
        </div>

        {/* Who Paid Section */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Paid By
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPayerMode('single')}
                className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors ${
                  payerMode === 'single'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                Single Payer
              </button>
              <button
                type="button"
                onClick={() => setPayerMode('multiple')}
                className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors ${
                  payerMode === 'multiple'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                Multiple Payers
              </button>
            </div>
          </div>

          {payerMode === 'single' ? (
            <select
              value={singlePayerId}
              onChange={(e) => setSinglePayerId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-teal-500"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-800/30 rounded-xl border border-slate-200 dark:border-slate-700">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3">
                  <Avatar name={m.name} avatarColor={m.avatarColor} size="sm" showName />
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-1.5 text-xs text-slate-400">₹</span>
                    <input
                      type="number"
                      step="any"
                      placeholder="0.00"
                      value={multiPayers[m.id] || ''}
                      onChange={(e) =>
                        setMultiPayers({ ...multiPayers, [m.id]: e.target.value })
                      }
                      className="w-full pl-6 pr-2 py-1 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>
              ))}
              <div className="flex justify-between items-center text-xs pt-2 border-t border-slate-200 dark:border-slate-700">
                <span className="text-slate-500">Total Paid: {formatINR(totalPayerPaise)}</span>
                {!isPayerBalanced && (
                  <span className="text-rose-600 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Diff: {formatINR(Math.abs(totalPaiseINR - totalPayerPaise))}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Split Options */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Split Type
            </label>
            <div className="flex gap-1.5">
              {(['EQUAL', 'SHARES', 'EXACT', 'PERCENT'] as SplitType[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSplitType(st)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors ${
                    splitType === st
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {st === 'EQUAL'
                    ? 'Equal (1/n)'
                    : st === 'SHARES'
                    ? 'Shares (Weight)'
                    : st === 'EXACT'
                    ? 'Exact (₹)'
                    : 'Percent (%)'}
                </button>
              ))}
            </div>
          </div>

          {/* Members Split Grid */}
          <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-800/30 rounded-xl border border-slate-200 dark:border-slate-700 max-h-56 overflow-y-auto">
            {members.map((m) => {
              const isIncluded = includedMembers[m.id] !== false;
              const result = splitResults.find((sr) => sr.memberId === m.id);

              return (
                <div
                  key={m.id}
                  className={`flex items-center justify-between gap-3 p-2 rounded-lg transition-colors ${
                    isIncluded ? 'bg-white dark:bg-slate-800 shadow-sm' : 'opacity-40'
                  }`}
                >
                  <label className="flex items-center gap-2 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={isIncluded}
                      onChange={(e) =>
                        setIncludedMembers({
                          ...includedMembers,
                          [m.id]: e.target.checked,
                        })
                      }
                      className="rounded text-teal-600 focus:ring-teal-500 w-4 h-4"
                    />
                    <Avatar name={m.name} avatarColor={m.avatarColor} size="sm" showName />
                  </label>

                  {/* Split specific inputs */}
                  {splitType === 'SHARES' && isIncluded && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <span>Shares:</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={sharesWeights[m.id] || 1}
                        onChange={(e) =>
                          setSharesWeights({
                            ...sharesWeights,
                            [m.id]: parseInt(e.target.value) || 1,
                          })
                        }
                        className="w-14 px-2 py-1 text-center rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      />
                    </div>
                  )}

                  {splitType === 'EXACT' && isIncluded && (
                    <div className="relative w-28">
                      <span className="absolute left-2 top-1 text-xs text-slate-400">₹</span>
                      <input
                        type="number"
                        step="any"
                        placeholder="0.00"
                        value={exactAmounts[m.id] || ''}
                        onChange={(e) =>
                          setExactAmounts({
                            ...exactAmounts,
                            [m.id]: e.target.value,
                          })
                        }
                        className="w-full pl-5 pr-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      />
                    </div>
                  )}

                  {splitType === 'PERCENT' && isIncluded && (
                    <div className="relative w-24">
                      <input
                        type="number"
                        step="any"
                        placeholder="0"
                        value={percentages[m.id] || ''}
                        onChange={(e) =>
                          setPercentages({
                            ...percentages,
                            [m.id]: e.target.value,
                          })
                        }
                        className="w-full pr-5 pl-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-right"
                      />
                      <span className="absolute right-2 top-1 text-xs text-slate-400">%</span>
                    </div>
                  )}

                  <div className="text-right min-w-[70px]">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {formatINR(result?.amountPaise || 0)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Validation Feedback */}
          <div className="flex items-center justify-between text-xs mt-2 px-1">
            <span className="text-slate-500">
              Allocated: {formatINR(validation.totalAllocatedPaise)} of {formatINR(totalPaiseINR)}
            </span>
            {validation.isValid ? (
              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Balanced
              </span>
            ) : (
              <span className="text-rose-600 font-semibold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {validation.errorMessage || 'Splits do not sum to total'}
              </span>
            )}
          </div>
        </div>

        {/* Optional Notes */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Notes (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. includes parking and toll"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
          />
        </div>

        {/* Modal Footer */}
        <div className="pt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!validation.isValid || !isPayerBalanced || totalPaiseINR <= 0}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 disabled:opacity-50 text-white text-sm font-semibold shadow-md transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            {expenseToEdit ? 'Save Changes' : 'Add Expense'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
