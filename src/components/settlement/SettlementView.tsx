import React, { useState, useMemo } from 'react';
import { useTripStore } from '../../store/useTripStore';
import {
  computeNetBalances,
  simplifyDebts,
  computeRawDebts,
  rollupFamilyBalances,
  type SettlementTransfer,
} from '../../core/settle';
import { formatINR } from '../../core/money';
import { Avatar } from '../common/Avatar';
import { UpiQrModal } from './UpiQrModal';
import { PaymentModal } from './PaymentModal';
import { fireSettlementConfetti } from '../../utils/confetti';
import {
  ArrowRight,
  QrCode,
  CheckCircle,
  Sparkles,
  Share2,
  Check,
  Users2,
  Trash2,
  CheckCheck,
} from 'lucide-react';

export const SettlementView: React.FC = () => {
  const { trips, activeTripId, expenses, payments, deletePayment } = useTripStore();
  const currentTrip = trips.find((t) => t.id === activeTripId);

  const [useSimplified, setUseSimplified] = useState(true);
  const [showFamilyRollup, setShowFamilyRollup] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Modals state
  const [qrModalData, setQrModalData] = useState<{
    isOpen: boolean;
    debtorName: string;
    creditorName: string;
    creditorUpiId?: string;
    creditorAvatarColor?: string;
    creditorInitials?: string;
    amountPaise: number;
  }>({
    isOpen: false,
    debtorName: '',
    creditorName: '',
    amountPaise: 0,
  });

  const [paymentModalData, setPaymentModalData] = useState<{
    isOpen: boolean;
    defaultFromMemberId?: string;
    defaultToMemberId?: string;
    defaultAmountPaise?: number;
  }>({
    isOpen: false,
  });

  const memberIds = useMemo(() => {
    return currentTrip?.members.map((m) => m.id) || [];
  }, [currentTrip]);

  const tripExpenses = useMemo(() => {
    return expenses.filter((e) => e.tripId === activeTripId);
  }, [expenses, activeTripId]);

  const tripPayments = useMemo(() => {
    return payments.filter((p) => p.tripId === activeTripId);
  }, [payments, activeTripId]);

  // Compute Net Balances
  const netBalances = useMemo(() => {
    return computeNetBalances(memberIds, tripExpenses, tripPayments);
  }, [memberIds, tripExpenses, tripPayments]);

  // Compute Simplified Transfers vs Raw Debts
  const transfers: SettlementTransfer[] = useMemo(() => {
    if (useSimplified) {
      return simplifyDebts(netBalances);
    } else {
      return computeRawDebts(tripExpenses, tripPayments);
    }
  }, [netBalances, tripExpenses, tripPayments, useSimplified]);

  // Family Rollup
  const familyRollups = useMemo(() => {
    if (!currentTrip?.familyGroups || currentTrip.familyGroups.length === 0) return [];
    return rollupFamilyBalances(currentTrip.familyGroups, netBalances);
  }, [currentTrip, netBalances]);

  // Check if all settled
  const isAllSettled = useMemo(() => {
    return (
      memberIds.length > 0 &&
      Array.from(netBalances.values()).every((b) => Math.abs(b.netPaise) === 0)
    );
  }, [memberIds, netBalances]);

  // Member helper
  const getMember = (id: string) => currentTrip?.members.find((m) => m.id === id);

  // Generate WhatsApp summary
  const generateWhatsAppSummary = () => {
    if (!currentTrip) return '';

    let text = `✈️ *${currentTrip.name}* - Settlement Summary\n`;
    text += `📍 Destination: ${currentTrip.destination}\n\n`;

    text += `*💰 Net Balances:*\n`;
    currentTrip.members.forEach((m) => {
      const bal = netBalances.get(m.id);
      const net = bal?.netPaise || 0;
      if (net > 0) {
        text += `• ${m.name}: +${formatINR(net)} (Gets back)\n`;
      } else if (net < 0) {
        text += `• ${m.name}: -${formatINR(Math.abs(net))} (Owes)\n`;
      } else {
        text += `• ${m.name}: ₹0 (Settled)\n`;
      }
    });

    text += `\n*🤝 Recommended Settlements (${transfers.length} transfers):*\n`;
    if (transfers.length === 0) {
      text += `🎉 All debts are completely cleared! No transfers needed.\n`;
    } else {
      transfers.forEach((t, i) => {
        const debtor = getMember(t.fromMemberId);
        const creditor = getMember(t.toMemberId);
        text += `${i + 1}. ${debtor?.name} ➡️ ${creditor?.name}: *${formatINR(t.amountPaise)}*`;
        if (creditor?.upiId) {
          text += ` (UPI: ${creditor.upiId})`;
        }
        text += `\n`;
      });
    }

    text += `\n_Generated via TripKhata_`;
    return text;
  };

  const handleCopyWhatsApp = () => {
    const summary = generateWhatsAppSummary();
    navigator.clipboard.writeText(summary);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Status + WhatsApp Share */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white p-6 rounded-3xl shadow-ledger-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                Settlement Center
              </span>
              {isAllSettled && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <CheckCheck className="w-3.5 h-3.5" />
                  All Settled Up
                </span>
              )}
            </div>
            <h3 className="text-xl sm:text-2xl font-black mt-2">
              {isAllSettled
                ? 'Everyone is All Square! 🎉'
                : `${transfers.length} Settlement Transfer${
                    transfers.length === 1 ? '' : 's'
                  } Needed`}
            </h3>
            <p className="text-xs text-slate-300 mt-1 max-w-md">
              {isAllSettled
                ? 'No pending dues between members. All previous payments and balances are balanced to 0.'
                : 'Antigravity Debt Simplifier has minimized transaction hops using our min-cash-flow graph algorithm.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAllSettled ? (
              <button
                type="button"
                onClick={fireSettlementConfetti}
                className="px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Celebrate!</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setPaymentModalData({
                    isOpen: true,
                  })
                }
                className="px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Record Payment</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs backdrop-blur border border-white/20 transition-all flex items-center gap-1.5 cursor-pointer"
              title="Copy formatted settlement text for WhatsApp"
            >
              {copiedSummary ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  <span>Share on WhatsApp</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Controls & Algorithm Toggle */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUseSimplified(true)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              useSimplified
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            ⚡ Simplified Debts (Min-Cash-Flow)
          </button>
          <button
            type="button"
            onClick={() => setUseSimplified(false)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              !useSimplified
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Direct Balances
          </button>
        </div>

        {familyRollups.length > 0 && (
          <button
            type="button"
            onClick={() => setShowFamilyRollup(!showFamilyRollup)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              showFamilyRollup
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
            }`}
          >
            <Users2 className="w-3.5 h-3.5" />
            <span>Couple / Family Rollup</span>
          </button>
        )}
      </div>

      {/* Family Rollup Card (if toggled) */}
      {showFamilyRollup && familyRollups.length > 0 && (
        <div className="bg-indigo-50/50 dark:bg-indigo-950/20 p-5 rounded-2xl border border-indigo-100 dark:border-indigo-900/40 space-y-3">
          <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-300 font-bold text-sm">
            <Users2 className="w-4 h-4" />
            <span>Combined Household & Family Net Balances</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {familyRollups.map((fg) => {
              const isPositive = fg.totalNetPaise > 0;
              const isZero = fg.totalNetPaise === 0;

              return (
                <div
                  key={fg.groupId}
                  className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/30 flex items-center justify-between"
                >
                  <div>
                    <h5 className="font-bold text-slate-900 dark:text-white text-sm">
                      {fg.groupName}
                    </h5>
                    <p className="text-xs text-slate-400">
                      {fg.memberIds
                        .map((id) => getMember(id)?.name)
                        .filter(Boolean)
                        .join(' & ')}
                    </p>
                  </div>
                  <div className="text-right">
                    <div
                      className={`text-base font-extrabold ${
                        isZero
                          ? 'text-slate-400'
                          : isPositive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isPositive ? '+' : ''}
                      {formatINR(fg.totalNetPaise)}
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {isZero ? 'Settled' : isPositive ? 'Gets Back' : 'Household Owes'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Simplified Settlement Transfer Cards */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
          Recommended Payment Transfers
        </h4>

        {transfers.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div className="font-bold text-slate-900 dark:text-white">
              No settlements required!
            </div>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Either all balances are settled, or no expenses have been recorded yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {transfers.map((t, idx) => {
              const debtor = getMember(t.fromMemberId);
              const creditor = getMember(t.toMemberId);

              return (
                <div
                  key={`${t.fromMemberId}-${t.toMemberId}-${idx}`}
                  className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    {/* Debtor */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        name={debtor?.name || 'Unknown'}
                        avatarColor={debtor?.avatarColor}
                        initials={debtor?.initials}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white text-sm truncate">
                          {debtor?.name}
                        </div>
                        <span className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                          Pays
                        </span>
                      </div>
                    </div>

                    <ArrowRight className="w-5 h-5 text-slate-400 shrink-0" />

                    {/* Creditor */}
                    <div className="flex items-center gap-2.5 text-right min-w-0 flex-row-reverse sm:flex-row">
                      <div className="min-w-0 text-right">
                        <div className="font-bold text-slate-900 dark:text-white text-sm truncate">
                          {creditor?.name}
                        </div>
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                          Receives
                        </span>
                      </div>
                      <Avatar
                        name={creditor?.name || 'Unknown'}
                        avatarColor={creditor?.avatarColor}
                        initials={creditor?.initials}
                        size="md"
                      />
                    </div>
                  </div>

                  {/* Transfer Amount & Quick Actions */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80">
                    <div>
                      <div className="text-xl font-black text-slate-900 dark:text-white">
                        {formatINR(t.amountPaise)}
                      </div>
                      {creditor?.upiId && (
                        <span className="text-[11px] text-teal-600 dark:text-teal-400 font-mono">
                          {creditor.upiId}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setQrModalData({
                            isOpen: true,
                            debtorName: debtor?.name || 'Member',
                            creditorName: creditor?.name || 'Member',
                            creditorUpiId: creditor?.upiId || 'tripkhata@upi',
                            creditorAvatarColor: creditor?.avatarColor,
                            creditorInitials: creditor?.initials,
                            amountPaise: t.amountPaise,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 hover:bg-teal-100 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Scan UPI QR Code"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>UPI QR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPaymentModalData({
                            isOpen: true,
                            defaultFromMemberId: t.fromMemberId,
                            defaultToMemberId: t.toMemberId,
                            defaultAmountPaise: t.amountPaise,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 font-semibold text-xs flex items-center gap-1.5 transition-opacity cursor-pointer shadow-sm"
                      >
                        <span>Settle</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Per-Member Balance Sheet Strip */}
      <div className="space-y-3 pt-2">
        <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
          Individual Balances Summary
        </h4>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {currentTrip?.members.map((m) => {
            const bal = netBalances.get(m.id);
            const net = bal?.netPaise || 0;
            const isCreditor = net > 0;
            const isDebtor = net < 0;

            return (
              <div
                key={m.id}
                className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between"
              >
                <div className="flex items-center gap-2 mb-2">
                  <Avatar
                    name={m.name}
                    avatarColor={m.avatarColor}
                    initials={m.initials}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white text-xs truncate">
                      {m.name}
                    </div>
                    {m.upiId && (
                      <div className="text-[10px] text-slate-400 font-mono truncate">
                        {m.upiId}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div
                    className={`text-sm font-extrabold ${
                      isCreditor
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : isDebtor
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {isCreditor ? '+' : ''}
                    {formatINR(net)}
                  </div>
                  <span className="text-[10px] font-medium text-slate-400">
                    {isCreditor
                      ? 'Gets back'
                      : isDebtor
                      ? 'Owes group'
                      : 'Settled'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Payment History Log */}
      {tripPayments.length > 0 && (
        <div className="space-y-3 pt-4">
          <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
            Recorded Settlements History ({tripPayments.length})
          </h4>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-sm">
            {tripPayments.map((p) => {
              const fromM = getMember(p.fromMemberId);
              const toM = getMember(p.toMemberId);

              return (
                <div
                  key={p.id}
                  className="p-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-600">
                      <Check className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {fromM?.name}
                      </span>{' '}
                      paid{' '}
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {toM?.name}
                      </span>
                      <span className="text-slate-400 ml-2">via {p.paymentMethod}</span>
                      {p.notes && <span className="text-slate-400 italic ml-1">("{p.notes}")</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-black text-slate-900 dark:text-white text-sm">
                      {formatINR(p.amountPaise)}
                    </span>
                    <button
                      type="button"
                      onClick={() => deletePayment(p.id)}
                      className="text-slate-400 hover:text-rose-500 p-1 rounded-lg"
                      title="Undo this payment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* UPI QR Modal */}
      <UpiQrModal
        isOpen={qrModalData.isOpen}
        onClose={() => setQrModalData({ ...qrModalData, isOpen: false })}
        debtorName={qrModalData.debtorName}
        creditorName={qrModalData.creditorName}
        creditorUpiId={qrModalData.creditorUpiId}
        creditorAvatarColor={qrModalData.creditorAvatarColor}
        creditorInitials={qrModalData.creditorInitials}
        amountPaise={qrModalData.amountPaise}
        tripName={currentTrip?.name || 'Trip'}
      />

      {/* Record Payment Modal */}
      <PaymentModal
        isOpen={paymentModalData.isOpen}
        onClose={() => setPaymentModalData({ isOpen: false })}
        defaultFromMemberId={paymentModalData.defaultFromMemberId}
        defaultToMemberId={paymentModalData.defaultToMemberId}
        defaultAmountPaise={paymentModalData.defaultAmountPaise}
      />
    </div>
  );
};
