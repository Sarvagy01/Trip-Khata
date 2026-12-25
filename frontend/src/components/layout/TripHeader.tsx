import React, { useState } from 'react';
import { useTripStore } from '../../store/useTripStore';
import { MapPin, Calendar, Share2, Check } from 'lucide-react';
import { formatINR } from '../../core/money';
import { Avatar } from '../common/Avatar';

export const TripHeader: React.FC = () => {
  const { trips, activeTripId, expenses } = useTripStore();
  const currentTrip = trips.find((t) => t.id === activeTripId);
  const [copiedInvite, setCopiedInvite] = useState(false);

  if (!currentTrip) return null;

  const tripExpenses = expenses.filter((e) => e.tripId === activeTripId);
  const totalSpentPaise = tripExpenses.reduce((acc, curr) => acc + curr.totalPaise, 0);

  const handleCopyInviteLink = () => {
    if (!currentTrip.inviteCode) return;
    const url = `${window.location.origin}/?invite=${currentTrip.inviteCode}`;
    void navigator.clipboard.writeText(url);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  return (
    <div
      className={`rounded-3xl p-6 sm:p-8 bg-gradient-to-r ${
        currentTrip.coverGradient || 'from-teal-600 via-emerald-600 to-cyan-700'
      } text-white shadow-ledger-lg relative overflow-hidden mb-6`}
    >
      {/* Decorative Blur Circles */}
      <div className="absolute -top-12 -right-12 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute -bottom-12 -left-12 w-64 h-64 bg-black/10 rounded-full blur-2xl pointer-events-none" />

      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-end justify-between gap-6">
        <div className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/20 backdrop-blur-md border border-white/20">
              Active Khata
            </span>
            <div className="flex items-center gap-1 text-xs text-white/90">
              <MapPin className="w-3.5 h-3.5 text-white/80" />
              <span>{currentTrip.destination}</span>
            </div>
            <span className="text-white/60">•</span>
            <div className="flex items-center gap-1 text-xs text-white/90">
              <Calendar className="w-3.5 h-3.5 text-white/80" />
              <span>
                {currentTrip.startDate} to {currentTrip.endDate}
              </span>
            </div>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white drop-shadow-sm">
            {currentTrip.name}
          </h1>

          {/* Members Avatars Stack & Invite Link */}
          <div className="flex items-center gap-3 flex-wrap pt-1">
            <div className="flex items-center gap-2">
              <div className="flex -space-x-2">
                {currentTrip.members.slice(0, 6).map((m) => (
                  <div key={m.id} className="ring-2 ring-white/80 rounded-full">
                    <Avatar
                      name={m.name}
                      avatarColor={m.avatarColor}
                      initials={m.initials}
                      size="sm"
                    />
                  </div>
                ))}
              </div>
              <span className="text-xs font-semibold text-white/90 pl-1">
                {currentTrip.members.length} explorer
                {currentTrip.members.length === 1 ? '' : 's'}
              </span>
            </div>

            {currentTrip.inviteCode && (
              <button
                type="button"
                onClick={handleCopyInviteLink}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/25 text-xs font-bold transition-colors cursor-pointer"
                title="Copy shareable invite link"
              >
                {copiedInvite ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Invite Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Invite ({currentTrip.inviteCode})</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Financial Highlights Pill */}
        <div className="bg-black/20 backdrop-blur-md p-4 rounded-2xl border border-white/15 flex items-center gap-6 shrink-0 self-stretch md:self-auto justify-around">
          <div>
            <div className="text-[11px] font-semibold text-white/70 uppercase tracking-wider">
              Total Spent
            </div>
            <div className="text-xl sm:text-2xl font-black text-white">
              {formatINR(totalSpentPaise)}
            </div>
          </div>

          {currentTrip.budgetPaise ? (
            <div className="border-l border-white/20 pl-6">
              <div className="text-[11px] font-semibold text-white/70 uppercase tracking-wider">
                Trip Budget
              </div>
              <div className="text-xl sm:text-2xl font-black text-white/90">
                {formatINR(currentTrip.budgetPaise)}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
