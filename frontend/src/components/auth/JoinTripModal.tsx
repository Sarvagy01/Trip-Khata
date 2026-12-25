import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { Avatar } from '../common/Avatar';
import { tripsApi, type InvitePreview } from '../../api/client';
import { useTripStore } from '../../store/useTripStore';
import { Loader2, MapPin, Users, CheckCircle2 } from 'lucide-react';

interface JoinTripModalProps {
  inviteCode: string | null;
  onClose: () => void;
  onRequireAuth: () => void;
}

export const JoinTripModal: React.FC<JoinTripModalProps> = ({
  inviteCode,
  onClose,
  onRequireAuth,
}) => {
  const { user, joinTripByInvite } = useTripStore();
  const [preview, setPreview] = useState<InvitePreview['trip'] | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!inviteCode || !user) return;
    setLoading(true);
    setError(null);
    tripsApi
      .previewInvite(inviteCode)
      .then((res) => {
        setPreview(res.trip);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Invalid invite link');
      })
      .finally(() => setLoading(false));
  }, [inviteCode, user]);

  if (!inviteCode) return null;

  const handleJoin = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setJoining(true);
    setError(null);
    try {
      await joinTripByInvite(inviteCode, selectedMemberId || undefined);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join trip');
    } finally {
      setJoining(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(inviteCode)}
      onClose={onClose}
      title="Join Shared Trip"
      subtitle={`Invite code: ${inviteCode}`}
      maxWidth="md"
    >
      {!user ? (
        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
          <p>Sign in or create a free account to join this shared TripKhata ledger.</p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 text-white font-bold text-sm"
          >
            Sign In / Register to Join
          </button>
        </div>
      ) : loading ? (
        <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading trip preview...</span>
        </div>
      ) : error ? (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-xs font-medium">
          {error}
        </div>
      ) : preview ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <h4 className="font-bold text-base text-slate-900 dark:text-white">
              {preview.name}
            </h4>
            <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
              <MapPin className="w-3.5 h-3.5" />
              <span>{preview.destination}</span>
              <span>•</span>
              <span>
                {preview.startDate} to {preview.endDate}
              </span>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
              <Users className="w-3.5 h-3.5" />
              <span>Select who you are (or join as new)</span>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              <button
                type="button"
                onClick={() => setSelectedMemberId('')}
                className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between ${
                  selectedMemberId === ''
                    ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>Join as new member ({user.name})</span>
                {selectedMemberId === '' && <CheckCircle2 className="w-4 h-4" />}
              </button>

              {preview.members
                .filter((m) => !m.isClaimed)
                .map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMemberId(m.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between ${
                      selectedMemberId === m.id
                        ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Avatar
                        name={m.name}
                        avatarColor={m.avatarColor}
                        initials={m.initials}
                        size="sm"
                      />
                      <span>Claim slot: {m.name}</span>
                    </div>
                    {selectedMemberId === m.id && <CheckCircle2 className="w-4 h-4" />}
                  </button>
                ))}
            </div>
          </div>

          <button
            type="button"
            disabled={joining}
            onClick={handleJoin}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 text-white font-bold text-sm flex items-center justify-center gap-2"
          >
            {joining && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Join Trip Ledger</span>
          </button>
        </div>
      ) : null}
    </Modal>
  );
};
