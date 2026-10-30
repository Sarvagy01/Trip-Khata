import React, { useState, useMemo } from 'react';
import { useTripStore } from '../../store/useTripStore';
import type { Member } from '../../types';
import { formatINR } from '../../core/money';
import { computeNetBalances } from '../../core/settle';
import { Avatar } from '../common/Avatar';
import { Modal } from '../common/Modal';
import {
  UserPlus,
  Users2,
  Trash2,
  Edit2,
  Phone,
  Mail,
  Plus,
} from 'lucide-react';

export const MembersView: React.FC = () => {
  const {
    trips,
    activeTripId,
    expenses,
    payments,
    addMember,
    updateMember,
    deleteMember,
    addFamilyGroup,
    removeFamilyGroup,
  } = useTripStore();

  const currentTrip = trips.find((t) => t.id === activeTripId);
  const members = currentTrip?.members || [];
  const familyGroups = currentTrip?.familyGroups || [];

  // Member Modal State
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberUpiId, setMemberUpiId] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberAvatarColor, setMemberAvatarColor] = useState('#0D9488');

  // Family Group Modal State
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);

  // Net Balances
  const memberIds = useMemo(() => members.map((m) => m.id), [members]);
  const tripExpenses = useMemo(() => expenses.filter((e) => e.tripId === activeTripId), [expenses, activeTripId]);
  const tripPayments = useMemo(() => payments.filter((p) => p.tripId === activeTripId), [payments, activeTripId]);
  const netBalances = useMemo(() => computeNetBalances(memberIds, tripExpenses, tripPayments), [memberIds, tripExpenses, tripPayments]);

  const handleOpenAddMember = () => {
    setEditingMemberId(null);
    setMemberName('');
    setMemberUpiId('');
    setMemberPhone('');
    setMemberEmail('');
    setMemberAvatarColor('#0D9488');
    setIsMemberModalOpen(true);
  };

  const handleOpenEditMember = (m: Member) => {
    setEditingMemberId(m.id);
    setMemberName(m.name);
    setMemberUpiId(m.upiId || '');
    setMemberPhone(m.phone || '');
    setMemberEmail(m.email || '');
    setMemberAvatarColor(m.avatarColor);
    setIsMemberModalOpen(true);
  };

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTrip || !memberName.trim()) return;

    if (editingMemberId) {
      updateMember(currentTrip.id, editingMemberId, {
        name: memberName.trim(),
        upiId: memberUpiId.trim() || undefined,
        phone: memberPhone.trim() || undefined,
        email: memberEmail.trim() || undefined,
        avatarColor: memberAvatarColor,
      });
    } else {
      addMember(currentTrip.id, {
        name: memberName.trim(),
        upiId: memberUpiId.trim() || undefined,
        phone: memberPhone.trim() || undefined,
        email: memberEmail.trim() || undefined,
        avatarColor: memberAvatarColor,
      });
    }

    setIsMemberModalOpen(false);
  };

  const handleSaveFamilyGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTrip || !groupName.trim() || selectedGroupMemberIds.length < 2) return;

    addFamilyGroup(currentTrip.id, {
      name: groupName.trim(),
      memberIds: selectedGroupMemberIds,
    });

    setGroupName('');
    setSelectedGroupMemberIds([]);
    setIsGroupModalOpen(false);
  };

  const COLOR_OPTIONS = [
    '#0D9488', // Teal
    '#3B82F6', // Blue
    '#8B5CF6', // Purple
    '#EC4899', // Pink
    '#F59E0B', // Amber
    '#10B981', // Emerald
    '#E11D48', // Rose
    '#6366F1', // Indigo
  ];

  return (
    <div className="space-y-8">
      {/* Members Directory Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Trip Members ({members.length})
          </h3>
          <p className="text-xs text-slate-400">
            Manage trip explorers, UPI IDs for instant payouts, and contact details
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAddMember}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 text-white font-semibold text-xs shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add Member</span>
        </button>
      </div>

      {/* Members Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {members.map((m) => {
          const bal = netBalances.get(m.id);
          const net = bal?.netPaise || 0;
          const isCreditor = net > 0;
          const isDebtor = net < 0;

          // Find if member belongs to a family group
          const memberGroup = familyGroups.find((g) => g.memberIds.includes(m.id));

          return (
            <div
              key={m.id}
              className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4 group"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      name={m.name}
                      avatarColor={m.avatarColor}
                      initials={m.initials}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <h4 className="font-bold text-slate-900 dark:text-white text-base truncate">
                        {m.name}
                      </h4>
                      {memberGroup && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-md mt-0.5">
                          <Users2 className="w-3 h-3" />
                          {memberGroup.name}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => handleOpenEditMember(m)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Edit Member"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {members.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Remove member "${m.name}"?`)) {
                            deleteMember(currentTrip?.id || '', m.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Remove Member"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Details: UPI, Phone */}
                <div className="mt-4 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-[10px] uppercase font-bold text-slate-400">UPI:</span>
                    <span className={m.upiId ? 'text-teal-600 dark:text-teal-400 font-semibold' : 'text-slate-400 italic'}>
                      {m.upiId || 'Not configured'}
                    </span>
                  </div>

                  {m.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <span>{m.phone}</span>
                    </div>
                  )}

                  {m.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3 h-3 text-slate-400" />
                      <span>{m.email}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Balance Bottom Strip */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                <div>
                  <div className="text-[10px] text-slate-400">Paid: {formatINR(bal?.totalPaidPaise || 0)}</div>
                  <div className="text-[10px] text-slate-400">Share: {formatINR(bal?.totalOwedPaise || 0)}</div>
                </div>

                <div className="text-right">
                  <div
                    className={`font-black text-sm ${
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
                  <span className="text-[10px] text-slate-400">
                    {isCreditor ? 'Gets back' : isDebtor ? 'Owes group' : 'Settled'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Family Groups Section */}
      <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users2 className="w-5 h-5 text-indigo-600" />
              <h4 className="font-bold text-slate-900 dark:text-white text-base">
                Couples & Family Groups ({familyGroups.length})
              </h4>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Combine couple or family balances into one household settlement
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setGroupName('');
              setSelectedGroupMemberIds([]);
              setIsGroupModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Family Group</span>
          </button>
        </div>

        {familyGroups.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900">
            No family or couple groups configured. Click "New Family Group" to group couples or families together.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {familyGroups.map((fg) => {
              const groupMembers = fg.memberIds
                .map((id) => members.find((m) => m.id === id))
                .filter(Boolean);

              return (
                <div
                  key={fg.id}
                  className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                >
                  <div className="space-y-1.5">
                    <h5 className="font-bold text-slate-900 dark:text-white text-sm">
                      {fg.name}
                    </h5>
                    <div className="flex items-center gap-1.5">
                      {groupMembers.map((gm) => (
                        <Avatar
                          key={gm!.id}
                          name={gm!.name}
                          avatarColor={gm!.avatarColor}
                          initials={gm!.initials}
                          size="xs"
                        />
                      ))}
                      <span className="text-xs text-slate-500 ml-1">
                        {groupMembers.map((gm) => gm!.name).join(' & ')}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFamilyGroup(currentTrip?.id || '', fg.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Remove Group"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Member Modal */}
      <Modal
        isOpen={isMemberModalOpen}
        onClose={() => setIsMemberModalOpen(false)}
        title={editingMemberId ? 'Edit Member ✏️' : 'Add New Member 👤'}
        subtitle={currentTrip?.name}
        maxWidth="md"
      >
        <form onSubmit={handleSaveMember} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Member Full Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Vikram Singh"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              UPI ID (VPA for QR & Direct Pay)
            </label>
            <input
              type="text"
              placeholder="e.g. vikram@okhdfcbank or 9876543210@paytm"
              value={memberUpiId}
              onChange={(e) => setMemberUpiId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Phone (Optional)
              </label>
              <input
                type="text"
                placeholder="+91 98765 43210"
                value={memberPhone}
                onChange={(e) => setMemberPhone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Email (Optional)
              </label>
              <input
                type="email"
                placeholder="name@example.com"
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Avatar Color
            </label>
            <div className="flex gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setMemberAvatarColor(c)}
                  className={`w-7 h-7 rounded-full transition-all ${
                    memberAvatarColor === c ? 'ring-2 ring-teal-500 ring-offset-2 scale-110' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsMemberModalOpen(false)}
              className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold rounded-xl shadow-md cursor-pointer"
            >
              {editingMemberId ? 'Save Changes' : 'Add Member'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Family Group Modal */}
      <Modal
        isOpen={isGroupModalOpen}
        onClose={() => setIsGroupModalOpen(false)}
        title="Create Family / Couple Group 👨‍👩‍👧"
        subtitle="Group members to view household combined balance"
        maxWidth="md"
      >
        <form onSubmit={handleSaveFamilyGroup} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Group Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Rohit & Priya (Couple)"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Select Group Members (At least 2)
            </label>
            <div className="space-y-2 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 max-h-48 overflow-y-auto">
              {members.map((m) => {
                const isChecked = selectedGroupMemberIds.includes(m.id);
                return (
                  <label
                    key={m.id}
                    className="flex items-center gap-2.5 p-1.5 rounded-lg cursor-pointer hover:bg-white dark:hover:bg-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedGroupMemberIds([...selectedGroupMemberIds, m.id]);
                        } else {
                          setSelectedGroupMemberIds(
                            selectedGroupMemberIds.filter((id) => id !== m.id)
                          );
                        }
                      }}
                      className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                    />
                    <Avatar name={m.name} avatarColor={m.avatarColor} size="sm" showName />
                  </label>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsGroupModalOpen(false)}
              className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={selectedGroupMemberIds.length < 2 || !groupName.trim()}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl shadow-md cursor-pointer disabled:cursor-not-allowed"
            >
              Create Group
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
